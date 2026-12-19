import { useSyncExternalStore } from 'react'
import {
  getSessionStatus,
  getSiteAccount,
  isClerkActiveHere,
  subscribeAccount,
  type SessionStatus,
  type SiteAccount,
} from '../account'
import { getChannel, type SyntaxChannel } from '../core/channel'
import { HOME_RECENCY_EVENT, LESSON_ACTIVITY_EVENT } from '../courses/activityStore'
import { SITE_COURSES_EVENT } from '../courses/deviceStore'
import { logInfo, logWarn } from '../core/log'

/*
 * ONE ACCOUNT STATE, THREE VALUES (owner, 2026-12-08 ~21:40, items 1, 2 and 8).
 *
 *   signed-out  The default. Pages show only what is saved on this device
 *               (empty for a new visitor). Never the sample courses.
 *   signed-in   A Clerk account. Pages show this device's data, which the
 *               account keeps in sync (clerkAuth.tsx merges and pushes it).
 *   demo        Dev channel only. A made-up learner with the sample courses
 *               and their activity. Nothing done in the demo is kept.
 *
 * Every page asks this module (useAccountState) which state it is in, and the
 * course data layer (courses/index.ts areSamplesEnabled) turns the samples on
 * only in demo.
 *
 * Alongside the mode, `signIn` says whether signing in can start now:
 *   ready           Clerk is configured and loaded.
 *   loading         Clerk is configured and still loading (the first moments
 *                   after a page load). Sign in is not drawn yet, so it never
 *                   flashes for someone who turns out to be signed in.
 *   not-configured  This copy of Syntax has no Clerk key (a local build, a
 *                   fork). Sign in shows a plain message; demo still works on
 *                   Dev.
 *   unavailable     Clerk did not finish loading in time (script blocked by
 *                   an extension or a firewall, Clerk down). Sign in shows
 *                   "Sign in isn't loading" with Try again.
 *   offline         The browser is offline and Clerk is not loaded. Sign in
 *                   says to connect first.
 *
 * TRANSITIONS
 *
 *   sign in           signed-out -> signed-in. Clerk's modal finishes; the
 *                     bridge merges the cloud copy into this device and
 *                     pushes the result. Local progress is KEPT and joins the
 *                     account; the site says so with a notice ("Your progress
 *                     on this device is now in your account").
 *   sign out          signed-in -> signed-out. The cached account is removed.
 *                     The device's saved progress is KEPT (it was this
 *                     device's before and after), so Home and Library look
 *                     the same, now without account sync. Notice: "Signed
 *                     out. Your progress stays on this device."
 *   start demo        signed-out -> demo (Dev only, from the Sign in dialog or
 *                     the old link ?homePreview=forty-samples). The device's
 *                     saved progress (DEMO_DEVICE_KEYS) is copied aside into
 *                     DEMO_BACKUP_KEY, then cleared, so the demo starts from
 *                     the samples alone. If the copy cannot be written the
 *                     demo does not start and nothing is touched.
 *   leave demo        demo -> signed-out. Every key in DEMO_DEVICE_KEYS is put
 *                     back exactly as it was (removed if it was absent), then
 *                     the copy is deleted. A broken copy leaves the device
 *                     empty and says so (log `account.demo_restore_failed`).
 *   demo, then real   demo -> signed-out -> signed-in. Opening Clerk's sign in
 *   sign in           from the demo leaves the demo first, so the samples
 *                     never reach the account. If a Clerk user appears while
 *                     the demo flag is still set (another tab), the bridge
 *                     leaves the demo before it merges anything.
 *   Clerk not         Stays signed-out; signIn is not-configured. One warn
 *   configured        line (`auth.clerk_unconfigured`).
 *   Clerk fails       signIn becomes unavailable after CLERK_LOAD_TIMEOUT_MS
 *   to load           (log `auth.clerk_load_failed`). A cached account stays
 *                     shown as signed-in (its data is on this device), with
 *                     sync paused; a person never seen signed in stays
 *                     signed-out.
 *   offline           Mode does not change. signIn is offline while Clerk is
 *                     not loaded; sync waits (clerkAuth skips pushes).
 *   reload            signed-out: same. signed-in: the cached account shows
 *                     at once while Clerk confirms. demo: the flag and the
 *                     copy are in localStorage, so the demo continues; on a
 *                     channel that is not Dev the demo is left at start-up.
 *
 * WHAT EACH PAGE SHOWS
 *
 *   Home      signed-out: greeting, lead or the empty state, lanes. No days
 *             tile, no Your progress. signed-in and demo: also the days tile
 *             and Your progress.
 *   Profile   signed-out: its own page (ProfileSignedOut): a smaller orbit
 *             with grey planets, Sign in at the top middle, what is on this
 *             device. signed-in and demo: the full Profile.
 *   Bar       signed-out and settled: Sign in in the centre. signed-in: the
 *             centre is empty. demo: the profile button and menu say Demo,
 *             with Leave the demo.
 */

