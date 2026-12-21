import {
  Component,
  useEffect,
  useSyncExternalStore,
  type CSSProperties,
  type ErrorInfo,
  type ReactNode,
} from 'react'
import {
  clearModInflight,
  getModSystemSnapshot,
  getResolvedPart,
  getResolvedSlot,
  markModInflight,
  reenableMod,
  reportModCrash,
  selectReplacementWinner,
  subscribeMods,
  type LibraryTargetModels,
  type PartTargetId,
  type SlotTargetId,
  type TargetId,
} from './foundation'
import './trial-status.css'

interface BoundaryProps {
  modId: string
  modName: string
  target: TargetId
  operation: string
  fallback: ReactNode
  children: ReactNode
}

interface BoundaryState {
  failed: boolean
}

class ModBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false }

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true }
  }

  componentDidCatch(error: Error, _info: ErrorInfo): void {
    clearModInflight()
    reportModCrash(
      this.props.modId,
      this.props.modName,
      this.props.target,
      this.props.operation,
      error,
    )
  }

  render(): ReactNode {
    if (this.state.failed) return this.props.fallback
    return this.props.children
  }
}

function GuardedRender({
  modId,
  modName,
  target,
  render,
}: {
  modId: string
  modName: string
  target: TargetId
  render: () => ReactNode
}) {
  markModInflight(modId, modName, target)
  useEffect(() => {
    clearModInflight()
  })
  return <>{render()}</>
}

export interface PartProps<T extends PartTargetId> {
  id: T
  model: LibraryTargetModels[T]
  children: ReactNode
  className?: string
  asSpan?: boolean
}

export function Part<T extends PartTargetId>({
  id,
  model,
  children,
  className,
  asSpan = false,
}: PartProps<T>) {
  const resolved = useSyncExternalStore(
    subscribeMods,
    () => getResolvedPart(id),
    () => getResolvedPart(id),
  )

  if (resolved.hiddenBy) {
    return null
  }

  const hasTokens = Object.keys(resolved.tokens).length > 0
  let content: ReactNode = children

  if (resolved.replacement) {
    const rep = resolved.replacement
    const RepComp = rep.contribution.render
    content = (
      <ModBoundary
        key={`rep:${rep.modId}`}
        modId={rep.modId}
        modName={rep.modName}
        target={id}
        operation="replace"
        fallback={children}
      >
        <GuardedRender
          modId={rep.modId}
          modName={rep.modName}
          target={id}
          render={() => <RepComp {...model} />}
        />
      </ModBoundary>
    )
  }

  for (let i = resolved.wrappers.length - 1; i >= 0; i -= 1) {
    const w = resolved.wrappers[i]!
    const WrapComp = w.contribution.render
    const inner = content
    content = (
      <ModBoundary
        key={`wrap:${w.modId}:${i}`}
        modId={w.modId}
        modName={w.modName}
        target={id}
        operation="wrap"
        fallback={inner}
      >
        <GuardedRender
          modId={w.modId}
          modName={w.modName}
          target={id}
          render={() => <WrapComp model={model}>{inner}</WrapComp>}
        />
      </ModBoundary>
    )
  }

  if (!hasTokens && !className) {
    return <>{content}</>
  }

  const style = hasTokens ? (resolved.tokens as CSSProperties) : undefined
  if (asSpan) {
    return (
      <span className={className} style={style} data-part-id={id}>
        {content}
      </span>
    )
  }
  return (
    <div className={className} style={style} data-part-id={id}>
      {content}
    </div>
  )
}

export interface SlotProps<T extends SlotTargetId> {
  id: T
  model: LibraryTargetModels[T]
  className?: string
}

export function Slot<T extends SlotTargetId>({ id, model, className }: SlotProps<T>) {
  const resolved = useSyncExternalStore(
    subscribeMods,
    () => getResolvedSlot(id),
    () => getResolvedSlot(id),
  )

  if (resolved.items.length === 0) return null

  return (
    <div className={className ? `sx-slot ${className}` : 'sx-slot'} data-slot-name={id}>
      {resolved.items.map((item, idx) => {
        const ItemComp = item.contribution.render
        return (
          <ModBoundary
            key={`${item.modId}:${idx}`}
            modId={item.modId}
            modName={item.modName}
            target={id}
            operation="add"
            fallback={null}
          >
            <GuardedRender
              modId={item.modId}
              modName={item.modName}
              target={id}
              render={() => <ItemComp {...model} />}
            />
          </ModBoundary>
        )
      })}
    </div>
  )
}

export function ModStatusBar() {
  const snapshot = useSyncExternalStore(
    subscribeMods,
    getModSystemSnapshot,
    getModSystemSnapshot,
  )

  if (!snapshot.safeMode && snapshot.faults.length === 0 && snapshot.conflicts.length === 0) {
    return null
  }

  return (
    <div className="sx-mod-status-stack" role="region" aria-label="Mod status" data-testid="mod-status-bar">
      {snapshot.safeMode && (
        <div className="sx-mod-notice is-info" role="status" data-testid="mod-safe-mode-notice">
          <span>Started without extensions (safe mode).</span>
        </div>
      )}

      {snapshot.faults.map(fault => (
        <div
          key={fault.modId}
          className="sx-mod-notice is-error"
          role="alert"
          data-testid={`mod-fault-${fault.modId}`}
        >
          <span>{fault.message}</span>
          <button
            type="button"
            className="sx-mod-notice-btn"
            onClick={() => reenableMod(fault.modId)}
          >
            Turn back on
          </button>
        </div>
      ))}

      {snapshot.conflicts.map(conflict => {
        const paused = conflict.contenders
          .filter(c => c.modId !== conflict.winnerId)
          .map(c => c.modName)
          .join(', ')
        return (
          <div
            key={conflict.target}
            className="sx-mod-notice is-warn"
            role="status"
            data-testid={`mod-conflict-${conflict.target}`}
          >
            <span>
              Two mods replace {conflict.targetLabel}: showing <strong>{conflict.winnerName}</strong>{' '}
              ({paused} paused).
            </span>
            <span className="sx-mod-notice-actions">
              {conflict.contenders.map(c => (
                <button
                  key={c.modId}
                  type="button"
                  className={`sx-mod-notice-btn${c.modId === conflict.winnerId ? ' is-active' : ''}`}
                  onClick={() => selectReplacementWinner(conflict.target, c.modId)}
                >
                  Use {c.modName}
                </button>
              ))}
            </span>
          </div>
        )
      })}
    </div>
  )
}
