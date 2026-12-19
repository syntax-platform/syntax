import { useEffect, useMemo, useRef } from 'react'
import { SignIn, SignUp } from '@clerk/react'
import { onClerkUiFailed } from '../core/auth/clerkLazyUi'
import { clerkEmbedAppearance, FORM_TITLES } from '../core/auth/clerkTheme'
import { logInfo, logWarn } from '../core/log'
import type { WelcomeForm } from './returnPath'
import { WelcomeLoading } from './WelcomeLayout'

export const FORM_TIMEOUT_MS = 12_000

/**
 * Clerk's sign-in or sign-up form. It comes from another company's server, so it may come late or
 * never: until it is drawn its shape shows, and onFailed says when to stop waiting.
 */
export function ClerkForm({ form, onShown, onFailed }: { form: WelcomeForm; onShown: () => void; onFailed: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const told = useRef({ onShown, onFailed })
  told.current = { onShown, onFailed }
  const doneUrl = useMemo(() => `${window.location.origin}${window.location.pathname}${window.location.search}#/`, [])
  const appearance = useMemo(
    () =>
      clerkEmbedAppearance({
        // On a phone it would open the keyboard over the form before it has been read.
        autoFocus: typeof window.matchMedia === 'function' && !window.matchMedia('(pointer: coarse)').matches,
      }),
    [],
  )

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const startedAt = performance.now()
    const stop = () => {
      drawn.disconnect()
      window.clearTimeout(timer)
      offFailed()
    }
    const look = () => {
      if (!host.querySelector('.sx-ck-root')) return
      stop()
      told.current.onShown()
      logInfo('welcome', 'welcome.form_shown', "Clerk's form is on the sign-in screen.", {
        tab: form,
        ms: Math.round(performance.now() - startedAt),
      })
    }
    const fail = (reason: 'timeout' | 'blocked') => {
      stop()
      logWarn('welcome', 'welcome.form_timeout', "Clerk's form did not appear.", {
        reason,
        ms: Math.round(performance.now() - startedAt),
        offline: navigator.onLine === false,
      })
      told.current.onFailed()
    }
    const drawn = new MutationObserver(look)
    const timer = window.setTimeout(() => fail('timeout'), FORM_TIMEOUT_MS)
    const offFailed = onClerkUiFailed(() => fail('blocked'))
    drawn.observe(host, { childList: true, subtree: true })
    look()
    return stop
  }, [form])

  const props = { routing: 'hash', fallbackRedirectUrl: doneUrl, appearance } as const
  const loading = <WelcomeLoading title={FORM_TITLES[form]} fields={form === 'sign-up' ? 5 : 3} />
  return (
    <div ref={hostRef} className="sx-wel-clerk" data-testid="welcome-form">
      {form === 'sign-up' ? (
        <SignUp {...props} signInFallbackRedirectUrl={doneUrl} fallback={loading} />
      ) : (
        <SignIn {...props} withSignUp={false} signUpFallbackRedirectUrl={doneUrl} fallback={loading} />
      )}
    </div>
  )
}
