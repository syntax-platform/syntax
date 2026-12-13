import { useEffect, useRef } from 'react'

/*
 * The Create button's movement as one loop (owner, 2026-12-13: it must never cut off or jump when the pointer leaves
 * or comes back part way, and the way back is not the way there played backwards).
 *
 * One number, `s`, says where the button is on the loop. From 0 to 1 a rainbow streak crosses left to right: each
 * letter of "Create" drops away as it is reached, and each AI swipes in behind it. From 1 to 2 a streak comes back
 * from the right: each AI slips away with it, and each letter slides in from the right behind it. 2 is 0 again.
 * `s` only ever moves forward, at one speed, so nothing reverses, restarts or jumps.
 *
 * One rule decides where it stops (owner, 2026-12-13: on and off quickly, it finishes what it is doing and does not
 * queue up more): a move that has started always finishes, and only then does the pointer get a say. At the end of
 * going it stays on if the pointer is on, and comes back if not. At the end of coming back it rests, and goes again
 * only on a real hover: one that started after it came to rest, or that has lasted HOLD. A pointer passing over it
 * part way through adds nothing. So the most it ever does is the rest of the move it is in, plus one more.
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
/** A pointer on the button this long, when a move ends, is a hover and not one passing over. */
const HOLD = 200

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

/** Where the loop is, and what the pointer wants. */
export class OpenLoop {
  /** Where it is on the loop, from 0 up to (not including) 2. */
  s = 0
  private on = false
  /** When `on` last changed, and when it last came to rest. */
  private since = 0
  private rested = 0
  private last = 0

  want(on: boolean, now: number) {
    if (on === this.on) return
    this.on = on
    this.since = now
  }

  /** Moves on to `now`, a leg taking `leg` milliseconds. Returns false once it is at rest with nothing to wait for. */
  step(now: number, leg: number): boolean {
    const gap = this.last ? Math.min(64, now - this.last) : 16
    this.last = now
    const stop = this.stop(now)
    if (this.s === stop) {
      // At rest with the pointer on but not yet a hover: wait to see whether it stays.
      const waiting = stop === 0 && this.on
      if (!waiting) this.last = 0
      return waiting
    }
    this.s = Math.min(stop, this.s + gap / leg)
    if (this.s >= 2) {
      this.s = 0
      this.rested = now
    }
    return true
  }

  /** Where the move it is in ends: 1 is fully on, 2 is fully off again, and 0 is staying at rest. */
  private stop(now: number) {
    if (this.s > 0) return this.s <= 1 && this.on ? 1 : 2
    const hover = this.on && (this.since >= this.rested || now - this.since >= HOLD)
    return hover ? 1 : 0
  }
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
 * Runs the loop, drawing straight onto the parts (transform and opacity, N41) on each frame while it moves, so React
 * does not render as it plays.
 */
export function useOpenLoop(parts: LoopParts, wide: number, on: boolean, quick: boolean, still: boolean) {
  const loop = useRef(new OpenLoop()).current
  const frame = useRef(0)
  const settings = useRef({ quick, still })
  settings.current = { quick, still }

  useEffect(() => {
    loop.want(on, performance.now())
    if (frame.current) return
    const step = (now: number) => {
      const { quick: fast, still: calm } = settings.current
      const moving = loop.step(now, calm ? FADE : LEG / (fast ? QUICK : 1))
      draw(parts, poseAt(loop.s, calm), wide)
      frame.current = moving ? requestAnimationFrame(step) : 0
    }
    frame.current = requestAnimationFrame(step)
  }, [loop, on, parts, wide])

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
    },
    [],
  )
}
