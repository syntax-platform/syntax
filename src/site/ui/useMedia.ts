import { useCallback, useSyncExternalStore } from 'react'
import { mediaIs, watchMedia } from '../core/media'

export function useMedia(query: string): boolean {
  return useSyncExternalStore(useCallback(tell => watchMedia(query, tell), [query]), () => mediaIs(query), () => false)
}

export function usePrefersReducedMotion(): boolean {
  return useMedia('(prefers-reduced-motion: reduce)')
}

export function usePhone(): boolean {
  return useMedia('(max-width: 639px)')
}

/** A desk wide enough for a second column beside the main one, as the sign-in screen draws it. */
export function useWideDesk(): boolean {
  return useMedia('(min-width: 1024px)')
}
