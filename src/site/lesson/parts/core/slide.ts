// Things that change places are seen to travel. After each drawing, a piece that stands somewhere new starts from
// where it was and slides home. Only transform moves. The pieces must be positioned inside `root` (offsetParent).
import { prefersReducedMotion } from '../../../core/theme/reducedMotion'
import { useLayoutEffect, useRef, type RefObject } from 'react'

/** A small overshoot, then still: the same curve a key comes back up with. */
const SETTLE = 'cubic-bezier(.2, 1.25, .36, 1)'

export function useSlide(root: RefObject<HTMLElement | null>, selector: string, easing = SETTLE) {
  const last = useRef(new Map<HTMLElement, { x: number; y: number }>())
  const carried = useRef<Map<HTMLElement, { x: number; y: number }> | null>(null)
  const running = useRef(new Map<HTMLElement, Animation>())
  const size = useRef('')
  const pieces = () => [...(root.current?.querySelectorAll<HTMLElement>(selector) ?? [])]

  useLayoutEffect(() => {
    const before = last.current
    const lead = carried.current
    carried.current = null
    last.current = new Map()
    // A page that was given another size (fit.ts) has its pieces elsewhere, and none of them moved.
    const fit = root.current?.closest<HTMLElement>('.sx-lesson-column')?.style.getPropertyValue('--fit') ?? ''
    const resized = size.current !== fit
    size.current = fit
    const moved: [HTMLElement, number, number][] = []
    for (const piece of pieces()) {
      const now = { x: piece.offsetLeft, y: piece.offsetTop }
      last.current.set(piece, now)
      const was = before.get(piece)
      if (!was || resized) continue
      const by = lead?.get(piece) ?? { x: 0, y: 0 }
      const dx = was.x + by.x - now.x
      const dy = was.y + by.y - now.y
      if (Math.abs(dx) + Math.abs(dy) >= 1) moved.push([piece, dx, dy])
    }
    if (!moved.length || prefersReducedMotion()) return
    for (const [piece, dx, dy] of moved) {
      if (!piece.animate) continue
      running.current.get(piece)?.cancel()
      running.current.set(piece, piece.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
        { duration: 280, easing },
      ))
    }
  })

  return {
    /** Call as something is let go, before the change: takes the pieces' own transforms off, and slides on from there. */
    settle() {
      const base = root.current?.getBoundingClientRect()
      if (!base) return
      const seen = pieces().map(piece => ({ piece, box: piece.getBoundingClientRect() }))
      carried.current = new Map(seen.map(({ piece, box }) => [piece, { x: box.left - base.left - piece.offsetLeft, y: box.top - base.top - piece.offsetTop }]))
      for (const { piece } of seen) piece.style.transform = ''
    },
    /** How much of its way home a piece has gone, 0 to 1 and a little past it, or null when it is home. */
    progress(piece: HTMLElement): number | null {
      const animation = running.current.get(piece)
      return animation?.playState === 'running' || animation?.pending ? animation.effect?.getComputedTiming().progress ?? 0 : null
    },
  }
}
