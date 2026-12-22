// What moves when a page changes or is judged. Pages move by transform and opacity only.
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'

const OUT = 'cubic-bezier(.2,.8,.2,1)'
/** Room between the lowest answer and the shelf after a check. */
const CLEAR = 16

/** Leaves a picture of the old page fading out where it stood, so the new one can be there at once. */
export function pageLeaves(stage: HTMLElement | null, column: HTMLElement | null): void {
  if (!stage || !column || !column.animate) return
  const ghost = column.cloneNode(true) as HTMLElement
  for (const node of [ghost, ...ghost.querySelectorAll('[id], [data-testid], [role], [name]')]) {
    for (const name of ['id', 'data-testid', 'role', 'name']) node.removeAttribute(name)
  }
  const place = column.getBoundingClientRect()
  const box = stage.getBoundingClientRect()
  ghost.inert = true
  ghost.setAttribute('aria-hidden', 'true')
  Object.assign(ghost.style, {
    position: 'absolute', margin: '0', width: `${place.width}px`,
    left: `${place.left - box.left}px`, top: `${place.top - box.top}px`,
  })
  // A holder cut to the stage, so an answer that was scrolled away does not show over the bar.
  const holder = document.createElement('div')
  holder.className = 'sx-lesson-ghost'
  holder.style.height = `${box.height}px`
  holder.append(ghost)
  stage.parentElement!.append(holder)
  holder.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: 'ease-out', fill: 'forwards' })
    .finished.catch(() => undefined).finally(() => holder.remove())
}

export function pageArrives(column: HTMLElement | null): void {
  column?.animate?.(
    prefersReducedMotion() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateX(16px)' }, { opacity: 1, transform: 'none' }],
    { duration: prefersReducedMotion() ? 120 : 240, easing: OUT },
  )
}

/** Keeps the page where it was while the shelf is taller, so a check never moves the answers by centring them again. */
export function useHeldPlace(column: RefObject<HTMLElement | null>, resting: boolean, pageKey: string): void {
  const top = useRef<{ page: string; at: number } | null>(null)
  useLayoutEffect(() => {
    const el = column.current
    if (!el) return
    const rest = () => {
      el.style.marginTop = ''
      top.current = null
    }
    if (resting) {
      rest()
      const measure = () => {
        top.current = { page: pageKey, at: parseFloat(getComputedStyle(el).marginTop) || 0 }
      }
      measure()
      // Figures and fonts arrive late and change the page's height.
      if (typeof ResizeObserver === 'undefined') return
      const watch = new ResizeObserver(measure)
      watch.observe(el)
      if (el.parentElement) watch.observe(el.parentElement)
      return () => watch.disconnect()
    }
    if (top.current?.page === pageKey) el.style.marginTop = `${top.current.at}px`
    window.addEventListener('resize', rest)
    return () => window.removeEventListener('resize', rest)
  }, [column, resting, pageKey])
}

/** A phone's keyboard covers the page's foot without telling the page. The lesson is made as tall as what is left,
 *  so the line being written and the keys under it stay in sight. */
export function useKeyboardRoom(lesson: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const seen = window.visualViewport
    if (!seen) return
    const fit = () => {
      const writing = document.activeElement?.closest('input, textarea, [contenteditable="true"]') && lesson.current?.contains(document.activeElement)
      const covered = writing && seen.scale === 1 ? window.innerHeight - seen.height : 0
      lesson.current?.style.setProperty('--keyboard', `${covered > 100 ? covered : 0}px`)
      // The browser also slides the page up to show the field. There is no need to now.
      if (covered > 100 && seen.offsetTop > 0) window.scrollTo(0, 0)
    }
    seen.addEventListener('resize', fit)
    return () => seen.removeEventListener('resize', fit)
  }, [lesson])
}

/** Scrolls the page until its lowest answer is clear of the shelf. Returns a way to stop. */
export function showAnswers(stage: HTMLElement | null, column: HTMLElement | null): (() => void) | undefined {
  const answers = column?.querySelector('.sx-page-choices, .sx-part') ?? column
  if (!stage || !answers) return
  const hidden = answers.getBoundingClientRect().bottom + CLEAR - stage.getBoundingClientRect().bottom
  if (hidden <= 0) return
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
