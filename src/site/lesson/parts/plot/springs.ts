// Everything that moves on the plot is on one set of springs, so a line and the handle on it are never apart. Only
// the drawing lags: the answer, the words and the check always use the real numbers.
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'
import { useEffect, useRef, useState } from 'react'

/** Stiffness and damping. */
const [PULL, DRAG] = [900, 60]
/** How long something that is let go takes to its exact place, in milliseconds. */
const LAND = 120

type Numbers = Record<string, number>

/** What is drawn, and how far a handle leans from there towards the finger that holds it. */
interface Shown { at: Numbers; lean: Numbers }

/** What is drawn on its way to `target`. In the hand, `hold` puts it on its step at once, the handle leaning, so the
 *  picture, its numbers and the click come in one frame. `land` lets it go, and slows down onto its place. */
export function useSprings(target: Numbers): { drawn: Numbers; lean: Numbers; hold(at: Numbers, lean: Numbers): void; land(goal: Numbers): void } {
  const [shown, setShown] = useState<Shown>({ at: target, lean: {} })
  const now = useRef<Shown>({ at: target, lean: {} })
  const speed = useRef<Numbers>({})
  const aim = JSON.stringify(target)
  const frame = useRef(0)
  /** Where it lands, while it does. */
  const goal = useRef<Shown | null>(null)
  const [put] = useState(() => (next: Shown) => { now.current = next; setShown(next) })
  const [go] = useState(() => (to: Numbers) => {
    if (goal.current && JSON.stringify(goal.current.at) === JSON.stringify(to)) return
    if (!goal.current && Object.keys(to).every(key => now.current.at[key] === to[key])) return
    goal.current = null
    cancelAnimationFrame(frame.current)
    const settle = () => { speed.current = {}; put({ at: to, lean: {} }) }
    if (prefersReducedMotion()) return settle()
    let last = performance.now()
    frame.current = requestAnimationFrame(function step(time) {
      let left = clampTime(time - last)
      last = time
      const at = { ...now.current.at }
      while (left > 0) {
        const dt = Math.min(left, 0.008)
        left -= dt
        for (const key in to) {
          const from = at[key] ?? to[key]!
          const v = (speed.current[key] ?? 0) + ((to[key]! - from) * PULL - (speed.current[key] ?? 0) * DRAG) * dt
          speed.current[key] = v
          at[key] = from + v * dt
        }
      }
      if (Object.keys(to).every(key => Math.abs(at[key]! - to[key]!) < 0.003 && Math.abs(speed.current[key]!) < 0.03)) return settle()
      put({ at, lean: {} })
      frame.current = requestAnimationFrame(step)
    })
  })
  const [land] = useState(() => (at: Numbers) => {
    cancelAnimationFrame(frame.current)
    speed.current = {}
    const to = { at, lean: {} }
    if (prefersReducedMotion()) { goal.current = null; return put(to) }
    const from = now.current
    goal.current = to
    let start = 0
    frame.current = requestAnimationFrame(function step(time) {
      start ||= time - 8
      const left = Math.max(0, 1 - (time - start) / LAND) ** 3
      if (left) {
        put({
          at: Object.fromEntries(Object.keys(at).map(key => [key, at[key]! + ((from.at[key] ?? at[key]!) - at[key]!) * left])),
          lean: Object.fromEntries(Object.entries(from.lean).map(([key, by]) => [key, by * left])),
        })
        frame.current = requestAnimationFrame(step)
      } else { goal.current = null; put(to) }
    })
  })
  const [hold] = useState(() => (at: Numbers, lean: Numbers) => {
    goal.current = null
    cancelAnimationFrame(frame.current)
    speed.current = {}
    put({ at, lean })
  })
  useEffect(() => go(JSON.parse(aim) as Numbers), [aim, go])
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  // What is new since the last drawing stands at its place.
  const drawn = Object.keys(target).every(key => key in shown.at) ? shown.at : { ...target, ...shown.at }
  return { drawn, lean: shown.lean, hold, land }
}

const clampTime = (ms: number) => Math.min(48, Math.max(1, ms)) / 1000
