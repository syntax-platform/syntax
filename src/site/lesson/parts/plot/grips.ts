// Where the learner can take hold of a curve. Each slider gets one handle, found by trying the formula, so it holds
// for anything an author writes. A slider that carries the whole curve sideways gets a handle that goes with it. Any
// other gets one where lifting the curve changes that slider the most: for y = mx + b, b's is on the axis where the
// line starts, and m's is a good way along.
import { curvesAt, type PlotInput } from '@syntax-platform/course'

export type Values = Record<string, number>
interface Place { x: number; y: number }
export interface Handle {
  slider: string
  curve: string
  /** Up and down at one x, or sideways with the curve, `x` being how far it stands from the slider's value. */
  way: 'up' | 'across'
  x: number
  /** Where on the curve it slides back towards when its own place is off the plot. */
  home: number
}
type Slider = PlotInput['sliders'][number]

export const stopsOf = (slider: Slider): number[] => {
  const count = Math.min(400, Math.round((slider.max - slider.min) / slider.step))
  return Array.from({ length: count + 1 }, (_, i) => Math.round((slider.min + i * slider.step) * 1e9) / 1e9)
}

/** Where a handle stands for these values: always on the curve, and always on the plot while the curve is. */
export function placeOf(input: PlotInput, values: Values, handle: Handle): Place {
  const fn = curvesAt(input, values)[handle.curve] ?? (() => NaN)
  const inside = (x: number) => { const y = fn(x); return y >= input.y.min && y <= input.y.max }
  const clamp = (value: number, range: { min: number; max: number }) => Math.min(range.max, Math.max(range.min, value))
  let far = clamp(handle.way === 'across' ? values[handle.slider]! + handle.x : handle.x, input.x)
  let near = clamp(handle.way === 'across' ? values[handle.slider]! : handle.home, input.x)
  if (!inside(far) && inside(near)) {
    for (let i = 0; i < 14; i += 1) {
      const middle = (near + far) / 2
      if (inside(middle)) near = middle
      else far = middle
    }
    far = near
  }
  const y = fn(far)
  return { x: far, y: clamp(Number.isFinite(y) ? y : 0, input.y) }
}

export function handlesFor(input: PlotInput, start: Values, gridX: readonly number[]): Handle[] {
  const wide = input.x.max - input.x.min
  const tall = input.y.max - input.y.min
  const edge = wide * 0.04
  const places = gridX.filter(x => x > input.x.min + edge && x < input.x.max - edge)
  const middle = Math.min(input.x.max, Math.max(input.x.min, 0))
  const at = (slider: Slider, value: number, curve: string, x: number) => curvesAt(input, { ...start, [slider.name]: value })[curve]?.(x) ?? NaN
  const pull = (slider: Slider, curve: string, x: number) => {
    const by = Math.abs(at(slider, start[slider.name]! + slider.step, curve, x) - at(slider, start[slider.name]!, curve, x))
    return Number.isFinite(by) ? by / slider.step : 0
  }
  const carries = (slider: Slider, curve: string) => {
    const now = start[slider.name]!
    let moved = false
    return places.every(x => {
      const before = at(slider, now, curve, x)
      const after = at(slider, now + slider.step, curve, x + slider.step)
      if (Math.abs(at(slider, now + slider.step, curve, x) - before) > 1e-9) moved = true
      return !Number.isFinite(before) || Math.abs(after - before) < 1e-6 * (1 + Math.abs(before))
    }) && moved
  }
  const apart = (a: Place, b: Place) => Math.hypot((a.x - b.x) / wide, (a.y - b.y) / tall)

  const found: { handle: Handle; place: Place }[] = []
  for (const slider of input.sliders) {
    let best: { handle: Handle; place: Place; score: number } | null = null
    const range = stopsOf(slider)
    for (const { name: curve } of input.curves) {
      const line = curvesAt(input, start)[curve]
      // A straight line that is lifted looks the same as one that is slid. Lifting is what its start means.
      const across = !!line && !isStraight(line, input.x.min, input.x.max) && carries(slider, curve)
      for (const x of places) {
        const mine = pull(slider, curve, x)
        if (!across && mine * (slider.max - slider.min) < tall * 0.08) continue
        const handle: Handle = { slider: slider.name, curve, way: across ? 'across' : 'up', x: across ? x - start[slider.name]! : x, home: middle }
        const all = input.sliders.reduce((sum, other) => sum + pull(other, curve, x), 0)
        const spot = across ? (value: number) => value + handle.x : () => x
        const seen = range.filter(value => { const y = at(slider, value, curve, spot(value)); return y >= input.y.min && y <= input.y.max }).length / range.length
        const place = placeOf(input, start, handle)
        // Room for a finger between two handles, and none on a point the question is about.
        const crowded = found.some(other => apart(other.place, place) < 0.2) || input.points.some(point => Math.abs(point.x - place.x) < edge)
        const share = across ? 0.6 : mine / all
        const score = share * (0.5 + 0.5 * seen) * (crowded ? 0.3 : 1) * (x < middle ? 0.55 : 1)
        if (!best || score > best.score + 1e-9) best = { handle, place, score }
      }
    }
    if (best && best.score > 0.1) found.push(best)
  }
  return found.map(item => item.handle)
}