export type AccountMode = 'signed-out' | 'signed-in' | 'demo'
export type SignInAvailability = 'ready' | 'loading' | 'not-configured' | 'unavailable' | 'offline'

/** The demo flag and the copy of the device's own saved progress. */
export const DEMO_FLAG_KEY = 'syntax.demo.active.v1'
/** Set when the person leaves the demo themselves, so Dev stops opening in it. */
export const DEMO_LEFT_KEY = 'syntax.demo.left.v1'
export const DEMO_BACKUP_KEY = 'syntax.demo.device-backup.v1'
export const DEMO_CHANGED_EVENT = 'syntax:demo-changed'

/**
 * The device's saved progress: what the demo copies aside on start and puts
 * back on leave. Preferences (color mode, sound, Sema) are the person's own
 * and carry through the demo unchanged.
 */
export const DEMO_DEVICE_KEYS = [
  'syntax.lesson.loop.v1',
  'syntax.site.library-left.v1',
  'syntax.create.drafts.v1',
  'syntax.site.extensions.v1',
  'syntax.site.progress.v1',
  'syntax.lesson.loop.v1',
  'syntax.lesson-activity.v1',
  'syntax.home.recency.v1',
  'syntax.library.order.v1',
  'syntax.library.last-count.v1',
  'syntax.search.recent.v1',
  'syntax.profile.v1',
  'syntax.site.had-course.v1',
] as const

/** The demo's made-up learner. */
export const DEMO_ACCOUNT: SiteAccount = {
  uid: 'demo',
  handle: 'demo',
  displayName: 'Ada',
  firstName: 'Ada',
}

export interface AccountState {
  mode: AccountMode
  /** The person shown: the Clerk account, the demo learner, or null. */
  account: SiteAccount | null
  /** False only while Clerk is configured and has not answered yet. */
  settled: boolean
  signIn: SignInAvailability
  /** Whether this build offers the demo (Dev channel). */
  demoAvailable: boolean
}

export type DemoResult = { ok: true } | { ok: false; reason: 'not-dev' | 'signed-in' | 'storage' }

let channelOverride: SyntaxChannel | null = null
let demoActive = readDemoFlag()
let browserOffline = typeof navigator !== 'undefined' ? navigator.onLine === false : false
const listeners = new Set<() => void>()

function readDemoFlag(): boolean {
  try {
    return localStorage.getItem(DEMO_FLAG_KEY) === '1'
  } catch {
    return false
  }
}

function emit(): void {
  cachedState = null
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // A subscriber never breaks the account state.
    }
  }
}

function announceDataChanged(): void {
  if (typeof window === 'undefined') return
  for (const name of [DEMO_CHANGED_EVENT, SITE_COURSES_EVENT, LESSON_ACTIVITY_EVENT, HOME_RECENCY_EVENT]) {
    window.dispatchEvent(new CustomEvent(name))
  }
}

function currentChannel(): SyntaxChannel {
  return channelOverride ?? getChannel()
}

/** The demo is offered on Dev (and a local dev server, which shows as Dev). */
export function isDemoAvailable(channel: SyntaxChannel = currentChannel()): boolean {
  return channel === 'dev' || channel === 'local'
}

export function isDemoActive(): boolean {
  return demoActive
}

/** Whether the person left the demo themselves on this device. */
export function demoWasLeft(): boolean {
  try {
    return localStorage.getItem(DEMO_LEFT_KEY) === '1'
  } catch {
    return false
  }
}

function demoKeys(): Set<string> {
  const keys = new Set<string>(DEMO_DEVICE_KEYS)
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key?.startsWith('syntax-flow-added:')) keys.add(key)
  }
  return keys
}

