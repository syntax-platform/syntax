import { useEffect, useRef, type RefObject } from 'react'
import { outOfSight } from './useInView'

let sized = 0
if (typeof window !== 'undefined') window.addEventListener('resize', () => { sized += 1 }, { passive: true })

/**
 * Marks `row` with `data-stuck` while it is held under the site's bar. It happens in the middle of a scroll, so nothing is
 * drawn again for it, and the marker `edge` just above the row says when, so nothing is measured either.
 * How tall the bar is stands in the marker's own style, and is asked for once for each size of window: to ask in a press
 * works out every style of the page before its first picture. `by` is how many px before the bar it counts as held.
 */
export function useHeld(edge: RefObject<HTMLElement | null>, row: RefObject<HTMLElement | null>, by = 0): void {
  const known = useRef<{ sized: number; bar: number } | null>(null)
  useEffect(() => {
    const marker = edge.current
    if (!marker || typeof IntersectionObserver === 'undefined') return
    if (known.current?.sized !== sized) known.current = { sized, bar: parseFloat(getComputedStyle(marker).scrollMarginTop) || 0 }
    const line = known.current.bar + by
    const watch = new IntersectionObserver(([entry]) => {
      if (entry && !outOfSight(marker)) row.current?.toggleAttribute('data-stuck', !entry.isIntersecting && entry.boundingClientRect.top <= line)
    }, { rootMargin: `${-line}px 0px 0px` })
    watch.observe(marker)
    return () => watch.disconnect()
  }, [edge, row, by])
}
