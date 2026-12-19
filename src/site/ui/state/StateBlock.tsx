import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Part } from '../../slots/Part'
import { Button, type ButtonVariant } from '../action'
import { Key } from '../key'
import './state.css'

export type StateArtKind = 'empty' | 'search' | 'offline' | 'failed' | 'not-found'

export function StateArt({ kind }: { kind: StateArtKind }) {
  if (kind === 'empty') {
    return (
      <svg
        className="sx-state-art"
        viewBox="0 0 144 100"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="10" y="34" width="36" height="27" rx="6" opacity="0.48" />
        <rect x="54" y="34" width="36" height="27" rx="6" strokeDasharray="4 4" />
        <rect x="98" y="34" width="36" height="27" rx="6" opacity="0.48" />
        <path className="sx-state-art-accent" d="M72 41v13M65.5 47.5h13" strokeWidth="2.2" />
      </svg>
    )
  }

  if (kind === 'offline') {
    return (
      <svg
        className="sx-state-art"
        viewBox="0 0 144 100"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M26 24h32" className="sx-state-art-accent" strokeWidth="2.2" />
        <path d="M86 24h32" className="sx-state-art-accent" strokeWidth="2.2" />
        <path d="M64 19 80 29" opacity="0.55" />
        <rect x="10" y="42" width="36" height="27" rx="6" opacity="0.48" />
        <rect x="54" y="42" width="36" height="27" rx="6" />
        <rect x="98" y="42" width="36" height="27" rx="6" opacity="0.48" />
      </svg>
    )
  }

  if (kind === 'failed') {
    return (
      <svg
        className="sx-state-art"
        viewBox="0 0 144 100"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="10" y="38" width="36" height="27" rx="6" opacity="0.48" />
        <g transform="rotate(14 72 52)">
          <rect
            x="54"
            y="38"
            width="36"
            height="27"
            rx="6"
            className="sx-state-art-accent"
            strokeWidth="2.2"
          />
        </g>
        <rect x="98" y="38" width="36" height="27" rx="6" opacity="0.48" />
      </svg>
    )
  }

  if (kind === 'not-found') {
    return (
      <svg
        className="sx-state-art"
        viewBox="0 0 144 100"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="24" y="24" width="96" height="52" rx="10" strokeDasharray="5 5" opacity="0.65" />
        <path className="sx-state-art-accent" d="M62 40l20 20M82 40 62 60" strokeWidth="2.2" />
      </svg>
    )
  }

  return (
    <svg
      className="sx-state-art"
      viewBox="0 0 144 100"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="10" y="28" width="36" height="27" rx="6" opacity="0.48" />
      <rect x="54" y="28" width="36" height="27" rx="6" strokeDasharray="4 4" />
      <rect x="98" y="28" width="36" height="27" rx="6" opacity="0.48" />
      <circle className="sx-state-art-accent" cx="72" cy="42" r="19" strokeWidth="2.2" />
      <path className="sx-state-art-accent" d="m86 56 12 12" strokeWidth="2.2" />
    </svg>
  )
}

export interface StateAction {
  label: string
  onClick: () => void
  variant?: ButtonVariant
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
            {primaryAction &&
              // The one main action is the raised key, as it is everywhere else; a lesser one names its look.
              (primaryAction.variant && primaryAction.variant !== 'primary' ? (
                <Button variant={primaryAction.variant} data-testid={primaryAction.testId} onClick={primaryAction.onClick}>
                  {primaryAction.label}
                </Button>
              ) : (
                <Key size="small" width="words" data-testid={primaryAction.testId} onClick={primaryAction.onClick}>
                  {primaryAction.label}
                </Key>
              ))}
            {secondaryAction && (
              <Button
                variant={secondaryAction.variant ?? 'outline'}
                data-testid={secondaryAction.testId}
                onClick={secondaryAction.onClick}
              >
                {secondaryAction.label}
              </Button>
            )}
          </div>
        )}
      </div>
    </Part>
  )
}

export interface LoadingBlockProps {
  height?: number | string
  width?: number | string
  label?: string
  className?: string
  style?: CSSProperties
  testId?: string
}

export function LoadingBlock({
  height = 120,
  width,
  label = 'Loading',
  className,
  style,
  testId,
}: LoadingBlockProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [offscreen, setOffscreen] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      entries => {
        const entry = entries[0]
        if (entry) setOffscreen(!entry.isIntersecting)
      },
      { threshold: 0 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const mergedStyle: CSSProperties = {
    height: typeof height === 'number' ? `${height}px` : height,
    ...(width !== undefined ? { width: typeof width === 'number' ? `${width}px` : width } : {}),
    ...style,
  }

  return (
    <div
      ref={ref}
      className={className ? `sx-loading-block ${className}` : 'sx-loading-block'}
      style={mergedStyle}
      role="status"
      aria-busy="true"
      aria-label={label}
      data-offscreen={offscreen ? 'true' : undefined}
      data-testid={testId}
    />
  )
}
