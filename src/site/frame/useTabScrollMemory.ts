import { startTransition, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { whenCalm } from '../core/whenCalm'
import { returnedDepth } from '../shell/place'
import type { PhoneTab } from './routeState'

export interface UseTabScrollMemoryOptions {
  activeKeepAliveTab: PhoneTab | null
  routePageKey: string
  preloadLibraryOnIdle: boolean
  preloadProfile: () => Promise<void>
}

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

/**
 * Manages keep-alive tab mounting, idle pre-mounting of Dock tabs, and passive per-tab scroll
 * memory so switching between Home, Library, and Profile never forces synchronous layout reads.
 */
export function useTabScrollMemory({
  activeKeepAliveTab,
  routePageKey,
  preloadLibraryOnIdle,
  preloadProfile,
}: UseTabScrollMemoryOptions) {
  const [mountedTabs, setMountedTabs] = useState<Readonly<Record<PhoneTab, boolean>>>(() => ({
    home: activeKeepAliveTab === 'home',
    library: activeKeepAliveTab === 'library',
    profile: activeKeepAliveTab === 'profile',
  }))

  useEffect(() => {
    if (!activeKeepAliveTab) return
    setMountedTabs(prev =>
      prev[activeKeepAliveTab] ? prev : { ...prev, [activeKeepAliveTab]: true },
    )
  }, [activeKeepAliveTab])

  const nextTabToPremount: PhoneTab | null = !mountedTabs.library
    ? 'library'
    : !mountedTabs.profile
      ? 'profile'
      : null

  useEffect(() => {
    if (!preloadLibraryOnIdle || activeKeepAliveTab === null || nextTabToPremount === null) return
    const tab = nextTabToPremount
    let cancelled = false
    const mount = () => {
      if (cancelled) return
      startTransition(() => {
        setMountedTabs(prev => (prev[tab] ? prev : { ...prev, [tab]: true }))
      })
    }
    const mountTab = () => {
      if (tab === 'profile') void preloadProfile().then(mount)
      else mount()
    }
    const cancelCalm = whenCalm(mountTab)
    return () => {
      cancelled = true
      cancelCalm()
    }
  }, [preloadLibraryOnIdle, activeKeepAliveTab, nextTabToPremount, preloadProfile])

  const scrollByTabRef = useRef<Record<PhoneTab, number>>({
    home: 0,
    library: 0,
    profile: 0,
  })
  const lastScrollYRef = useRef<number>(0)
  const activeKeepAliveTabRef = useRef<PhoneTab | null>(activeKeepAliveTab)
  activeKeepAliveTabRef.current = activeKeepAliveTab
  const prevKeepAliveTabRef = useRef<PhoneTab | null>(activeKeepAliveTab)
  const prevRoutePageKeyRef = useRef<string>(routePageKey)

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      lastScrollYRef.current = y
      const currentTab = activeKeepAliveTabRef.current
      if (currentTab) {
        scrollByTabRef.current[currentTab] = y
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useLayoutEffect(() => {
    const prevTab = prevKeepAliveTabRef.current
    const prevKey = prevRoutePageKeyRef.current
    if (prevKey === routePageKey) return

    if (prevTab && prevTab !== activeKeepAliveTab) {
      scrollByTabRef.current[prevTab] = lastScrollYRef.current
    }
    prevKeepAliveTabRef.current = activeKeepAliveTab
    prevRoutePageKeyRef.current = routePageKey

    const targetTop = returnedDepth() ?? (activeKeepAliveTab ? scrollByTabRef.current[activeKeepAliveTab] : 0)
    if (lastScrollYRef.current !== targetTop) {
      lastScrollYRef.current = targetTop
      window.scrollTo({ top: targetTop })
    }
    return holdDepth(targetTop)
  }, [activeKeepAliveTab, routePageKey])

  // The place being opened is there in the same render, never a frame later.
  return activeKeepAliveTab && !mountedTabs[activeKeepAliveTab] ? { ...mountedTabs, [activeKeepAliveTab]: true } : mountedTabs
}
