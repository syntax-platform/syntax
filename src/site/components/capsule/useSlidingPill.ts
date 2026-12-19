// Only the site menu (SiteMenu.tsx) still uses this. Every other pill is ui/tabs; delete this when the menu moves.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import './slidingPill.css'

export interface SlidingPill<K extends string> {
  /** Ref callback for each choice, keyed by its value. */
  register: (key: K) => (el: HTMLElement | null) => void
  /** The element for a key, for focus and scrolling. */
  itemFor: (key: K) => HTMLElement | undefined
  /** Style for the measured pill. */
  pillStyle: CSSProperties
  /** Ref for the pill element, so its first placement can be written before the first paint. */
  pillRef: (el: HTMLElement | null) => void
  /** True after the first placement; the capsule sets data-ready from it. */
  ready: boolean
  /** Measure again, for callers that change layout on their own. */
  measure: () => void
}

/**
 * Places one raised pill under the active choice of a capsule and keeps it
 * there when the capsule or its words change size. The pill is placed before
 * the first paint and glides only after that (see capsule.css). If the
 * previously active tab unmounted (for example a transient course tab), the
 * pill snaps cleanly onto the new active tab instead of gliding from outside
 * the capsule.
 */
function pillStyleFor(rect: { left: number; width: number }): { inlineSize: string | undefined; transform: string } {
  return {
    inlineSize: rect.width > 0 ? `${rect.width}px` : undefined,
    transform: `translateX(${rect.left}px)`,
  }
}

export function useSlidingPill<K extends string>(
  activeKey: K | null,
  observe: readonly RefObject<HTMLElement | null>[],
): SlidingPill<K> {
  const items = useRef(new Map<K, HTMLElement>())
  const refCallbacks = useRef(new Map<K, (el: HTMLElement | null) => void>())
  const prevActiveKeyRef = useRef<K | null>(activeKey)
  const [rect, setRect] = useState({ left: 0, width: 0 })
  const [ready, setReady] = useState(false)

  const pillEl = useRef<HTMLElement | null>(null)
  const pillRef = useCallback((el: HTMLElement | null) => {
    pillEl.current = el
  }, [])

  const readRect = useCallback((): { left: number; width: number } | null => {
    if (activeKey === null) return { left: 0, width: 0 }
    const el = items.current.get(activeKey)
    if (!el) return null
    return { left: el.offsetLeft, width: el.offsetWidth }
  }, [activeKey])

  const measure = useCallback(() => {
    const next = readRect()
    if (!next) return
    setRect(prev => (prev.left === next.left && prev.width === next.width ? prev : next))
  }, [readRect])

  // On mount the first placement waits for the ResizeObserver's first report,
  // which the browser delivers after its own layout and before the first
  // paint. Reading offsetLeft here instead would force the whole page's first
  // layout inside React's commit and make that one task far longer. Later
  // changes of the active choice still measure right here.
  const placedByObserverRef = useRef(false)
  const mountedRef = useRef(false)

  useLayoutEffect(() => {
    const firstRun = !mountedRef.current
    mountedRef.current = true
    if (firstRun && typeof ResizeObserver !== 'undefined') {
      placedByObserverRef.current = true
      return undefined
    }
    const prevKey = prevActiveKeyRef.current
    const prevUnmounted =
      prevKey !== null && prevKey !== activeKey && !items.current.has(prevKey)
    const appearedFromNone = prevKey === null && activeKey !== null
    prevActiveKeyRef.current = activeKey

    if (prevUnmounted || appearedFromNone) {
      setReady(false)
    }

    measure()

    if (prevUnmounted || appearedFromNone) {
      const frame = requestAnimationFrame(() => setReady(true))
      return () => cancelAnimationFrame(frame)
    }
    return undefined
  }, [measure, activeKey])

  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(frame)
  }, [])

  // Created in a layout effect so its first report arrives in the first frame,
  // after the browser's layout and before paint. That first report writes the
  // pill's style straight onto the element, so the pill is already under the
  // active choice when the capsule first appears, and then lets React catch up
  // with the same values. (A synchronous React render here would also flush
  // every pending effect of the page into this frame.)
  const measureRef = useRef(measure)
  measureRef.current = measure
  const readRectRef = useRef(readRect)
  readRectRef.current = readRect
  useLayoutEffect(() => {
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      if (placedByObserverRef.current) {
        placedByObserverRef.current = false
        const next = readRectRef.current()
        const pill = pillEl.current
        if (next && pill) {
          const style = pillStyleFor(next)
          pill.style.inlineSize = style.inlineSize ?? ''
          pill.style.transform = style.transform
        }
      }
      measureRef.current()
    })
    for (const ref of observe) {
      if (ref.current) observer.observe(ref.current)
    }
    return () => observer.disconnect()
    // The refs are stable objects; their elements exist after mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const register = useCallback((key: K) => {
    let callback = refCallbacks.current.get(key)
    if (!callback) {
      callback = (el: HTMLElement | null) => {
        if (el) items.current.set(key, el)
        else items.current.delete(key)
      }
      refCallbacks.current.set(key, callback)
    }
    return callback
  }, [])

  const itemFor = useCallback((key: K) => items.current.get(key), [])

  return {
    register,
    itemFor,
    pillStyle: pillStyleFor(rect),
    pillRef,
    ready,
    measure,
  }
}
