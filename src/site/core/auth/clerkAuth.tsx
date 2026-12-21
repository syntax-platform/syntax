import {
  createContext,
  lazy,
  Suspense,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react'
import { ClerkProvider, useAuth, useClerk, useUser } from '@clerk/react'
import { syncCoursesWithServer } from '../../courses/serverCourses'
import { setSessionTokenGetter } from './sessionToken'
import { claimDevice, clearAllLocalAccountData } from './deviceOwner'
import { confirmLibraryAfter, forgetLibraryConfirmation } from '../../courses/libraryGate'
import {
  getClerkPublishableKey,
  getSiteAccount,
  isClerkConfigured,
  sanitizeHandle,
  setClerkActive,
  setSessionStatus,
  syncClerkUser,
} from '../../account'
import { holdsUnsentWork, startAccountSync, type AccountSync } from '../sync/accountSync'
import { DEVICE_OWNER_KEY } from '../sync/syncState'
import { readAllCourseProgress, readLocalLessonActivityRecords } from '../../courses'
import { clerkAppearance, clerkLocalization } from './clerkTheme'
import { lazyClerkUi } from './clerkLazyUi'
import { WELCOME_TAB_EVENT } from '../../welcome/welcomeTab'
import { chooseDevHome, inDevHome, usingRealAccount } from '../dev/devHome'
import { logInfo, logWarn } from '../log'
import { readFormAddress } from '../../welcome/returnPath'
import { AGE_METADATA_KEY, isAgeAnswer, readAgeAnswer, rememberAgeAnswer } from '../../welcome/ageAnswer'
import './clerkAppearance.css'

export interface AuthActions {
  isClerkActive: boolean
  isLoaded: boolean
  isSignedIn: boolean
  /** Clerk's own account window, for someone signed in. */
  openAccount: () => void
  /** True once signed out; false when it could not be done, and the person is still signed in. */
  signOut: () => Promise<boolean>
  /** On Dev: signs in as Dev's own account, from the sign-in screen or from a real account. */
  signInAsDev?: () => void
  /** On Dev, as the dev account: uses a real account in this tab instead, to test signing in. */
  useRealAccount?: () => void
  syncNow: () => Promise<void>
  deleteAccountData: () => Promise<void>
}

const DEFAULT_AUTH_ACTIONS: AuthActions = {
  isClerkActive: false,
  isLoaded: true,
  isSignedIn: false,
  // No account service in this copy of Syntax: there is no account to open.
  openAccount: () => logWarn('auth', 'auth.account_unavailable', 'There is no account service in this copy of Syntax.'),
  signOut: async () => false,
  syncNow: async () => {},
  deleteAccountData: async () => {
    clearAllLocalAccountData()
    logInfo('auth', 'auth.account_data_deleted', 'Cleared local data on this device.', {
      scope: 'device',
    })
  },
}

const AuthActionsContext = createContext<AuthActions>(DEFAULT_AUTH_ACTIONS)

/**
 * The person signing out, from pressing Sign Out until Clerk's hooks no longer hold them. Clerk can say it is done a
 * moment before then; the sign-in screen must not take that last glimpse of them for someone signing in, which would
 * load the page again and sign them back in (DECISIONS N147).
 */
let signingOutUserId: string | null = null
export const isSigningOut = (userId: string | undefined): boolean => userId !== undefined && userId === signingOutUserId
/** A page is loaded fresh between tests in a browser, never in one test file. */
export function resetSigningOutForTest(): void {
  signingOutUserId = null
}

// A Dev page opens as Dev's own account (core/dev/devHomeScript.ts). A Beta or public build has no Dev home, so it folds
// this to null and drops devAccount.tsx; scripts/check-build.mjs proves it.
const DevAccount = import.meta.env.VITE_SYNTAX_DEV_HOME === '1' ? lazy(() => import('./devAccount')) : null

const BASE_ALLOWED_REDIRECT_ORIGINS = [
  'https://syntax1.one',
  'https://app.syntax1.one',
  'https://beta.syntax1.one',
  'https://syntax-platform.github.io',
  'https://i-am-drunk.github.io',
  'http://localhost:5189',
  'http://127.0.0.1:5189',
  'http://localhost:5179',
  'http://127.0.0.1:5179',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]

let warnedMissingClerkKey = false

export { DEVICE_OWNER_KEY }

/** How long signing out waits for the last of the work to reach the account. */
const LAST_SAVE_MS = 4_000

/** How long Clerk may take to load before Sign in says it isn't loading. */
export const CLERK_LOAD_TIMEOUT_MS = 10_000

/**
 * Fired once when someone signs in (not on a reload) while this device had
 * saved progress of its own: that progress now belongs to the account.
 * `detail.lessons` is the number of finished lessons it held.
 */
export const ACCOUNT_LOCAL_JOINED_EVENT = 'syntax:account-local-joined'

let localJoinedPending = false

/**
 * Whether progress from this device just joined the account and nobody has said so yet. Reading it
 * clears it, so the welcome's You're In or the site's notice says it once.
 */
export function takeLocalJoined(): boolean {
  const was = localJoinedPending
  localJoinedPending = false
  return was
}

/** Set at sign out, so the welcome that follows can say so. In the tab, so it survives the reload. */
const SIGNED_OUT_NOTE_KEY = 'syntax.auth.signed-out.v1'

/** Whether this tab just signed out. Reading it clears it. */
export function takeSignedOutNote(): boolean {
  try {
    const was = sessionStorage.getItem(SIGNED_OUT_NOTE_KEY) !== null
    sessionStorage.removeItem(SIGNED_OUT_NOTE_KEY)
    return was
  } catch {
    return false
  }
}

function countLocalProgress(): { courses: number; lessons: number } {
  const progress = readAllCourseProgress()
  const courses = Object.values(progress).filter(
    entry => entry.completedLessonIds.length > 0 || entry.lastOpenedAt !== null,
  ).length
  const lessons = readLocalLessonActivityRecords().length
  return { courses, lessons }
}

export function resetMissingClerkKeyWarningForTest(): void {
  warnedMissingClerkKey = false
}

function warnMissingClerkKeyOnce(): void {
  if (warnedMissingClerkKey) return
  warnedMissingClerkKey = true
  logWarn(
    'auth',
    'auth.clerk_unconfigured',
    'Clerk publishable key is not configured. Running signed out on this device.',
  )
}

function resolveAllowedRedirectOrigins(): string[] {
  const origins = new Set(BASE_ALLOWED_REDIRECT_ORIGINS)
  if (typeof window !== 'undefined' && window.location.origin && window.location.origin !== 'null') {
    origins.add(window.location.origin)
  }
  return [...origins]
}

export function useAuthActions(): AuthActions {
  return useContext(AuthActionsContext)
}

function hasPendingClerkHandshake(): boolean {
  if (typeof window === 'undefined') return false
  const q = window.location.search
  return q.includes('__clerk_') || window.location.hash.includes('__clerk_')
}

/**
 * How Clerk moves within this page: its form's steps, "done" after a sign-in or sign-up, and the
 * address after signing out. The address changes in place and Clerk carries on at once. Left to
 * itself, Clerk sets the address and waits for the page to unload before it switches the session
 * on, and an address that differs only after "#" never unloads: the sign-up stopped after its
 * code (2026-12-13). "The sign-in page" and "the sign-up page" are the two forms of the sign-in
 * screen, so those addresses open a form (returnPath.ts). Another site (Google, Apple) is still a real page change.
 */
export function clerkRouter(replace: boolean) {
  return (to: string): void => {
    const url = new URL(to, window.location.href)
    if (url.origin !== window.location.origin) {
      window.location.assign(url.href)
      return
    }
    const named = readFormAddress(url.hash)
    if (named) {
      window.dispatchEvent(new CustomEvent(WELCOME_TAB_EVENT, { detail: named.form }))
      url.hash = named.hash
    }
    const before = window.location.href
    const next = `${url.pathname}${url.search}${url.hash}`
    if (replace) window.history.replaceState(window.history.state, '', next)
    else window.history.pushState(null, '', next)
    // Clerk's form and the site's routes both follow the address by these events.
    window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state }))
    if (new URL(before).hash !== url.hash) {
      window.dispatchEvent(new HashChangeEvent('hashchange', { oldURL: before, newURL: url.href }))
    }
  }
}

