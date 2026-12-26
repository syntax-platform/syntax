import { useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { Sheet } from './view'

/** The room the page gives the drawing, once it is known. */
export function useSheet() {
  const ref = useRef<HTMLDivElement>(null)
  const [sheet, setSheet] = useState<Sheet>()
  useLayoutEffect(() => {
    const box = ref.current
    if (!box || typeof ResizeObserver === 'undefined') return
    const read = () => {
      const [width, height] = [box.clientWidth, box.clientHeight]
      const text = parseFloat(getComputedStyle(box).getPropertyValue('--draw-number')) || undefined
      if (width && height) setSheet(old => (old?.width === width && old.height === height && old.text === text ? old : { width, height, text }))
    }
    read()
    // Drawn at its new size before the frame is seen, also where that size is moved to.
    const watch = new ResizeObserver(() => flushSync(read))
    watch.observe(box)
    return () => watch.disconnect()
  }, [])
  return [ref, sheet] as const
}
