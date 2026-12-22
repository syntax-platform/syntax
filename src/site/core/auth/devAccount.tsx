import { useLayoutEffect, useMemo, useRef, useState, type Context, type ReactNode } from 'react'
import { isClerkConfigured, syncClerkUser } from '../../account'
import { confirmLibraryAfter, forgetLibraryConfirmation } from '../../courses/libraryGate'
import { startCourseSync } from '../../courses/serverCourses'
import { claimDevice, clearAllLocalAccountData } from './deviceOwner'
import { chooseRealAccount, inDevHome } from '../dev/devHome'
import { DEV_ACCOUNT, SIGNED_OUT_KEY } from '../dev/devHomeKeys'
import { logInfo, logWarn } from '../log'
import type { AuthActions } from './clerkAuth'
import { startAccountSync, type AccountSync } from '../sync/accountSync'
import { setSessionTokenGetter } from './sessionToken'

/**
 * Dev's own account: a Dev page opens signed in as it, with its own saved data (core/dev/devHomeScript.ts). Loaded only
 * in a Dev home, and never in a Beta or public build. With `npm run dev` the course server beside it knows this account
 * by tokens the dev server signs (scripts/dev-server.mjs); a Dev build has no course server, so it has no tokens, and
 * nothing here gets past a real server's sign-in check. Signing out stays signed out, across reloads, until Sign In as
 * the Dev Account is pressed.
 */
const TOKEN_PATH = '/__syntax-dev/session-token'
const ACCOUNT_KEY = 'syntax.dev.account.v1'

const NO_CLERK_COPY = { update: async () => undefined }

/** Which dev account is here. Each state starts a new one, so the course server holds nothing of the last. */
function devUid(): string {
  try {
    return localStorage.getItem(ACCOUNT_KEY) ?? DEV_ACCOUNT.uid
  } catch {
    return DEV_ACCOUNT.uid
  }
}

/** A dev account with nothing in it, here or on the course server. Takes effect on the next page load. */
export function startNewDevAccount(): void {
  // It clears what is saved, so it runs in Dev's own home or not at all.
  if (!inDevHome()) throw new Error("Only Dev's own account can be started again.")
  const uid = `${DEV_ACCOUNT.uid}-${Date.now().toString(36)}`
  claimDevice(uid)
  clearAllLocalAccountData()
  localStorage.setItem(ACCOUNT_KEY, uid)
  keepSignedIn(true)
}

function readSignedIn(): boolean {
  try {
    return localStorage.getItem(SIGNED_OUT_KEY) !== '1'
  } catch {
    return true
  }
}

export function keepSignedIn(signedIn: boolean): void {
  try {
    if (signedIn) localStorage.removeItem(SIGNED_OUT_KEY)
    else localStorage.setItem(SIGNED_OUT_KEY, '1')
  } catch {
    // Storage is off: the choice lasts until the page is loaded again.
  }
}

async function devToken(): Promise<string | null> {
  if (import.meta.env.VITE_SYNTAX_DEV_SERVER !== '1') return null
  const response = await fetch(`${TOKEN_PATH}?account=${encodeURIComponent(devUid())}`, { cache: 'no-store' })
  if (response.ok) return response.text()
  logWarn('auth', 'auth.dev_token_failed', 'The dev server gave no token, so the course server will refuse. Restart npm run dev.', { status: response.status })
  return null
}

export default function DevAccount({ context: AuthContext, children }: { context: Context<AuthActions>; children: ReactNode }) {
  const [signedIn, setSignedIn] = useState(readSignedIn)
  const syncRef = useRef<AccountSync | null>(null)

  useLayoutEffect(() => {
    if (!signedIn) {
      forgetLibraryConfirmation()
      syncClerkUser(null)
      return
    }
    // The same path as a real sign-in: the device is the dev account's, and its Library waits for the course server.
    const uid = devUid()
    claimDevice(uid)
    setSessionTokenGetter(devToken)
    const courses = startCourseSync()
    const sync = startAccountSync(uid, () => NO_CLERK_COPY)
    syncRef.current = sync
    confirmLibraryAfter(uid, Promise.all([sync.now(), courses.first]))
    syncClerkUser({ ...DEV_ACCOUNT, uid })
    return () => {
      sync.stop()
      courses.stop()
      syncRef.current = null
      setSessionTokenGetter(null)
    }
  }, [signedIn])

  const actions = useMemo<AuthActions>(
    () => ({
      isClerkActive: false,
      isLoaded: true,
      isSignedIn: signedIn,
      openAccount: () => logInfo('auth', 'auth.account_unavailable', 'The dev account has no account page.'),
      signOut: async () => {
        keepSignedIn(false)
        setSessionTokenGetter(null)
        setSignedIn(false)
        logInfo('auth', 'auth.sign_out', 'Signed out of the dev account.')
        return true
      },
      signInAsDev: () => {
        keepSignedIn(true)
        setSignedIn(true)
        logInfo('auth', 'auth.sign_in', 'Signed in as the dev account.', { uid: devUid() })
      },
      ...(isClerkConfigured()
        ? {
            useRealAccount: () => {
              chooseRealAccount()
              logInfo('auth', 'auth.real_account_chosen', 'Testing with a real account in this tab. What it saved at this address is as it was.')
              window.location.reload()
            },
          }
        : {}),
      syncNow: async () => { await syncRef.current?.now() },
      deleteAccountData: async () => {
        if (syncRef.current) await syncRef.current.clear(clearAllLocalAccountData)
        else clearAllLocalAccountData()
        logInfo('auth', 'auth.account_data_deleted', 'Cleared the dev account and its data on this device.')
      },
    }),
    [signedIn],
  )

  return <AuthContext.Provider value={actions}>{children}</AuthContext.Provider>
}
