import { useEffect, useLayoutEffect } from 'react'
import { cornerNotchReach } from './orbitGeometry'

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

export interface HoleIndentOptions {
  /** data-testid of the tab that carries the corner of the round hole. */
  tabTestId: string
  /** Blocks inside the tab that step in beside the hole (header, rows). */
  selector: string
  /** Which side of the tab the hole is on. */
  side: 'left' | 'right'
  radius: number
  /** Hole centre: px past the tab's inner side edge, and px above its top edge. */
  offX: number
  offY: number
  /** The tab's inner padding (the indent is measured from the content box). */
  padding: number
  /** Clear space kept between a block and the hole. */
  clear: number
  enabled: boolean
  /**
   * Give every block beside the hole the same indent (the largest any block
   * needs), so the content keeps one edge instead of stepping down the curve
   * (rule 4). Blocks wholly below the hole still take the full width.
   */
  uniform?: boolean
}

/**
 * Steps each block in a split tab in from the hole just enough to clear it,
 * measured at the block's own depth (or, with `uniform`, gives every block
 * the largest of those indents so the content keeps one edge), so headers and rows sit beside the
 * curve instead of waiting below it. Blocks below the hole keep full width.
 * Re-measures when the tab resizes; a couple of passes settle the layout
 * because narrowing one block can move the ones after it.
 */
export function useHoleIndent({
  tabTestId,
  selector,
  side,
  radius,
  offX,
  offY,
  padding,
  clear,
  enabled,
  uniform = false,
}: HoleIndentOptions): void {
  useIsomorphicLayoutEffect(() => {
    if (typeof document === 'undefined') return
    const tab = document.querySelector<HTMLElement>(`[data-testid="${tabTestId}"]`)
    if (!tab) return
    const prop = side === 'right' ? 'marginRight' : 'marginLeft'

    const blocks = () => Array.from(tab.querySelectorAll<HTMLElement>(selector))

    const reset = (el: HTMLElement) => {
      el.style[prop] = ''
      el.style.width = ''
    }

    if (!enabled) {
      for (const el of blocks()) reset(el)
      return
    }

    let frame = 0
    const apply = () => {
      for (let pass = 0; pass < 3; pass += 1) {
        let changed = false
        const tabTop = tab.getBoundingClientRect().top
        const list = blocks()
        const indents = list.map(el => {
          const top = el.getBoundingClientRect().top - tabTop
          const reach = cornerNotchReach(radius, offX, offY, top)
          return reach > 0 ? Math.max(0, Math.ceil(reach + clear - padding)) : 0
        })
        const shared = Math.max(0, ...indents)
        for (let i = 0; i < list.length; i += 1) {
          const el = list[i]!
          // Uniform: every block beside the hole shares one edge; a block
          // wholly below the hole keeps the tab's full width.
          const indent = uniform && indents[i]! > 0 ? shared : indents[i]!
          const next = indent > 0 ? `${indent}px` : ''
          if (el.style[prop] !== next) {
            el.style[prop] = next
            // A block with width: 100% would overflow into the hole instead of
            // narrowing, so an indented block sizes to what is left.
            el.style.width = next ? 'auto' : ''
            changed = true
          }
        }
        if (!changed) break
      }
    }

    apply()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(apply)
    })
    ro.observe(tab)
    // Content can swap (a loading donut becoming the real one) without the
    // tab changing size, so new blocks are caught here too.
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(apply)
    }) : null
    mo?.observe(tab, { childList: true, subtree: true })
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      mo?.disconnect()
      for (const el of blocks()) reset(el)
    }
  }, [tabTestId, selector, side, radius, offX, offY, padding, clear, enabled, uniform])
}
