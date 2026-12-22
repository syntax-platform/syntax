import { useLayoutEffect, type RefObject } from 'react'
import { prefersReducedMotion } from '../core/theme/reducedMotion'

/**
 * What a pressed link showed of a person (their picture, their name), and where it stood on the screen. The page it
 * opens draws the same things at their own places, and each one moves there from where it was pressed, so the person
 * you pressed is the one who arrives. Only transform moves; nothing is measured while scrolling.
 */
let carried: Map<string, DOMRect> | null = null

export function rememberCarry(from: Element): void {
  const parts = [...(from.matches('[data-carry]') ? [from] : []), ...from.querySelectorAll('[data-carry]')]
  carried = new Map(parts.map(part => [(part as HTMLElement).dataset.carry!, part.getBoundingClientRect()]))
}

/** Whether the page about to open has something carried into it. */
export const isCarrying = () => carried !== null

export function useCarryIn(root: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const from = carried
    carried = null
    if (!from || !root.current || prefersReducedMotion()) return
    for (const part of root.current.querySelectorAll<HTMLElement>('[data-carry]')) {
      const was = from.get(part.dataset.carry!)
      if (!was || typeof part.animate !== 'function') continue
      const now = part.getBoundingClientRect()
      if (!now.height) continue
      const scale = was.height / now.height
      part.style.transformOrigin = 'top left'
      part.animate(
        [{ transform: `translate(${was.left - now.left}px, ${was.top - now.top}px) scale(${scale})` }, { transform: 'none' }],
        { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      )
    }
  }, [])
}
