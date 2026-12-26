import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, LogOut, RefreshCw, Trash2, UserCog } from 'lucide-react'
import { useAccount } from '../account'
import { forgetAssignments, whoIsHere } from '../assignments/store'
import { useAuthActions } from '../core/auth/clerkAuth'
import { logInfo, logWarn } from '../core/log'
import { downloadSyntaxBackup } from '../core/storage/deviceBackup'
import { useCloudSync } from '../core/sync/syncState'
import { useSiteCourses } from '../courses'
import { ConfirmDialog } from '../ui/dialog'
import { Island, IslandHeader } from '../ui/island'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import { AccountStatus } from './AccountStatus'
import { InitialPicture } from './InitialPicture'
import { useShownPicture } from './profilePicture'
import { RestoreBackupButton } from './RestoreBackupButton'

/** How long the line takes to run round the picture before the account closes. */
const SIGN_OUT_CIRCLE_MS = 900
/** Browsers give a site about 5 MB of localStorage. */
const STORAGE_BUDGET_BYTES = 5 * 1024 * 1024

type Notice = { onNotice?: (message: string) => void }

/**
 * The account window: name, picture, sign-in details, what this browser holds, and Sign Out. Signing out closes it with
 * the circle effect: a line runs round the picture and completes the circle, then the account closes.
 */
export function AccountWindow({ open, name, onNavigate, onNotice }: { open: boolean; name: string; onNavigate: (path: string) => void } & Notice) {
  const account = useAccount()
  const auth = useAuthActions()
  const picture = useShownPicture(account)
  const syncing = useCloudSync().status === 'syncing'
  const [closing, setClosing] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const close = () => onNavigate('/profile')

  useEffect(() => {
    if (!open) setClosing(false)
  }, [open])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const signOut = () => {
    if (closing) return
    setClosing(true)
    logInfo('account', 'account.circle_close', 'Closing the account with the circle.')
    timer.current = window.setTimeout(async () => {
      close()
      const done = await auth.signOut()
      onNotice?.(done ? 'Signed out. Your progress stays on this device.' : 'Could not sign you out. Check your connection, then try again.')
    }, import.meta.env.MODE === 'test' ? 0 : SIGN_OUT_CIRCLE_MS)
  }

  return (
    <Sheet open={open} onClose={close} title="Your Account" testId="account-window" stacks width="wide">
      <div className="sx-aw" data-closing={closing || undefined}>
        <div className="sx-aw-picture" data-testid="account-window-picture">
          {picture.kind === 'photo' ? (
            <img src={picture.url} alt="" className="sx-aw-img" />
          ) : (
            <span className="sx-aw-initial"><InitialPicture name={name} /></span>
          )}
          <svg className="sx-aw-circle" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="47" pathLength={100} />
          </svg>
        </div>
        <p className="sx-aw-name" data-testid="account-window-name">{name}</p>
        <p className="sx-aw-details" data-testid="profile-sync-line">{account?.email ?? account?.handle ?? 'Signed in'}</p>
        <AccountStatus testId="account-window-status" />
        <div className="sx-aw-actions" data-testid="profile-account-actions">
          {account && auth.isClerkActive && (
            <>
              <Key size="small" width="full" tone="quiet" data-testid="profile-manage-account" onClick={() => auth.openAccount()}>
                <UserCog strokeWidth={2} aria-hidden="true" />
                Change Name, Picture or Sign-In
              </Key>
              <Key size="small" width="full" tone="quiet" data-testid="profile-sync-now" disabled={syncing} onClick={() => void auth.syncNow()}>
                <RefreshCw strokeWidth={2} aria-hidden="true" />
                {syncing ? 'Saving' : 'Save to Your Account'}
              </Key>
            </>
          )}
          <Key size="small" width="full" data-testid="profile-sign-out" onClick={signOut}>
            <LogOut strokeWidth={2} aria-hidden="true" />
            Sign Out
          </Key>
        </div>
        <div className="sx-aw-more">
          <ThisDevice onNotice={onNotice} />
          <DeleteEverything onNotice={onNotice} />
        </div>
      </div>
    </Sheet>
  )
}

