// A worked sum, one step to a line, with every equals sign under the one before.
import type { CSSProperties } from 'react'
import { stepOf } from '@syntax-platform/course/parts/core/steps'
import { mathsInWords } from '@syntax-platform/course/parts/core/say-maths'
import { drawnMaths, Rich } from './Rich'
import './steps.css'

const Drawn = ({ latex, side }: { latex: string; side: 'left' | 'right' }) =>
  <span className="sx-step-maths" data-side={side} dangerouslySetInnerHTML={{ __html: drawnMaths(`\\displaystyle ${latex}`) }} />

export function Steps({ text, moveOf }: {
  text: string
  /** In a worked example the moves come one at a time: whether this one is the newest, came before it, or is still to come. */
  moveOf?: (step: number) => 'now' | 'past' | 'later' | undefined
}) {
  const steps = text.split('\n').flatMap(line => stepOf(line) ?? [])
  return (
    <ol className="sx-steps" data-moves={moveOf ? '' : undefined} data-noted={steps.some(step => step.note) || undefined} data-alone={steps.length === 1 || undefined}>
      {steps.map(({ left, right, note }, i) => (
        <li key={i} className="sx-step" data-move={moveOf?.(i)} style={{ '--nth': i } as CSSProperties}>
          <span className="sx-page-said">{mathsInWords(`${left} ${right}`)}</span>
          <span className="sx-step-side" aria-hidden="true">{left && <Drawn latex={left} side="left" />}</span>
          <span className="sx-step-side" aria-hidden="true"><Drawn latex={left ? `{}${right}` : right} side="right" /></span>
          {note && <span className="sx-step-note"><Rich text={note} /></span>}
        </li>
      ))}
    </ol>
  )
}
