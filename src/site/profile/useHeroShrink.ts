import { useEffect, type RefObject } from 'react'
import { logInfo } from '../log'

/** How small the orbit gets once the hero has scrolled away (a share of its size). */
export const HERO_SHRINK_MIN_SCALE = 0.55
/** Share of the hero's height the page scrolls while the orbit shrinks. */
export const HERO_SHRINK_SPAN = 0.85

/** True where CSS can drive an animation from scroll position (Chrome, Edge, Safari 26). */
export function supportsScrollTimeline(): boolean {
  try {
    return typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('animation-timeline: scroll()')
  } catch {
    return false
  }
}

/** Scroll progress through the shrink, 0 at the top to 1 once the hero has scrolled out. Pure. */
export function heroShrinkProgress(scrolled: number, spanPx: number): number {
  if (!Number.isFinite(scrolled) || !(spanPx > 0)) return 0
  return Math.max(0, Math.min(1, scrolled / spanPx))
}

/**
 * As the page scrolls, the orbit gets smaller toward the content below it,
 * and grows back as the page scrolls up (owner, 2026-12-09: smoothly and
 * continuously, both ways, never in steps). The scale is a pure function of
 * the scroll position, with transform only.
 *
 * Where the browser has scroll timelines, CSS runs it
 * (`data-hero-shrink="timeline"` in profile.css): the compositor moves it
 * with the scroll itself, so it stays smooth however busy the page is (the
 * orbit draws every frame on the main thread). Elsewhere one passive scroll
 * listener writes `--sx-hero-shrink` at most once a frame. Either way the
 * hero's height is measured by a ResizeObserver, never while scrolling (N41).
 * The motion is the scroll itself, so it runs under reduced motion too (N45).
 */
export function useHeroShrink(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = ref.current
    if (!el || typeof window === 'undefined') return
    let span = 1
    let frame = 0
    let last = -1
    // The element that scrolls the page: the window, or a frame pane around
    // the hero (learned from the first scroll event that moves it).
    let scroller: Element | null = null
    const timeline = supportsScrollTimeline()

    const update = () => {
      frame = 0
      const scrolled = scroller ? scroller.scrollTop : window.scrollY
      const rounded = Math.round(heroShrinkProgress(scrolled, span) * 1000) / 1000
      if (rounded === last) return
      last = rounded
      el.style.setProperty('--sx-hero-shrink', String(rounded))
    }
    const measure = () => {
      span = Math.max(1, Math.round(el.offsetHeight * HERO_SHRINK_SPAN))
      el.style.setProperty('--sx-hero-span', `${span}px`)
      if (!timeline) update()
    }
    measure()
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    ro?.observe(el)

    if (timeline) {
      el.dataset.heroShrink = 'timeline'
      logInfo('profile', 'profile.hero_shrink_mode', 'The Profile hero shrinks on a scroll timeline.', { mode: 'timeline' })
      return () => {
        ro?.disconnect()
        delete el.dataset.heroShrink
      }
    }

    el.dataset.heroShrink = 'script'
    const schedule = (event?: Event) => {
      const target = event?.target
      if (target instanceof Element) {
        if (!target.contains(el)) return
        scroller = target
      } else if (event?.type === 'scroll') {
        scroller = null
      }
      if (frame) return
      frame = window.requestAnimationFrame(update)
    }
    // Capture catches whichever element scrolls (the window or a frame pane).
    document.addEventListener('scroll', schedule, { capture: true, passive: true })
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      ro?.disconnect()
      document.removeEventListener('scroll', schedule, { capture: true })
      delete el.dataset.heroShrink
    }
  }, [ref])
}
