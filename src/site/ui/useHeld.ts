import { useEffect, useRef, useState, type RefObject } from 'react'

let sized = 0
if (typeof window !== 'undefined') window.addEventListener('resize', () => { sized += 1 }, { passive: true })

/**
 * Whether the row under `edge` is held under the site's bar. The marker says when, so nothing is measured while scrolling.
 * How tall the bar is stands in the marker's own style, and is asked for once for each size of window: to ask in a press
 * works out every style of the page before its first picture. `by` is how many px before the bar it counts as held.
 */
export function useHeld(edge: RefObject<HTMLElement | null>, by = 0): boolean {
  const [held, setHeld] = useState(false)
  const known = useRef<{ sized: number; bar: number } | null>(null)
  useEffect(() => {
    const marker = edge.current
    if (!marker || typeof IntersectionObserver === 'undefined') return
    if (known.current?.sized !== sized) known.current = { sized, bar: parseFloat(getComputedStyle(marker).scrollMarginTop) || 0 }
    const line = known.current.bar + by
    const watch = new IntersectionObserver(([entry]) => entry && setHeld(!entry.isIntersecting && entry.boundingClientRect.top <= line), { rootMargin: `${-line}px 0px 0px` })
    watch.observe(marker)
    return () => watch.disconnect()
  }, [edge, by])
  return held
}
