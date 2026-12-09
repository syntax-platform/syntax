import { forwardRef } from 'react'
import { ArrowRight } from 'lucide-react'
import './account.css'

/**
 * Sign in (owner, 2026-12-08: "it looks terrible now: make it pretty").
 * One shape in three sizes: a solid accent key held in a ring.
 *   - The ring is the site's own outline: in the bars it is the tab
 *     capsule's shell (1px edge on tint, 3px inset, 44px tall, so it lines
 *     up with Home | Library); on Profile it is a Thick tab line (2px).
 *   - The key is the one solid shape: accent fill, "Sign in", an arrow.
 * Hover: the key deepens, the ring takes a tint of the accent and the arrow
 * steps forward. Press: the key sinks inside the ring. Focus: an accent ring
 * outside. Busy: the arrow becomes a spinner in the same box, so the button
 * never changes size and nothing around it moves.
 *
 *   bar    the top bar's centre (desk)
 *   phone  the phone bar's centre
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
      <span className="sx-sign-in-key">
        <span className="sx-sign-in-label">{label}</span>
        <span className="sx-sign-in-mark" aria-hidden="true">
          <ArrowRight className="sx-sign-in-icon" size={size === 'hero' ? 20 : 16} strokeWidth={2.2} />
          <span className="sx-sign-in-spinner" />
        </span>
      </span>
    </button>
  )
})
