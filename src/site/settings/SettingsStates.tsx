export { ConfirmDialog, type ConfirmDialogProps } from '../ui/dialog'

export type SettingsStateArtKind = 'empty' | 'search' | 'offline' | 'failed'

function SettingsStateArt({ kind }: { kind: SettingsStateArtKind }) {
  if (kind === 'empty') {
    return (
      <svg
        className="sx-set-state-art"
        viewBox="0 0 144 100"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="12" y="32" width="34" height="28" rx="6" opacity="0.48" />
        <rect x="55" y="32" width="34" height="28" rx="6" strokeDasharray="4 4" />
        <rect x="98" y="32" width="34" height="28" rx="6" opacity="0.48" />
        <path className="sx-set-state-accent" d="M72 40v12M66 46h12" strokeWidth="2.2" />
      </svg>
    )
  }

  if (kind === 'offline') {
    return (
      <svg
        className="sx-set-state-art"
        viewBox="0 0 144 100"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M26 24h32" className="sx-set-state-accent" strokeWidth="2.2" />
        <path d="M86 24h32" className="sx-set-state-accent" strokeWidth="2.2" />
        <path d="M64 19 80 29" opacity="0.55" />
        <rect x="12" y="42" width="34" height="26" rx="6" opacity="0.48" />
        <rect x="55" y="42" width="34" height="26" rx="6" />
        <rect x="98" y="42" width="34" height="26" rx="6" opacity="0.48" />
      </svg>
    )
  }

  if (kind === 'failed') {
    return (
      <svg
        className="sx-set-state-art"
        viewBox="0 0 144 100"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="12" y="36" width="34" height="26" rx="6" opacity="0.48" />
        <g transform="rotate(14 72 49)">
          <rect
            x="55"
            y="36"
            width="34"
            height="26"
            rx="6"
            className="sx-set-state-accent"
            strokeWidth="2.2"
          />
        </g>
        <rect x="98" y="36" width="34" height="26" rx="6" opacity="0.48" />
      </svg>
    )
  }

  return (
    <svg
      className="sx-set-state-art"
      viewBox="0 0 144 100"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="12" y="28" width="34" height="26" rx="6" opacity="0.48" />
      <rect x="55" y="28" width="34" height="26" rx="6" strokeDasharray="4 4" />
      <rect x="98" y="28" width="34" height="26" rx="6" opacity="0.48" />
      <circle className="sx-set-state-accent" cx="72" cy="41" r="18" strokeWidth="2.2" />
      <path className="sx-set-state-accent" d="m85 54 12 12" strokeWidth="2.2" />
    </svg>
  )
}

export interface SettingsStateBlockProps {
  art: SettingsStateArtKind
  title: string
  subtitle: string
  primaryLabel: string
  onPrimary: () => void
  secondaryLabel?: string
  onSecondary?: () => void
  testId: string
  role?: 'status' | 'alert'
}

export function SettingsStateBlock({
  art,
  title,
  subtitle,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  testId,
  role,
}: SettingsStateBlockProps) {
  return (
    <div className="sx-set-state" data-testid={testId} role={role}>
      <SettingsStateArt kind={art} />
      <p className="sx-set-state-title">{title}</p>
      <p className="sx-set-state-sub">{subtitle}</p>
      <div className="sx-set-state-actions">
        <button
          type="button"
          className="sx-btn-outline sx-pressable"
          onClick={onPrimary}
        >
          {primaryLabel}
        </button>
        {secondaryLabel && onSecondary && (
          <button
            type="button"
            className="sx-btn-quiet sx-pressable"
            onClick={onSecondary}
          >
            {secondaryLabel}
          </button>
        )}
      </div>
    </div>
  )
}
