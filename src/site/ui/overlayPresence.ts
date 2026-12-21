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
 * CSS exit animation plays. Unmounts right after closing under reduced motion or
 * when no CSS animation is active (such as jsdom unit tests).
 */
export function useOverlayPresence<T extends HTMLElement = HTMLElement>(
  open: boolean,
  exitFallbackMs = EXIT_FALLBACK_MS,
): OverlayPresence<T> {
  const nodeRef = useRef<T | null>(null)
  // Mounted: true from the moment it opens until its exit has played. Opening mounts at once, in the same render.
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)

  // Closing waits until the closed state is on screen, then lets the exit play out, or unmounts at once when there is
  // none (reduced motion, or no CSS as in unit tests).
  useEffect(() => {
    if (open || !mounted) return
    const node = nodeRef.current
    if (!canAnimateExit(node)) {
      setMounted(false)
      return
    }
    const onEnd = (event: Event) => {
      if (event.target === node) setMounted(false)
    }
    node?.addEventListener('animationend', onEnd)
    const timer = window.setTimeout(() => setMounted(false), exitFallbackMs)
    return () => {
      node?.removeEventListener('animationend', onEnd)
      window.clearTimeout(timer)
    }
  }, [open, mounted, exitFallbackMs])

  const setNode = useCallback((node: T | null) => {
    nodeRef.current = node
  }, [])

  const onAnimationEnd = useCallback(
    (event: AnimationEvent<HTMLElement>) => {
      if (!open && event.target === event.currentTarget) setMounted(false)
    },
    [open],
  )

  return {
    present: open || mounted,
    state: open ? 'open' : 'closed',
    setNode,
    onAnimationEnd,
  }
}
