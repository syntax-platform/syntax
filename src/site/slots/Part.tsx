import {
  Component,
  createContext,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
  type ErrorInfo,
  type MutableRefObject,
  type ReactNode,
} from 'react'
import {
  dismissModFault,
  exitSafeMode,
  getModSystemSnapshot,
  getResolvedPart,
  getResolvedSlot,
  popModInflight,
  pushModInflight,
  reenableMod,
  reportModCrash,
  reportWrapDroppedChildren,
  selectPartWinner,
  subscribeMods,
} from './registry'
import type { PartTargetId, SlotTargetId, TargetId, TargetModels } from './targets'
import './modStatus.css'

export interface ActiveModContextValue {
  modId: string
  modName: string
  modVersion: string
}

export const ModContext = createContext<ActiveModContextValue | null>(null)

export function useCurrentMod(): ActiveModContextValue | null {
  return useContext(ModContext)
}

interface BoundaryProps {
  modId: string
  modName: string
  modVersion: string
  target: TargetId
  operation: string
  frameRef: MutableRefObject<number | null>
  fallback: ReactNode
  children: ReactNode
}

class ModBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true }
  }

  componentDidCatch(error: unknown, _info: ErrorInfo): void {
    if (this.props.frameRef.current !== null) {
      popModInflight(this.props.frameRef.current)
      this.props.frameRef.current = null
    }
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
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function GuardedRender({
  modId,
  modName,
  modVersion,
  target,
  frameRef,
  asSpan = false,
  render,
}: {
  modId: string
  modName: string
  modVersion: string
  target: TargetId
  frameRef: MutableRefObject<number | null>
  asSpan?: boolean
  render: () => ReactNode
}) {
  if (frameRef.current !== null) {
    popModInflight(frameRef.current)
  }
  const frameId = pushModInflight(modId, modName, modVersion, target)
  frameRef.current = frameId

  useEffect(() => {
    if (frameRef.current === frameId) frameRef.current = null
    popModInflight(frameId)
    return () => {
      popModInflight(frameId)
    }
  })

  const rendered = render()
  return (
    <ModContext.Provider value={{ modId, modName, modVersion }}>
      {asSpan ? (
        <span className="sx-mod-root is-inline" data-extension={modId}>
          {rendered}
        </span>
      ) : (
        <div className="sx-mod-root" data-extension={modId}>
          {rendered}
        </div>
      )}
    </ModContext.Provider>
  )
}

function WrapChildrenProbe({
  mountedRef,
  children,
}: {
  mountedRef: MutableRefObject<boolean>
  children: ReactNode
}) {
  mountedRef.current = true
  return <>{children}</>
}

function ModHost({
  modId,
  modName,
  modVersion,
  target,
  operation,
  asSpan = false,
  fallback,
  checkWrapChildren = false,
  render,
}: {
  modId: string
  modName: string
  modVersion: string
  target: TargetId
  operation: 'add' | 'replace' | 'wrap'
  asSpan?: boolean
  fallback: ReactNode
  checkWrapChildren?: boolean
  render: (mountedRef: MutableRefObject<boolean>) => ReactNode
}) {
  const frameRef = useRef<number | null>(null)
  const childrenMountedRef = useRef(false)
  childrenMountedRef.current = false

  useEffect(() => {
    if (checkWrapChildren && !childrenMountedRef.current) {
      reportWrapDroppedChildren(modId, modName, modVersion, target as PartTargetId)
    }
  })

  return (
    <ModBoundary
      modId={modId}
      modName={modName}
      modVersion={modVersion}
      target={target}
      operation={operation}
      frameRef={frameRef}
      fallback={fallback}
    >
      <GuardedRender
        modId={modId}
        modName={modName}
        modVersion={modVersion}
        target={target}
        frameRef={frameRef}
        asSpan={asSpan}
        render={() => render(childrenMountedRef)}
      />
    </ModBoundary>
  )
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

  if (resolved.hiddenBy) return null

  const hasTokens = Object.keys(resolved.tokens).length > 0
  let content: ReactNode = children

  if (resolved.replacement) {
    const rep = resolved.replacement
    const RepComp = rep.contribution.render
    content = (
      <ModHost
        key={`rep:${rep.modId}`}
        modId={rep.modId}
        modName={rep.modName}
        modVersion={rep.modVersion}
        target={id}
        operation="replace"
        asSpan={asSpan}
        fallback={children}
        render={() => <RepComp {...model} />}
      />
    )
  }

  for (let i = resolved.wrappers.length - 1; i >= 0; i -= 1) {
    const w = resolved.wrappers[i]!
    const WrapComp = w.contribution.render
    const inner = content
    content = (
      <ModHost
        key={`wrap:${w.modId}:${i}`}
        modId={w.modId}
        modName={w.modName}
        modVersion={w.modVersion}
        target={id}
        operation="wrap"
        asSpan={asSpan}
        fallback={inner}
        checkWrapChildren={true}
        render={mountedRef => (
          <WrapComp model={model}>
            <WrapChildrenProbe mountedRef={mountedRef}>{inner}</WrapChildrenProbe>
          </WrapComp>
        )}
      />
    )
  }

  if (!hasTokens && !className) return <>{content}</>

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
        return (
          <ModHost
            key={`${item.modId}:${idx}`}
            modId={item.modId}
            modName={item.modName}
            modVersion={item.modVersion}
            target={id}
            operation="add"
            fallback={null}
            render={() => <ItemComp {...model} />}
          />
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
          <button
            type="button"
            className="sx-mod-notice-btn sx-pressable"
            data-testid="mod-exit-safe-mode"
            onClick={() => exitSafeMode()}
          >
            Restart with extensions on
          </button>
        </div>
      )}

      {snapshot.faults.map(fault => (
        <div
          key={fault.modId}
          className="sx-mod-notice is-error"
          role="alert"
          data-testid={`mod-fault-${fault.modId}`}
        >
          <span>
            {fault.message}
            {fault.nextStep ? ` ${fault.nextStep}` : ''}
          </span>
          {fault.kind === 'invalid-contribution' ||
          fault.kind === 'dependency-error' ||
          fault.kind === 'load-error' ? (
            <button
              type="button"
              className="sx-mod-notice-btn sx-pressable"
              onClick={() => dismissModFault(fault.modId)}
            >
              Dismiss
            </button>
          ) : (
            <button
              type="button"
              className="sx-mod-notice-btn sx-pressable"
              onClick={() => reenableMod(fault.modId)}
            >
              Turn back on
            </button>
          )}
        </div>
      ))}

      {snapshot.conflicts.map(conflict => {
        const paused = conflict.contenders
          .filter(c => c.modId !== conflict.winnerId && !(conflict.winnerOp !== 'hide' && c.op === 'wrap'))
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
              Multiple mods change {conflict.targetLabel}: showing{' '}
              <strong>{conflict.winnerName}</strong>
              {paused ? ` (${paused} paused)` : ''}.
            </span>
            <span className="sx-mod-notice-actions">
              {conflict.contenders.map(c => (
                <button
                  key={c.modId}
                  type="button"
                  className={`sx-mod-notice-btn sx-pressable${c.modId === conflict.winnerId ? ' is-active' : ''}`}
                  onClick={() => selectPartWinner(conflict.target, c.modId)}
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
