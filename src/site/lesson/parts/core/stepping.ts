// How something in the hand goes from step to step, in every lesson part. It stays on its step and leans towards the finger,
// and is on the next one in a single frame, with the picture and the click (N228).
export type Numbers = Record<string, number>
export interface Stops { min: number; max: number; step: number }

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const clean = (value: number) => Math.round(value * 1e9) / 1e9
export const snap = (raw: number, { min, max, step }: Stops) => clean(clamp(min + Math.round((raw - min) / step) * step, min, min + Math.floor((max - min) / step + 1e-6) * step))

/** How much of a step a finger travels before the handle goes on to the next one. Less than half, so it feels light. */
const LEAVE = 0.38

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
const LEAN = 0.22
export const leanOf = (under: number, rest: number, step: number): number => clamp((under - rest) / step, -0.6, 0.6) * LEAN * step
/** The same on the screen, where nobody has said how wide a step is. */
export const leanBy = (pixels: number): number => clamp(pixels * LEAN, -9, 9)
