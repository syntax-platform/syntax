import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { DEVICE_OWNER_KEY } from '../core/auth/clerkAuth'
import { WELCOME_TAB_EVENT, WELCOME_TAB_STORAGE_KEY } from './welcomeTab'
import { logInfo, logWarn } from '../core/log'
import {
  formOfStep,
  isClerkStep,
  keepArrivalRoute,
  logKeptArrival,
  readFormAddress,
  routeOfHash,
  type KeptArrival,
  type WelcomeForm,
} from './returnPath'
import { forgetWhatOpensNext, nameWhatOpensNext } from './opensNext'

/** Where the app is served, as the build set it: `/` on its own host, `/app/` under the website on one host. */
const APP_ROOT = import.meta.env.BASE_URL?.startsWith('/') ? import.meta.env.BASE_URL : '/'

/*
 * The address while the sign-in screen is up. Clerk's form keeps its steps after the "#" and sends
 * anything else it finds there to its own hosted page: the person leaves Syntax for a white page on
 * another site. So every address is read here first. One of Clerk's steps opens the form that has
 * that step; one of Syntax's own (a class link opened in this tab) is kept for after signing in,
 * and the form is given its start address instead.
 */

function firstForm(): WelcomeForm {
  try {
    const kept = sessionStorage.getItem(WELCOME_TAB_STORAGE_KEY)
    if (kept === 'sign-in' || kept === 'sign-up') return kept
    return localStorage.getItem(DEVICE_OWNER_KEY) === null ? 'sign-up' : 'sign-in'
  } catch {
    return 'sign-up'
  }
}

/** Kept in the tab, so coming back from Google or Apple opens the same form. */
function keepForm(form: WelcomeForm): void {
  try {
    sessionStorage.setItem(WELCOME_TAB_STORAGE_KEY, form)
  } catch {
    // Coming back opens on the usual form instead.
  }
}

/** Changes the address after the "#" without telling Clerk's form or the site. */
export function setHash(hash: string): void {
  try {
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}${hash}`)
  } catch (error) {
    logWarn('welcome', 'welcome.address_not_changed', 'The browser would not change the address.', { error: String(error) })
  }
}

/** Reads the address, puts right what Clerk's form would not know, and says what it found. */
function settleAddress(onOpen = false): { form: WelcomeForm | null; arrival: KeptArrival } {
  const named = readFormAddress(window.location.hash)
  if (named) setHash(named.hash)
  // Sign-up's last step, opened fresh with nothing to continue, sends Clerk's form to Clerk's own
  // site (seen 2026-12-18), so a reload there starts the form again here.
  if (onOpen && /^\/continue(?:[/?]|$)/.test(routeOfHash(window.location.hash))) {
    setHash('#/')
    return { form: 'sign-up', arrival: null }
  }
  const hashRoute = routeOfHash(window.location.hash)
  const path = window.location.pathname.startsWith(APP_ROOT) ? `/${window.location.pathname.slice(APP_ROOT.length)}` : window.location.pathname
  const arrival = keepArrivalRoute(window.location.hash) ?? (path !== '/' ? keepArrivalRoute(`${path}${window.location.search}`) : null)
  if (path !== '/' && !isClerkStep(path)) {
    try {
      window.history.replaceState(window.history.state, '', `${APP_ROOT}${window.location.hash}`)
    } catch {
      // Ignore in restricted environments.
    }
  }
  if (hashRoute.split('?')[0] !== '/' && !isClerkStep(hashRoute)) setHash('#/')
  return { form: formOfStep(hashRoute) ?? named?.form ?? null, arrival }
}

export function useSignInAddress() {
  const [first] = useState(() => settleAddress(true))
  const [form, setForm] = useState<WelcomeForm>(() => first.form ?? firstForm())
  useEffect(() => logKeptArrival(first.arrival), [first])

  const open = useCallback((next: WelcomeForm) => {
    keepForm(next)
    setForm(next)
  }, [])

  useLayoutEffect(() => {
    nameWhatOpensNext()
    const onAddress = () => {
      const settled = settleAddress()
      nameWhatOpensNext()
      if (settled.form) open(settled.form)
      if (settled.arrival) logKeptArrival(settled.arrival)
    }
    const onForm = (event: Event) => open((event as CustomEvent<WelcomeForm>).detail)
    // Capture: before Clerk's own listeners see the address.
    window.addEventListener('popstate', onAddress, true)
    window.addEventListener('hashchange', onAddress, true)
    window.addEventListener(WELCOME_TAB_EVENT, onForm)
    return () => {
      window.removeEventListener('popstate', onAddress, true)
      window.removeEventListener('hashchange', onAddress, true)
      window.removeEventListener(WELCOME_TAB_EVENT, onForm)
      forgetWhatOpensNext()
    }
  }, [open])

  /** The person's own switch between the two forms: the other form starts at its first step. */
  const choose = useCallback(
    (next: WelcomeForm) => {
      logInfo('welcome', 'welcome.tab', next === 'sign-in' ? 'Switched to Sign In.' : 'Switched to Create Account.', { tab: next })
      setHash('#/')
      open(next)
    },
    [open],
  )

  return { form, choose }
}
