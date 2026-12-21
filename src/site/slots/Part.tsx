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
} from './registry'
import type { PartTargetId, SlotTargetId, TargetId, TargetModels } from './targets'
import './modStatus.css'

interface BoundaryProps {
  modId: string
  modName: string
  modVersion: string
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
      this.props.modVersion,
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
  modVersion,
  target,
  render,
}: {
  modId: string
  modName: string
  modVersion: string
  target: TargetId
  render: () => ReactNode
}) {
  markModInflight(modId, modName, modVersion, target)
  useEffect(() => {
    clearModInflight()
  })
  return <>{render()}</>
}

export interface PartProps<T extends PartTargetId> {
  id: T
  model: TargetModels[T]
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
        modVersion={rep.modVersion}
        target={id}
        operation="replace"
        fallback={children}
      >
        {rep.core ? (
          <RepComp {...model} />
        ) : (
          <GuardedRender
            modId={rep.modId}
            modName={rep.modName}
            modVersion={rep.modVersion}
            target={id}
            render={() => <RepComp {...model} />}
          />
        )}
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
        modVersion={w.modVersion}
        target={id}
        operation="wrap"
        fallback={inner}
      >
        {w.core ? (
          <WrapComp model={model}>{inner}</WrapComp>
        ) : (
          <GuardedRender
            modId={w.modId}
            modName={w.modName}
            modVersion={w.modVersion}
            target={id}
            render={() => <WrapComp model={model}>{inner}</WrapComp>}
          />
        )}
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
  model: TargetModels[T]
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
        if (item.core) {
          return <ItemComp key={`${item.modId}:${idx}`} {...model} />
        }
        return (
          <ModBoundary
            key={`${item.modId}:${idx}`}
            modId={item.modId}
            modName={item.modName}
            modVersion={item.modVersion}
            target={id}
            operation="add"
            fallback={null}
          >
            <GuardedRender
              modId={item.modId}
              modName={item.modName}
              modVersion={item.modVersion}
              target={id}
              render={() => <ItemComp {...model} />}
            />
          </ModBoundary>
        )
      })}
    </div>
  )
}

export interface ModStatusBarProps {
  hideSafeModeNotice?: boolean
}

export function ModStatusBar({ hideSafeModeNotice = false }: ModStatusBarProps) {
  const snapshot = useSyncExternalStore(
    subscribeMods,
    getModSystemSnapshot,
    getModSystemSnapshot,
  )

  const showSafeMode = snapshot.safeMode && !hideSafeModeNotice
  if (!showSafeMode && snapshot.faults.length === 0 && snapshot.conflicts.length === 0) {
    return null
  }

  return (
    <div
      className="sx-mod-status-stack"
      role="region"
      aria-label="Extension status"
      data-testid="mod-status-bar"
    >
      {showSafeMode && (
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
            className="sx-mod-notice-btn sx-pressable"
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
                  className={`sx-mod-notice-btn sx-pressable${c.modId === conflict.winnerId ? ' is-active' : ''}`}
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
