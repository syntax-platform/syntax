import { useSyncExternalStore } from 'react'
import { logInfo, logWarn } from '../log'

/**
 * The Sign In window's state, and the one place that lends it the address bar.
 *
 * Clerk's sign-in screens, mounted in our window, keep their step in the URL
 * hash ("#/factor-one", "#/create/verify-email-address"). Syntax routes by the
 * hash too, so while the window is open:
 *   - the site's router is frozen on the page it showed (the page behind the
 *     window never changes, see `useFrozenSiteRoute`);
 *   - the window starts its own history entries at "#/", tagged with our state,
 *     so Back walks Clerk's steps and, past the first, closes the window;
 *   - on close, history goes back to the entry the window opened from, and the
 *     router thaws only once that entry is current again (no frame of a wrong page).
 * A reload in the middle of a sign-in lands on a tagged entry: `recoverSignInHistory`
 * puts the page address back.
 */

export type SignInTab = 'sign-in' | 'sign-up'

export interface SignInWindowState {
  open: boolean
  tab: SignInTab
  /** Where the window was opened from, for the logs. */
  source: string
  /** The site route shown behind the window; null when the router is live. */
  frozenRoute: string | null
}

interface HistoryTag {
  sxSignIn: { from: string; n: number }
}

const CLOSED: SignInWindowState = { open: false, tab: 'sign-in', source: '', frozenRoute: null }

let state: SignInWindowState = CLOSED
const listeners = new Set<() => void>()

// History bookkeeping for the open window.
let fromHash = ''
let entryCount = 0
let historyHeld = false
/** The window opened on an address Clerk sent the person back to: nothing of ours to go back over. */
let resumed = false
let thawTimer = 0

/** Clerk's steps that a page load can land on: OAuth returns and email links. */
const RETURN_ROUTE_RE = /^\/(?:create\/)?(?:sso-callback|verify)(?:[/?]|$)/
const TAB_KEY = 'syntax.sign-in.tab.v1'

/** How long to wait for history to come back before restoring the address by hand. */
const THAW_FALLBACK_MS = 400

function emit(): void {
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // A subscriber never breaks the window.
    }
  }
}

function setState(next: Partial<SignInWindowState>): void {
  state = { ...state, ...next }
  emit()
}

function readTag(value: unknown): HistoryTag['sxSignIn'] | null {
  if (!value || typeof value !== 'object') return null
  const tag = (value as Partial<HistoryTag>).sxSignIn
  if (!tag || typeof tag.from !== 'string' || typeof tag.n !== 'number') return null
  return tag
}

function cleanRoute(hash: string): string {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  return raw || '/'
}

function addressWithHash(hash: string): string {
  return `${window.location.pathname}${window.location.search}${hash}`
}

/** The page's own entry, tagged while the window holds the address so Back to it is told apart. */
const PAGE_ENTRY = -1
let pageEntryState: unknown = null

/** A new entry from one of Clerk's steps: tag it so Back can count it. */
function tagNewStep(): void {
  entryCount += 1
  try {
    window.history.replaceState({ sxSignIn: { from: fromHash, n: entryCount } }, '', window.location.href)
  } catch {
    // History may refuse in a sandboxed frame; the window still works.
  }
}

function onHashChange(): void {
  if (!historyHeld) return
  const tag = readTag(window.history.state)
  if (tag) {
    if (tag.n >= 0) entryCount = tag.n
    return
  }
  tagNewStep()
}

/**
 * Browsers fire popstate for a step of Clerk's too (a fragment navigation), so
 * an entry without our tag is a new step; the page's own entry carries
 * PAGE_ENTRY, and reaching it means Back went past the window's first entry.
 */
function onPopState(event: PopStateEvent): void {
  const tag = readTag(event.state)
  if (!historyHeld) {
    // Forward into a finished sign-in's entries: step back out of them.
    if (tag && tag.n >= 0 && !state.open) window.history.go(-(tag.n + 1))
    return
  }
  if (!tag) {
    tagNewStep()
    return
  }
  if (tag.n >= 0) {
    entryCount = tag.n
    return
  }
  releaseHistory('back')
  if (state.open) {
    logInfo('auth', 'auth.sign_in_window_closed', 'Closed the Sign In window.', { reason: 'back' })
    setState({ open: false })
  }
}

let listening = false
function listen(): void {
  if (listening || typeof window === 'undefined') return
  listening = true
  window.addEventListener('hashchange', onHashChange)
  window.addEventListener('popstate', onPopState)
}

function holdHistory(): void {
  if (typeof window === 'undefined' || historyHeld) return
  listen()
  fromHash = window.location.hash
  entryCount = 0
  pageEntryState = window.history.state
  try {
    window.history.replaceState({ sxSignIn: { from: fromHash, n: PAGE_ENTRY } }, '', window.location.href)
    window.history.pushState({ sxSignIn: { from: fromHash, n: 0 } }, '', addressWithHash('#/'))
    historyHeld = true
  } catch (err) {
    logWarn('auth', 'auth.sign_in_history_failed', 'Could not open a history entry for sign-in.', {
      reason: err instanceof Error ? err.message : String(err),
    })
  }
}