const clerkRouterPush = clerkRouter(false)
const clerkRouterReplace = clerkRouter(true)

/** Where Clerk sends the person after signing in or up: this page, without its hash route. */
export function resolveBaseRedirectUrl(): string {
  const basePath = import.meta.env.BASE_URL || '/'
  if (typeof window === 'undefined') return basePath
  try {
    if (basePath.startsWith('./') || basePath.startsWith('../')) {
      const current = new URL(window.location.href)
      current.search = ''
      current.hash = ''
      return current.toString()
    }
    return new URL(basePath, window.location.origin).toString()
  } catch {
    return basePath
  }
}

function ClerkAccountBridge({ children }: { children: ReactNode }) {
  const { user, isLoaded: userLoaded } = useUser()
  const { isLoaded: authLoaded, isSignedIn, getToken } = useAuth()
  const clerk = useClerk()

  // Calls to the course server carry the session token. Once signed in, made courses are saved to the
  // account and the account's courses are brought onto this device.
  useEffect(() => {
    if (!isSignedIn || !user?.id || !userLoaded) {
      setSessionTokenGetter(null)
      return
    }
    // Before any course on this device is read or sent: another account's are never this one's.
    claimDevice(user.id)
    setSessionTokenGetter(options => getToken(options?.skipCache ? { skipCache: true } : undefined))
    const sync = () => { void syncCoursesWithServer() }
    sync()
    window.addEventListener('online', sync)
    return () => {
      window.removeEventListener('online', sync)
      setSessionTokenGetter(null)
    }
  }, [isSignedIn, getToken, user?.id, userLoaded])

  const signOutTimerRef = useRef<number>(0)
  const syncRef = useRef<AccountSync | null>(null)
  const userRef = useRef(user)
  userRef.current = user
  const explicitSignOutRef = useRef(false)
  const signedInUserIdRef = useRef<string | null>(null)
  // The account this device remembered when the page opened: a user with the
  // same id is a reload, any other user is a fresh sign-in.
  const startupUidRef = useRef<string | null>(getSiteAccount()?.uid ?? null)
  const isLoaded = Boolean(userLoaded && authLoaded)

  // 0. Clerk that never loads (script blocked, outage) must not leave Sign in
  // hidden forever: after CLERK_LOAD_TIMEOUT_MS it is marked unavailable.
  useEffect(() => {
    if (isLoaded) return
    const timer = window.setTimeout(() => {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false
      logWarn(
        'auth',
        'auth.clerk_load_failed',
        offline
          ? 'Sign-in could not load while offline.'
          : 'Sign-in did not load in time. Its script may be blocked.',
        { timeoutMs: CLERK_LOAD_TIMEOUT_MS, offline },
      )
      setSessionStatus('unavailable')
    }, CLERK_LOAD_TIMEOUT_MS)
    return () => window.clearTimeout(timer)
  }, [isLoaded])

  // 1. Sync Clerk identity into Syntax account store
  useEffect(() => {
    window.clearTimeout(signOutTimerRef.current)

    if (!isLoaded) {
      setSessionStatus('hydrating')
      return
    }

    if (user) {
      // Someone signed in on a page that is not mid sign-out (a new page, or after Clerk let go): nobody is signing out.
      if (!explicitSignOutRef.current) signingOutUserId = null
      explicitSignOutRef.current = false
      const email = user.primaryEmailAddress?.emailAddress
      const rawHandle =
        user.username || (email ? email.split('@')[0] : '') || user.firstName || 'learner'
      const handle = sanitizeHandle(rawHandle) || 'learner'
      const displayName = user.fullName || user.firstName || user.username || handle
      syncClerkUser({
        uid: user.id,
        handle,
        displayName,
        firstName: user.firstName || undefined,
        email,
        avatarUrl: user.imageUrl || undefined,
        provider: 'clerk',
        createdAt: user.createdAt ? user.createdAt.toISOString() : new Date().toISOString(),
      })
      if (signedInUserIdRef.current !== user.id) {
        signedInUserIdRef.current = user.id
        logInfo('auth', 'auth.sign_in', `Signed in as ${displayName}.`, {
          uid: user.id,
        })
      }
      return
    }

    signedInUserIdRef.current = null
    // Clerk has let go of the person who signed out, so signing in again counts from here.
    signingOutUserId = null
    forgetLibraryConfirmation()

    if (explicitSignOutRef.current) {
      syncClerkUser(null)
      return
    }

    const cachedAccount = getSiteAccount()
    if (cachedAccount?.provider === 'clerk') {
      const waitMs = hasPendingClerkHandshake() ? 1800 : 500
      signOutTimerRef.current = window.setTimeout(() => {
        if (!clerk.user) {
          logInfo('auth', 'auth.sign_out', 'Session confirmed signed out.')
          syncClerkUser(null)
        }
      }, waitMs)
      return () => window.clearTimeout(signOutTimerRef.current)
    }

    syncClerkUser(null)
    return () => window.clearTimeout(signOutTimerRef.current)
  }, [user, isLoaded, isSignedIn, clerk])

  // 2. The first save with the account, and every one after it for as long as this person is signed in.
  const uid = isLoaded ? user?.id : undefined
  useEffect(() => {
    const user = userRef.current
    if (!uid || !user) return
    // Already claimed when the session started (above); claimed here too in case that has not run.
    claimDevice(uid)

    // The age answer lives on the account; this device learns it at sign in.
    const age = (user.unsafeMetadata as Record<string, unknown> | undefined)?.[AGE_METADATA_KEY]
    if (isAgeAnswer(age) && readAgeAnswer(uid) !== age) rememberAgeAnswer(uid, age, 'account')

    if (startupUidRef.current !== uid) {
      const local = countLocalProgress()
      if (local.courses > 0 || local.lessons > 0) {
        logInfo('sync', 'sync.local_joined', 'Progress saved on this device joined the account.', {
          courses: local.courses,
          lessons: local.lessons,
        })
        localJoinedPending = true
        window.dispatchEvent(
          new CustomEvent(ACCOUNT_LOCAL_JOINED_EVENT, { detail: { lessons: local.lessons } }),
        )
      }
    }
    startupUidRef.current = uid

    const sync = startAccountSync(uid, () => userRef.current ?? user)
    syncRef.current = sync
    // The Library shows once both have said what is in it.
    confirmLibraryAfter(uid, Promise.all([sync.now(), syncCoursesWithServer()]))

    // Another tab signed in as someone else: what is saved here is theirs now, so this page starts again as them.
    const onOwner = (event: StorageEvent) => {
      if (event.key === DEVICE_OWNER_KEY && event.newValue && event.newValue !== uid) window.location.reload()
    }
    window.addEventListener('storage', onOwner)
    return () => {
      window.removeEventListener('storage', onOwner)
      sync.stop()
      syncRef.current = null
    }
  }, [uid])

  const actions = useMemo<AuthActions>(
    () => ({
      isClerkActive: true,
      isLoaded,
      isSignedIn: Boolean(isSignedIn || user),
      // Signing in and up happen on the welcome (src/site/welcome), the only place for them.
      openAccount: () => {
        if (!(user || clerk.user) || !clerk.loaded) {
          logWarn('auth', 'auth.account_unavailable', 'The account window is not ready yet.', { loaded: clerk.loaded })
          return
        }
        clerk.openUserProfile()
      },
      // Clerk signs out first, and only then does Syntax let go of the account. Letting go first opened the sign-in
      // screen while Clerk still had the person: it took them for someone signing in and loaded the page again, which
      // stopped the sign-out half way, so the next page was signed in (the owner: "signs me back in").
      signOut: async () => {
        const failed = (reason: string) => {
          explicitSignOutRef.current = false
          signingOutUserId = null
          logWarn('auth', 'auth.sign_out_failed', 'Could not sign out, so you are still signed in. Check your connection, then try again.', { reason })
          return false
        }
        if (!clerk.loaded) return failed('sign-in has not loaded')
        explicitSignOutRef.current = true
        signingOutUserId = user?.id ?? clerk.user?.id ?? null
        window.clearTimeout(signOutTimerRef.current)
        // What was done in the last moments goes to the account while there is still a session to send it with.
        if (syncRef.current && holdsUnsentWork()) {
          await Promise.race([syncRef.current.now(), new Promise(done => window.setTimeout(done, LAST_SAVE_MS))])
        }
        try {
          await clerk.signOut({ redirectUrl: resolveBaseRedirectUrl() })
        } catch (err) {
          return failed(err instanceof Error ? err.message : String(err))
        }
        setSessionTokenGetter(null)
        try {
          sessionStorage.setItem(SIGNED_OUT_NOTE_KEY, '1')
        } catch {
          // The welcome says Welcome Back instead.
        }
        syncClerkUser(null)
        logInfo('auth', 'auth.sign_out', 'Signed out of Syntax account.')
        return true
      },
      ...(usingRealAccount()
        ? {
            signInAsDev: () => {
              chooseDevHome()
              window.location.reload()
            },
          }
        : {}),
      syncNow: async () => {
        await syncRef.current?.now()
      },
      deleteAccountData: async () => {
        await syncRef.current?.clear()
        clearAllLocalAccountData()
        logInfo('auth', 'auth.account_data_deleted', 'Cleared account and device data.', {
          scope: user ? 'cloud_and_device' : 'device',
        })
      },
    }),
    [clerk, isLoaded, isSignedIn, user],
  )

  return <AuthActionsContext.Provider value={actions}>{children}</AuthActionsContext.Provider>
}

