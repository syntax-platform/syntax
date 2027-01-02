// What our robot does once, written down as keys: at this moment, go there and stay until the next one. moves.ts carries it
// from key to key. The eyes are always a little ahead of a key, and the hands a little behind it.

/** A hand on its own side. `angle` goes from straight out (0) up (below 0) or down, `far` is how far it is from the middle of
 *  the body, `turned` is where it is turned to, and `points` puts out a finger. */
export interface Hand { angle: number; far: number; turned: number; points: number }
export interface Wanted {
  x: number; tall: number; roll: number; sunk: number; hole: number
  /** Where its face is turned to, and where its eyes look beyond that: right and down, from -1 to 1. */
  yaw: number; pitch: number; eyeX: number; eyeY: number
  open: number; smile: number; sorry: number; glad: number; curve: number; /** An open, laughing mouth. */ grin: number; lamp: number; /** How near it has come to you. */ near: number; /** Off the ground, with nothing under its feet. */ air: number
  left: Hand; right: Hand
}
export interface Key {
  at: number; to?: Partial<Wanted>
  /** Jumps with this speed, goes round in the air, or turns about on the spot. */
  up?: number; flip?: true; turn?: 1 | -1
  blink?: true; step?: -1 | 1
}
export interface Act { lasts: number; keys: readonly Key[] }

const hand = (angle: number, far: number, turned: number, points = 0): Hand => ({ angle, far, turned, points })
/** Hanging at its side. */
export const HANGS = hand(0.4, 56, -1.35)
export const SHOWS = hand(0.02, 62, -0.35)
const [UP, BACK, WAVES_IN, WAVES_OUT, SCRATCHES, FINGER, FISTS, DOWN] = [
  hand(-0.56, 64, -0.9), hand(0.6, 56, -1.7), hand(-0.72, 62, -1.75), hand(-0.36, 64, -0.65), hand(-0.72, 58, -2.3), hand(-0.46, 62, -1.45, 1), hand(-0.72, 62, -1.2), hand(0.62, 66, -0.3),
]
export const THINKS: Partial<Wanted> = { right: SCRATCHES, roll: -0.06, yaw: 0.5, pitch: -0.4, eyeX: 0.6, eyeY: -0.8, curve: 0.05 }

/** What its hands and body say while it talks, one after the other. Often that is nothing. */
export const TELLS: readonly Partial<Wanted>[] = [
  { right: SHOWS, roll: 0.05, x: 1 }, { roll: -0.045, x: -1.5 }, { left: SHOWS, right: SHOWS }, { roll: 0.05, x: 1.5 },
  { right: FINGER, roll: 0.06, pitch: -0.1 }, { roll: -0.06 }, { left: SHOWS, roll: -0.06, x: -1.5 }, { roll: 0.02 },
]

/** What it does with them while it tells you something that is not on the page: it looks at you, and its hands tell it too. */
const YOU = { yaw: 0, eyeX: 0, eyeY: 0, pitch: 0.02, near: 1, open: 1.05 } as const
const [OPEN, GIVES, NEXT_TO] = [hand(-0.12, 62, -0.75), hand(0.3, 60, -0.1), hand(-0.5, 58, -1.5, 1)]
export const TELLS_YOU: readonly Partial<Wanted>[] = [
  { ...YOU, left: OPEN, right: OPEN, roll: 0.03 }, { ...YOU, right: NEXT_TO, roll: -0.06, x: -1.5, pitch: -0.08 }, { ...YOU, left: GIVES, right: OPEN, roll: 0.06, x: 2 },
  { ...YOU, left: GIVES, right: GIVES, pitch: 0.12 }, { ...YOU, left: OPEN, roll: -0.07, x: -2 }, { ...YOU, left: OPEN, right: GIVES, roll: 0.02, near: 0.8 },
]
/** Falling through the sky into a lesson it is glad, and its arms are up. Held up by a hand it is surprised. */
export const FALLS_IN: Partial<Wanted> = { air: 1, tall: 1.05, yaw: 0, pitch: -0.12, curve: 1.2, grin: 0.75, glad: 0.5, open: 1.08, lamp: 0.9 }
export const IS_HELD: Partial<Wanted> = { air: 1, tall: 1.07, yaw: 0, pitch: 0.12, curve: 0.5, grin: 0.35, open: 1.22, lamp: 1 }
/** Made to wait in the middle of a sentence, it holds its hands together and looks at you. */
export const WAITS: Partial<Wanted> = { yaw: 0, eyeX: 0, pitch: 0.08, curve: 0.7, roll: 0.05, left: hand(0.75, 47, -0.4), right: hand(0.75, 47, -0.4) }

