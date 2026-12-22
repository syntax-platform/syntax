import { useEffect } from 'react'

/**
 * A page with nothing to scroll stays still under a finger (N117). On a page that fits, iPhone Safari still pulls
 * the whole screen after the finger, the top bar and the tabs with it, and lets it spring back. `data-fits` on the
 * root element turns that pull off, and only while the page fits, so a long page keeps its pull to refresh.
 */
export function useStillPage(): void {
  useEffect(() => {
    const root = document.documentElement
    let pending: number | null = null
    const check = () => {
      if (root.dataset.travel !== undefined) {
        if (pending === null) pending = window.setTimeout(() => { pending = null; check() }, 350)
        return
      }
      root.toggleAttribute('data-fits', root.scrollHeight <= root.clientHeight + 1)
    }
    const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(check) : null
    sizes?.observe(document.body)
    window.addEventListener('resize', check)
    check()
    return () => {
      if (pending !== null) window.clearTimeout(pending)
      sizes?.disconnect()
      window.removeEventListener('resize', check)
      root.removeAttribute('data-fits')
    }
  }, [])
}
