/**
 * How heavy a thing is, in three words, for everything that moves by its own weight. `pull` is how hard it is drawn to its
 * place (one over seconds) and `grip` how soon it is quiet there: at 1 it never swings past.
 */
export interface Spring { pull: number; grip: number }

/** A tilt, a drawing, a name that is brushed. */
export const LIGHT: Spring = { pull: 38, grip: 0.62 }
/** Something held in the hand: half of the S. */
export const SOLID: Spring = { pull: 27, grip: 0.7 }
/** Something that has to be set going and set down: the whole S. */
export const HEAVY: Spring = { pull: 20, grip: 0.84 }

/** A thing on its way: where it is and how fast it goes. */
export interface Going { at: number; speed: number }
export const going = (at: number, speed = 0): Going => ({ at, speed })

/** Draws it towards `to` for a moment `dt` (seconds, a few thousandths at most). */
export function pull(it: Going, to: number, { pull, grip }: Spring, dt: number): void {
  it.speed += (pull * pull * (to - it.at) - 2 * grip * pull * it.speed) * dt
  it.at += it.speed * dt
}

/** How hard it has to be pushed, evenly, to cover `way` in `seconds` with the speed it has. */
export const pushFor = (way: number, speed: number, seconds: number) => (2 * (way - speed * seconds)) / seconds ** 2

export const isStill = ({ at, speed }: Going, to: number, near: number) => Math.abs(at - to) < near && Math.abs(speed) < near * 40