const HAPPY = { smile: 1, glad: 1, curve: 1.2, lamp: 1, grin: 1 } as const
const wave = (from: number, times: number, to: Partial<Wanted>): Key[] =>
  Array.from({ length: times }, (_, i) => ({ at: from + i * 0.16, to: { ...to, right: i % 2 ? WAVES_IN : WAVES_OUT, roll: i % 2 ? -0.085 : -0.06 } }))

export const ACTS = {
  /** Looks out of the ground, sees where it is, and jumps out. */
  enter: { lasts: 2, keys: [
    { at: 0, to: { sunk: 118, hole: 1, open: 1 } },
    { at: 0.18, to: { sunk: 30, hole: 1, eyeX: 0, curve: 0.4 } },
    { at: 0.52, blink: true, to: { sunk: 28, hole: 1, eyeX: 1, yaw: 0.7, eyeY: -0.3 } },
    { at: 0.86, to: { sunk: 62, hole: 1, tall: 0.86, pitch: 0.4 } },
    { at: 0.98, up: 205, to: { ...HAPPY, hole: 0.9, left: UP, right: UP, pitch: -0.3 } },
    { at: 1.28, to: { ...HAPPY, left: UP, right: UP } },
    { at: 1.6, to: { smile: 0, glad: 0.4, curve: 1.1 } },
  ] },
  /** What is left of a fall: it goes deep into its knees, stays there a moment, and pushes itself up. */
  land: { lasts: 1.4, keys: [
    { at: 0, blink: true, to: { tall: 0.74, pitch: 0.6, open: 0.25, curve: 0.3, lamp: 1, left: DOWN, right: DOWN } },
    { at: 0.15, to: { tall: 0.8, pitch: 0.5, open: 0.3, curve: 0.4, lamp: 0.6, left: DOWN, right: DOWN } },
    { at: 0.3, blink: true, to: { ...HAPPY, tall: 1.05, pitch: -0.2, left: SHOWS, right: SHOWS } },
    { at: 0.62, to: { ...HAPPY, left: UP, right: UP, grin: 0.7 } },
    { at: 1.02, to: { smile: 0, glad: 0.5, curve: 1.15 } },
  ] },
  leave: { lasts: 1.15, keys: [
    { at: 0, blink: true, to: { tall: 0.84, hole: 0.4, curve: 1 } },
    { at: 0.16, up: 130, to: { hole: 1, left: UP, right: UP, smile: 1, sunk: 0 } },
    { at: 0.36, to: { hole: 1, left: UP, right: UP, smile: 1, sunk: 122 } },
    { at: 0.86, to: { hole: 0, sunk: 122 } },
  ] },
  hello: { lasts: 1.9, keys: [
    { at: 0, blink: true, to: { tall: 0.9, right: BACK } },
    { at: 0.1, up: 75, to: { curve: 1.2, smile: 1, right: WAVES_OUT } },
    ...wave(0.24, 6, { smile: 1, grin: 1, curve: 1.2, pitch: -0.1, lamp: 0.7 }),
    { at: 1.28, to: { smile: 0, curve: 1.15, right: SHOWS } },
    { at: 1.55, to: { curve: 1.05 } },
  ] },
  /** One hop. */
  right: { lasts: 1.5, keys: [
    { at: 0, blink: true, to: { tall: 0.8, pitch: 0.35, left: BACK, right: BACK, glad: 0.6, curve: 1.2, lamp: 0.4 } },
    { at: 0.13, up: 188, to: { ...HAPPY, pitch: -0.35, left: UP, right: UP } },
    { at: 0.72, to: { ...HAPPY, left: SHOWS, right: SHOWS, pitch: 0.15 } },
    { at: 0.98, to: { ...HAPPY, grin: 0.2 } },
  ] },
  /** Several in a row: it turns right round. */
  great: { lasts: 1.9, keys: [
    { at: 0, blink: true, to: { tall: 0.82, yaw: -0.9, roll: -0.09, left: BACK, right: BACK, curve: 1.2, glad: 0.6 } },
    { at: 0.2, up: 165, turn: 1, to: { ...HAPPY, tall: 1.05, roll: 0.05, left: SHOWS, right: SHOWS } },
    { at: 0.78, to: { ...HAPPY, left: UP, right: UP } },
    { at: 0.86, up: 80, to: { ...HAPPY, left: UP, right: UP, pitch: -0.2 } },
    { at: 1.3, to: { ...HAPPY, grin: 0.2 } },
  ] },
  /** Right after it was wrong: a breath of relief and two nods. */
  atLast: { lasts: 1.8, keys: [
    { at: 0, blink: true, to: { tall: 1.07, open: 1.2, pitch: -0.3, curve: 0.7, lamp: 0.8 } },
    { at: 0.26, to: { ...HAPPY, tall: 0.95, pitch: 0.55, right: FISTS } },
    { at: 0.46, to: { ...HAPPY, tall: 1.03, pitch: -0.15, right: FISTS } },
    { at: 0.63, to: { ...HAPPY, tall: 0.96, pitch: 0.5, right: FISTS } },
    { at: 0.82, to: { ...HAPPY, right: SHOWS } },
    { at: 1.1, to: { ...HAPPY, grin: 0 } },
  ] },
  /** It lets its air out and looks away, then it has an idea. It is never cross. */
  wrong: { lasts: 1.75, keys: [
    { at: 0, blink: true, to: { tall: 1.05, open: 1.18, curve: 0.1, pitch: -0.15, lamp: 0.5 } },
    { at: 0.17, to: { tall: 0.87, roll: 0.1, pitch: 0.55, yaw: -0.5, eyeX: -0.7, eyeY: 0.35, sorry: 0.85, curve: -0.6, lamp: 0, x: -1.5 } },
    { at: 0.82, blink: true, to: { tall: 1.04, roll: -0.05, sorry: 0.12, curve: 0.55, lamp: 0.7, left: SHOWS, right: SHOWS } },
    { at: 1.35, to: { curve: 0.7, sorry: 0 } },
  ] },
  finish: { lasts: 3, keys: [
    { at: 0, blink: true, to: { tall: 0.77, pitch: 0.45, left: BACK, right: BACK, curve: 1.2, glad: 0.5 } },
    { at: 0.22, up: 262, flip: true, to: { ...HAPPY, left: UP, right: UP } },
    { at: 0.92, to: { ...HAPPY, left: SHOWS, right: SHOWS, pitch: 0.2 } },
    { at: 1.15, step: 1, to: { ...HAPPY, left: UP, right: SHOWS, roll: 0.1, x: 3 } },
    { at: 1.42, step: -1, to: { ...HAPPY, left: SHOWS, right: UP, roll: -0.1, x: -3 } },
    { at: 1.69, step: 1, to: { ...HAPPY, left: UP, right: SHOWS, roll: 0.1, x: 3 } },
    { at: 1.96, to: { ...HAPPY, tall: 0.85, left: BACK, right: BACK } },
    { at: 2.08, up: 130, turn: -1, to: { ...HAPPY, left: UP, right: UP } },
    { at: 2.6, to: { ...HAPPY, left: SHOWS, right: SHOWS } },
  ] },
} as const satisfies Record<string, Act>
export type Once = keyof typeof ACTS

