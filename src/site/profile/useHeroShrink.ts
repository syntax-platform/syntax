import { useEffect, type RefObject } from 'react'

/** How small the orbit gets once the hero has scrolled away (a share of its size). */
export const HERO_SHRINK_MIN_SCALE = 0.55

/**
 * As the page scrolls, the orbit gets smaller and the content below follows
 * it (owner, 2026-12-09). Writes `--sx-hero-shrink` (0 at the top, 1 once the
 * hero has scrolled out) on the hero element; CSS turns it into a scale
 * anchored at the hero's bottom, so the orbit shrinks toward the content
 * under it. One passive scroll listener, one write per frame at most, no
 * React renders while scrolling. The motion is the scroll itself, so it runs
 * under reduced motion too (N45).
 */
export function useHeroShrink(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = ref.current
    if (!el || typeof window === 'undefined') return
    let frame = 0
    let last = -1
    // The element that scrolls the page: the window, or a frame pane around
    // the hero (learned from the first scroll event that moves it).
    let scroller: Element | null = null
    const update = () => {
      frame = 0
      // The hero opens the page, so how far the page has scrolled is how far
      // the hero has moved up.
      const scrolled = scroller ? scroller.scrollTop : window.scrollY
      const span = Math.max(1, el.offsetHeight * 0.85)
      const progress = Math.max(0, Math.min(1, scrolled / span))
      const rounded = Math.round(progress * 1000) / 1000
      if (rounded === last) return
      last = rounded
      el.style.setProperty('--sx-hero-shrink', String(rounded))
    }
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
    update()
    // Capture catches whichever element scrolls (the window or a frame pane).
    document.addEventListener('scroll', schedule, { capture: true, passive: true })
    window.addEventListener('resize', schedule, { passive: true })
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      document.removeEventListener('scroll', schedule, { capture: true })
      window.removeEventListener('resize', schedule)
    }
  }, [ref])
}

