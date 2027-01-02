// Lines that are drawn from their equations, one at a time, and then where two of them meet. Each part is an ordinary
// graph (lesson-types/maths/plot/draw.ts), so a point is held here as on every other one.
import { useMemo } from 'react'
import { drawnPlot, linesToDraw, MEETS, whereTheyMeet, type PlotInput } from '@syntax-platform/course'
import type { PageContext } from '../../../course/pageTypes'
import { CapsuleControl } from '../../../ui/tabs/CapsuleControl'
import { Question } from '../core/Question'
import { Rich } from '../core/Rich'
import { Sign } from '../core/Sign'
import { isBeside, Plot } from './PlotPage'
import './draw.css'

type Meets = (typeof MEETS)[number]

export function DrawPage({ input, context }: { input: PlotInput; context: PageContext }) {
  const { answer, setAnswer } = context
  const { part = 0, meet = 0 } = (answer.value as Record<string, number> | undefined) ?? {}
  const closed = answer.evaluation === 'correct' || answer.evaluation === 'revealed'
  const lines = useMemo(() => linesToDraw(input), [input])
  const plot = useMemo(() => drawnPlot(input, { part, meet }, closed), [input, part, meet, closed])
  const two = lines.length > 1
  const asksWhere = two && part === lines.length
  const met = asksWhere && closed ? whereTheyMeet(input) : null
  const choose = (next: Meets) => {
    context.cue?.('step')
    setAnswer({ value: { ...(answer.value as Record<string, number>), meet: MEETS.indexOf(next) }, evaluation: 'unsubmitted' })
  }
  return (
    <div className="sx-plot-page" data-beside={isBeside(input) ? '' : undefined} data-drawing={closed ? undefined : lines[part]?.color}>
      <div className="sx-draw-asked">
        <Question text={input.prompt} />
        <div className="sx-draw-work" data-where={asksWhere ? 'now' : undefined}>
          <ol className="sx-draw-lines">
            {lines.map(({ maths, color }, i) => {
              const done = i < part || (closed && i === part)
              return (
                <li key={i} className="sx-draw-line" data-color={color} data-state={i === part ? 'now' : done ? 'done' : 'next'} aria-current={i === part && !closed ? 'step' : undefined}>
                  <span className="sx-draw-ink">{done ? <Sign of="tick" /> : null}</span>
                  <Rich text={maths} />
                  {done ? <span className="sx-page-said">, drawn</span> : null}
                </li>
              )
            })}
            {met ? (
              <li className="sx-draw-line sx-draw-met" data-color="violet" data-state="now">
                <span className="sx-draw-ink"><Sign of="tick" /></span>
                <Rich text={met.startsWith('(') ? `$${met.replace('\u00a0', ' ')}$` : met} />
              </li>
            ) : null}
          </ol>
          {two && !met ? (
            <div className="sx-draw-meet">
              <CapsuleControl ariaLabel="Where the lines meet" value={MEETS[meet]!} onChange={choose} disabled={!asksWhere} choices={MEETS.map(value => ({ value, label: value }))} />
            </div>
          ) : null}
        </div>
      </div>
      <Plot input={plot} context={context} large inked />
    </div>
  )
}