/** Small things it does for itself when nothing happens. Each may also be done the other way round. */
export const IDLE: readonly Act[] = [
  { lasts: 2.3, keys: [
    { at: 0, blink: true, to: { eyeX: -0.9, eyeY: -0.4, yaw: -0.35 } },
    { at: 0.95, blink: true, to: { eyeX: 0.8, eyeY: -0.1, yaw: 0.6, roll: 0.02 } },
    { at: 1.75, to: { eyeX: 0.3, yaw: 0.5 } },
  ] },
  { lasts: 2.6, keys: [
    { at: 0, step: 1, to: { x: 3.2, roll: 0.045 } },
    { at: 0.2, step: -1, to: { x: 3.2, roll: 0.03, eyeX: 0.4 } },
    { at: 1.9, blink: true, step: -1, to: { x: 0, roll: -0.02 } },
  ] },
  // Its lamp goes on above it, and it looks up to see.
  { lasts: 2.8, keys: [
    { at: 0, to: { lamp: 1 } },
    { at: 0.14, to: { lamp: 0.1 } },
    { at: 0.26, blink: true, to: { lamp: 1, pitch: -0.75, eyeY: -1, curve: 0.35, open: 1.12 } },
    { at: 1.3, blink: true, to: { lamp: 0.9, curve: 1.3, pitch: -0.2, glad: 0.3 } },
  ] },
  // A good stretch.
  { lasts: 2.5, keys: [
    { at: 0, to: { tall: 0.92, open: 0.5 } },
    { at: 0.28, to: { tall: 1.13, open: 0, curve: 0.2, pitch: -0.5, left: FISTS, right: FISTS, roll: 0.03 } },
    { at: 1.15, to: { tall: 0.94, open: 0.1, pitch: 0.25 } },
    { at: 1.38, blink: true, to: { tall: 1.01, open: 1.1, curve: 1.15 } },
  ] },
  // A tune only it can hear.
  { lasts: 3.1, keys: [
    { at: 0, step: 1, to: { smile: 1, roll: 0.075, x: 1.5, curve: 1 } },
    { at: 0.55, step: -1, to: { smile: 1, roll: -0.075, x: -1.5, curve: 1 } },
    { at: 1.1, step: 1, to: { smile: 1, roll: 0.075, x: 1.5, curve: 1 } },
    { at: 1.65, step: -1, to: { smile: 1, roll: -0.075, x: -1.5, curve: 1 } },
    { at: 2.25, to: { curve: 1.1 } },
  ] },
]
