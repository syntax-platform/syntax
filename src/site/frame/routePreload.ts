import type { FocusEvent, PointerEvent } from 'react'

/**
 * Route keys that can be preloaded on pointer-hover or keyboard focus before
 * a click lands, so lazy page chunks resolve with zero skeleton flash.
 */
export type RoutePreloadKey =
  | 'home'
  | 'library'
  | 'community'
  | 'create'
  | 'create-edit'
  | 'settings'
  | 'profile'
  | 'maker'
  | 'search'
  | 'whats-new'
  | 'course'
  | 'add'
  | 'get'
  | 'connect'

type PreloadFn = () => Promise<void>

const registry = new Map<RoutePreloadKey, PreloadFn>()

/** Registers chunk preloaders for lazy routes (called once from SiteApp). */
export function registerRoutePreloaders(map: Partial<Record<RoutePreloadKey, PreloadFn>>): void {
  for (const [key, fn] of Object.entries(map) as Array<[RoutePreloadKey, PreloadFn | undefined]>) {
    if (fn) registry.set(key, fn)
  }
}

/** Clears registered preloaders (for tests). */
export function resetRoutePreloaders(): void {
  registry.clear()
}

/** Maps any internal path or route key to its preloader key. */
export function routeKeyForPath(pathOrKey: string): RoutePreloadKey | null {
  if (!pathOrKey) return null
  if (!pathOrKey.startsWith('/')) {
    return (
      [
        'home',
        'library',
        'community',
        'create',
        'create-edit',
        'settings',
        'profile',
        'maker',
        'search',
        'whats-new',
        'course',
        'add',
        'get',
        'connect',
      ] as const
    ).includes(pathOrKey as RoutePreloadKey)
      ? (pathOrKey as RoutePreloadKey)
      : null
  }
  const clean = (pathOrKey.split('?')[0] ?? '/').replace(/\/+$/, '') || '/'
  if (clean === '/' || clean === '/welcome') return 'home'
  if (clean === '/library' || clean === '/installed' || clean === '/others') return 'library'
  if (clean === '/profile' || clean.startsWith('/profile/')) return 'profile'
  if (clean.startsWith('/maker/')) return 'maker'
  if (clean === '/add') return 'add'
  if (clean === '/settings/community' || clean.startsWith('/settings/community/') || clean === '/community' || clean.startsWith('/community/')) {
    return 'community'
  }
  if (clean === '/settings' || clean.startsWith('/settings/')) return 'settings'
  if (clean === '/whats-new') return 'whats-new'
  if (clean.startsWith('/course/')) return 'course'
  if (clean.startsWith('/create/edit/')) return 'create-edit'
  if (clean === '/create' || clean.startsWith('/create/')) return 'create'
  if (clean.startsWith('/get/')) return 'get'
  if (clean === '/connect') return 'connect'
  if (clean === '/search') return 'search'
  return null
}

/** Starts loading the chunk for a path or route key if registered and online. */
export function preloadRoute(pathOrKey: string): void {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return
  const key = routeKeyForPath(pathOrKey)
  if (!key) return
  const load = registry.get(key)
  if (!load) return
  void load().catch(() => {
    // lazyPage handles logging and retry state on failure.
  })
}

/**
 * Returns hover and focus handlers that warm a route chunk ahead of activation.
 * Ignores touch pointerenter events so mobile taps do not fire redundant work.
 */
export function routePreloadProps(pathOrKey: string): {
  onPointerEnter: (event: PointerEvent<HTMLElement>) => void
  onFocus: (event: FocusEvent<HTMLElement>) => void
} {
  return {
    onPointerEnter(event) {
      if (event.pointerType === 'touch') return
      preloadRoute(pathOrKey)
    },
    onFocus() {
      preloadRoute(pathOrKey)
    },
  }
}
