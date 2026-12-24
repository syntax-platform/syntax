import { useEffect, useLayoutEffect, useRef } from 'react'
import { returnedDepth } from '../shell/place'
import { PLACES } from '../shell/placeList'

/** A page still filling up is too short to be as far down as it was. It is put there as it grows, until it is touched. */
export function holdDepth(top: number): (() => void) | undefined {
  if (top === 0 || window.scrollY >= top - 1 || typeof ResizeObserver === 'undefined') return
  const grown = new ResizeObserver(() => {
    window.scrollTo({ top })
    if (window.scrollY >= top - 1) stop()
  })
  const stop = () => {
    grown.disconnect()
    window.clearTimeout(tired)
    for (const type of ['wheel', 'touchstart', 'keydown']) window.removeEventListener(type, stop)
  }
  const tired = window.setTimeout(stop, 3000)
  for (const type of ['wheel', 'touchstart', 'keydown']) window.addEventListener(type, stop, { passive: true })
  grown.observe(document.body)
  return stop
}

/** Back and Forward open a page as far down as it was, and so does the row of places; everything else opens at its top. */
export function usePageDepth(address: string, pageKey: string): void {
  const left = useRef(new Map<string, number>())
  const depth = useRef(0)
  const shown = useRef({ address, pageKey })

  useEffect(() => {
    const onScroll = () => {
      depth.current = window.scrollY
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useLayoutEffect(() => {
    const before = shown.current
    shown.current = { address, pageKey }
    if (before.pageKey === pageKey) return
    left.current.set(before.address, depth.current)
    const top = returnedDepth() ?? (PLACES.some(place => place.path === address) ? left.current.get(address) : 0) ?? 0
    if (depth.current !== top) {
      depth.current = top
      window.scrollTo({ top })
    }
    return holdDepth(top)
    // The address alone changes inside one page, which sees to its own places.
  }, [address, pageKey])
}
