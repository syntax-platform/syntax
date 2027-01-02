// The room the robot has in a lesson. It is there from the start, so nothing moves when the robot itself comes.
import { lazy, Suspense, useEffect, useState } from 'react'
import type { PageDoc } from '@syntax-platform/course'
import { movesOf } from '@syntax-platform/course/parts/core/steps'
import type { PageTurn } from '../../course/pageTypes'
import { whenIdle } from '../../core/whenIdle'
import type { RobotLife, RobotProps } from './Robot'
import './robot.css'
import './phone.css'

const Robot = lazy(() => import('./Robot'))
export const newLife = (): RobotLife => ({ met: false, row: 0, read: new Set(), helped: new Set(), said: '', wrong: 0, wrongAt: -Infinity, spoken: 0 })
/** What it has to read just now. Of a page that comes in parts that is the part that came last, and a page of a longer text is
 *  the learner's own to read. */
export function heardOf(page: PageDoc | undefined, key: string, turn: PageTurn | null): { page: PageDoc | undefined; turn: string } {
  if (!turn || !page) return { page, turn: key }
  if (!turn.came) return { page: undefined, turn: key }
  const [from, to] = turn.came, input = page.input as { parts?: readonly unknown[]; body?: string }
  const now = input.parts ? { parts: input.parts.slice(from, to) } : { body: movesOf(input.body ?? '')?.slice(from, to).join('\n') }
  return { page: { ...page, ...(from ? { before: undefined } : {}), input: { ...input, ...now } }, turn: `${key}/${to}` }
}
/** It is on its way here already (flight.ts), so nothing waits for a quiet moment. */
const comesSoon = () => document.querySelector('.sx-robot-flies') !== null

export function RobotPlace(props: RobotProps) {
  const [ready, setReady] = useState(comesSoon)
  useEffect(() => whenIdle(() => setReady(true)), [])
  return <div className="sx-robot" data-testid="lesson-robot-place">{ready ? <Suspense fallback={null}><Robot {...props} /></Suspense> : null}</div>
}