/** Bytes this site keeps in localStorage, counted as UTF-16 (two bytes a character). */
function storedBytes(): number {
  try {
    let chars = 0
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i) ?? ''
      chars += key.length + (localStorage.getItem(key)?.length ?? 0)
    }
    return chars * 2
  } catch {
    return 0
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} kB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** What this browser holds, and a backup of it. */
function ThisDevice({ onNotice }: Notice) {
  const { courses } = useSiteCourses()
  // Measured again when the courses change: most of what is kept is theirs.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const bytes = useMemo(storedBytes, [courses])
  const download = () => {
    if (downloadSyntaxBackup()) return onNotice?.('Backup downloaded')
    const message = 'Could not make a backup. Check your browser settings and try again.'
    logWarn('course', 'course.backup_failed', message)
    onNotice?.(message)
  }
  return (
    <Island aria-labelledby="profile-storage-heading" data-testid="profile-storage-section">
      <IslandHeader title="This Device" titleId="profile-storage-heading" subtitle="Progress, settings and added courses are kept in this browser." />
      {bytes > 0 && (
        <div className="sx-profile-meter">
          <span className="sx-profile-meter-track" aria-hidden="true">
            <span className="sx-profile-meter-fill" style={{ transform: `scaleX(${Math.min(1, Math.max(0.01, bytes / STORAGE_BUDGET_BYTES))})` }} />
          </span>
          <span className="sx-profile-meter-label">
            {formatBytes(bytes)} of about {formatBytes(STORAGE_BUDGET_BYTES)}
          </span>
        </div>
      )}
      <div className="sx-pt-actions">
        <Key size="small" width="words" tone="quiet" data-testid="profile-download-backup" onClick={download}>
          <Download strokeWidth={2} aria-hidden="true" />
          Download a Backup
        </Key>
        <RestoreBackupButton onNotice={onNotice} />
      </div>
    </Island>
  )
}

function DeleteEverything({ onNotice }: Notice) {
  const account = useAccount()
  const auth = useAuthActions()
  const [asking, setAsking] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const deleteAll = async () => {
    if (deleting) return
    setDeleting(true)
    try {
      const who = whoIsHere()
      await auth.deleteAccountData()
      await forgetAssignments(who)
      setAsking(false)
      onNotice?.(account ? 'Account and device data deleted' : 'Saved data deleted')
    } catch {
      onNotice?.('Could not clear cloud data right now. Try again when online.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Island className="sx-pt-danger" aria-labelledby="profile-danger-heading" data-testid="profile-danger-zone">
      <IslandHeader
        title="Delete Everything"
        titleId="profile-danger-heading"
        subtitle={
          account
            ? 'Clears your courses, progress, activity and settings from your account and this device. It cannot be undone.'
            : 'Clears your courses, progress, activity and settings. It cannot be undone.'
        }
      />
      <Key size="small" width="words" tone="danger" data-testid="profile-delete-account-data" disabled={deleting} onClick={() => setAsking(true)}>
        <Trash2 strokeWidth={2} aria-hidden="true" />
        Delete Account Data
      </Key>
      <ConfirmDialog
        open={asking}
        title="Delete account data?"
        body={
          account
            ? 'This deletes every course you made, published ones too, and your progress, activity and settings, from your account and this device. Your AI apps are disconnected. People who added a course you published keep their copy, but nobody else can add it. This cannot be undone.'
            : 'This clears your saved courses, progress, activity, and settings from this device. This cannot be undone.'
        }
        confirmLabel={deleting ? 'Deleting...' : 'Delete Account Data'}
        onConfirm={() => void deleteAll()}
        onCancel={() => {
          if (!deleting) setAsking(false)
        }}
        testId="delete-account-data-dialog"
      />
    </Island>
  )
}
