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

/** What a page is made of, each in a file of its own (lazyPage.ts). */
export interface PageFile {
  preload: () => Promise<void>
  isReady: () => boolean
}

const registry = new Map<RoutePreloadKey, readonly PageFile[]>()

/** Told when somebody points at the way to a page, or reaches it with the keyboard. */
const wanted = new Set<(key: RoutePreloadKey) => void>()
export function onRouteWanted(tell: (key: RoutePreloadKey) => void): () => void {
  wanted.add(tell)
  return () => void wanted.delete(tell)
}

/** Says which files each page needs; a page that is not named is always there (called once from SiteApp). */
export function registerPageFiles(map: Partial<Record<RoutePreloadKey, readonly PageFile[]>>): void {
  for (const [key, files] of Object.entries(map)) registry.set(key as RoutePreloadKey, files)
}

/** Settles when the page at this address can be drawn, or null when it can be drawn now. A page that fails settles too. */
export function pageFiles(path: string): Promise<unknown> | null {
  const missing = (registry.get(routeKeyForPath(path) ?? 'home') ?? []).filter(file => !file.isReady())
  return missing.length ? Promise.all(missing.map(file => file.preload())) : null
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
  if (clean === '/community' || clean.startsWith('/community/')) return 'community'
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
  for (const tell of wanted) tell(key)
  for (const file of registry.get(key) ?? []) void file.preload()
}

/** The same for something pointed at, which a row on the move does by coming to the pointer: then it waits until it is there. */
function preloadPointedAt(path: string): void {
  if (document.documentElement.dataset.travel === undefined) preloadRoute(path)
  else window.setTimeout(preloadPointedAt, 100, path)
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
      preloadPointedAt(pathOrKey)
    },
    onFocus() {
      preloadRoute(pathOrKey)
    },
  }
}
