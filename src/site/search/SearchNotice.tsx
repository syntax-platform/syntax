import { useEffect } from 'react'
import { X } from 'lucide-react'

export interface SiteNoticeData {
  id: number
  message: string
  undoLabel?: string
  onUndo?: () => void
}

export interface SearchNoticeProps {
  notice: SiteNoticeData | null
  onDismiss: () => void
}

export function SearchNotice({ notice, onDismiss }: SearchNoticeProps) {
  useEffect(() => {
    if (!notice) return
    const ms = notice.onUndo ? 6000 : 4000
    const timer = window.setTimeout(onDismiss, ms)
    return () => window.clearTimeout(timer)
  }, [notice, onDismiss])

  if (!notice) return null

  return (
    <div
      className="sx-notice-host"
      role="status"
      aria-live="polite"
      data-testid="site-notice"
    >
      <div className="sx-notice-card">
        <span className="sx-notice-text">{notice.message}</span>
        {notice.onUndo && (
          <button
            type="button"
            className="sx-notice-undo sx-pressable"
            onClick={() => {
              notice.onUndo?.()
              onDismiss()
            }}
          >
            {notice.undoLabel ?? 'Undo'}
          </button>
        )}
        <button
          type="button"
          className="sx-notice-close sx-pressable"
          aria-label="Close"
          onClick={onDismiss}
        >
          <X size={14} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
