import { useLayoutEffect, useRef, useState } from 'react'
import { whenIdle } from '../../../core/whenIdle'
import { useUnhurried } from '../../../shell/behind'
import type { Sheet } from './view'

/** The room the page gives the drawing, once it is known. */
export function useSheet() {
  const unhurried = useUnhurried()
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
    // While nobody waits, the page tries out its sizes first (fit.ts), and the graph is drawn once for the last of them.
    let off = () => {}
    const heard = unhurried ? () => {
      off()
      off = whenIdle(read, 'settle')
    } : read
    heard()
    const watch = new ResizeObserver(heard)
    watch.observe(box)
    return () => {
      off()
      watch.disconnect()
    }
  }, [unhurried])
  return [ref, sheet] as const
}
