import { useLayoutEffect, useRef, useState } from 'react'

const CELL = 13
const GAP = 3
const RAIL = 32

/**
 * Desk: every week, squares grown so the row meets both edges.
 * Narrow: as many recent weeks as fit at 13px, still edge to edge, no scroll.
 * A zero width (tests, before layout) keeps every week.
 */
export function useCalendarFit(totalWeeks: number) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState({ visibleWeeks: totalWeeks, cell: CELL })

  useLayoutEffect(() => {
    const node = hostRef.current
    if (!node) return
    const apply = () => {
      const width = node.clientWidth - RAIL
      if (width <= GAP) {
        setFit({ visibleWeeks: totalWeeks, cell: CELL })
        return
      }
      const natural = totalWeeks * CELL + Math.max(0, totalWeeks - 1) * GAP
      if (width >= natural) {
        const cell = (width - (totalWeeks - 1) * GAP) / totalWeeks
        setFit({ visibleWeeks: totalWeeks, cell })
        return
      }
      const visibleWeeks = Math.max(1, Math.floor((width + GAP) / (CELL + GAP)))
      const cell = (width - (visibleWeeks - 1) * GAP) / visibleWeeks
      setFit({ visibleWeeks, cell })
    }
    apply()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(apply)
    observer.observe(node)
    return () => observer.disconnect()
  }, [totalWeeks])

  return { hostRef, visibleWeeks: fit.visibleWeeks, cell: fit.cell }
}
