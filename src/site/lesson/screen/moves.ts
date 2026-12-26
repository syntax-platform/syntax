// What moves when a page changes or is judged. Pages move by transform and opacity only.
import { useLayoutEffect, useRef, type RefObject } from 'react'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'

const OUT = 'cubic-bezier(.2,.8,.2,1)'
/** Room between the lowest answer and the shelf after a check. */
const CLEAR = 12
const CLOSE = 8

/** The old page fades where it stood, so the new one can be there at once. */
export function pageLeaves(stage: HTMLElement | null, gone: () => void): (() => void) | undefined {
  if (!stage) return
  const fade = stage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: 'ease-out', fill: 'forwards' })
  fade.onfinish = gone
  return () => fade.cancel()
}

export function pageArrives(column: HTMLElement | null): void {
  column?.animate?.(
    prefersReducedMotion() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateX(16px)' }, { opacity: 1, transform: 'none' }],
    { duration: prefersReducedMotion() ? 120 : 240, easing: OUT },
  )
}

/** Keeps the page where it was while the shelf is taller, so a check never moves the answers by centring them again. */
export function useHeldPlace(column: RefObject<HTMLElement | null>, seen: boolean, resting: boolean, onRest: (height: number) => void): void {
  const top = useRef<number | null>(null)
  useLayoutEffect(() => {
    const el = column.current
    if (!el || !seen) return
    const rest = () => {
      el.style.marginTop = ''
      top.current = null
    }
    if (resting) {
      rest()
      const measure = () => {
        top.current = parseFloat(getComputedStyle(el).marginTop) || 0
        onRest(el.parentElement!.offsetHeight)
      }
      measure()
      // Figures and fonts arrive late and change the page's height.
      if (typeof ResizeObserver === 'undefined') return
      const watch = new ResizeObserver(measure)
      watch.observe(el)
      watch.observe(el.parentElement!)
      return () => watch.disconnect()
    }
    if (top.current !== null) el.style.marginTop = `${top.current}px`
    window.addEventListener('resize', rest)
    return () => window.removeEventListener('resize', rest)
  }, [column, seen, resting, onRest])
}

/** Keys and tiles that are checked have done their work, so a reply may lie over them, and over the foot of what a program printed. */
export const USED = '.sx-pad, .sx-tiles-tray, .sx-code-result'
/** The title of an output and its first line stay in sight. */
const OUTPUT_SEEN = 84
export const coverable = (used: HTMLElement) => Math.max(0, used.offsetHeight - (used.matches('.sx-code-result') ? OUTPUT_SEEN : 0))

/** Scrolls the page until every answer is clear of the shelf. Returns a way to stop. */
export function showAnswers(stage: HTMLElement | null, column: HTMLElement | null): (() => void) | undefined {
  const parts = column?.querySelectorAll('.sx-page-choices, .sx-part, .sx-see-controls') ?? []
  if (!stage || !parts.length) return
  const lowest = (part: Element) => {
    const used = part.querySelector<HTMLElement>(USED)
    // Solve the clues takes its empty tray away, and what stands under it is used up as well.
    return used?.offsetHeight ? used.getBoundingClientRect().bottom - coverable(used) : (used?.previousElementSibling ?? part).getBoundingClientRect().bottom + CLEAR
  }
  const hidden = Math.max(...[...parts].map(lowest)) - stage.getBoundingClientRect().bottom
  // An answer that only stands a little close to the shelf is not worth a movement.
  if (hidden <= CLOSE) return
  const from = stage.scrollTop
  if (prefersReducedMotion()) {
    stage.scrollTop = from + hidden
    return
  }
  const began = performance.now()
  let frame = requestAnimationFrame(function step(now) {
    const part = Math.min(1, Math.max(0, (now - began) / 180))
    stage.scrollTop = from + hidden * (1 - (1 - part) ** 3)
    if (part < 1) frame = requestAnimationFrame(step)
  })
  return () => cancelAnimationFrame(frame)
}