export interface SyntaxAuthProviderProps {
  children: ReactNode
  publishableKeyOverride?: string
}

export function SyntaxAuthProvider({ children, publishableKeyOverride }: SyntaxAuthProviderProps) {
  if (DevAccount && inDevHome()) {
    setClerkActive(false)
    return (
      <Suspense fallback={null}>
        <DevAccount context={AuthActionsContext}>{children}</DevAccount>
      </Suspense>
    )
  }
  return <ClerkAuthProvider publishableKeyOverride={publishableKeyOverride}>{children}</ClerkAuthProvider>
}

function ClerkAuthProvider({ children, publishableKeyOverride }: SyntaxAuthProviderProps) {
  const publishableKey = getClerkPublishableKey(publishableKeyOverride)
  const clerkEnabled = isClerkConfigured(publishableKeyOverride)
  // The account state reads this to tell "not set up here" from "loading".
  setClerkActive(clerkEnabled)
  const redirectUrl = useMemo(() => resolveBaseRedirectUrl(), [])
  const allowedRedirectOrigins = useMemo(() => resolveAllowedRedirectOrigins(), [])
  // Clerk's UI bundle (sign-in and account modals) loads after the first
  // screen settles instead of during it. See clerkLazyUi.ts.
  const ui = useMemo(
    () => (clerkEnabled ? lazyClerkUi(publishableKey) : undefined),
    [clerkEnabled, publishableKey],
  )

  useEffect(() => {
    if (!clerkEnabled) {
      warnMissingClerkKeyOnce()
    }
  }, [clerkEnabled])

  if (!clerkEnabled) {
    return (
      <AuthActionsContext.Provider value={DEFAULT_AUTH_ACTIONS}>
        {children}
      </AuthActionsContext.Provider>
    )
  }

  return (
    <ClerkProvider
      publishableKey={publishableKey}
      // Without these two, a step Clerk cannot go on from opens its hosted page on another site.
      signInUrl={`${redirectUrl}#/sign-in`}
      signUpUrl={`${redirectUrl}#/sign-up`}
      signInFallbackRedirectUrl={redirectUrl}
      signUpFallbackRedirectUrl={redirectUrl}
      afterSignOutUrl={redirectUrl}
      allowedRedirectOrigins={allowedRedirectOrigins}
      routerPush={clerkRouterPush}
      routerReplace={clerkRouterReplace}
      appearance={clerkAppearance}
      localization={clerkLocalization}
      ui={ui}
    >
      <ClerkAccountBridge>{children}</ClerkAccountBridge>
    </ClerkProvider>
  )
}
