import type { ReactNode } from 'react'
import { Part } from '../../slots/Part'
import { Key } from '../key'
import './state.css'

export type StateArtKind = 'empty' | 'search' | 'offline' | 'failed' | 'not-found'

/** Three cards in a row, and what is wrong with them. */
const cards = (y: number, middle: ReactNode) => (
  <>
    <rect x="10" y={y} width="36" height="27" rx="6" opacity="0.48" />
    {middle}
    <rect x="98" y={y} width="36" height="27" rx="6" opacity="0.48" />
  </>
)
const missing = (y: number) => cards(y, <rect x="54" y={y} width="36" height="27" rx="6" strokeDasharray="4 4" />)
const accent = { className: 'sx-state-art-accent', strokeWidth: 2.2 }

const ART: Record<StateArtKind, ReactNode> = {
  empty: <>{missing(34)}<path {...accent} d="M72 41v13M65.5 47.5h13" /></>,
  search: <>{missing(28)}<circle {...accent} cx="72" cy="42" r="19" /><path {...accent} d="m86 56 12 12" /></>,
  offline: <><path {...accent} d="M26 24h32M86 24h32" /><path d="M64 19 80 29" opacity="0.55" />{cards(42, <rect x="54" y="42" width="36" height="27" rx="6" />)}</>,
  failed: cards(38, <rect {...accent} x="54" y="38" width="36" height="27" rx="6" transform="rotate(14 72 52)" />),
  'not-found': <><rect x="24" y="24" width="96" height="52" rx="10" strokeDasharray="5 5" opacity="0.65" /><path {...accent} d="M62 40l20 20M82 40 62 60" /></>,
}

export const StateArt = ({ kind }: { kind: StateArtKind }) => (
  <svg className="sx-state-art" viewBox="0 0 144 100" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ART[kind]}
  </svg>
)

export interface StateAction {
  label: string
  onClick: () => void
  testId?: string
}

export interface StateBlockProps {
  art?: StateArtKind | ReactNode
  title: string
  description?: string
  primaryAction?: StateAction
  secondaryAction?: StateAction
  compact?: boolean
  role?: 'status' | 'alert'
  testId?: string
  className?: string
}

export function StateBlock({
  art,
  title,
  description,
  primaryAction,
  secondaryAction,
  compact = false,
  role = 'status',
  testId,
  className,
}: StateBlockProps) {
  const artNode =
    typeof art === 'string' ? <StateArt kind={art as StateArtKind} /> : art ?? null
  const classes = ['sx-state', compact ? 'is-compact' : '', className ?? '']
    .filter(Boolean)
    .join(' ')

  return (
    <Part id="ui.state@1" model={{ kind: typeof art === 'string' ? art : 'custom', compact }}>
      <div className={classes} role={role} data-testid={testId}>
        {artNode}
        <h2 className="sx-state-title">{title}</h2>
        {description && <p className="sx-state-description">{description}</p>}
        {(primaryAction || secondaryAction) && (
          <div className="sx-state-actions">
            {/* Raised keys, as everywhere else: the one way forward in ink, a second one quiet beside it. */}
            {primaryAction && (
              <Key size="small" width="words" data-testid={primaryAction.testId} onClick={primaryAction.onClick}>
                {primaryAction.label}
              </Key>
            )}
            {secondaryAction && (
              <Key size="small" width="words" tone="quiet" data-testid={secondaryAction.testId} onClick={secondaryAction.onClick}>
                {secondaryAction.label}
              </Key>
            )}
          </div>
        )}
      </div>
    </Part>
  )
}
