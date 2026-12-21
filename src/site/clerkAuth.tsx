import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react'
import {
  getClerkPublishableKey,
  isClerkConfigured,
  syncClerkUser,
} from './account'
import { clearAllLocalAccountData } from './clerkSync'
import { logError, logInfo, logWarn } from './log'
import type { ClerkRuntimeProps } from './clerkRuntime'

export type PendingClerkAction = 'openSignIn' | 'openAccount' | 'signOut' | 'syncNow'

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

function hasPendingClerkHandshake(): boolean {
  if (typeof window === 'undefined') return false
  const q = window.location.search
  return q.includes('__clerk_') || window.location.hash.includes('__clerk_')
}

export function useAuthActions(): AuthActions {
  return useContext(AuthActionsContext)
}

export interface SyntaxAuthProviderProps {
  children: ReactNode
  publishableKeyOverride?: string
}

export function SyntaxAuthProvider({ children, publishableKeyOverride }: SyntaxAuthProviderProps) {
  const publishableKey = getClerkPublishableKey(publishableKeyOverride)
  const clerkEnabled = isClerkConfigured(publishableKeyOverride)

  const [RuntimeComponent, setRuntimeComponent] = useState<ComponentType<ClerkRuntimeProps> | null>(
    null,
  )
  const [clerkActions, setClerkActions] = useState<AuthActions | null>(null)
  const pendingActionRef = useRef<PendingClerkAction | null>(null)
  const loadStartedRef = useRef(false)

  useEffect(() => {
    if (!clerkEnabled) {
      warnMissingClerkKeyOnce()
    }
  }, [clerkEnabled])

  const loadClerkRuntime = useCallback(() => {
    if (!clerkEnabled || loadStartedRef.current) return
    loadStartedRef.current = true
    void import('./clerkRuntime')
      .then(mod => {
        setRuntimeComponent(() => mod.ClerkRuntime)
      })
      .catch(err => {
        loadStartedRef.current = false
        logError('auth', 'auth.clerk_load_failed', 'Could not load Clerk authentication.', {
          reason: err instanceof Error ? err.message : String(err),
        })
      })
  }, [clerkEnabled])

  useEffect(() => {
    if (!clerkEnabled) return
    if (hasPendingClerkHandshake()) {
      loadClerkRuntime()
      return
    }
    if (typeof window === 'undefined') return
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(
        () => {
          loadClerkRuntime()
        },
        { timeout: 2000 },
      )
      return () => window.cancelIdleCallback(id)
    }
    const id = window.setTimeout(() => {
      loadClerkRuntime()
    }, 50)
    return () => window.clearTimeout(id)
  }, [clerkEnabled, loadClerkRuntime])

  const pendingAuthActions = useMemo<AuthActions>(
    () => ({
      isClerkActive: true,
      isLoaded: false,
      isSignedIn: false,
      openSignIn: () => {
        pendingActionRef.current = 'openSignIn'
        loadClerkRuntime()
      },
      openAccount: () => {
        pendingActionRef.current = 'openAccount'
        loadClerkRuntime()
      },
      signOut: async () => {
        syncClerkUser(null)
        logInfo('auth', 'auth.sign_out', 'Signed out of Syntax account.')
        pendingActionRef.current = 'signOut'
        loadClerkRuntime()
      },
      syncNow: async () => {
        pendingActionRef.current = 'syncNow'
        loadClerkRuntime()
      },
      deleteAccountData: async () => {
        clearAllLocalAccountData()
        logInfo('auth', 'auth.account_data_deleted', 'Cleared local data on this device.', {
          scope: 'device',
        })
      },
    }),
    [loadClerkRuntime],
  )

  const effectiveActions = !clerkEnabled
    ? DEFAULT_AUTH_ACTIONS
    : (clerkActions ?? pendingAuthActions)

  return (
    <AuthActionsContext.Provider value={effectiveActions}>
      {clerkEnabled && RuntimeComponent && (
        <RuntimeComponent
          publishableKey={publishableKey}
          onActionsChange={setClerkActions}
          pendingActionRef={pendingActionRef}
        />
      )}
      {children}
    </AuthActionsContext.Provider>
  )
}
