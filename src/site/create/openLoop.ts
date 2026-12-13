import { useEffect, useRef } from 'react'

/*
 * The Create button's movement as one loop (owner, 2026-12-13: it must never cut off or jump when the pointer leaves
 * or comes back part way, and the way back is not the way there played backwards).
 *
 * One number, `s`, says where the button is on the loop. From 0 to 1 a rainbow streak crosses left to right: each
 * letter of "Create" drops away as it is reached, and each AI swipes in behind it. From 1 to 2 a streak comes back
 * from the right: each AI slips away with it, and each letter slides in from the right behind it. 2 is 0 again.
 * `s` only ever moves forward, at one speed, to the next place where the button is fully on (1) or fully off (2). So a
 * change of mind part way never reverses or restarts anything: the button carries on from exactly where it is.
 */

/** Where the streak reaches each part, from 0 at the button's left to 1 at its right. */
export const LETTER_AT = [...'Create'].map((_, index) => 0.13 + (index * 0.74) / 6)
export const AI_AT = [0.43, 0.64, 0.86]

/** One leg of the loop, in milliseconds: the streak's crossing plus the last part settling behind it. */
const LEG = 1060
/** The streak takes SWEEP to cross, enters at ENTER and reaches a part at `at` at ENTER + at * CROSS. */
const SWEEP = 850
const ENTER = SWEEP * 0.23
const CROSS = SWEEP * 0.54
/** A tap opens the pop-up soon after, so its loop runs this much faster. */
const QUICK = 850 / 600
/** With reduced motion, one leg is a cross-fade this long, with no streak and nothing moving. */
const FADE = 200

export interface PartPose {
  x: number
  y: number
  scale: number
  opacity: number
}

export interface LoopPose {
  /** How far the streak has crossed, 0 off the left end and 1 off the right, or null when it is not shown. */
  streak: number | null
  letters: PartPose[]
  ais: PartPose[]
}

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const easeIn = (value: number) => value * value * value
const easeOut = (value: number) => 1 - (1 - value) ** 3
const pose = (x: number, y: number, scale: number, opacity: number): PartPose => ({ x, y, scale, opacity })

/** Where everything is at `s`, from 0 up to (not including) 2. */
export function poseAt(s: number, still: boolean): LoopPose {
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

/** Where `s` heads next: the next place, ahead of it, where the button is fully on (an odd number) or off (even). */
export function nextStop(s: number, on: boolean): number {
  if (on) return s <= 1 ? 1 : 3
  return s === 0 ? 0 : 2
}

export interface LoopParts {
  streak: HTMLElement | null
  letters: (HTMLElement | null)[]
  ais: (HTMLElement | null)[]
}

function draw(parts: LoopParts, at: LoopPose, wide: number) {
  const place = (element: HTMLElement | null, part: PartPose) => {
    if (!element) return
    element.style.transform = `translate(${part.x.toFixed(2)}px, ${part.y.toFixed(2)}px) scale(${part.scale.toFixed(3)})`
    element.style.opacity = part.opacity.toFixed(3)
  }
  at.letters.forEach((part, index) => place(parts.letters[index], part))
  at.ais.forEach((part, index) => place(parts.ais[index], part))
  if (parts.streak) {
    parts.streak.style.opacity = at.streak === null ? '0' : ''
    parts.streak.style.transform = `translateX(${((at.streak ?? 0) * (wide + 72)).toFixed(2)}px) skewX(-20deg)`
  }
}

/**
 * Runs the loop toward on or off. It draws only while `s` is moving, straight onto the parts (transform and opacity,
 * N41), so React does not render as it plays.
 */
export function useOpenLoop(parts: LoopParts, wide: number, on: boolean, quick: boolean, still: boolean) {
  const loop = useRef({ s: 0, stop: 0, frame: 0, last: 0 })
  const settings = useRef({ quick, still })
  settings.current = { quick, still }

  useEffect(() => {
    const state = loop.current
    state.stop = nextStop(state.s, on)
    if (state.frame || state.s === state.stop) return
    const step = (now: number) => {
      const { quick: fast, still: calm } = settings.current
      const leg = calm ? FADE : LEG / (fast ? QUICK : 1)
      const gap = state.last ? Math.min(64, now - state.last) : 16
      state.last = now
      state.s = Math.min(state.stop, state.s + gap / leg)
      if (state.s >= 2) {
        state.s -= 2
        state.stop -= 2
      }
      draw(parts, poseAt(state.s, calm), wide)
      if (state.s === state.stop) {
        state.frame = 0
        state.last = 0
        return
      }
      state.frame = requestAnimationFrame(step)
    }
    state.frame = requestAnimationFrame(step)
  }, [on, parts, wide])

  useEffect(() => () => cancelAnimationFrame(loop.current.frame), [])
}
