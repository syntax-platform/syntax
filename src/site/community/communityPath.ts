export const COMMUNITY_PLACES = [
  { view: 'discover', path: '', label: 'Discover' },
  { view: 'lessons', path: '/lessons', label: 'Lessons' },
  { view: 'bundles', path: '/bundles', label: 'Bundles' },
  { view: 'makers', path: '/makers', label: 'Makers' },
] as const

export type CommunityPlace = (typeof COMMUNITY_PLACES)[number]['view']

export type CommunityScreen = { kind: 'place'; view: CommunityPlace } | { kind: 'lesson' | 'bundle' | 'maker'; id: string }

/**
 * Community's addresses: its four places, and a page for every lesson, bundle and maker. They start at `base`, because
 * the same screens stand on the Community website ('') and inside Settings ('/settings/community').
 */
export function communityPaths(base: string) {
  return {
    place: (view: CommunityPlace) => base + COMMUNITY_PLACES.find(place => place.view === view)!.path || '/',
    lesson: (id: string) => `${base}/lesson/${encodeURIComponent(id)}`,
    bundle: (id: string) => `${base}/bundle/${encodeURIComponent(id)}`,
    maker: (name: string) => `${base}/by/${encodeURIComponent(name)}`,
    /** The screen an address opens, or null when it is not one of Community's. */
    parse(path: string): CommunityScreen | null {
      const clean = (path.split('?')[0] ?? '').replace(/\/+$/, '')
      if (clean !== base && !clean.startsWith(`${base}/`)) return null
      const rest = clean.slice(base.length)
      const place = COMMUNITY_PLACES.find(item => item.path === rest)
      if (place) return { kind: 'place', view: place.view }
      const item = rest.match(/^\/(lesson|bundle|by)\/([^/]+)$/)
      if (!item) return null
      let id = item[2]!
      try {
        id = decodeURIComponent(id)
      } catch {
        // A broken address is looked up as it is written, and its page says there is nothing there.
      }
      return { kind: item[1] === 'by' ? 'maker' : (item[1] as 'lesson' | 'bundle'), id }
    },
  }
}

export type CommunityPaths = ReturnType<typeof communityPaths>

/** Community inside Settings. */
export const SETTINGS_COMMUNITY = communityPaths('/settings/community')
