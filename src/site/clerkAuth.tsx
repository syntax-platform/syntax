import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { ClerkProvider, useAuth, useClerk, useUser } from '@clerk/react'
import { dark } from '@clerk/themes'
import {
  getClerkPublishableKey,
  getSiteAccount,
  isClerkConfigured,
  sanitizeHandle,
  setSessionStatus,
  syncClerkUser,
} from './account'
import {
  CLOUD_SYNC_DIRTY_EVENT,
  clearAllLocalAccountData,
  clearCloudAccountData,
  collectLocalCloudSnapshot,
  extractRemoteCloudPayload,
  fingerprintCloudPayload,
  mergeCloudIntoLocal,
  pushCloudSnapshotToClerk,
  setCloudSyncState,
} from './clerkSync'
import { HOME_RECENCY_EVENT, LESSON_ACTIVITY_EVENT, SITE_COURSES_EVENT } from './courses'
import { logInfo, logWarn } from './log'

export interface AuthActions {
  isClerkActive: boolean
  isLoaded: boolean
  isSignedIn: boolean
  openSignIn: () => void
  openAccount: () => void
  signOut: () => Promise<void>
  syncNow: () => Promise<void>
  deleteAccountData: () => Promise<void>
}

const DEFAULT_AUTH_ACTIONS: AuthActions = {
  isClerkActive: false,
  isLoaded: true,
  isSignedIn: false,
  openSignIn: () => {},
  openAccount: () => {},
  signOut: async () => {},
  syncNow: async () => {},
  deleteAccountData: async () => {
    clearAllLocalAccountData()
    logInfo('auth', 'auth.account_data_deleted', 'Cleared local data on this device.', {
      scope: 'device',
    })
  },
}

const AuthActionsContext = createContext<AuthActions>(DEFAULT_AUTH_ACTIONS)