/** The window's entries are gone and the page's own entry is current: thaw the router. */
function releaseHistory(reason: string): void {
  window.clearTimeout(thawTimer)
  historyHeld = false
  resumed = false
  // Back on the page's own entry: take our tag off it.
  if (readTag(window.history.state)?.n === PAGE_ENTRY) {
    try {
      window.history.replaceState(pageEntryState, '', window.location.href)
    } catch {
      // A leftover tag is ignored by every handler here.
    }
  }
  pageEntryState = null
  entryCount = 0
  if (state.frozenRoute !== null) setState({ frozenRoute: null })
  logInfo('auth', 'auth.sign_in_history_released', 'The page address is back.', { reason })
}

export function openSignInWindow(tab: SignInTab, source: string): void {
  if (state.open) {
    if (state.tab !== tab) setState({ tab })
    return
  }
  const frozenRoute = typeof window === 'undefined' ? '/' : cleanRoute(window.location.hash)
  logInfo('auth', 'auth.sign_in_window_opened', 'Opened the Sign In window.', { tab, source })
  window.clearTimeout(thawTimer)
  rememberTab(tab)
  setState({ open: true, tab, source, frozenRoute })
  holdHistory()
}

function rememberTab(tab: SignInTab): void {
  try {
    sessionStorage.setItem(TAB_KEY, tab)
  } catch {
    // Without storage a return from another site opens on Sign In.
  }
}

function rememberedTab(): SignInTab {
  try {
    return sessionStorage.getItem(TAB_KEY) === 'sign-up' ? 'sign-up' : 'sign-in'
  } catch {
    return 'sign-in'
  }
}

export function setSignInWindowTab(tab: SignInTab): void {
  if (!state.open || state.tab === tab) return
  logInfo('auth', 'auth.sign_in_tab', tab === 'sign-up' ? 'Switched to Sign Up.' : 'Switched to Sign In.', { tab })
  // The other form starts at its first step.
  if (historyHeld) {
    try {
      window.history.replaceState({ sxSignIn: { from: fromHash, n: entryCount } }, '', addressWithHash('#/'))
    } catch {
      // Keep going: Clerk starts from whatever step the address names.
    }
  }
  rememberTab(tab)
  setState({ tab })
}

/** Starts closing: the window plays its closing and then calls `finishSignInWindowClose`. */
export function closeSignInWindow(reason: string): void {
  if (!state.open) return
  logInfo('auth', 'auth.sign_in_window_closed', 'Closed the Sign In window.', { reason })
  setState({ open: false })
}

/**
 * The window is gone from the screen: hand the address back. History goes back
 * over every entry the window made; the router thaws on the popstate that
 * lands on the page's own entry, or after a short wait if none comes.
 */
export function finishSignInWindowClose(): void {
  if (typeof window === 'undefined') return
  if (!historyHeld) {
    if (state.frozenRoute !== null) setState({ frozenRoute: null })
    return
  }
  if (resumed) {
    // Back from here would leave the site: put Home's address on this entry.
    try {
      window.history.replaceState(null, '', addressWithHash(fromHash))
    } catch {
      // The router thaws on the address it has.
    }
    releaseHistory('resumed')
    return
  }
  const steps = entryCount + 1
  window.clearTimeout(thawTimer)
  thawTimer = window.setTimeout(() => {
    if (!historyHeld) return
    try {
      window.history.replaceState(null, '', addressWithHash(fromHash))
    } catch {
      // Nothing more to do: the router thaws on the address it has.
    }
    releaseHistory('fallback')
  }, THAW_FALLBACK_MS)
  window.history.go(-steps)
}

/**
 * At start: a page load on one of Clerk's return addresses (OAuth, an email
 * link) reopens the window there so Clerk can finish; a reload in the middle
 * of a sign-in puts the page address back.
 */
export function recoverSignInHistory(): void {
  if (typeof window === 'undefined') return
  listen()
  if (state.open) return
  const route = cleanRoute(window.location.hash)
  if (RETURN_ROUTE_RE.test(route)) {
    const tab = rememberedTab()
    fromHash = '#/'
    entryCount = 0
    historyHeld = true
    resumed = true
    try {
      window.history.replaceState({ sxSignIn: { from: fromHash, n: 0 } }, '', window.location.href)
    } catch {
      // Clerk reads the address either way.
    }
    logInfo('auth', 'auth.sign_in_resumed', 'Back from the account service: finishing sign-in.', {
      tab,
      step: route.replace(/[?].*$/, ''),
    })
    setState({ open: true, tab, source: 'return', frozenRoute: '/' })
    return
  }
  const tag = readTag(window.history.state)
  if (!tag) return
  if (tag.n === PAGE_ENTRY) {
    window.history.replaceState(null, '', window.location.href)
    return
  }
  try {
    window.history.replaceState(null, '', addressWithHash(tag.from))
    logInfo('auth', 'auth.sign_in_history_recovered', 'Restored the page address after a reload during sign-in.')
  } catch {
    // Leave the address as it is.
  }
}

export function getSignInWindowState(): SignInWindowState {
  return state
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSignInWindow(): SignInWindowState {
  return useSyncExternalStore(subscribe, getSignInWindowState, getSignInWindowState)
}

function getFrozenRoute(): string | null {
  return state.frozenRoute
}

/** The route the site shows behind the window, or null when the router follows the address. */
export function useFrozenSiteRoute(): string | null {
  return useSyncExternalStore(subscribe, getFrozenRoute, getFrozenRoute)
}

export function resetSignInWindowForTest(): void {
  if (typeof window !== 'undefined') window.clearTimeout(thawTimer)
  state = CLOSED
  fromHash = ''
  entryCount = 0
  historyHeld = false
  resumed = false
  emit()
}
