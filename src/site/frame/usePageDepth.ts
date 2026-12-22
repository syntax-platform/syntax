import { useEffect, useLayoutEffect, useRef } from 'react'
import { returnedDepth } from '../shell/place'
import type { KeptPage } from './keptPages'

/** A page still filling up is too short to be as far down as it was. It is put there as it grows, until it is touched. */
function holdDepth(top: number): (() => void) | undefined {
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

/** Every kept page opens as far down as it was left; Back and Forward do the same for the others. Nothing is measured on the way. */
export function usePageDepth(kept: KeptPage | null, address: string, pageKey: string): void {
  const left = useRef(new Map<KeptPage, { address: string; top: number }>())
  const depth = useRef(0)
  const shown = useRef({ kept, address, pageKey })

  useEffect(() => {
    const onScroll = () => {
      depth.current = window.scrollY
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useLayoutEffect(() => {
    const before = shown.current
    shown.current = { kept, address, pageKey }
    if (before.pageKey === pageKey) return
    if (before.kept) left.current.set(before.kept, { address: before.address, top: depth.current })
    const was = kept ? left.current.get(kept) : undefined
    // Another address of a kept page is a new page, and opens at its top.
    const top = returnedDepth() ?? (was && was.address === address ? was.top : 0)
    if (depth.current !== top) {
      depth.current = top
      window.scrollTo({ top })
    }
    return holdDepth(top)
    // The address alone changes inside one page, which sees to its own places.
  }, [kept, address, pageKey])
}
