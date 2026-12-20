import { useSyncExternalStore } from 'react'
import {
  getSessionStatus,
  getSiteAccount,
  isClerkActiveHere,
  subscribeAccount,
  type SessionStatus,
  type SiteAccount,
} from '../account'

/*
 * One account state, two values. Signed out, the sign-in screen is all there is; signed in, every page shows what is
 * saved on this device, which the account keeps in sync (core/auth/clerkAuth.tsx merges and pushes it). Signing out
 * keeps this device's progress. A remembered account shows at once on a reload, while Clerk confirms it.
 *
 * `signIn` says whether signing in can start now:
 *   ready           Clerk is configured and loaded.
 *   loading         Clerk is still loading. Sign in is not drawn yet, so it never flashes for someone signed in.
 *   not-configured  This copy of Syntax has no Clerk key (a fork). Sign in shows a plain message.
 *   unavailable     Clerk did not load in time (blocked script, outage). Sign in says so, with Try again.
 *   offline         The browser is offline and Clerk is not loaded.
 */
export type AccountMode = 'signed-out' | 'signed-in'
export type SignInAvailability = 'ready' | 'loading' | 'not-configured' | 'unavailable' | 'offline'

export interface AccountState {
  mode: AccountMode
  account: SiteAccount | null
  /** False only while Clerk is configured and has not answered yet. */
  settled: boolean
  signIn: SignInAvailability
}

let browserOffline = typeof navigator !== 'undefined' ? navigator.onLine === false : false
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // A subscriber never breaks the account state.
    }
  }
}

if (typeof window !== 'undefined') {
  for (const [event, offline] of [['online', false], ['offline', true]] as const) {
    window.addEventListener(event, () => {
      browserOffline = offline
      emit()
    })
  }
}

export function deriveSignIn(status: SessionStatus, offline: boolean, configured = isClerkActiveHere()): SignInAvailability {
  if (!configured) return 'not-configured'
  if (status === 'hydrating') return offline ? 'offline' : 'loading'
  if (status === 'unavailable') return offline ? 'offline' : 'unavailable'
  return 'ready'
}

export function deriveAccountState(input: {
  account: SiteAccount | null
  sessionStatus: SessionStatus
  offline: boolean
  configured?: boolean
}): AccountState {
  const signIn = deriveSignIn(input.sessionStatus, input.offline, input.configured)
  return { mode: input.account ? 'signed-in' : 'signed-out', account: input.account, settled: signIn !== 'loading', signIn }
}

let cachedState: AccountState | null = null
let cachedKey: readonly unknown[] = []

/** The current state; the same object while nothing it depends on changes. */
export function getAccountState(): AccountState {
  const key = [getSiteAccount(), getSessionStatus(), browserOffline, isClerkActiveHere()] as const
  if (cachedState && key.every((value, i) => Object.is(value, cachedKey[i]))) return cachedState
  cachedKey = key
  cachedState = deriveAccountState({ account: key[0], sessionStatus: key[1], offline: key[2], configured: key[3] })
  return cachedState
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  const offAccount = subscribeAccount(listener)
  return () => {
    listeners.delete(listener)
    offAccount()
  }
}

const SERVER_STATE: AccountState = { mode: 'signed-out', account: null, settled: true, signIn: 'not-configured' }

export function useAccountState(): AccountState {
  return useSyncExternalStore(subscribe, getAccountState, () => SERVER_STATE)
}

/** Words for a Sign in that cannot start now: a title and a next step. */
export function signInProblem(signIn: SignInAvailability): { title: string; body: string } | null {
  switch (signIn) {
    case 'not-configured':
      return {
        title: 'Sign In Is Not Available Here',
        body: 'This copy of Syntax cannot sign anyone in right now.',
      }
    case 'unavailable':
      return {
        title: "Sign in isn't loading",
        body: 'Something blocked the sign-in service. Check your connection or content blockers, then try again.',
      }
    case 'offline':
      return {
        title: "You're offline",
        body: 'Connect to the internet to sign in. Your progress is saved on this device meanwhile.',
      }
    default:
      return null
  }
}

export function setAccountOfflineForTest(offline: boolean): void {
  browserOffline = offline
  emit()
}
