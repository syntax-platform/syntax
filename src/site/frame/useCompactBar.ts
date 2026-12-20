import { useEffect } from 'react'

/**
 * Marks the page `data-bar-compact` once it is scrolled a little way down, and takes the mark off back at the top.
 * The bars read the mark in CSS and draw themselves shorter with transforms alone. A small marker at the top of the
 * page tells when, through an IntersectionObserver, so nothing is measured while scrolling.
 */
export function useCompactBar(): void {
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const marker = document.createElement('div')
    marker.setAttribute('aria-hidden', 'true')
    marker.style.cssText = 'position:absolute;top:0;left:0;width:1px;height:24px;pointer-events:none;visibility:hidden'
    document.body.prepend(marker)
    const root = document.documentElement
    const watch = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) delete root.dataset.barCompact
      else root.dataset.barCompact = ''
    })
    watch.observe(marker)
    return () => {
      watch.disconnect()
      marker.remove()
      delete root.dataset.barCompact
    }
  }, [])
}
