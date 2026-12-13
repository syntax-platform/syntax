import { useState } from 'react'
import { logInfo } from '../core/log'

/**
 * One small question on Sema's page, before the account (plan/blueprints/onboarding-v2.md,
 * "Try One"): a lesson is something you do, so the welcome lets you do one. Sema answers in its
 * bubble. A first wrong try gets a hint, never the answer (N49); a second, or a right one, says why.
 */
export interface TryAnswer {
  right: boolean
  /** What Sema says. */
  say: string
}

const CHOICES = [
  { value: 2, label: 'Two' },
  { value: 3, label: 'Three' },
  { value: 4, label: 'Four' },
] as const

const RIGHT = 4
const WHY = 'Off off, off on, on off, on on.'

export function WelcomeTry({ onAnswer }: { onAnswer: (answer: TryAnswer) => void }) {
  const [picked, setPicked] = useState<number | null>(null)
  const [misses, setMisses] = useState(0)
  const solved = picked === RIGHT

  const choose = (value: number) => {
    if (solved) return
    setPicked(value)
    const right = value === RIGHT
    const nextMisses = right ? misses : misses + 1
    setMisses(nextMisses)
    logInfo('welcome', 'welcome.try_answered', 'Answered the small question on the welcome.', { right, tries: nextMisses + (right ? 1 : 0) })
    if (right) onAnswer({ right, say: `Yes, four! ${WHY}` })
    else if (nextMisses === 1) onAnswer({ right, say: "Not quite. The two switches don't have to match." })
    else onAnswer({ right, say: `It's four: ${WHY}` })
  }

  return (
    <div className="sx-wel-try" data-testid="welcome-try" data-solved={solved || undefined}>
      <p className="sx-wel-try-label">Try One</p>
      <p className="sx-wel-try-question" id="sx-wel-try-q">
        Two light switches, each on or off. How many ways can they be set?
      </p>
      <div className="sx-wel-try-choices" role="group" aria-labelledby="sx-wel-try-q">
        {CHOICES.map(choice => {
          const state = picked !== choice.value ? undefined : choice.value === RIGHT ? 'right' : 'wrong'
          return (
            <button
              key={choice.value}
              type="button"
              className="sx-wel-try-choice"
              data-state={state}
              aria-pressed={picked === choice.value}
              disabled={solved && choice.value !== RIGHT}
              onClick={() => choose(choice.value)}
              data-testid={`welcome-try-${choice.value}`}
            >
              {choice.label}
            </button>
          )
        })}
      </div>
      <p className="sx-wel-try-after" aria-live="polite">
        {solved ? 'Every lesson goes like that: you try, and it tells you why.' : ' '}
      </p>
    </div>
  )
}
