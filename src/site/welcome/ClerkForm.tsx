import { useEffect, useMemo, useRef } from 'react'
import { SignIn, SignUp } from '@clerk/react'
import { onClerkUiFailed } from '../core/auth/clerkLazyUi'
import { clerkEmbedAppearance, clerkLocalization, clerkWords, FORM_TITLES } from '../core/auth/clerkTheme'
import { logInfo, logWarn } from '../core/log'
import { useOpensNext } from './opensNext'
import type { WelcomeForm } from './returnPath'

export const FORM_TIMEOUT_MS = 12_000

/**
 * Clerk's sign-in or sign-up form. It comes from another company's server, so it may come late or
 * never: until it is drawn its shape shows, and onFailed says when to stop waiting.
 */
export function ClerkForm({ form, onShown, onFailed }: { form: WelcomeForm; onShown: () => void; onFailed: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const told = useRef({ onShown, onFailed })
  told.current = { onShown, onFailed }
  const doneUrl = useMemo(() => `${window.location.origin}${window.location.pathname}${window.location.search}`, [])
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
  const loading = <FormShape form={form} />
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

/** The fields of each form's first step, as Clerk draws them (clerkTheme.ts gives their words). */
const FIELDS = {
  'sign-up': [clerkLocalization.formFieldLabel__username, clerkLocalization.formFieldLabel__emailAddress, clerkLocalization.formFieldLabel__password],
  'sign-in': [clerkLocalization.formFieldLabel__emailAddress_username],
} as const

/** Clerk's test keys draw a "Development mode" line under the form; the shape keeps room for it too. */
const DEVELOPMENT_KEYS = (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ?? '').startsWith('pk_test_')

/**
 * The form's first step while Clerk's form is on its way: its real words where they will be, and its buttons and
 * fields as soft shapes the size and place of the real ones (measured from Clerk's form, welcome.css), so nothing on
 * the screen moves when the form takes its place.
 */
export function FormShape({ form }: { form: WelcomeForm }) {
  const words = clerkWords(useOpensNext())
  const start = form === 'sign-up' ? words.signUp?.start : words.signIn?.start
  return (
    <div className="sx-wel-shape" role="status" aria-busy="true" aria-label="Loading the form" data-testid="welcome-form-loading" data-dev={DEVELOPMENT_KEYS || undefined}>
      <h1 className="sx-ck-title">{FORM_TITLES[form]}</h1>
      <p className="sx-ck-subtitle">{start?.subtitle}</p>
      <span className="sx-wel-shape-social" aria-hidden="true">
        <i className="sx-shape sx-wel-shape-box is-capsule" />
        <i className="sx-shape sx-wel-shape-box is-capsule" />
      </span>
      <span className="sx-wel-shape-or sx-ck-divider-text" aria-hidden="true">
        {clerkLocalization.dividerText}
      </span>
      {FIELDS[form].map(label => (
        <span key={label} className="sx-wel-shape-field" aria-hidden="true">
          <span className="sx-ck-label">{label}</span>
          <i className="sx-shape sx-wel-shape-box is-input" />
        </span>
      ))}
      <i className="sx-shape sx-wel-shape-box is-key" aria-hidden="true" />
      <span className="sx-wel-shape-foot" aria-hidden="true" />
    </div>
  )
}
