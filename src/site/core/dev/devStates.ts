import type { SyntaxChannel } from '../channel'
import { logInfo } from '../log'
import { clearAllLocalAccountData } from '../sync/clerkSync'
import { markWelcomeDone } from '../../welcome/welcomeDone'
import { WELCOME_TAB_STORAGE_KEY } from '../../welcome/welcomeTab'

/**
 * The screens a builder cannot reach by using Syntax normally: signed out, each welcome screen again, and an account
 * with nothing in it yet. Every other screen is one press away with real courses, so it needs no state of its own.
 */
export const DEV_STATES = [
  { id: 'sign-in', label: 'Sign In', needs: 'nothing' },
  { id: 'sign-up', label: 'Create Account', needs: 'nothing' },
  { id: 'welcome', label: 'Welcome', needs: 'account' },
  { id: 'starters', label: 'Pick a Few Lessons', needs: 'account' },
  { id: 'all-set', label: "You're All Set", needs: 'account' },
  { id: 'new-account', label: 'New Account', needs: 'test-account' },
] as const

export type DevStateId = (typeof DEV_STATES)[number]['id']

/** On Dev builds, PR previews and local dev only; never on Stable or Beta. */
export function isDevStatesEnabled(channel: SyntaxChannel): boolean {
  return channel === 'dev' || channel === 'local'
}

let loadPage = (): void => window.location.reload()

/** Tests replace the page load, which jsdom cannot do. */
export function setDevStateReloadForTest(next: (() => void) | null): void {
  loadPage = next ?? (() => window.location.reload())
}

function go(route: string): void {
  // Also drops a query outside the hash, or a welcome step in it would follow into the next state.
  window.history.replaceState(window.history.state, '', `${window.location.pathname}#${route}`)
  // A fresh page, so no sheet or half-finished welcome from the old state is left over.
  loadPage()
}

export async function openDevState(id: DevStateId, signOut: () => Promise<boolean>): Promise<void> {
  logInfo('dev', 'dev.state_opened', `Opening the ${id} state.`, { id })
  if (id === 'sign-in' || id === 'sign-up') {
    sessionStorage.setItem(WELCOME_TAB_STORAGE_KEY, id)
    if (!(await signOut())) return
    return go('/')
  }
  if (id === 'new-account') {
    clearAllLocalAccountData()
    markWelcomeDone()
    return go('/')
  }
  go(`/welcome?step=${id}`)
}
