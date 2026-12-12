import { useCallback, useEffect, useRef, useState, type AnimationEvent } from 'react'

export interface OverlayPresence<T extends HTMLElement = HTMLElement> {
  present: boolean
  state: 'open' | 'closed'
  setNode: (node: T | null) => void
  onAnimationEnd: (event: AnimationEvent<HTMLElement>) => void
}

const EXIT_FALLBACK_MS = 180

function canAnimateExit(node: HTMLElement | null): boolean {
  if (!node || typeof window === 'undefined') return false
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return false
  }
  if (typeof window.getComputedStyle !== 'function') return false
  const animName = window.getComputedStyle(node).animationName
  return Boolean(animName && animName !== 'none')
}

/**
 * Keeps an overlay mounted briefly with `data-state="closed"` while its shared
 * CSS exit animation plays. Unmounts synchronously under reduced motion or when
 * no CSS animation is active (such as jsdom unit tests).
 */
export function useOverlayPresence<T extends HTMLElement = HTMLElement>(
  open: boolean,
  exitFallbackMs = EXIT_FALLBACK_MS,
): OverlayPresence<T> {
  const nodeRef = useRef<T | null>(null)
  const [exiting, setExiting] = useState(false)
  const [prevOpen, setPrevOpen] = useState(open)

  if (open !== prevOpen) {
    setPrevOpen(open)
    if (open) {
      if (exiting) setExiting(false)
    } else if (canAnimateExit(nodeRef.current)) {
      setExiting(true)
    }
  }

  useEffect(() => {
    if (!exiting) return
    const node = nodeRef.current
    const onEnd = (event: Event) => {
      if (event.target === node) {
        setExiting(false)
      }
    }
    node?.addEventListener('animationend', onEnd)
    const timer = window.setTimeout(() => setExiting(false), exitFallbackMs)
    return () => {
      node?.removeEventListener('animationend', onEnd)
      window.clearTimeout(timer)
    }
  }, [exiting, exitFallbackMs])

  const setNode = useCallback((node: T | null) => {
    nodeRef.current = node
  }, [])

  const onAnimationEnd = useCallback(
    (event: AnimationEvent<HTMLElement>) => {
      if (event.target === event.currentTarget) {
        setExiting(false)
      }
    },
    [],
  )

  return {
    present: open || exiting,
    state: open ? 'open' : 'closed',
    setNode,
    onAnimationEnd,
  }
}
