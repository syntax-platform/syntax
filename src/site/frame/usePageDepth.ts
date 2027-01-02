import { useLayoutEffect, useRef } from 'react'
import { depthNow, returnedDepth, scrollToDepth } from '../shell/place'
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
  const shown = useRef({ address, pageKey })

  useLayoutEffect(() => {
    const before = shown.current
    shown.current = { address, pageKey }
    if (before.pageKey === pageKey) return
    left.current.set(before.address, depthNow())
    const top = returnedDepth() ?? (PLACES.some(place => place.path === address) ? left.current.get(address) : 0) ?? 0
    scrollToDepth(top)
    return holdDepth(top)
    // The address alone changes inside one page, which sees to its own places.
  }, [address, pageKey])
}
