import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'

export interface SlidingPill<K extends string> {
  /** Ref callback for each choice, keyed by its value. */
  register: (key: K) => (el: HTMLElement | null) => void
  /** The element for a key, for focus and scrolling. */
  itemFor: (key: K) => HTMLElement | undefined
  /** Style for the measured pill. */
  pillStyle: CSSProperties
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
export function useSlidingPill<K extends string>(
  activeKey: K | null,
  observe: readonly RefObject<HTMLElement | null>[],
): SlidingPill<K> {
  const items = useRef(new Map<K, HTMLElement>())
  const refCallbacks = useRef(new Map<K, (el: HTMLElement | null) => void>())
  const prevActiveKeyRef = useRef<K | null>(activeKey)
  const mountedRef = useRef(false)
  const [rect, setRect] = useState({ left: 0, width: 0 })
  const [ready, setReady] = useState(false)

  const measure = useCallback(() => {
    if (activeKey === null) {
      setRect(prev => (prev.left === 0 && prev.width === 0 ? prev : { left: 0, width: 0 }))
      return
    }
    const el = items.current.get(activeKey)
    if (!el) return
    const left = el.offsetLeft
    const width = el.offsetWidth
    setRect(prev => (prev.left === left && prev.width === width ? prev : { left, width }))
  }, [activeKey])

  // On subsequent activeKey changes, measure synchronously in useLayoutEffect so
  // the pill glides immediately. On the very first mount, defer measurement to
  // useEffect so reading offsetLeft/offsetWidth does not force a full-page
  // synchronous layout inside React's initial commit task.
  useLayoutEffect(() => {
    if (!mountedRef.current) return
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
    mountedRef.current = true
    measure()
    const frame = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(frame)
    // Run initial measurement once after mount; later activeKey changes are
    // handled synchronously in useLayoutEffect above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => measure())
    for (const ref of observe) {
      if (ref.current) observer.observe(ref.current)
    }
    return () => observer.disconnect()
    // The refs are stable objects; their elements exist after mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure])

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
    pillStyle: {
      inlineSize: rect.width > 0 ? `${rect.width}px` : undefined,
      transform: `translateX(${rect.left}px)`,
    },
    ready,
    measure,
  }
}
