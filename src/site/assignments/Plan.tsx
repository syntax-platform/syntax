import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { newStep, type Paper, type PlanStep } from './model'
import type { Change } from './usePaper'
import { Words, type WordsHandle } from './Words'

const FIRST = ['What will you find first?', 'And then?', 'What comes after that?']

/** The numbered plan at the head of the paper. A step is ticked by its number once it is done. */
export function Plan({ paper: { plan, planShut }, change, onFocus }: { paper: Paper; change: (change: Change, tag?: string) => void; onFocus: () => void }) {
  const steps = useRef(new Map<string, WordsHandle>())
  const [wanted, setWanted] = useState<string | null>(null)
  useEffect(() => {
    if (wanted === null) return
    steps.current.get(wanted)?.focus()
    setWanted(null)
  }, [wanted])
  const set = (id: string, next: Partial<PlanStep>, tag?: string) => change(paper => ({ ...paper, plan: paper.plan.map(step => (step.id === id ? { ...step, ...next } : step)) }), tag)
  const add = (after: string) => {
    const step = newStep()
    change(paper => {
      const at = paper.plan.findIndex(one => one.id === after) + 1
      return { ...paper, plan: [...paper.plan.slice(0, at), step, ...paper.plan.slice(at)] }
    })
    setWanted(step.id)
  }
  const take = (id: string) => {
    const at = plan.findIndex(step => step.id === id)
    if (plan.length === 1) return
    change(paper => ({ ...paper, plan: paper.plan.filter(step => step.id !== id) }))
    setWanted((plan[at - 1] ?? plan[at + 1])!.id)
  }
  const done = plan.filter(step => step.done).length, written = plan.filter(step => step.text.trim()).length
  return (
    <section className="sx-asg-plan" aria-label="Plan" data-shut={planShut || undefined}>
      <button type="button" className="sx-asg-plan-head" aria-expanded={!planShut} data-testid="plan-toggle" onClick={() => change(paper => ({ ...paper, planShut: !paper.planShut }))}>
        <span>Plan</span>
        {written > 0 && <span className="sx-asg-plan-count">{done ? `${done} of ${written} done` : `${written} ${written === 1 ? 'step' : 'steps'}`}</span>}
        <ChevronDown size={18} strokeWidth={2.2} aria-hidden="true" />
      </button>
      {!planShut && (
        <ol>
          {plan.map((step, i) => (
            <li key={step.id} data-done={step.done || undefined}>
              <button type="button" className="sx-asg-step" aria-pressed={step.done} aria-label={`Step ${i + 1} done`} disabled={!step.text.trim()} onClick={() => set(step.id, { done: !step.done })}>
                <span>{step.done ? <Check size={15} strokeWidth={3} aria-hidden="true" /> : i + 1}</span>
              </button>
              <Words
                oneLine
                value={step.text}
                label={`Step ${i + 1}`}
                placeholder={FIRST[i] ?? 'And then?'}
                testId="plan-step"
                handle={it => { if (it) steps.current.set(step.id, it); else steps.current.delete(step.id) }}
                onFocus={onFocus}
                onChange={text => set(step.id, text.trim() ? { text } : { text, done: false }, `step-${step.id}`)}
                onKeyDown={event => {
                  if (event.nativeEvent.isComposing) return
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    if (step.text.trim()) add(step.id)
                  } else if (event.key === 'Backspace' && !step.text) {
                    event.preventDefault()
                    take(step.id)
                  } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                    const next = plan[i + (event.key === 'ArrowUp' ? -1 : 1)]
                    if (!next || step.text.length > 40) return
                    event.preventDefault()
                    steps.current.get(next.id)?.focus()
                  }
                }}
              />
            </li>
          ))}
          <li className="sx-asg-plan-more"><button type="button" data-testid="plan-add" onClick={() => add(plan.at(-1)!.id)}>Add a Step</button></li>
        </ol>
      )}
    </section>
  )
}
