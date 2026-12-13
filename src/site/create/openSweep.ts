import { useEffect, useRef } from 'react'

/*
 * The Create button's one movement (owner, 2026-12-13). Pointed at, a rainbow streak glints across it, and the streak
 * is what hides the swap: behind it the three AIs are already in place, ahead of it "Create" is still whole, and the
 * only place the two meet is under the streak. Pointed away, the same movement plays backwards: the streak comes back in
 * from the right and "Create" is whole again behind it. Leaving or coming back part way turns it round from where it is.
 *
 * Each side is a pane cut along a line slanted like the streak. A pane moves with the streak and its contents move the
 * other way by as much, so what is inside stands still while the cut passes over it. Only transform and opacity move
 * (N41), so the browser runs it all off the main thread.
 *
 * Once it is over, the movement is taken away and the end it reached is held by create.css instead, with no transform
 * on the word or the AIs at all. Held through the pane's slant and the contents' slant back, Chromium kept drawing them
 * through its compositor a little soft and off from how they are drawn before any movement (up to 124 of 255 on an
 * edge), so each sweep left them looking nudged. Drawn with no transform they are exactly as they were.
 */

/** Where the cut starts, left of the 84px button, and ends, past its right end: far enough that the streak is out of sight. */
const FROM = -16
const TO = 100
/** How wide each pane is (create.css), enough to cover the button from either side of the cut. */
const PANE = 112
/** How the cut and the streak lean (create.css). */
const LEAN = 'skewX(-20deg)'
const UNLEAN = 'skewX(20deg)'
const SWEEP_MS = 700
const SWEEP_EASE = 'cubic-bezier(0.45, 0, 0.25, 1)'
/** With reduced motion there is no streak: the AIs and the word cross-fade. */
const FADE_MS = 200
/** A tap opens the pop-up soon after, so its sweep runs this much faster. */
const QUICK = 1.4
/** Set on the button's inside while the AIs are held in view at rest (create.css). */
const SHOWN = 'data-shown'

export interface SweepParts {
  ais: HTMLElement | null
  word: HTMLElement | null
  streak: HTMLElement | null
  /** The glint's small sparkle, riding on the streak. */
  spark: HTMLElement | null
}

/** The transforms of a pane and of its contents with the cut at `x`. The AIs' pane lies left of the cut. */
function paneAt(side: 'ais' | 'word', x: number): [string, string] {
  const shift = side === 'ais' ? x - PANE : x
  return [`translateX(${shift}px) ${LEAN}`, `${UNLEAN} translateX(${-shift}px)`]
}

/** The movement from "Create" to the AIs as animations, held at either end so they can be played either way. */
function sweep(parts: SweepParts, still: boolean): Animation[] {
  const timing: KeyframeAnimationOptions = { duration: still ? FADE_MS : SWEEP_MS, easing: still ? 'linear' : SWEEP_EASE, fill: 'both' }
  // A browser without Web Animations shows the end at once.
  const track = (element: Element | null | undefined, frames: Keyframe[]) =>
    typeof element?.animate === 'function' ? element.animate(frames, timing) : undefined
  const pane = (side: 'ais' | 'word', [from, to]: number[], opacity: number[]) => {
    const element = parts[side]
    const [start, end] = [paneAt(side, from), paneAt(side, to)]
    return [
      track(element, [{ transform: start[0], opacity: opacity[0] }, { transform: end[0], opacity: opacity[1] }]),
      track(element?.firstElementChild, [{ transform: start[1] }, { transform: end[1] }]),
    ]
  }
  const animations = still
    ? [...pane('ais', [TO, TO], [0, 1]), ...pane('word', [FROM, FROM], [1, 0])]
    : [
        ...pane('ais', [FROM, TO], [1, 1]),
        ...pane('word', [FROM, TO], [1, 1]),
        track(parts.streak, [{ transform: `translateX(${FROM}px) ${LEAN}` }, { transform: `translateX(${TO}px) ${LEAN}` }]),
        // The sparkle stands upright on the leaning streak and twinkles once, brightest as the streak crosses the middle.
        track(parts.spark, [
          { opacity: 0, transform: `${UNLEAN} scale(0.2) rotate(0deg)` },
          { opacity: 1, transform: `${UNLEAN} scale(1) rotate(45deg)`, offset: 0.5 },
          { opacity: 0, transform: `${UNLEAN} scale(0.2) rotate(90deg)` },
        ]),
      ]
  return animations.filter(animation => animation !== undefined)
}

/**
 * Shows the AIs while `on`, and "Create" otherwise, by playing the one movement forwards or backwards from wherever it
 * is. Nothing is queued and nothing restarts. React renders only when `on` changes, never as it moves. At either end the
 * movement is taken away and create.css holds that end.
 */
export function useOpenSweep(parts: SweepParts, on: boolean, still: boolean, quick: boolean) {
  const animations = useRef<Animation[]>([])
  /** Which end create.css holds while nothing moves. */
  const shown = useRef(false)

  useEffect(
    () => () => {
      animations.current.forEach(animation => animation.cancel())
      animations.current = []
    },
    [still],
  )

  useEffect(() => {
    const rest = (atAis: boolean) => {
      shown.current = atAis
      parts.ais?.parentElement?.toggleAttribute(SHOWN, atAis)
      // In the same frame as the end is held by create.css, so nothing is drawn in between.
      animations.current.forEach(animation => animation.cancel())
      animations.current = []
    }

    if (animations.current.length === 0) {
      if (on === shown.current) return
      const made = sweep(parts, still)
      if (made.length === 0) return rest(on)
      animations.current = made
      const first = made[0]
      first.onfinish = () => {
        // A turn round after the end was reached but before this ran: it is moving again, so it is not over.
        if (animations.current !== made || first.playState !== 'finished') return
        rest(first.playbackRate > 0)
      }
      // Coming back from the AIs held at rest, the movement starts at its far end.
      if (!on) made.forEach(animation => (animation.currentTime = Number(animation.effect?.getTiming().duration)))
    }
    for (const animation of animations.current) {
      animation.playbackRate = (on ? 1 : -1) * (quick ? QUICK : 1)
      const time = Number(animation.currentTime)
      // Playing on from an end it is already at would start it again from the other end.
      if (on ? time < Number(animation.effect?.getTiming().duration) : time > 0) animation.play()
    }
  }, [on, quick, still, parts])
}
