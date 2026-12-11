import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

/**
 * The Sign In window's two motions. Both move only transform, opacity and
 * clip-path, so the browser never lays the page out again while they play.
 */

/** Where the browser cannot list animations: the longest closing in signInWindow.css, plus a margin. */
export const CRT_CLOSE_FALLBACK_MS = 560

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function isAnimating(node: HTMLElement | null): boolean {
  if (!node || typeof window.getComputedStyle !== 'function') return false
  const name = window.getComputedStyle(node).animationName
  return Boolean(name && name !== 'none')
}

export interface CrtPresence {
  /** Mounted: open, or still playing its closing. */
  present: boolean
  state: 'open' | 'closed'
  /** The element whose closing animation ends the window's life. */
  setNode: (node: HTMLElement | null) => void
}

/**
 * Keeps the window mounted while its "CRT turning off" plays, then unmounts it
 * and calls `onGone`. Where nothing animates (tests, a missing stylesheet) it
 * unmounts at once.
 */
export function useCrtPresence(open: boolean, onGone: () => void): CrtPresence {
  const [present, setPresent] = useState(open)
  const nodeRef = useRef<HTMLElement | null>(null)
  const wasPresentRef = useRef(open)
  const onGoneRef = useRef(onGone)
  onGoneRef.current = onGone

  if (open && !present) setPresent(true)

  useEffect(() => {
    if (open || !present) return
    const node = nodeRef.current
    if (!isAnimating(node)) {
      setPresent(false)
      return
    }
    let cancelled = false
    const done = () => {
      if (!cancelled) setPresent(false)
    }
    // Wait for the closing itself: every animation on the element, however
    // long it takes (a slow device, a paused inspector). Cancelled counts as done.
    if (typeof node!.getAnimations === 'function') {
      const running = node!.getAnimations()
      if (running.length > 0) {
        void Promise.all(running.map(anim => anim.finished.catch(() => undefined))).then(done)
        return () => {
          cancelled = true
        }
      }
    }
    const onEnd = (event: AnimationEvent) => {
      if (event.target === node && event.animationName.endsWith('-out')) done()
    }
    node!.addEventListener('animationend', onEnd)
    const timer = window.setTimeout(done, CRT_CLOSE_FALLBACK_MS)
    return () => {
      cancelled = true
      node!.removeEventListener('animationend', onEnd)
      window.clearTimeout(timer)
    }
  }, [open, present])

  useEffect(() => {
    if (present) {
      wasPresentRef.current = true
      return
    }
    if (!wasPresentRef.current) return
    wasPresentRef.current = false
    onGoneRef.current()
  }, [present])

  const setNode = useCallback((node: HTMLElement | null) => {
    nodeRef.current = node
  }, [])

  return { present, state: open ? 'open' : 'closed', setNode }
}

export interface FollowHeightRefs {
  /** Centred in the viewport: slides so the window's top edge does not jump. */
  stage: RefObject<HTMLElement>
  /** The window: its height is measured, and it clips content while it grows. */
  surface: RefObject<HTMLElement>
  /** The frame's straight sides: stretched in height. */
  mid: RefObject<HTMLElement>
  /** The frame's bottom edge with its two corners: slid up or down. */
  bottom: RefObject<HTMLElement>
}

/** The frame's corner pieces are this tall; the sides fill the rest. */
export const FRAME_CAP_PX = 24
export const FOLLOW_MS = 320
const FOLLOW_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'

function translateYOf(node: HTMLElement): number {
  const value = window.getComputedStyle(node).transform
  if (!value || value === 'none') return 0
  const match = /matrix(3d)?\(([^)]+)\)/.exec(value)
  if (!match) return 0
  const parts = match[2]!.split(',').map(Number)
  const ty = match[1] ? parts[13] : parts[5]
  return Number.isFinite(ty) ? ty! : 0
}

/**
 * When the window's content changes height (Clerk loads, moves to its next
 * step, shows an error), the window follows instead of jumping:
 *   - the bottom edge slides from where it was to where it now is;
 *   - the sides stretch between the fixed top and the moving bottom;
 *   - while growing, the new content is clipped at the moving edge;
 *   - the window stays centred by sliding by half the change.
 * A change of width (the browser window resized) snaps, so nothing chases a
 * drag. With reduced motion every change snaps.
 */
export function useFollowHeight(refs: FollowHeightRefs, enabled: boolean): void {
  const lastRef = useRef<{ h: number; w: number } | null>(null)
  const animsRef = useRef<Animation[]>([])

  useLayoutEffect(() => {
    if (!enabled) {
      lastRef.current = null
      return
    }
    const surface = refs.surface.current
    if (!surface || typeof ResizeObserver === 'undefined') return

    const cancelAll = () => {
      for (const anim of animsRef.current) anim.cancel()
      animsRef.current = []
    }

    const observer = new ResizeObserver(() => {
      const stage = refs.stage.current
      const mid = refs.mid.current
      const bottom = refs.bottom.current
      const h = surface.offsetHeight
      const w = surface.offsetWidth
      const last = lastRef.current
      lastRef.current = { h, w }
      if (!last || !stage || !mid || !bottom) return
      if (last.w !== w || prefersReducedMotion() || typeof surface.animate !== 'function') {
        cancelAll()
        return
      }
      if (last.h === h) return

      // Where the edges are on screen right now, mid-animation included.
      const bottomOffset = translateYOf(bottom)
      const stageOffset = translateYOf(stage)
      const visibleH = last.h + bottomOffset
      cancelAll()
      if (Math.abs(visibleH - h) < 0.5) return

      const sides = h - 2 * FRAME_CAP_PX
      const fromSides = visibleH - 2 * FRAME_CAP_PX
      const options: KeyframeAnimationOptions = { duration: FOLLOW_MS, easing: FOLLOW_EASE }
      const anims: Animation[] = []
      anims.push(
        bottom.animate(
          [{ transform: `translateY(${visibleH - h}px)` }, { transform: 'translateY(0px)' }],
          options,
        ),
      )
      if (sides > 0 && fromSides > 0) {
        anims.push(
          mid.animate(
            [{ transform: `scaleY(${fromSides / sides})` }, { transform: 'scaleY(1)' }],
            options,
          ),
        )
      }
      anims.push(
        stage.animate(
          [
            { transform: `translateY(${stageOffset + (h - last.h) / 2}px)` },
            { transform: 'translateY(0px)' },
          ],
          options,
        ),
      )
      if (h > visibleH) {
        anims.push(
          surface.animate(
            [
              { clipPath: `inset(0px 0px ${h - visibleH}px 0px)` },
              { clipPath: 'inset(0px 0px 0px 0px)' },
            ],
            options,
          ),
        )
      }
      animsRef.current = anims
    })
    observer.observe(surface)
    return () => {
      observer.disconnect()
      cancelAll()
      lastRef.current = null
    }
  }, [enabled, refs.surface, refs.stage, refs.mid, refs.bottom])
}
