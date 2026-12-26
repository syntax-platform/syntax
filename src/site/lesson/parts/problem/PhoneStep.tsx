// A line of the plan on a phone: one at a time, with nothing round it. What it does stands at the left, where it is in the
// plan at the right, and under them only what it is worked out from and its answer. The whole plan is one press away.
import type { ReactNode } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { Rich } from '../core/Rich'
import { Working } from './Working'

interface StepProps {
  /** What this line does. Left out where only the last answer is asked for. */
  does?: string
  /** The words on the way to the plan: "3 of 4", or "Plan". */
  place: string
  open: boolean
  /** The whole plan, in place of the step. */
  plan: ReactNode
  /** Left out before the first step, where the plan is all there is. */
  onOpen?(): void
  wrong?: boolean
  children: ReactNode
}

export function PhoneStep({ does, place, open, plan, onOpen, wrong, children }: StepProps) {
  const Arrow = open ? ChevronUp : ChevronDown
  const toPlan = onOpen ? (
    <button type="button" className="sx-step-plan" aria-expanded={open} aria-label={open ? 'Close the plan' : `Open the plan, ${place}`} data-testid="plan-open" onClick={onOpen}>
      {open ? 'Close' : place}<Arrow aria-hidden="true" strokeWidth={2.4} />
    </button>
  ) : null
  // With no words of its own, the answer and the way to the plan are one row.
  if (!open && !does) return <div className="sx-step" data-bare="">{children}{toPlan}</div>
  return (
    <div className="sx-step" data-wrong={wrong || undefined}>
      <div className="sx-step-head">
        <p>{open ? 'Plan' : <Rich text={does!} />}</p>
        {toPlan}
      </div>
      {open ? plan : <div className="sx-step-work">{children}</div>}
    </div>
  )
}

interface Use { name: string; latex: string; /** Results of one line of the plan stay together. */ line?: number }
/** What a step is worked out from, side by side in the colours of the graph. */
export function Uses({ all }: { all: readonly Use[] }) {
  if (!all.length) return null
  const groups = all.reduce<Use[][]>((made, one) => {
    const last = made.at(-1)
    if (last && one.line !== undefined && last[0]!.line === one.line) last.push(one)
    else made.push([one])
    return made
  }, [])
  return <p className="sx-step-uses">{groups.map(group => <span key={group[0]!.name}>{group.map(({ name, latex }) => <Working key={name} latex={latex} />)}</span>)}</p>
}
