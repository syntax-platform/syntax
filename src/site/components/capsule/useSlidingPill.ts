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
 * the first paint and glides only after that (see capsule.css).
 */
export function useSlidingPill<K extends string>(
  activeKey: K,
  observe: readonly RefObject<HTMLElement | null>[],
): SlidingPill<K> {
  const items = useRef(new Map<K, HTMLElement>())
  const refCallbacks = useRef(new Map<K, (el: HTMLElement | null) => void>())
  const [rect, setRect] = useState({ left: 0, width: 0 })
  const [ready, setReady] = useState(false)

  const measure = useCallback(() => {
    const el = items.current.get(activeKey)
    if (!el) return
    const left = el.offsetLeft
    const width = el.offsetWidth
    setRect(prev => (prev.left === left && prev.width === width ? prev : { left, width }))
  }, [activeKey])

  useLayoutEffect(() => {
    measure()
  })

  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(frame)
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