/** The slider's stop that brings its handle nearest to the finger. `scale` is how many pixels one across and one up take. */
export function valueAt(input: PlotInput, values: Values, handle: Handle, finger: Place, scale: readonly [number, number]): number {
  const slider = input.sliders.find(item => item.name === handle.slider)!
  let best = values[slider.name]!
  let gap = Infinity
  for (const value of stopsOf(slider)) {
    const place = placeOf(input, { ...values, [slider.name]: value }, handle)
    const far = Math.hypot((place.x - finger.x) * scale[0], (place.y - finger.y) * scale[1])
    if (far < gap - 1e-9) { gap = far; best = value }
  }
  return best
}

/** The slider's stop nearest to a value. */
export const stopNear = (input: PlotInput, name: string, value: number): number =>
  stopsOf(input.sliders.find(item => item.name === name)!).reduce((best, stop) => (Math.abs(stop - value) < Math.abs(best - value) ? stop : best))

/** The value that has its handle right under the finger, stop or not. */
export function between(input: PlotInput, values: Values, handle: Handle, finger: Place, scale: readonly [number, number]): number {
  const slider = input.sliders.find(item => item.name === handle.slider)!
  const stop = valueAt(input, values, handle, finger, scale)
  const far = (value: number) => {
    const place = placeOf(input, { ...values, [slider.name]: value }, handle)
    return Math.hypot((place.x - finger.x) * scale[0], (place.y - finger.y) * scale[1])
  }
  let [low, high] = [Math.max(slider.min, stop - slider.step), Math.min(stopsOf(slider).at(-1)!, stop + slider.step)]
  for (let i = 0; i < 24; i += 1) {
    const [a, b] = [low + (high - low) / 3, high - (high - low) / 3]
    if (far(a) <= far(b)) high = b
    else low = a
  }
  return (low + high) / 2
}

/** Whether every stop can be reached on the plane itself: each has a place of its own, far enough from the next to be told
 *  apart by a finger. `scale` is how many pixels one step across and one up take. */
export function canHold(input: PlotInput, start: Values, handle: Handle, scale: readonly [number, number]): boolean {
  const places = stopsOf(input.sliders.find(item => item.name === handle.slider)!).map(value => placeOf(input, { ...start, [handle.slider]: value }, handle))
  return places.every((place, i) => !i || Math.hypot((place.x - places[i - 1]!.x) * scale[0], (place.y - places[i - 1]!.y) * scale[1]) >= NEXT)
}
const NEXT = 3

/** Rise and run are only true of a straight line. */
export function isStraight(curve: (x: number) => number, min: number, max: number): boolean {
  const at = (part: number) => curve(min + (max - min) * part)
  const rise = at(1) - at(0)
  return Number.isFinite(rise) && [0.2, 0.45, 0.7].every(part => Math.abs(at(part) - at(0) - rise * part) < 1e-6 * (1 + Math.abs(rise)))
}
