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

/** A phone, upright or held sideways. */
export function useHandheld(): boolean {
  return useMedia('(max-width: 639px), (max-height: 500px)')
}

/** A small phone while its browser shows its bars, which leaves a picture very little height. */
export function useLowPhone(): boolean {
  return useMedia('(max-width: 639px) and (max-height: 600px)')
}

/** A desk wide enough for a second column beside the main one, as the sign-in screen draws it. */
export function useWideDesk(): boolean {
  return useMedia('(min-width: 1024px)')
}
