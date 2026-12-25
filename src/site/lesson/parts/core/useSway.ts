// A number that gets where it is going the way a real thing does: with some weight, a little past, and back. What it
// moves is written straight onto the page by `draw`, so nothing is laid out or rendered on the way.
import { useEffect, useLayoutEffect, useRef } from 'react'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'

/** Pull and drag. A column is stiff, a needle swings, water is slow to come to rest. */
export type Feel = readonly [pull: number, drag: number]

export function useSway(goal: number, feel: Feel, draw: (at: number, speed: number) => void): void {
  const at = useRef(goal)
  const speed = useRef(0)
  const drawing = useRef(draw)
  drawing.current = draw
  useLayoutEffect(() => { drawing.current(at.current, speed.current) })
  const [pull, drag] = feel
  useEffect(() => {
    if (at.current === goal && !speed.current) return
    const rest = () => {
      at.current = goal
      speed.current = 0
      drawing.current(goal, 0)
    }
    if (prefersReducedMotion() || typeof requestAnimationFrame !== 'function') return rest()
    let last = performance.now()
    let frame = requestAnimationFrame(function step(time) {
      let left = Math.min(48, Math.max(1, time - last)) / 1000
      last = time
      while (left > 0) {
        const dt = Math.min(left, 0.008)
        left -= dt
        speed.current += ((goal - at.current) * pull - speed.current * drag) * dt
        at.current += speed.current * dt
      }
      if (Math.abs(goal - at.current) < 0.0006 && Math.abs(speed.current) < 0.006) return rest()
      drawing.current(at.current, speed.current)
      frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [goal, pull, drag])
}
