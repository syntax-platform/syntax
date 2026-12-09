import { forwardRef } from 'react'
import { LogIn } from 'lucide-react'
import './account.css'

/**
 * Sign in, drawn as a Thick tab capsule (owner, 2026-12-08: "it looks
 * terrible now: make it pretty"). A 2px outline pill on the page background
 * with a round ink well holding the door arrow; the arrow steps in on hover,
 * the pill presses in, and while sign-in opens the well turns into a spinner.
 * Its size never changes between states, so nothing around it moves.
 *
 *   bar    the top bar's centre (desk)
 *   phone  the phone bar's centre: shorter, no well text change
 *   hero   Profile's top middle: the page's main action, larger
 */
export interface SignInButtonProps {
  size: 'bar' | 'phone' | 'hero'
  /** Sign-in is opening (or not ready yet): spinner, not pressable. */
  busy?: boolean
  onPress: () => void
  testId?: string
  label?: string
}

export const SignInButton = forwardRef<HTMLButtonElement, SignInButtonProps>(function SignInButton(
  { size, busy = false, onPress, testId, label = 'Sign in' },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      className={`sx-sign-in-btn is-${size}`}
      data-busy={busy || undefined}
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
      data-testid={testId}
      onClick={() => {
        if (busy) return
        onPress()
      }}
    >
      <span className="sx-sign-in-well" aria-hidden="true">
        <LogIn className="sx-sign-in-icon" size={size === 'hero' ? 20 : 15} strokeWidth={2.2} />
        <span className="sx-sign-in-spinner" />
      </span>
      <span className="sx-sign-in-label">{label}</span>
    </button>
  )
})
