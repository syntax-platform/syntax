import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import { groundPath, leftEdge, linePath, type CellSize } from './cell'

const DIVIDES_MS = 540
const FUSES_MS = 460
const LEANS_MS = 150

/** Dividing it gathers, pulls, lets go a little too far and settles. */
const divides = (t: number) => (t < 0.76 ? 1.06 * smooth(t / 0.76) : 1.06 - 0.06 * smooth((t - 0.76) / 0.24))
const smooth = (t: number) => t * t * (3 - 2 * t)
const eases = (t: number) => 1 - (1 - t) ** 3

export type Lean = 'none' | 'over' | 'down'
/** Pointed at, the house leans to the names; held down, a thread forms between them. */
const LEANS: Record<Lean, number> = { none: 1, over: 0.93, down: 0.785 }

export interface Division {
  /** It was measured again: drawn as it is just now, for its new size. */
  size: (size: CellSize) => void
  to: (p: 0 | 1, at?: 'once') => void
  lean: (lean: Lean) => void
  stop: () => void
  /** For the workshop page: stands it at any value. */
  hold: (p: number) => void
}

/**
 * Draws the left end of the row (cell.ts) and moves it from wherever it is. The clock is an animation of the browser's
 * own, so slowing or pausing a page's movements slows and pauses this with them. For each picture two paths are set and
 * nothing is laid out.
 */
export function makeDivision(root: HTMLElement): Division {
  const find = (selector: string) => root.querySelector<SVGElement>(selector)
  const [ground, line, ear] = [find('.sx-dock-left path'), find('.sx-dock-line path'), find('.sx-dock-left g > g')]
  let size: CellSize | null = null
  let p = 0
  let target = 0
  let clock: Animation | null = null
  let frame = 0

  const draw = () => {
    root.toggleAttribute('data-divided', p > 0)
    if (!size) return
    const { path, width } = linePath(size, p)
    ground?.setAttribute('d', groundPath(size, p))
    ear?.setAttribute('transform', `translate(${leftEdge(size, p).toFixed(2)} 0)`)
    line?.setAttribute('d', path)
    line?.setAttribute('stroke-width', width.toFixed(2))
  }
  const stop = () => {
    cancelAnimationFrame(frame)
    clock?.cancel()
    clock = null
  }
  const run = (to: number, ms: number, ease: (t: number) => number) => {
    stop()
    target = to
    const from = p
    if (from === to) return
    if (prefersReducedMotion() || document.hidden || typeof root.animate !== 'function') {
      p = to
      return draw()
    }
    // Part of the way takes part of the time, but never so little that it jumps.
    clock = root.animate([], { duration: ms * Math.max(0.45, Math.min(1, Math.abs(to - from))) })
    const step = () => {
      const t = clock?.effect?.getComputedTiming().progress ?? 1
      p = t >= 1 ? to : from + (to - from) * ease(t)
      draw()
      if (t < 1) frame = requestAnimationFrame(step)
      else clock = null
    }
    frame = requestAnimationFrame(step)
  }

  return {
    size: next => {
      size = next
      draw()
    },
    to: (to, at) => {
      if (at === 'once') {
        stop()
        target = p = to
        draw()
      } else if (Math.round(target) !== to || (to === 1 && target !== 1)) {
        run(to, to ? DIVIDES_MS : FUSES_MS, to ? divides : smooth)
      }
    },
    lean: lean => {
      // Only what stands apart can lean; one that is still on its way goes on.
      if (Math.round(target) !== 1 || (target === 1 && p !== 1)) return
      run(LEANS[lean], LEANS_MS, eases)
    },
    stop,
    hold: to => {
      stop()
      target = p = to
      draw()
    },
  }
}
