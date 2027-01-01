import type { MouseEvent } from 'react'
import { prefersReducedMotion } from '../core/theme/reducedMotion'

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
const ID = 'sx-fold'

/**
 * Opens or closes the <details> of a pressed <summary>, where what stands after it glides to its new place and what was
 * inside comes up. The page is measured once at the press, and then only moved, so nothing is laid out while it goes.
 */
export function fold(event: MouseEvent<HTMLElement>): void {
  const details = event.currentTarget.parentElement as HTMLDetailsElement
  const root = details.closest('[data-folds]')
  if (!root || typeof details.animate !== 'function' || prefersReducedMotion()) return
  event.preventDefault()
  const after: Element[] = []
  for (let el: Element = details; el !== root; el = el.parentElement!) for (let next = el.nextElementSibling; next; next = next.nextElementSibling) after.push(next)
  // In a pop-up the window keeps its height, so nothing jumps, and what is opened scrolls into view in it.
  const window = root.closest<HTMLElement>('.sx-sheet-scroll')
  if (window) window.style.flex = `0 1 ${window.offsetHeight}px`
  const places = () => {
    const { top } = root.getBoundingClientRect()
    return after.map(el => el.getBoundingClientRect().top - top)
  }
  const was = places()
  for (const el of after) for (const moving of el.getAnimations()) if (moving.id === ID) moving.cancel()
  details.open = !details.open
  const now = places()
  after.forEach((el, i) => {
    const by = was[i]! - now[i]!
    if (by) el.animate([{ transform: `translateY(${by}px)` }, { transform: 'none' }], { id: ID, duration: 420, easing: EASE })
  })
  if (details.open) details.lastElementChild!.animate([{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { id: ID, duration: 360, delay: 60, easing: EASE, fill: 'backwards' })
  if (window && details.open) details.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}
