// A point that is held on a line is under the finger, or as near to it as the line goes. All of it is measured in
// pixels, because that is what an eye and a finger measure in: one step across is seldom as long as one step up.
import { clamp, round } from './view'

interface Place { x: number; y: number }
export interface Range { min: number; max: number }

/** How far along the line the place nearest to the finger is. `scale` is how many pixels one across and one up take. */
export function nearestOn(line: (x: number) => number, finger: Place, { min, max }: Range, scale: readonly [number, number]): number {
  const far = (x: number) => {
    const away = Math.hypot((x - finger.x) * scale[0], (line(x) - finger.y) * scale[1])
    return Number.isFinite(away) ? away : Infinity
  }
  const count = Math.min(240, Math.max(8, Math.ceil(((max - min) * scale[0]) / 5)))
  const wide = (max - min) / count
  let best = min
  let gap = far(min)
  for (let i = 1; i <= count; i += 1) {
    const x = min + i * wide
    const away = far(x)
    if (away < gap) { best = x; gap = away }
  }
  let [low, high] = [Math.max(min, best - wide), Math.min(max, best + wide)]
  for (let i = 0; i < 32; i += 1) {
    const [a, b] = [low + (high - low) / 3, high - (high - low) / 3]
    if (far(a) <= far(b)) high = b
    else low = a
  }
  const x = (low + high) / 2
  // Right at an end it is the end itself, and not a hair before it.
  return [min, max, best].reduce((near, other) => (far(other) <= far(near) ? other : near), x)
}

/** Where it comes to rest when it is let go: the nearest place that has an exact number. */
export const restAt = (value: number, step: number, { min, max }: Range): number =>
  clamp(round(value, step), min, max)

/** How much of a step a finger travels before the handle goes on to the next one. Less than half, so it feels light. */
export const LEAVE = 0.38

/** The step a finger at `under` brings it to, from the step it is on. `turned` is where the finger was when it came here: a
 *  step is taken before the finger reaches it, so until it has, going back costs as much travel again, and a hand that shakes does
 *  not throw it to and fro. */
export function stepOf(under: number, was: number, turned: number, step: number, rest: (value: number) => number): number {
  const way = Math.sign(under - was)
  const enough = LEAVE * step - 1e-9
  if (Math.abs(under - was) < enough || Math.abs(under - turned) < enough) return was
  return rest(under + way * (0.5 - LEAVE) * step)
}

/** Where the finger turned, for the next move: where it was when the step changed, and the step itself once it is there. */
export const turnedAt = (under: number, was: number, now: number, turned: number, step: number): number =>
  now !== was ? under : Math.abs(under - now) < 0.1 * step ? now : turned

/** How far the handle leans towards the finger from the step it is on: about a fifth of the way there. What it holds stays on the step, so a picture is never at odds with its numbers. */
export const leanOf = (under: number, rest: number, step: number): number => clamp((under - rest) / step, -0.6, 0.6) * 0.22 * step

/** How a line runs on the screen at a place, in degrees. */
export function slantAt(line: (x: number) => number, x: number, scale: readonly [number, number]): number {
  const by = 1 / scale[0]
  const rise = line(x + by) - line(x - by)
  return Number.isFinite(rise) ? (-Math.atan2(rise * scale[1], 2) * 180) / Math.PI : 0
}
