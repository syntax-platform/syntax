import {
  useEffect,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react'
import {
  dispatchWorkerBatch,
  getCachedWorkerNode,
  getWorkerPartPolicy,
  getWorkerSlotContributors,
  getWorkerSystemSnapshot,
  reenableWorkerMod,
  selectWorkerReplacementWinner,
  subscribeWorkerMods,
  type WorkerSystemSnapshot,
} from './hostRuntime'
import type { UiNode, WorkerPartId, WorkerSlotId } from './protocol'
import '../parts/trial-status.css'

export function renderUiNode(node: UiNode, outletContent?: ReactNode, key?: number): ReactNode {
  switch (node.type) {
    case 'outlet':
      return <span key={key} style={{ display: 'contents' }}>{outletContent}</span>
    case 'text':
      return (
        <span key={key} data-testid={node.testId} style={node.style as CSSProperties}>
          {node.text}
        </span>
      )
    case 'badge':
      return (
        <span
          key={key}
          data-testid={node.testId ?? 'mod-card-badge'}
          style={{
            padding: '2px 7px',
            borderRadius: '9999px',
            backgroundColor: node.tone === 'accent' ? 'var(--sx-accent)' : 'var(--sx-bg)',
            border: '1px solid var(--sx-border)',
            fontSize: '11px',
            fontWeight: 600,
            color: node.tone === 'accent' ? 'var(--sx-accent-ink)' : 'var(--sx-ink)',
          }}
        >
          {node.text}
        </span>
      )
    case 'banner':
      return (
        <div
          key={key}
          data-testid={node.testId ?? 'mod-grid-banner'}
          style={{
            marginBottom: '12px',
            padding: '10px 14px',
            borderRadius: 'var(--sx-radius-md)',
            border: '1px solid var(--sx-border)',
            backgroundColor: 'var(--sx-tint-1)',
            fontSize: 'var(--sx-text-meta)',
            color: 'var(--sx-ink)',
          }}
        >
          {node.text}
        </div>
      )
    case 'cover':
      return (
        <div
          key={key}
          className="sx-lib-cover"
          data-testid={node.testId ?? 'mod-custom-cover'}
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            padding: '12px',
            background: node.background ?? 'linear-gradient(135deg, var(--sx-tint-1), var(--sx-tint-3))',
            color: node.color ?? 'var(--sx-accent)',
          }}
        >
          <span style={{ fontSize: '28px', fontWeight: 700 }}>{node.heading}</span>
          {node.subtext && (
            <span style={{ fontSize: '12px', color: 'var(--sx-ink-muted)' }}>{node.subtext}</span>
          )}
        </div>
      )
    case 'stack':
      return (
        <div
          key={key}
          data-testid={node.testId}
          style={{ display: 'flex', flexDirection: 'column', ...(node.style as CSSProperties) }}
        >
          {node.children?.map((child, idx) => renderUiNode(child, outletContent, idx))}
        </div>
      )
    case 'row':
      return (
        <div
          key={key}
          data-testid={node.testId}
          style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', ...(node.style as CSSProperties) }}
        >
          {node.children?.map((child, idx) => renderUiNode(child, outletContent, idx))}
        </div>
      )
    case 'box':
    default:
      return (
        <div
          key={key}
          className={node.className}
          data-testid={node.testId}
          style={node.style as CSSProperties}
        >
          {node.children?.map((child, idx) => renderUiNode(child, outletContent, idx))}
        </div>
      )
  }
}

export function useWorkerSnapshot(): WorkerSystemSnapshot {
  return useSyncExternalStore(
    subscribeWorkerMods,
    getWorkerSystemSnapshot,
    getWorkerSystemSnapshot,
  )
}

export function useWorkerBatchSync(
  target: WorkerPartId | WorkerSlotId,
  op: 'add' | 'replace' | 'wrap',
  items: Array<{ key: string; model: unknown }>,
  depKey: string,
): void {
  const snap = useWorkerSnapshot()
  const conflictWinners = snap.conflicts.map(c => `${c.target}=${c.winnerId}`).join('|')
  useEffect(() => {
    if (items.length === 0) return
    if (op === 'add') {
      const contribs = getWorkerSlotContributors(target as WorkerSlotId)
      for (const live of contribs) {
        void dispatchWorkerBatch(live, 'add', target, items)
      }
      return
    }
    const policy = getWorkerPartPolicy(target as WorkerPartId)
    if (op === 'replace' && policy.winner) {
      void dispatchWorkerBatch(policy.winner, 'replace', target, items)
    } else if (op === 'wrap') {
      for (const live of policy.wrappers) {
        void dispatchWorkerBatch(live, 'wrap', target, items)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap.readyCount, conflictWinners, target, op, depKey])
}

export function WorkerPart({
  id,
  itemKey = 'single',
  children,
  className,
}: {
  id: WorkerPartId
  itemKey?: string
  children: ReactNode
  className?: string
}) {
  useWorkerSnapshot()
  const policy = getWorkerPartPolicy(id)
  if (policy.hiddenBy) return null

  const hasTokens = Object.keys(policy.tokens).length > 0
  let content: ReactNode = children

  if (policy.winner) {
    const node = getCachedWorkerNode(policy.winner.desc.id, 'replace', id, itemKey)
    if (node) {
      content = renderUiNode(node)
    }
  }

  for (let i = policy.wrappers.length - 1; i >= 0; i -= 1) {
    const live = policy.wrappers[i]!
    const node = getCachedWorkerNode(live.desc.id, 'wrap', id, itemKey)
    if (node) {
      content = renderUiNode(node, content)
    }
  }

  if (!hasTokens && !className) {
    return <>{content}</>
  }
  return (
    <div
      className={className}
      style={hasTokens ? (policy.tokens as CSSProperties) : undefined}
      data-worker-part={id}
    >
      {content}
    </div>
  )
}

export function WorkerSlot({
  id,
  itemKey = 'single',
  className,
}: {
  id: WorkerSlotId
  itemKey?: string
  className?: string
}) {
  useWorkerSnapshot()
  const contributors = getWorkerSlotContributors(id)
  const nodes: Array<{ modId: string; node: UiNode }> = []
  for (const live of contributors) {
    const node = getCachedWorkerNode(live.desc.id, 'add', id, itemKey)
    if (node) nodes.push({ modId: live.desc.id, node })
  }
  if (nodes.length === 0) return null
  return (
    <div className={className ? `sx-slot ${className}` : 'sx-slot'} data-slot-name={id}>
      {nodes.map((entry, idx) => (
        <span key={`${entry.modId}:${idx}`} style={{ display: 'contents' }}>
          {renderUiNode(entry.node)}
        </span>
      ))}
    </div>
  )
}

export function WorkerStatusBar() {
  const snapshot = useWorkerSnapshot()

  if (!snapshot.safeMode && snapshot.faults.length === 0 && snapshot.conflicts.length === 0) {
    return null
  }

  return (
    <div className="sx-mod-status-stack" role="region" aria-label="Worker mod status" data-testid="mod-status-bar">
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
            onClick={() => reenableWorkerMod(fault.modId)}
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
                  onClick={() => selectWorkerReplacementWinner(conflict.target, c.modId)}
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
