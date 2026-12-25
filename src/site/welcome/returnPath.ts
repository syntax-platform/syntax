import { logInfo, logWarn } from '../core/log'

/**
 * The address a person arrived on, kept while they make an account (blueprint onboarding-v2,
 * "Moment 3"). Kept in sessionStorage so it survives a Google or Apple sign-in, which leaves the
 * page and comes back in the same tab.
 */
const RETURN_KEY = 'syntax.welcome.return.v1'
/** Older than this, a kept address is stale (an abandoned sign-up last week). */
const RETURN_MAX_AGE_MS = 6 * 60 * 60 * 1000

export type WelcomeForm = 'sign-in' | 'sign-up'

/**
 * The first part of every address Clerk's forms use for their own steps, and the form each step
 * belongs to ('both' when the two share it). Everything else under the hash is one of Syntax's own
 * addresses. `create/` is left out on purpose: Syntax's Create lives there, and the forms are
 * mounted so they never use it.
 */
const CLERK_STEPS: Readonly<Record<string, WelcomeForm | 'both'>> = {
  'factor-one': 'sign-in',
  'factor-two': 'sign-in',
  'client-trust': 'sign-in',
  'reset-password': 'sign-in',
  'reset-password-success': 'sign-in',
  choose: 'sign-in',
  'verify-email-address': 'sign-up',
  'verify-phone-number': 'sign-up',
  continue: 'sign-up',
  'sso-callback': 'both',
  verify: 'both',
  'choose-strategy': 'both',
  'protect-check': 'both',
  tasks: 'both',
  'choose-organization': 'both',
}

function clerkStep(route: string): WelcomeForm | 'both' | undefined {
  const first = route.replace(/^\/+/, '').split(/[/?]/)[0] ?? ''
  return Object.hasOwn(CLERK_STEPS, first) ? CLERK_STEPS[first] : undefined
}

/** The form that has this step, or null when both have it or it is not a step. */
export function formOfStep(route: string): WelcomeForm | null {
  const form = clerkStep(route)
  return form === 'both' ? null : (form ?? null)
}

/**
 * The addresses Clerk is given for "the sign-in page" and "the sign-up page" (clerkAuth.tsx). Both
 * are this one screen, so they name a form and may carry a step of it: #/sign-up/continue.
 */
export function readFormAddress(hash: string): { form: WelcomeForm; hash: string } | null {
  const match = /^#\/(sign-in|sign-up)(?=[/?]|$)(.*)$/.exec(hash)
  if (!match) return null
  const rest = (match[2] ?? '').replace(/^\/+/, '').replace(/^#\/?/, '')
  return { form: match[1] as WelcomeForm, hash: `#/${rest}` }
}

/** The route under the hash, with no leading "#": "/course/a" for "#/course/a?x=1". */
export function routeOfHash(hash: string): string {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  return raw || '/'
}

export function isClerkStep(route: string): boolean {
  return clerkStep(route) !== undefined
}

/** Whether this route is worth coming back to after signing up (not Home, not the welcome itself). */
export function isKeepableRoute(route: string): boolean {
  const path = route.split('?')[0] ?? '/'
  if (path === '/' || path === '' || path.startsWith('/welcome') || /^\/sign-(in|up)$/.test(path)) return false
  return !isClerkStep(route)
}

/** The address of Syntax's own the page is on now, after the "#" or before it, or null for Home and Clerk's steps. */
export function routeHere(): string | null {
  const { hash, pathname, search } = window.location
  return [routeOfHash(hash), `${pathname}${search}`].find(isKeepableRoute) ?? null
}

/** What keeping the arrival address did, for the log. */
export type KeptArrival = { route: string; saved: boolean } | null

/**
 * Keeps the address the page opened on, if it is one of Syntax's own. Null when there was nothing
 * to keep; otherwise the hash should be cleared so the form starts at its first step. It does not
 * log, so it can run while the welcome is first drawn: the welcome logs what it returns.
 */
export function keepArrivalRoute(hash: string): KeptArrival {
  const route = routeOfHash(hash)
  if (!isKeepableRoute(route)) return null
  try {
    sessionStorage.setItem(RETURN_KEY, JSON.stringify({ route, at: Date.now() }))
    return { route, saved: true }
  } catch {
    memoryRoute = route
    return { route, saved: false }
  }
}

/** Logs what keepArrivalRoute did. */
export function logKeptArrival(kept: KeptArrival): void {
  if (!kept) return
  if (kept.saved) logInfo('welcome', 'welcome.return_kept', 'Kept the address this person arrived on.', { route: kept.route })
  else
    logWarn('welcome', 'welcome.return_not_saved', 'Could not keep the address to return to after signing up.', {
      route: kept.route,
    })
}

let memoryRoute: string | null = null

/** The kept address, or null. */
export function readReturnRoute(): string | null {
  try {
    const raw = sessionStorage.getItem(RETURN_KEY)
    if (!raw) return memoryRoute
    const parsed = JSON.parse(raw) as { route?: unknown; at?: unknown }
    if (typeof parsed.route !== 'string' || typeof parsed.at !== 'number') return null
    if (Date.now() - parsed.at > RETURN_MAX_AGE_MS) return null
    return isKeepableRoute(parsed.route) ? parsed.route : null
  } catch {
    return memoryRoute
  }
}

export function clearReturnRoute(): void {
  memoryRoute = null
  try {
    sessionStorage.removeItem(RETURN_KEY)
  } catch {
    // Nothing kept.
  }
}
