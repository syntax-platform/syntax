import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'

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

export interface ConfirmDialogProps {
  open: boolean
  title: string
  body: string
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
  testId?: string
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
  testId = 'settings-confirm-dialog',
}: ConfirmDialogProps) {
  const titleId = useId()
  const descId = useId()
  const cancelBtnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    cancelBtnRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCancel()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      if (prevFocus && prevFocus.isConnected) {
        prevFocus.focus()
      }
    }
  }, [open, onCancel])

  if (!open) return null

  return (
    <div
      className="sx-set-dialog-backdrop"
      data-testid={`${testId}-backdrop`}
      onMouseDown={event => {
        if (event.target === event.currentTarget) {
          onCancel()
        }
      }}
    >
      <div
        className="sx-set-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        data-testid={testId}
      >
        <div className="sx-set-dialog-head">
          <h2 id={titleId} className="sx-set-dialog-title">
            {title}
          </h2>
          <button
            type="button"
            className="sx-set-dialog-close sx-pressable"
            aria-label="Close"
            onClick={onCancel}
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        <p id={descId} className="sx-set-dialog-body">
          {body}
        </p>
        <div className="sx-set-dialog-actions">
          <button
            ref={cancelBtnRef}
            type="button"
            className="sx-btn-quiet sx-pressable"
            data-testid={`${testId}-cancel`}
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            type="button"
            className="sx-btn-outline sx-pressable"
            data-testid={`${testId}-confirm`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
