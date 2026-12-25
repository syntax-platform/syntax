// Everything that moves on the plot is on one set of springs, so a line and the handle on it are never apart. Only
// the drawing lags: the answer, the words and the check always use the real numbers.
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'
import { useEffect, useRef, useState } from 'react'


/** Stiffness and damping. A move is crisp; a press swells past its size and comes back; two handles meeting are slow. */
const MOVE = [540, 44] as const
const MEET = [135, 23.2] as const
const PRESS = [360, 22.5] as const
export const PRESSED = 'press '

type Numbers = Record<string, number>

/**
 * What is drawn on its way to `target`, and `nudge`, which moves some of the goals without drawing anything first: the
 * springs draw the way there. A nudge lasts until a render gives those goals again.
 */
export function useSprings(target: Numbers, meeting: (at: Numbers) => boolean): [drawn: Numbers, nudge: (goals: Numbers) => void] {
  const [drawn, setDrawn] = useState(target)
  const now = useRef(target)
  const speed = useRef<Numbers>({})
  const near = useRef(meeting)
  near.current = meeting
  const aim = JSON.stringify(target)
  const goals = useRef(target)
  const frame = useRef(0)
  const [go] = useState(() => (goal: Numbers) => {
    cancelAnimationFrame(frame.current)
    goals.current = goal
    const settle = () => { now.current = goal; speed.current = {}; setDrawn(goal) }
    if (Object.keys(goal).every(key => now.current[key] === goal[key])) return
    if (prefersReducedMotion()) return settle()
    let last = performance.now()
    frame.current = requestAnimationFrame(function step(time) {
      let left = clampTime(time - last)
      last = time
      const slow = near.current(now.current)
      const at = { ...now.current }
      while (left > 0) {
        const dt = Math.min(left, 0.008)
        left -= dt
        for (const key in goal) {
          const [pull, drag] = key.startsWith(PRESSED) ? PRESS : slow ? MEET : MOVE
          const from = at[key] ?? goal[key]!
          const v = (speed.current[key] ?? 0) + ((goal[key]! - from) * pull - (speed.current[key] ?? 0) * drag) * dt
          speed.current[key] = v
          at[key] = from + v * dt
        }
      }
      now.current = at
      if (Object.keys(goal).every(key => Math.abs(at[key]! - goal[key]!) < 0.003 && Math.abs(speed.current[key]!) < 0.03)) return settle()
      setDrawn(at)
      frame.current = requestAnimationFrame(step)
    })
  })
  const [nudge] = useState(() => (some: Numbers) => go({ ...goals.current, ...some }))
  useEffect(() => go(JSON.parse(aim) as Numbers), [aim, go])
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  return [drawn, nudge]
}

const clampTime = (ms: number) => Math.min(48, Math.max(1, ms)) / 1000
