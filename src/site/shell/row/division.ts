import { groundPath, leftEdge, type CellSize } from './cell'
import { makeClock } from './clock'

const DIVIDES_MS = 340
const FUSES_MS = 280
const LEANS_MS = 150

/** Dividing it gathers, pulls, lets go a little too far and settles. */
const divides = (t: number) => (t < 0.76 ? 1.06 * smooth(t / 0.76) : 1.06 - 0.06 * smooth((t - 0.76) / 0.24))
const smooth = (t: number) => t * t * (3 - 2 * t)
const eases = (t: number) => 1 - (1 - t) ** 3

export type Lean = 'none' | 'over' | 'down'
/** Pointed at, the house's ground leans to the names; held down, a thread forms between them. */
const LEANS: Record<Lean, number> = { none: 1, over: 0.93, down: 0.785 }

export interface Division {
  /** It was measured again: drawn as it is just now, for its new size. */
  size: (size: CellSize) => void
  /** `after` this many milliseconds, when what stands there has gone. */
  to: (p: 0 | 1, at: 'once' | { after: number }) => void
  lean: (lean: Lean) => void
  stop: () => void
  /** For the workshop page: stands it at any value. */
  hold: (p: number) => void
}

/** Draws the left end of the row's ground (cell.ts) and moves it from wherever it is. For each picture one path is set and nothing is laid out. */
export function makeDivision(root: HTMLElement): Division {
  const find = (selector: string) => root.querySelector<SVGElement>(selector)
  const [ground, ear] = [find('.sx-dock-left path'), find('.sx-dock-left g > g')]
  const clock = makeClock(root)
  let size: CellSize | null = null
  let p = 0
  let target = 0

  const draw = () => {
    if (!size) return
    ground?.setAttribute('d', groundPath(size, p))
    ear?.setAttribute('transform', `translate(${leftEdge(size, p).toFixed(2)} 0)`)
  }
  const hold = (to: number) => {
    clock.stop()
    target = p = to
    draw()
  }
  const run = (to: number, ms: number, ease: (t: number) => number, after = 0) => {
    target = to
    const from = p
    if (from === to) return clock.stop()
    // Part of the way takes part of the time, but never so little that it jumps.
    const all = after + ms * Math.max(0.45, Math.min(1, Math.abs(to - from)))
    clock.run(all, t => {
      p = t >= 1 ? to : from + (to - from) * ease(Math.max(0, (t * all - after) / (all - after)))
      draw()
    })
  }

  return {
    size: next => {
      size = next
      draw()
    },
    to: (to, at) => {
      if (at === 'once') hold(to)
      else if (target !== to) run(to, to ? DIVIDES_MS : FUSES_MS, to ? divides : smooth, at.after)
    },
    lean: lean => {
      // Only what stands apart can lean; one that is still on its way goes on.
      if (Math.round(target) !== 1 || (target === 1 && p !== 1)) return
      run(LEANS[lean], LEANS_MS, eases)
    },
    stop: clock.stop,
    hold,
  }
}
