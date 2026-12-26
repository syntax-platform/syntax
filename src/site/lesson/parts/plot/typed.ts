// What is typed under a graph, on its way. A line turns into the next one as it is typed. A side grows from its corner when
// it is checked, and stops short, fits, or runs past. Only the drawing takes time: the check uses what is typed.
import { useLayoutEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'

export interface Typed {
  curves: Record<string, (x: number) => number>
  shapes: (readonly (readonly [number, number])[])[]
}
/** A side on its way: out from its corner, or back into it before another try. */
export interface Growth { way: 'out' | 'back'; fits: boolean; done(): void }

/** Between two keys, in milliseconds: over before the next one of a fast hand. */
const TURN = 170
const GROW = 640
const BACK = 240

/** Fast at first and soft at the end. */
const soft = (part: number) => 1 - (1 - part) ** 4
/** The same, and what fits goes a little too far and settles into its place. */
const settling = (part: number) => 1 + 1.9 * (part - 1) ** 3 + 0.9 * (part - 1) ** 2

const between = (from: number, to: number, part: number) => from + (to - from) * part

/** What is drawn when `part` of the way is done. A shape that was not there grows out of its first place. */
export function mixed(from: Typed, to: Typed, part: number): Typed {
  if (part === 1) return to
  const same = from.shapes.length === to.shapes.length
  return {
    curves: Object.fromEntries(Object.entries(to.curves).map(([name, now]) => {
      const was = from.curves[name]
      return [name, was ? (x: number) => between(was(x), now(x), part) : now]
    })),
    shapes: to.shapes.map((at, i) => at.map(([x, y], j) => {
      const [fromX, fromY] = (same ? from.shapes[i]![j] : undefined) ?? at[0]!
      return [between(fromX, x, part), between(fromY, y, part)] as const
    })),
  }
}
const NOTHING: Typed = { curves: {}, shapes: [] }

/** `key` is another one whenever something else is typed or drawn. */
export function useTyped(now: Typed, key: unknown, growth?: Growth | null): Typed {
  const [part, setPart] = useState(1)
  const from = useRef(now)
  const last = useRef(now)
  const seen = useRef({ key, growth })
  const drawn = mixed(from.current, now, part)
  useLayoutEffect(() => {
    if (seen.current.key === key && seen.current.growth === growth) return
    // What has grown stays when the verdict comes.
    const over = seen.current.key === key && !growth
    seen.current = { key, growth }
    if (over) return
    if (prefersReducedMotion()) { setPart(1); growth?.done(); return }
    from.current = growth ? NOTHING : last.current
    const [long, ease] = !growth ? [TURN, soft] : growth.way === 'back' ? [BACK, (part: number) => 1 - soft(part)] : [GROW, growth.fits ? settling : soft]
    setPart(ease(0))
    let start = 0
    let frame = requestAnimationFrame(function step(time) {
      start ||= time - 8
      const gone = Math.min(1, (time - start) / long)
      setPart(ease(gone))
      if (gone < 1) frame = requestAnimationFrame(step)
      else growth?.done()
    })
    return () => cancelAnimationFrame(frame)
  }, [key, growth])
  useLayoutEffect(() => { last.current = drawn })
  return drawn
}
