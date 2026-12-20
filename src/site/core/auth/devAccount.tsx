import { useLayoutEffect, useMemo, useState, type Context, type ReactNode } from 'react'
import { syncClerkUser, type SiteAccount } from '../../account'
import { confirmLibraryAfter, forgetLibraryConfirmation } from '../../courses/libraryGate'
import { syncCoursesWithServer } from '../../courses/serverCourses'
import { claimDevice } from './deviceOwner'
import { logInfo, logWarn } from '../log'
import { clearAllLocalAccountData } from '../sync/clerkSync'
import type { AuthActions } from './clerkAuth'
import { setSessionTokenGetter } from './sessionToken'

/**
 * `npm run dev` only, loaded only when the dev server says so (VITE_SYNTAX_DEV_ACCOUNT, scripts/dev-server.mjs), so a
 * build has none of it. The app opens signed in as the dev account, whose tokens the dev server signs for the course
 * server beside it. Signing out stays signed out, across reloads, until Sign In as the Dev Account is pressed.
 */
const SIGNED_OUT_KEY = 'syntax.dev.signed-out.v1'
const TOKEN_PATH = '/__syntax-dev/session-token'

const DEV_UID = 'dev-account'
const DEV_ACCOUNT: SiteAccount = {
  uid: DEV_UID,
  handle: 'dev',
  displayName: 'Dev Account',
  firstName: 'Dev',
  email: 'dev@localhost',
  provider: 'clerk',
}

function readSignedIn(): boolean {
  try {
    return localStorage.getItem(SIGNED_OUT_KEY) !== '1'
  } catch {
    return true
  }
}

function keepSignedIn(signedIn: boolean): void {
  try {
    if (signedIn) localStorage.removeItem(SIGNED_OUT_KEY)
    else localStorage.setItem(SIGNED_OUT_KEY, '1')
  } catch {
    // Storage is off: the choice lasts until the page is loaded again.
  }
}

async function devToken(): Promise<string | null> {
  const response = await fetch(TOKEN_PATH, { cache: 'no-store' })
  if (response.ok) return response.text()
  logWarn('auth', 'auth.dev_token_failed', 'The dev server gave no token, so the course server will refuse. Restart npm run dev.', { status: response.status })
  return null
}

export default function DevAccount({ context: AuthContext, children }: { context: Context<AuthActions>; children: ReactNode }) {
  const [signedIn, setSignedIn] = useState(readSignedIn)

  useLayoutEffect(() => {
    if (!signedIn) {
      forgetLibraryConfirmation()
      syncClerkUser(null)
      return
    }
    // The same path as a real sign-in: the device is the dev account's, and its Library waits for the course server.
    claimDevice(DEV_UID)
    setSessionTokenGetter(devToken)
    confirmLibraryAfter(DEV_UID, syncCoursesWithServer())
    syncClerkUser(DEV_ACCOUNT)
    return () => setSessionTokenGetter(null)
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
        logInfo('auth', 'auth.sign_in', 'Signed in as the dev account.', { uid: DEV_ACCOUNT.uid })
      },
      syncNow: async () => {},
      deleteAccountData: async () => {
        clearAllLocalAccountData()
        logInfo('auth', 'auth.account_data_deleted', 'Cleared the dev account data on this device.', { scope: 'device' })
      },
    }),
    [signedIn],
  )

  return <AuthContext.Provider value={actions}>{children}</AuthContext.Provider>
}