function restoreKeys(copy: Record<string, string | null>) {
  for (const [key, value] of Object.entries(copy)) {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  }
}

export function startDemo(source: 'welcome' | 'profile' | 'sign-in-window' | 'link' | 'dev-default' | 'test' = 'welcome'): DemoResult {
  if (demoActive) return { ok: true }
  // Allow opening the demo when on Dev/local OR when sign-in is not configured on this build (EXPERIENCE.md section 3).
  if (!isDemoAvailable() && isClerkActiveHere()) {
    logWarn('account', 'account.demo_refused', 'The demo account is only on the Dev site.', {
      reason: 'not-dev',
      source,
    })
    return { ok: false, reason: 'not-dev' }
  }
  if (getSiteAccount()) {
    logWarn('account', 'account.demo_refused', 'Sign out before trying the demo account.', {
      reason: 'signed-in',
      source,
    })
    return { ok: false, reason: 'signed-in' }
  }
  const copy: Record<string, string | null> = {}
  let backedUp = false
  try {
    if (readDemoFlag()) {
      rereadDemoFlag()
      return { ok: true }
    }
    if (localStorage.getItem(DEMO_BACKUP_KEY)) throw Error('A previous copy still needs restoring.')
    for (const key of demoKeys()) copy[key] = localStorage.getItem(key)
    localStorage.setItem(DEMO_BACKUP_KEY, JSON.stringify({ version: 1, savedAt: Date.now(), keys: copy }))
    backedUp = true
    for (const key of Object.keys(copy)) localStorage.removeItem(key)
    localStorage.removeItem(DEMO_LEFT_KEY)
    localStorage.setItem(DEMO_FLAG_KEY, '1')
    const keptKeys = DEMO_DEVICE_KEYS.filter(key => copy[key] !== null).length
    demoActive = true
    logInfo('account', 'account.demo_started', 'Started the demo account. This device keeps its own progress aside.', {
      source,
      keptKeys,
    })
  } catch (err) {
    // Undo a half start: the copy may have been written before the failure.
    try {
      if (backedUp) {
        restoreKeys(copy)
        localStorage.removeItem(DEMO_BACKUP_KEY)
      }
    } catch {
      // Storage is unavailable; nothing more can be done.
    }
    logWarn('account', 'account.demo_storage_failed', 'The demo could not start: this browser would not save a copy of your progress.', {
      source,
      reason: err instanceof Error ? err.message : String(err),
    })
    return { ok: false, reason: 'storage' }
  }
  emit()
  announceDataChanged()
  return { ok: true }
}

/**
 * Leaves the demo and puts the device's own saved progress back exactly.
 * Returns whether the copy was restored (false when it was missing or broken).
 */
export function leaveDemo(reason: 'menu' | 'sign-in' | 'clerk-user' | 'not-dev' | 'test' = 'menu'): boolean {
  if (!demoActive && !readDemoFlag()) return true
  let copy: Record<string, string | null> | undefined
  try {
    const raw = localStorage.getItem(DEMO_BACKUP_KEY)
    const saved = raw && JSON.parse(raw)
    if (saved && saved.version !== 1) throw Error('Unknown demo copy')
    const keys = saved?.keys
    if (!keys || typeof keys !== 'object' || Array.isArray(keys)) throw new SyntaxError()
    const allowed = demoKeys()
    for (const [key, value] of Object.entries(keys)) {
      if ((!allowed.has(key) && !key.startsWith('syntax-flow-added:')) ||
        (value !== null && typeof value !== 'string')) throw Error('Invalid demo copy')
    }
    copy = keys
    // Older copies predate draft isolation. Leave those originals in place.
    if ('syntax.create.drafts.v1' in keys) {
      for (const key of allowed) if (key.startsWith('syntax-flow-added:')) localStorage.removeItem(key)
    }
    restoreKeys(keys)
    if (reason === 'menu') localStorage.setItem(DEMO_LEFT_KEY, '1')
    localStorage.removeItem(DEMO_FLAG_KEY)
    localStorage.removeItem(DEMO_BACKUP_KEY)
    logInfo('account', 'account.demo_left', 'Your saved work is back.', { reason })
  } catch (error) {
    logWarn('account', 'account.demo_restore_failed', 'Your saved work could not be restored. Try leaving the demo again.', { reason })
    if (!(error instanceof SyntaxError)) return false
    // A broken copy cannot be replayed. Keep it for recovery and discard only demo work.
    try {
      for (const key of demoKeys()) localStorage.removeItem(key)
      localStorage.removeItem(DEMO_FLAG_KEY)
    } catch {
      return false
    }
  }
  demoActive = false
  emit()
  announceDataChanged()
  return Boolean(copy)
}

