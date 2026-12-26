// What a hand does to a drawing. The number it stands for goes from step to step; what is drawn follows the finger at
// once, rests on each step a little and goes quickly over the way between two, as a good dial does.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'

export type Numbers = Record<string, number>
export interface Stops { min: number; max: number; step: number }

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
export const clean = (value: number) => Math.round(value * 1e9) / 1e9
export const snap = (raw: number, { min, max, step }: Stops) => clean(clamp(min + Math.round((raw - min) / step) * step, min, min + Math.floor((max - min) / step + 1e-6) * step))
/** Where something in the hand is drawn: exactly on a step when the finger is, and never far from the finger. */
export function notch(raw: number, stops: Stops): number {
  const near = snap(raw, stops)
  const off = (clamp(raw, stops.min, stops.max) - near) / stops.step
  return near + stops.step * 4 * off ** 3
}

/** The room the page gives a drawing, in its own pixels, so a line is as thick and a number as large on every screen. */
export function useSheet(): [RefObject<HTMLDivElement | null>, { w: number; h: number } | null] {
  const ref = useRef<HTMLDivElement>(null)
  const [sheet, setSheet] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const box = ref.current
    if (!box) return
    const read = () => {
      const [w, h] = [box.clientWidth, box.clientHeight]
      if (w && h) setSheet(old => (old?.w === w && old.h === h ? old : { w, h }))
    }
    read()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(read)
    watch.observe(box)
    return () => watch.disconnect()
  }, [])
  return [ref, sheet]
}

/** How a number goes to its goal: how hard it is drawn there, how much holds it back, and what it is given at the start. */
export type Feel = readonly [pull: number, brake: number, push?: number]
export const QUICK: Feel = [620, 46]
export const CALM: Feel = [150, 23]

/** The numbers as they are drawn. `hold` puts one where the finger is, at once; let go, or changed in any other way, it
 *  goes to its goal by itself. */
export function useDrawn(goal: Numbers, feel: Feel = QUICK): { drawn: Numbers; hold(numbers: Numbers): void; release(): void } {
  const [drawn, setDrawn] = useState(goal)
  const [hand] = useState(() => {
    let at = goal
    let aim = goal
    let speed: Numbers = {}
    let frame = 0
    let holding = false
    let now: Feel = QUICK
    let begun = false
    const rest = () => { at = aim; speed = {}; setDrawn(aim) }
    const go = () => {
      cancelAnimationFrame(frame)
      if (Object.keys(aim).every(key => at[key] === aim[key] && !speed[key])) return
      if (prefersReducedMotion() || typeof requestAnimationFrame !== 'function') return rest()
      let last = performance.now()
      const step = (time: number) => {
        let left = clamp(time - last, 1, 48) / 1000
        last = time
        const next = { ...at }
        while (left > 0) {
          const dt = Math.min(left, 0.008)
          left -= dt
          for (const key in aim) {
            const v = (speed[key] ?? 0) + ((aim[key]! - next[key]!) * now[0] - (speed[key] ?? 0) * now[1]) * dt
            speed[key] = v
            next[key] = next[key]! + v * dt
          }
        }
        at = next
        if (Object.keys(aim).every(key => Math.abs(at[key]! - aim[key]!) < 0.002 && Math.abs(speed[key]!) < 0.02)) return rest()
        setDrawn(at)
        frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    }
    return {
      aimAt(next: Numbers, feel: Feel) {
        aim = next
        // What was already so when the page opened does not move.
        if (begun && feel !== now && feel[2]) speed = Object.fromEntries(Object.keys(aim).map(key => [key, feel[2]!]))
        now = feel; begun = true
        if (!holding) go()
      },
      hold(numbers: Numbers) { holding = true; cancelAnimationFrame(frame); speed = {}; at = { ...at, ...numbers }; setDrawn(at) },
      release() { if (holding) { holding = false; go() } },
      stop() { cancelAnimationFrame(frame) },
    }
  })
  const key = JSON.stringify(goal)
  useLayoutEffect(() => hand.aimAt(JSON.parse(key) as Numbers, feel), [hand, key, feel])
  useEffect(() => () => hand.stop(), [hand])
  return { drawn, hold: hand.hold, release: hand.release }
}
