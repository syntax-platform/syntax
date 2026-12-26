import { useEffect, useState, type RefObject } from 'react'

/** Whether this is on a page that runs out of sight before it is opened. Where it is then says nothing about where it will be. */
export const outOfSight = (el: Element): boolean => el.closest('.sx-kept-page[data-away]') !== null

/** Tracks whether an element is near or inside the viewport so off-screen animations can rest. */
export function useInView(ref: RefObject<HTMLElement | null>, rootMargin = '64px'): boolean {
  const [inView, setInView] = useState(true)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      entries => {
        const entry = entries[0]
        if (entry && !outOfSight(entry.target)) setInView(entry.isIntersecting)
      },
      { rootMargin },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [ref, rootMargin])
  return inView
}
