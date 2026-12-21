import {
  Component,
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  type CSSProperties,
  type ErrorInfo,
  type ReactNode,
} from 'react'
import {
  clearTreeInflight,
  getAssembledTree,
  markTreeInflight,
  reenableTreeModule,
  reportTreeCrash,
  selectTreeOverrideWinner,
  subscribeTree,
  type AssembledScreenTree,
  type LibraryTreeContexts,
  type ManyInputId,
  type OneNodeId,
  type TreeNodeId,
} from './foundation'
import '../parts/trial-status.css'

const TreeContext = createContext<AssembledScreenTree | null>(null)

export function TreeProvider({ children }: { children: ReactNode }) {
  const assembled = useSyncExternalStore(subscribeTree, getAssembledTree, getAssembledTree)
  return <TreeContext.Provider value={assembled}>{children}</TreeContext.Provider>
}

function useAssembledTree(): AssembledScreenTree {
  const fromCtx = useContext(TreeContext)
  return fromCtx ?? getAssembledTree()
}

interface TreeBoundaryProps {
  moduleId: string
  moduleName: string
  target: TreeNodeId
  fallback: ReactNode
  children: ReactNode
}

class TreeErrorBoundary extends Component<TreeBoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, _info: ErrorInfo): void {
    clearTreeInflight()
    reportTreeCrash(this.props.moduleId, this.props.moduleName, this.props.target, error)
  }

  render(): ReactNode {
    if (this.state.failed) return this.props.fallback
    return this.props.children
  }
}

function TreeGuardedCall({
  moduleId,
  moduleName,
  target,
  call,
}: {
  moduleId: string
  moduleName: string
  target: TreeNodeId
  call: () => ReactNode
}) {
  markTreeInflight(moduleId, moduleName, target)
  useEffect(() => {
    clearTreeInflight()
  })
  return <>{call()}</>
}

export function TreeOneNode<K extends OneNodeId>({
  id,
  ctx,
  defaultFactory,
  className,
}: {
  id: K
  ctx: LibraryTreeContexts[K]
  defaultFactory: () => ReactNode
  className?: string
}) {
  const tree = useAssembledTree()
  const node = tree.nodes[id]

  if (node.disabledBy) return null

  const hasTokens = Object.keys(node.tokens).length > 0
  let renderCurrent: () => ReactNode = defaultFactory

  if (node.override) {
    const ov = node.override
    const fallbackFactory = renderCurrent
    renderCurrent = () => (
      <TreeErrorBoundary
        key={`ov:${ov.moduleId}`}
        moduleId={ov.moduleId}
        moduleName={ov.moduleName}
        target={id}
        fallback={fallbackFactory()}
      >
        <TreeGuardedCall
          moduleId={ov.moduleId}
          moduleName={ov.moduleName}
          target={id}
          call={() => ov.blueprint.factory(ctx)}
        />
      </TreeErrorBoundary>
    )
  }

  for (let i = node.wrappers.length - 1; i >= 0; i -= 1) {
    const w = node.wrappers[i]!
    const prevFactory = renderCurrent
    renderCurrent = () => (
      <TreeErrorBoundary
        key={`wrap:${w.moduleId}:${i}`}
        moduleId={w.moduleId}
        moduleName={w.moduleName}
        target={id}
        fallback={prevFactory()}
      >
        <TreeGuardedCall
          moduleId={w.moduleId}
          moduleName={w.moduleName}
          target={id}
          call={() => w.blueprint.factory(ctx, prevFactory)}
        />
      </TreeErrorBoundary>
    )
  }

  const output = renderCurrent()
  if (!hasTokens && !className) {
    return <>{output}</>
  }

  return (
    <div
      className={className}
      style={hasTokens ? (node.tokens as CSSProperties) : undefined}
      data-tree-node={id}
    >
      {output}
    </div>
  )
}

export function TreeManyInput<K extends ManyInputId>({
  id,
  ctx,
  className,
}: {
  id: K
  ctx: LibraryTreeContexts[K]
  className?: string
}) {
  const tree = useAssembledTree()
  const node = tree.nodes[id]

  if (node.attachments.length === 0) return null

  return (
    <div className={className ? `sx-slot ${className}` : 'sx-slot'} data-tree-input={id}>
      {node.attachments.map((att, idx) => (
        <TreeErrorBoundary
          key={`${att.moduleId}:${idx}`}
          moduleId={att.moduleId}
          moduleName={att.moduleName}
          target={id}
          fallback={null}
        >
          <TreeGuardedCall
            moduleId={att.moduleId}
            moduleName={att.moduleName}
            target={id}
            call={() => att.blueprint.factory(ctx)}
          />
        </TreeErrorBoundary>
      ))}
    </div>
  )
}

export function TreeStatusBar() {
  const tree = useAssembledTree()

  if (!tree.safeMode && tree.faults.length === 0 && tree.conflicts.length === 0) {
    return null
  }

  return (
    <div className="sx-mod-status-stack" role="region" aria-label="Extension tree status" data-testid="mod-status-bar">
      {tree.safeMode && (
        <div className="sx-mod-notice is-info" role="status" data-testid="mod-safe-mode-notice">
          <span>Started without extensions (safe mode).</span>
        </div>
      )}

      {tree.faults.map(fault => (
        <div
          key={fault.moduleId}
          className="sx-mod-notice is-error"
          role="alert"
          data-testid={`mod-fault-${fault.moduleId}`}
        >
          <span>{fault.message}</span>
          <button
            type="button"
            className="sx-mod-notice-btn"
            onClick={() => reenableTreeModule(fault.moduleId)}
          >
            Turn back on
          </button>
        </div>
      ))}

      {tree.conflicts.map(conflict => {
        const paused = conflict.contenders
          .filter(c => c.moduleId !== conflict.winnerId)
          .map(c => c.moduleName)
          .join(', ')
        return (
          <div
            key={conflict.target}
            className="sx-mod-notice is-warn"
            role="status"
            data-testid={`mod-conflict-${conflict.target}`}
          >
            <span>
              Tree conflict on {conflict.targetLabel}: showing <strong>{conflict.winnerName}</strong>{' '}
              ({paused} paused).
            </span>
            <span className="sx-mod-notice-actions">
              {conflict.contenders.map(c => (
                <button
                  key={c.moduleId}
                  type="button"
                  className={`sx-mod-notice-btn${c.moduleId === conflict.winnerId ? ' is-active' : ''}`}
                  onClick={() => selectTreeOverrideWinner(conflict.target, c.moduleId)}
                >
                  Use {c.moduleName}
                </button>
              ))}
            </span>
          </div>
        )
      })}
    </div>
  )
}