/**
 * Reads the demo flag again after this device's saved keys were replaced.
 * Does not put an older copy back: the keys already are the replacement.
 * A flag on a build that does not offer the demo is left, using the copy
 * that came with those keys.
 */
export function rereadDemoFlag(): void {
  demoActive = readDemoFlag()
  if (demoActive && !isDemoAvailable()) {
    leaveDemo('not-dev')
    return
  }
  emit()
}

// A demo flag on a build that does not offer the demo (the flag came from a
// Dev build on the same origin) is left at once, restoring the device.
if (demoActive && !isDemoAvailable()) {
  leaveDemo('not-dev')
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    browserOffline = false
    emit()
  })
  window.addEventListener('offline', () => {
    browserOffline = true
    emit()
  })
  // Another tab started or left the demo.
  window.addEventListener('storage', event => {
    if (event.key !== DEMO_FLAG_KEY) return
    const next = readDemoFlag()
    if (next !== demoActive) {
      demoActive = next
      emit()
      announceDataChanged()
    }
  })
}

export function deriveSignIn(status: SessionStatus, offline: boolean, configured = isClerkActiveHere()): SignInAvailability {
  if (!configured) return 'not-configured'
  if (status === 'hydrating') return offline ? 'offline' : 'loading'
  if (status === 'unavailable') return offline ? 'offline' : 'unavailable'
  return 'ready'
}

export function deriveAccountState(input: {
  demo: boolean
  account: SiteAccount | null
  sessionStatus: SessionStatus
  offline: boolean
  configured?: boolean
  demoAvailable: boolean
}): AccountState {
  const signIn = deriveSignIn(input.sessionStatus, input.offline, input.configured)
  const settled = signIn !== 'loading'
  if (input.demo && !input.account) {
    return { mode: 'demo', account: DEMO_ACCOUNT, settled: true, signIn, demoAvailable: input.demoAvailable }
  }
  if (input.account) {
    return { mode: 'signed-in', account: input.account, settled, signIn, demoAvailable: input.demoAvailable }
  }
  return { mode: 'signed-out', account: null, settled, signIn, demoAvailable: input.demoAvailable }
}

let cachedState: AccountState | null = null
let cachedKey: readonly unknown[] = []

/** The current state; the same object while nothing it depends on changes. */
export function getAccountState(): AccountState {
  const key = [
    demoActive,
    getSiteAccount(),
    getSessionStatus(),
    browserOffline,
    isClerkActiveHere(),
    isDemoAvailable(),
  ] as const
  if (cachedState && key.every((value, i) => Object.is(value, cachedKey[i]))) return cachedState
  cachedKey = key
  cachedState = deriveAccountState({
    demo: key[0],
    account: key[1],
    sessionStatus: key[2],
    offline: key[3],
    configured: key[4],
    demoAvailable: key[5],
  })
  return cachedState
}

export function getAccountMode(): AccountMode {
  return getAccountState().mode
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  const offAccount = subscribeAccount(() => {
    cachedState = null
    listener()
  })
  return () => {
    listeners.delete(listener)
    offAccount()
  }
}

const SERVER_STATE: AccountState = {
  mode: 'signed-out',
  account: null,
  settled: true,
  signIn: 'not-configured',
  demoAvailable: false,
}

export function useAccountState(): AccountState {
  return useSyncExternalStore(subscribe, getAccountState, () => SERVER_STATE)
}

export function useAccountMode(): AccountMode {
  return useAccountState().mode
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

/**
 * The channel the app runs on (SiteApp passes its own, which a test or an
 * embed may override); it decides whether the demo is offered.
 */
export function setAccountChannel(channel: SyntaxChannel | null): void {
  if (channelOverride === channel) return
  channelOverride = channel
  emit()
}

export function setAccountOfflineForTest(offline: boolean): void {
  browserOffline = offline
  emit()
}

export function resetAccountStateForTest(): void {
  channelOverride = null
  browserOffline = false
  demoActive = readDemoFlag()
  emit()
}
