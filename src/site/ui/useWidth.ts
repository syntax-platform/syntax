import { useLayoutEffect, useRef, useState, type RefObject } from 'react'

/** How wide an element is, known before the first paint and kept as its window is dragged. 0 in a browser that cannot say. */
export function useWidth<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    // Hidden behind another page an element has no width; it keeps the one it had, so nothing is laid out again.
    const measure = () => el.clientWidth > 0 && setWidth(el.clientWidth)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  return [ref, width]
}
