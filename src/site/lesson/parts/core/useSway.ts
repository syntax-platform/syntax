// A number that gets where it is going the way a real thing does: with some weight, a little past, and back. What it
// moves is written straight onto the page by `draw`, so nothing is laid out or rendered on the way. The function it gives
// back puts it under a finger at once, and with null lets it go to where it belongs.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'

/** Pull and drag. A column is stiff, a needle swings, water is slow to come to rest. */
export type Feel = readonly [pull: number, drag: number]

export function useSway(goal: number, feel: Feel, draw: (at: number, speed: number) => void): (at: number | null) => void {
  const at = useRef(goal)
  const speed = useRef(0)
  const held = useRef(false)
  const frame = useRef(0)
  const latest = useRef({ goal, feel, draw })
  latest.current = { goal, feel, draw }
  useLayoutEffect(() => { latest.current.draw(at.current, speed.current) })
  const [go] = useState(() => () => {
    cancelAnimationFrame(frame.current)
    const { goal, feel: [pull, drag] } = latest.current
    if (held.current || (at.current === goal && !speed.current)) return
    const rest = () => {
      at.current = goal
      speed.current = 0
      latest.current.draw(goal, 0)
    }
    if (prefersReducedMotion() || typeof requestAnimationFrame !== 'function') return rest()
    let last = performance.now()
    frame.current = requestAnimationFrame(function step(time) {
      let left = Math.min(48, Math.max(1, time - last)) / 1000
      last = time
      while (left > 0) {
        const dt = Math.min(left, 0.008)
        left -= dt
        speed.current += ((goal - at.current) * pull - speed.current * drag) * dt
        at.current += speed.current * dt
      }
      if (Math.abs(goal - at.current) < 0.0006 && Math.abs(speed.current) < 0.006) return rest()
      latest.current.draw(at.current, speed.current)
      frame.current = requestAnimationFrame(step)
    })
  })
  useEffect(() => { go(); return () => cancelAnimationFrame(frame.current) }, [goal, feel[0], feel[1], go])
  const [follow] = useState(() => (place: number | null) => {
    held.current = place !== null
    if (place === null) return go()
    cancelAnimationFrame(frame.current)
    at.current = place
    speed.current = 0
    latest.current.draw(place, 0)
  })
  return follow
}
