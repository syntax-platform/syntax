import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Sema, type SemaState } from '../sema/Sema'
import { Key } from '../ui/key'

/**
 * The top of every onboarding screen: Back, the thin progress line, one quiet word at the right.
 * It stays put while the screens change under it, so the line can move instead of jump.
 */
export function OnboardingHeader({
  onBack,
  progress,
  corner,
}: {
  onBack: (() => void) | null
  progress: number
  corner: ReactNode
}) {
  return (
    <header className="sx-onb-header">
      {onBack ? (
        <button type="button" className="sx-onb-back" aria-label="Back" data-testid="onboarding-back" onClick={onBack}>
          <ArrowLeft size={22} strokeWidth={2.2} aria-hidden="true" />
        </button>
      ) : (
        <span className="sx-onb-back" aria-hidden="true" />
      )}
      <div
        className="sx-onb-progress"
        role="progressbar"
        aria-label="Progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
      >
        <span className="sx-onb-progress-fill" style={{ transform: `scaleX(${progress})` }} />
      </div>
      <div className="sx-onb-corner">{corner}</div>
    </header>
  )
}

/** A quiet word in the header's corner: Skip, Not Now, Not Your School? */
export function CornerLink({ testId, onClick, children }: { testId: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="sx-onb-quiet" data-testid={testId} onClick={onClick}>
      {children}
    </button>
  )
}

export interface StepAction {
  label: string
  testId: string
  /** Nothing chosen yet: the key still answers, and says what to do first. */
  waiting?: boolean
  onPress: () => void
}

/**
 * How Sema moves on a screen, our own timings (plan 4-signin, "Sema on each screen"): it speaks
 * while the line comes in, settles, nods when something is chosen, nudges when the key is pressed
 * too early, and cheers on the last screen.
 */
const SPEAK_MS = 900
const NOD_MS = 700
const NUDGE_MS = 600

function useSemaCue(cheer: boolean) {
  const [state, setState] = useState<SemaState>(cheer ? 'celebrate' : 'speaking')
  const [blink, setBlink] = useState(0)
  const timer = useRef(0)
  const play = (next: SemaState, ms: number) => {
    window.clearTimeout(timer.current)
    setState(next)
    timer.current = window.setTimeout(() => setState(cheer ? 'celebrate' : 'idle'), ms)
  }
  useEffect(() => {
    if (!cheer) play('speaking', SPEAK_MS)
    return () => window.clearTimeout(timer.current)
    // Once, when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return {
    state,
    blink,
    nod: () => {
      setBlink(b => b + 1)
      play('nodding', NOD_MS)
    },
    nudge: () => play('nudge', NUDGE_MS),
  }
}

/**
 * One screen: Sema and one heading, what to choose, and the one key, always in the same place at
 * the bottom. A form, so Enter presses the key from anywhere on the screen.
 */
export function Step({
  testId,
  title,
  showSema = false,
  wide = false,
  children,
  action,
  hint,
  cheer = false,
}: {
  testId: string
  /** Left out when the screen draws its own heading (the unit circle places it beside the circle). */
  title?: string
  showSema?: boolean
  wide?: boolean
  children?: ReactNode
  action: StepAction
  /** A line beside the key: what to do when it was pressed too early, or a quiet second way out. */
  hint?: ReactNode
  /** The last screen: Sema cheers the whole time. */
  cheer?: boolean
}) {
  const bodyRef = useRef<HTMLDivElement>(null)
  const sema = useSemaCue(cheer)

  // A new screen is announced by its heading, for keyboards and screen readers alike.
  useEffect(() => {
    bodyRef.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  }, [])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (action.waiting) sema.nudge()
    action.onPress()
  }

  return (
    <form
      className="sx-onb-step"
      data-testid={testId}
      onSubmit={submit}
      // Any choice on the screen: Sema nods, as if writing the answer down.
      onChange={event => event.target instanceof HTMLInputElement && event.target.type !== 'search' && sema.nod()}
      noValidate
    >
      <div ref={bodyRef} className={`sx-onb-body${wide ? ' is-wide' : ''}`}>
        {title && (
          <div className="sx-onb-head">
            {showSema && (
              <span className="sx-onb-sema">
                <Sema variant="full" size={64} state={sema.state} blinkKey={sema.blink} expression={cheer ? 'excited' : 'happy'} shape="classic" skin="blueberry" showTail={true} interactive={false} followCursor={false} decorative={true} />
              </span>
            )}
            {/* The line comes out of Sema, as if said. */}
            <h1 className="sx-onb-title" tabIndex={-1}>
              {title}
            </h1>
          </div>
        )}
        {children}
      </div>
      <div className="sx-onb-footer">
        {hint && <div className="sx-onb-hint">{hint}</div>}
        <Key type="submit" width="set" waiting={action.waiting} data-testid={action.testId}>
          {action.label}
        </Key>
      </div>
    </form>
  )
}