const BASE_ALLOWED_REDIRECT_ORIGINS = [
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

function useDocumentDarkMode(): boolean {
  const [isDark, setIsDark] = useState(
    () => typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark',
  )
  useEffect(() => {
    const read = () => setIsDark(document.documentElement.dataset.theme === 'dark')
    const obs = new MutationObserver(read)
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => obs.disconnect()
  }, [])
  return isDark
}

function hasPendingClerkHandshake(): boolean {
  if (typeof window === 'undefined') return false
  const q = window.location.search
  return q.includes('__clerk_') || window.location.hash.includes('__clerk_')
}

function resolveBaseRedirectUrl(): string {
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
  const { isLoaded: authLoaded, isSignedIn } = useAuth()
  const clerk = useClerk()

  const signOutTimerRef = useRef<number>(0)
  const syncTimerRef = useRef<number>(0)
  const explicitSignOutRef = useRef(false)
  const signedInUserIdRef = useRef<string | null>(null)
  const hydratedUserIdRef = useRef<string | null>(null)
  const lastPushedFingerprintRef = useRef<string>('')
  const isLoaded = Boolean(userLoaded && authLoaded)

  // 1. Sync Clerk identity into Syntax account store
  useEffect(() => {
    window.clearTimeout(signOutTimerRef.current)

    if (!isLoaded) {
      setSessionStatus('hydrating')
      return
    }

    if (user) {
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
    hydratedUserIdRef.current = null
    lastPushedFingerprintRef.current = ''
    setCloudSyncState({ status: 'local-only', lastSyncedAt: null, lastError: null })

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

  // 2. Push helper (deduplicated via content fingerprint)
  const runCloudPush = useCallback(
    async (force = false) => {
      if (!user) return
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        logWarn('sync', 'sync.failed', 'Skipped cloud sync while offline.', {
          reason: 'offline',
        })
        return
      }
      const snapshot = collectLocalCloudSnapshot()
      const fp = fingerprintCloudPayload(snapshot)
      if (!force && fp === lastPushedFingerprintRef.current) return

      setCloudSyncState({ status: 'syncing', lastError: null })
      logInfo('sync', 'sync.start', 'Starting cloud sync push.', { force })
      try {
        const result = await pushCloudSnapshotToClerk(user, snapshot)
        if (result.skipped) {
          setCloudSyncState({ status: 'error', lastError: 'Data is too large to sync' })
          return
        }
        lastPushedFingerprintRef.current = fp
        setCloudSyncState({
          status: 'synced',
          lastSyncedAt: snapshot.updatedAt,
          lastError: null,
        })
        logInfo('sync', 'sync.done', 'Cloud sync completed.', {
          bytes: result.bytes,
        })
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err)
        logWarn('sync', 'sync.failed', 'Cloud sync push failed.', { reason })
        setCloudSyncState({ status: 'error', lastError: reason })
      }
    },
    [user],
  )

  // 3. Initial hydration and merge when Clerk user signs in
  useEffect(() => {
    if (!isLoaded || !user) return
    if (hydratedUserIdRef.current === user.id) return
    hydratedUserIdRef.current = user.id

    const remote = extractRemoteCloudPayload(user.unsafeMetadata as Record<string, unknown> | undefined)
    if (remote) {
      logInfo('sync', 'sync.start', 'Merging cloud data into this device.', { direction: 'pull' })
      const merged = mergeCloudIntoLocal(remote)
      const remoteFp = fingerprintCloudPayload(remote)
      const mergedFp = fingerprintCloudPayload(merged)
      setCloudSyncState({
        status: 'synced',
        lastSyncedAt: remote.updatedAt,
        lastError: null,
      })
      logInfo('sync', 'sync.done', 'Merged cloud data into this device.', { direction: 'pull' })
      if (mergedFp !== remoteFp) {
        void runCloudPush(true)
      } else {
        lastPushedFingerprintRef.current = remoteFp
      }
    } else {
      void runCloudPush(true)
    }
  }, [isLoaded, user, runCloudPush])

  // 4. Debounced live auto-sync whenever progress, preferences, or theme change
  useEffect(() => {
    if (!user) return
    const scheduleSync = () => {
      window.clearTimeout(syncTimerRef.current)
      syncTimerRef.current = window.setTimeout(() => {
        void runCloudPush(false)
      }, 2200)
    }

    const events = [
      CLOUD_SYNC_DIRTY_EVENT,
      SITE_COURSES_EVENT,
      LESSON_ACTIVITY_EVENT,
      HOME_RECENCY_EVENT,
    ]
    for (const ev of events) window.addEventListener(ev, scheduleSync)

    return () => {
      window.clearTimeout(syncTimerRef.current)
      for (const ev of events) window.removeEventListener(ev, scheduleSync)
    }
  }, [user, runCloudPush])

  const actions = useMemo<AuthActions>(
    () => ({
      isClerkActive: true,
      isLoaded,
      isSignedIn: Boolean(isSignedIn || user),
      openSignIn: () => {
        if (!clerk.loaded) return
        const redirectUrl = resolveBaseRedirectUrl()
        clerk.openSignIn({
          fallbackRedirectUrl: redirectUrl,
          signUpFallbackRedirectUrl: redirectUrl,
        })
      },
      openAccount: () => {
        if (!clerk.loaded) return
        if (user || clerk.user) {
          clerk.openUserProfile()
        } else {
          const redirectUrl = resolveBaseRedirectUrl()
          clerk.openSignIn({
            fallbackRedirectUrl: redirectUrl,
            signUpFallbackRedirectUrl: redirectUrl,
          })
        }
      },
      signOut: async () => {
        explicitSignOutRef.current = true
        window.clearTimeout(signOutTimerRef.current)
        window.clearTimeout(syncTimerRef.current)
        logInfo('auth', 'auth.sign_out', 'Signed out of Syntax account.')
        syncClerkUser(null)
        try {
          if (clerk.loaded) {
            await clerk.signOut({ redirectUrl: resolveBaseRedirectUrl() })
          }
        } catch (err) {
          logWarn('auth', 'auth.sign_out_warning', 'Clerk sign-out finished with a warning.', {
            reason: err instanceof Error ? err.message : String(err),
          })
        }
      },
      syncNow: async () => {
        await runCloudPush(true)
      },
      deleteAccountData: async () => {
        window.clearTimeout(syncTimerRef.current)
        if (user) {
          logInfo('sync', 'sync.start', 'Clearing saved account data from cloud.', {
            action: 'delete_account_data',
          })
          try {
            await clearCloudAccountData(user)
            lastPushedFingerprintRef.current = ''
            setCloudSyncState({ status: 'idle', lastSyncedAt: null, lastError: null })
            logInfo('sync', 'sync.done', 'Cleared saved account data from cloud.', {
              action: 'delete_account_data',
            })
          } catch (err) {
            const reason = err instanceof Error ? err.message : String(err)
            logWarn('sync', 'sync.failed', 'Could not clear cloud account data.', { reason })
            setCloudSyncState({ status: 'error', lastError: reason })
            throw err
          }
        }
        clearAllLocalAccountData()
        logInfo('auth', 'auth.account_data_deleted', 'Cleared account and device data.', {
          scope: user ? 'cloud_and_device' : 'device',
        })
      },
    }),
    [clerk, isLoaded, isSignedIn, user, runCloudPush],
  )

  return <AuthActionsContext.Provider value={actions}>{children}</AuthActionsContext.Provider>
}

export interface SyntaxAuthProviderProps {
  children: ReactNode
  publishableKeyOverride?: string
}

export function SyntaxAuthProvider({ children, publishableKeyOverride }: SyntaxAuthProviderProps) {
  const isDark = useDocumentDarkMode()
  const publishableKey = getClerkPublishableKey(publishableKeyOverride)
  const clerkEnabled = isClerkConfigured(publishableKeyOverride)
  const redirectUrl = useMemo(() => resolveBaseRedirectUrl(), [])
  const allowedRedirectOrigins = useMemo(() => resolveAllowedRedirectOrigins(), [])

  useEffect(() => {
    if (!clerkEnabled) {
      warnMissingClerkKeyOnce()
    }
  }, [clerkEnabled])

  const clerkAppearance = useMemo(
    () => ({
      theme: isDark ? dark : undefined,
      variables: {
        colorPrimary: '#456dff',
        colorPrimaryForeground: '#ffffff',
        colorBackground: isDark ? '#181818' : '#ffffff',
        colorInput: isDark ? '#222222' : '#f7f7f7',
        colorForeground: isDark ? '#ffffff' : '#141414',
        colorNeutral: isDark ? '#e5e5e5' : '#141414',
        borderRadius: '12px',
        fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
      },
      elements: {
        modalBackdrop: {
          backgroundColor: 'rgba(0, 0, 0, 0.56)',
          backdropFilter: 'blur(8px)',
        },
        cardBox: {
          boxShadow: isDark
            ? '0 24px 64px rgba(0, 0, 0, 0.72)'
            : '0 20px 54px rgba(0, 0, 0, 0.16)',
          border: isDark ? '1px solid rgba(255, 255, 255, 0.12)' : '1px solid rgba(0, 0, 0, 0.1)',
          borderRadius: '20px',
        },
        formButtonPrimary: {
          backgroundColor: '#456dff',
          color: '#ffffff',
          borderRadius: '11px',
          fontWeight: 700,
        },
        socialButtonsBlockButton: {
          borderRadius: '11px',
          border: isDark ? '1px solid rgba(255, 255, 255, 0.14)' : '1px solid rgba(0, 0, 0, 0.12)',
        },
        footer: {
          background: isDark ? '#151515' : '#fafafa',
        },
        footerActionLink: {
          color: isDark ? '#7491ff' : '#456dff',
        },
        badge: {
          borderRadius: '999px',
        },
      },
    }),
    [isDark],
  )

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
      signInFallbackRedirectUrl={redirectUrl}
      signUpFallbackRedirectUrl={redirectUrl}
      afterSignOutUrl={redirectUrl}
      allowedRedirectOrigins={allowedRedirectOrigins}
      appearance={clerkAppearance}
    >
      <ClerkAccountBridge>{children}</ClerkAccountBridge>
    </ClerkProvider>
  )
}
