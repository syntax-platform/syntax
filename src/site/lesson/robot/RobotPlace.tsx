// The room the robot has in a lesson. It is there from the start, so nothing moves when the robot itself comes.
import { lazy, Suspense, useEffect, useState } from 'react'
import { whenIdle } from '../../core/whenIdle'
import type { RobotLife, RobotProps } from './Robot'
import './robot.css'
import './phone.css'

const Robot = lazy(() => import('./Robot'))
export const newLife = (): RobotLife => ({ met: false, row: 0, read: new Set(), helped: new Set(), said: '', wrong: 0, wrongAt: -Infinity, spoken: 0 })
/** It is on its way here already (flight.ts), so nothing waits for a quiet moment. */
const comesSoon = () => document.querySelector('.sx-robot-flies') !== null

export function RobotPlace(props: RobotProps) {
  const [ready, setReady] = useState(comesSoon)
  useEffect(() => whenIdle(() => setReady(true)), [])
  return <div className="sx-robot" data-testid="lesson-robot-place">{ready ? <Suspense fallback={null}><Robot {...props} /></Suspense> : null}</div>
}
