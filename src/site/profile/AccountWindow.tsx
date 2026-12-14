import { useEffect, useRef, useState, type ReactNode } from 'react'
import { LogOut, RefreshCw, UserCog } from 'lucide-react'
import { Sheet } from '../ui/sheet'
import { Key } from '../ui/key'
import { logInfo } from '../core/log'

/** How long the line takes to run round the picture before the account closes. */
export const SIGN_OUT_CIRCLE_MS = 900

/**
 * The account window (EXPERIENCE.md section 7b, 9.1): name, picture, sign-in details, and Sign
 * Out. Signing out closes it with the circle effect: a line runs round the Sema-shaped picture and
 * completes the circle, then the account closes.
 */
export function AccountWindow({
  open,
  onClose,
  name,
  picture,
  details,
  status,
  isDemo,
  canManage,
  syncing,
  onManage,
  onSync,
  onSignOut,
  onLeaveDemo,
  children,
}: {
  open: boolean
  onClose: () => void
  name: string
  picture: ReactNode
  /** Sign-in details: the email or username the account signs in with. */
  details: string
  status: ReactNode
  isDemo: boolean
  canManage: boolean
  syncing: boolean
  onManage: () => void
  onSync: () => void
  onSignOut: () => void
  onLeaveDemo: () => void
  children?: ReactNode
}) {
  const [closing, setClosing] = useState(false)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    if (!open) setClosing(false)
  }, [open])
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
  }, [])

  const leave = (kind: 'sign-out' | 'leave-demo') => {
    if (closing) return
    setClosing(true)
    logInfo('account', 'account.circle_close', 'Closing the account with the circle.', { kind })
    timer.current = window.setTimeout(() => {
      timer.current = null
      if (kind === 'sign-out') onSignOut()
      else onLeaveDemo()
    }, import.meta.env.MODE === 'test' ? 0 : SIGN_OUT_CIRCLE_MS)
  }

  return (
    <Sheet open={open} onClose={onClose} title="Your Account" testId="account-window" width="wide">
      <div className="sx-aw" data-closing={closing || undefined}>
        <div className="sx-aw-picture" data-testid="account-window-picture">
          {picture}
          <svg className="sx-aw-circle" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="47" pathLength={100} />
          </svg>
        </div>
        <p className="sx-aw-name" data-testid="account-window-name">{name}</p>
        <p className="sx-aw-details" data-testid="profile-sync-line">{details}</p>
        {status}
        <div className="sx-aw-actions" data-testid="profile-account-actions">
          {canManage && (
            <>
              <Key size="small" width="full" tone="quiet" data-testid="profile-manage-account" onClick={onManage}>
                <UserCog strokeWidth={2} aria-hidden="true" />
                Change Name, Picture or Sign-In
              </Key>
              <Key size="small" width="full" tone="quiet" data-testid="profile-sync-now" disabled={syncing} onClick={onSync}>
                <RefreshCw strokeWidth={2} aria-hidden="true" />
                {syncing ? 'Saving' : 'Save to Your Account'}
              </Key>
            </>
          )}
          {isDemo ? (
            <Key size="small" width="full" data-testid="profile-leave-demo" onClick={() => leave('leave-demo')}>
              <LogOut strokeWidth={2} aria-hidden="true" />
              Leave the Demo
            </Key>
          ) : (
            <Key size="small" width="full" data-testid="profile-sign-out" onClick={() => leave('sign-out')}>
              <LogOut strokeWidth={2} aria-hidden="true" />
              Sign Out
            </Key>
          )}
        </div>
        {children}
      </div>
    </Sheet>
  )
}
