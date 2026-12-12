import { useSyncExternalStore } from 'react'

export interface SiteAccount {
  uid?: string
  handle?: string
  displayName: string
  firstName?: string
  email?: string
  avatarUrl?: string
  provider?: 'clerk'
  createdAt?: string
}

/**
 * hydrating: Clerk is configured and has not answered yet. unavailable: Clerk
 * did not load in time (blocked script, outage); see account/accountState.ts.
 */
export type SessionStatus = 'hydrating' | 'ready' | 'signed-out' | 'unavailable'

const ACCOUNT_STORAGE_KEY = 'syntax.account.v3'

interface AccountSnapshot {
  account: SiteAccount | null
  sessionStatus: SessionStatus
}

export function getClerkPublishableKey(override?: string): string {
  const raw = override !== undefined ? override : (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ?? '')
  return raw.trim()
}

export function isClerkConfigured(keyOverride?: string): boolean {
  return getClerkPublishableKey(keyOverride).startsWith('pk_')
}

// Whether the running auth provider has a Clerk key (it may be given one
// that is not in the build's env). null until the provider says.
let clerkActive: boolean | null = null

/** Called by SyntaxAuthProvider with whether it runs Clerk. */
export function setClerkActive(active: boolean): void {
  if (clerkActive === active) return
  clerkActive = active
  emit()
}

/** Whether sign-in has an account service behind it on this page. */
export function isClerkActiveHere(): boolean {
  return clerkActive ?? isClerkConfigured()
}

export function sanitizeHandle(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '')
    .slice(0, 28)
}

function readCachedAccount(): SiteAccount | null {
  if (!isClerkConfigured()) return null
  try {
    const raw = localStorage.getItem(ACCOUNT_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return null
    const obj = parsed as Record<string, unknown>
    // Support both legacy zustand persist shape ({ state: { account } }) and flat shape.
    const candidate =
      obj.state && typeof obj.state === 'object'
        ? ((obj.state as Record<string, unknown>).account as Record<string, unknown> | null)
        : obj
    if (!candidate || typeof candidate !== 'object') return null
    if (typeof candidate.displayName !== 'string' || !candidate.displayName.trim()) return null
    if (candidate.provider !== 'clerk') return null
    return {
      uid: typeof candidate.uid === 'string' ? candidate.uid : undefined,
      handle: typeof candidate.handle === 'string' ? candidate.handle : undefined,
      displayName: candidate.displayName.trim(),
      firstName: typeof candidate.firstName === 'string' ? candidate.firstName : undefined,
      email: typeof candidate.email === 'string' ? candidate.email : undefined,
      avatarUrl: typeof candidate.avatarUrl === 'string' ? candidate.avatarUrl : undefined,
      provider: 'clerk',
      createdAt: typeof candidate.createdAt === 'string' ? candidate.createdAt : undefined,
    }
  } catch {
    return null
  }
}

function writeCachedAccount(account: SiteAccount | null): void {
  try {
    if (!account) {
      localStorage.removeItem(ACCOUNT_STORAGE_KEY)
    } else {
      localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(account))
    }
  } catch {
    // Ignore storage errors.
  }
}

let state: AccountSnapshot = {
  account: readCachedAccount(),
  sessionStatus: isClerkConfigured() ? 'hydrating' : 'signed-out',
}

const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // Never let a subscriber break account updates.
    }
  }
}

function setState(next: Partial<AccountSnapshot>): void {
  state = { ...state, ...next }
  emit()
}

export function subscribeAccount(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getSiteAccount(): SiteAccount | null {
  return state.account
}

export function getSessionStatus(): SessionStatus {
  return state.sessionStatus
}

export function syncClerkUser(user: SiteAccount | null): void {
  if (user) {
    writeCachedAccount(user)
    setState({ account: user, sessionStatus: 'ready' })
    return
  }
  writeCachedAccount(null)
  setState({ account: null, sessionStatus: 'signed-out' })
}

export function setSessionStatus(status: SessionStatus): void {
  if (state.sessionStatus === status) return
  setState({ sessionStatus: status })
}

export function useAccount(): SiteAccount | null {
  return useSyncExternalStore(subscribeAccount, () => state.account, () => null)
}

export function useSessionStatus(): SessionStatus {
  return useSyncExternalStore(subscribeAccount, () => state.sessionStatus, () => 'signed-out')
}

export function resetAccountStoreForTest(): void {
  clerkActive = null
  writeCachedAccount(null)
  state = { account: null, sessionStatus: 'signed-out' }
  emit()
}
