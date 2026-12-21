// Unified centered top-center notification pill for alerts and transient status toasts.
import { AnimatePresence, m } from 'framer-motion'
import { AlertCircle, Check, WifiOff, X } from 'lucide-react'

export type NoticeAlertKind = 'offline' | 'disconnected' | 'problem' | 'stopped'

export interface NoticePillProps {
  still: boolean
  toast: string | null
  alertKind: NoticeAlertKind | null
  alertMessage: string | null
  aiName: string
  showAlert: boolean
  problemPageId?: string
  onResume?: () => void
  onGoToPage?: (pageId: string) => void
  onDismissAlert: (kind: NoticeAlertKind) => void
}

export function NoticePill({
  still,
  toast,
  alertKind,
  alertMessage,
  aiName,
  showAlert,
  problemPageId,
  onResume,
  onGoToPage,
  onDismissAlert,
}: NoticePillProps) {
  return (
    <div className="sx-paper-notice-anchor">
      <AnimatePresence>
        {showAlert || toast ? (
          <m.div
            key={toast ? `toast-${toast}` : `alert-${alertKind}`}
            className={`sx-paper-notice${toast ? ' is-info' : ` is-${alertKind}`}`}
            role={toast ? 'status' : 'alert'}
            data-testid={toast ? undefined : 'ai-window-banner'}
            initial={{ opacity: 0, y: still ? 0 : -10, scale: still ? 1 : 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: still ? 0 : -8, scale: still ? 1 : 0.96 }}
            transition={{ duration: still ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="sx-paper-notice-badge" aria-hidden="true">
              {toast ? (
                <Check size={14} strokeWidth={2.5} />
              ) : alertKind === 'offline' ? (
                <WifiOff size={14} />
              ) : (
                <AlertCircle size={14} />
              )}
            </span>
            <div className="sx-paper-notice-body">
              <strong className="sx-paper-notice-title">
                {toast
                  ? toast
                  : alertKind === 'stopped'
                    ? `${aiName} paused`
                    : alertKind === 'problem'
                      ? 'Fix This Before Publishing'
                      : alertKind === 'disconnected'
                        ? `${aiName} disconnected`
                        : 'You are offline'}
              </strong>
              {!toast && alertMessage && <p className="sx-paper-notice-msg">{alertMessage}</p>}
            </div>
            {!toast && alertKind === 'stopped' && onResume && (
              <button type="button" className="sx-paper-card-btn is-primary" onClick={onResume}>
                Resume
              </button>
            )}
            {!toast && alertKind === 'problem' && problemPageId && onGoToPage && (
              <button
                type="button"
                className="sx-paper-card-btn is-primary"
                onClick={() => onGoToPage(problemPageId)}
              >
                Go to Page
              </button>
            )}
            {!toast && alertKind && (
              <button
                type="button"
                className="sx-paper-card-x"
                onClick={() => onDismissAlert(alertKind)}
                aria-label="Dismiss"
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </m.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
