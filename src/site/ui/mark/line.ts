import { prefersReducedMotion } from '../../core/theme/reducedMotion'

/** From where to where a line goes, in pixels from the left of what it lies on. */
export interface Span {
  left: number
  right: number
}

/** One end of a line on its way: where it is going, how far it still was, how fast it went, and how hard it is pulled. */
interface End {
  to: number
  off: number
  speed: number
  pull: number
}

/** The end that goes ahead is pulled harder than the one behind it, so the line stretches out and is taken in again. */
const AHEAD = 46
const BEHIND = 27
const STEP = 1000 / 60
const STEPS = 17
/** The element is this wide, and is scaled. */
export const LINE_WIDE = 100

/** Where an end is after `t` seconds: a spring that never swings past, from any speed. */
const after = ({ to, off, speed, pull }: End, t: number) => {
  const drive = speed + pull * off
  const fades = Math.exp(-pull * t)
  return { at: to + (off + drive * t) * fades, speed: (drive - pull * (off + drive * t)) * fades }
}

const drawn = (left: number, right: number) => `translateX(${left.toFixed(2)}px) scaleX(${Math.max(0, (right - left) / LINE_WIDE).toFixed(4)})`

export interface Line {
  /** Runs to a place from wherever it is, at the speed it has. */
  to: (span: Span) => void
  /** Is there at once. */
  put: (span: Span) => void
  now: () => Span
}

/**
 * A line that runs. Its two ends are two springs worked out ahead of time and handed to the browser as one transform, so
 * nothing is measured, laid out or painted on the way, and a new place on the way is one movement with the last one.
 */
export function makeLine(el: HTMLElement): Line {
  let ends: { left: End; right: End } | null = null
  let run: Animation | null = null
  const at = () => {
    if (!ends) return null
    const t = run ? Number(run.currentTime ?? 0) / 1000 : 1
    return { left: after(ends.left, t), right: after(ends.right, t) }
  }
  const put = ({ left, right }: Span) => {
    run?.cancel()
    run = null
    ends = { left: { to: left, off: 0, speed: 0, pull: AHEAD }, right: { to: right, off: 0, speed: 0, pull: AHEAD } }
    el.style.transform = drawn(left, right)
  }
  return {
    put,
    now: () => {
      const is = at()
      return is ? { left: is.left.at, right: is.right.at } : { left: 0, right: 0 }
    },
    to: span => {
      const is = at()
      if (!is || prefersReducedMotion() || document.hidden || typeof el.animate !== 'function') return put(span)
      const rightward = span.left + span.right >= is.left.at + is.right.at
      const end = (from: { at: number; speed: number }, to: number, leads: boolean): End => ({ to, off: from.at - to, speed: from.speed, pull: leads ? AHEAD : BEHIND })
      const next = { left: end(is.left, span.left, !rightward), right: end(is.right, span.right, rightward) }
      const frames = Array.from({ length: STEPS }, (_, i) => {
        const t = (i * STEP) / 1000
        return { transform: i === STEPS - 1 ? drawn(span.left, span.right) : drawn(after(next.left, t).at, after(next.right, t).at) }
      })
      put(span)
      ends = next
      run = el.animate(frames, { duration: (STEPS - 1) * STEP })
      const mine = run
      mine.onfinish = () => {
        if (run === mine) run = null
      }
    },
  }
}
