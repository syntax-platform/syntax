/*
 * The Create button's one movement (owner, 2026-12-13: "just a button", a hover plays it once and it is over).
 *
 * From 0 to 1 a rainbow streak crosses left to right: each letter of "Create" drops away as it is reached, and each AI
 * swipes in behind it. From 1 to 2 a streak comes back from the right: each AI slips away with it, and each letter
 * slides in from the right behind it. At 2 it says "Create" again, as at 0. It never stops on the AIs.
 */

/** Where the streak reaches each part, from 0 at the button's left to 1 at its right. */
export const LETTER_AT = [...'Create'].map((_, index) => 0.13 + (index * 0.74) / 6)
export const AI_AT = [0.43, 0.64, 0.86]

/** One half of the movement, in milliseconds: the streak's crossing plus the last part settling behind it. */
const LEG = 1060
/** The streak takes SWEEP to cross, enters at ENTER and reaches a part at `at` at ENTER + at * CROSS. */
const SWEEP = 850
const ENTER = SWEEP * 0.23
const CROSS = SWEEP * 0.54
/** A tap opens the pop-up soon after, so its movement runs this much faster. */
const QUICK = 850 / 600
/** With reduced motion, each half is a cross-fade this long, with no streak and nothing moving. */
const FADE = 200

export interface PartPose {
  x: number
  y: number
  scale: number
  opacity: number
}

export interface SequencePose {
  /** How far the streak has crossed, 0 off the left end and 1 off the right, or null when it is not shown. */
  streak: number | null
  letters: PartPose[]
  ais: PartPose[]
}

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const easeIn = (value: number) => value * value * value
const easeOut = (value: number) => 1 - (1 - value) ** 3
const pose = (x: number, y: number, scale: number, opacity: number): PartPose => ({ x, y, scale, opacity })

/** Where everything is at `s`, from 0 ("Create") through 1 (the AIs) to 2 ("Create" again). */
export function poseAt(s: number, still: boolean): SequencePose {
  const back = s >= 1
  const u = back ? s - 1 : s
  if (still) {
    const shown = back ? 1 - u : u
    return {
      streak: null,
      letters: LETTER_AT.map(() => pose(0, 0, 1, 1 - shown)),
      ais: AI_AT.map(() => pose(0, 0, 1, shown)),
    }
  }
  const t = u * LEG
  if (!back) {
    const reach = (at: number) => ENTER + at * CROSS
    return {
      streak: clamp(t / SWEEP),
      letters: LETTER_AT.map(at => {
        const reached = reach(at)
        return pose(0, -8 * easeIn(clamp((t - reached + 60) / 200)), 1, 1 - clamp((t - reached + 20) / 120))
      }),
      ais: AI_AT.map(at => {
        const behind = t - reach(at) - 30
        const settled = easeOut(clamp(behind / 420))
        return pose(-12 * (1 - settled), 0, 0.8 + 0.2 * settled, clamp(behind / 160))
      }),
    }
  }
  const reach = (at: number) => ENTER + (1 - at) * CROSS
  return {
    streak: 1 - clamp(t / SWEEP),
    letters: LETTER_AT.map(at => {
      const behind = t - reach(at) - 30
      return pose(10 * (1 - easeOut(clamp(behind / 420))), 0, 1, clamp(behind / 160))
    }),
    ais: AI_AT.map(at => {
      const reached = reach(at)
      const gone = easeIn(clamp((t - reached + 20) / 200))
      return pose(-12 * gone, 0, 1 - 0.2 * gone, 1 - clamp((t - reached) / 90))
    }),
  }
}

export interface SequenceParts {
  streak: HTMLElement | null
  letters: (HTMLElement | null)[]
  ais: (HTMLElement | null)[]
}

/** Keyframes a little closer together than a screen's frames, so the browser's straight lines between them look curved. */
const FRAMES = 128

/**
 * Plays the whole movement once, from "Create" through the AIs and back to "Create", and resolves when it has ended.
 * Each part gets its own animation of transform and opacity (N41), which the browser runs off the main thread. Nothing
 * stays behind: when they end, every part is back to how create.css draws it at rest.
 */
export function playSequence(parts: SequenceParts, wide: number, still: boolean, quick: boolean): Promise<unknown> {
  const poses = Array.from({ length: FRAMES + 1 }, (_, index) => poseAt((2 * index) / FRAMES, still))
  const timing = { duration: 2 * (still ? FADE : LEG / (quick ? QUICK : 1)), easing: 'linear' }
  const run = (element: HTMLElement | null, frames: Keyframe[]) => element?.animate(frames, timing).finished
  const place = (part: PartPose): Keyframe => ({
    transform: `translate(${part.x.toFixed(2)}px, ${part.y.toFixed(2)}px) scale(${part.scale.toFixed(3)})`,
    opacity: part.opacity.toFixed(3),
  })
  return Promise.all([
    ...parts.letters.map((element, index) => run(element, poses.map(pose => place(pose.letters[index])))),
    ...parts.ais.map((element, index) => run(element, poses.map(pose => place(pose.ais[index])))),
    // With reduced motion the streak stays where it waits, out of sight off the left end.
    !still &&
      run(
        parts.streak,
        poses.map(pose => ({ transform: `translateX(${((pose.streak ?? 0) * (wide + 72)).toFixed(2)}px) skewX(-20deg)` })),
      ),
  ])
}
