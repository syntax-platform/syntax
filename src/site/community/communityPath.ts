/** Community's own addresses: its four places, and a page for every lesson, bundle and maker. */
export const COMMUNITY_PLACES = [
  { view: 'discover', path: '/community', label: 'Discover' },
  { view: 'lessons', path: '/community/lessons', label: 'Lessons' },
  { view: 'bundles', path: '/community/bundles', label: 'Bundles' },
  { view: 'makers', path: '/community/makers', label: 'Makers' },
] as const

export type CommunityPlace = (typeof COMMUNITY_PLACES)[number]['view']

export type CommunityScreen = { kind: 'place'; view: CommunityPlace } | { kind: 'lesson' | 'bundle' | 'maker'; id: string }

export const communityLessonPath = (id: string) => `/community/lesson/${encodeURIComponent(id)}`
export const communityBundlePath = (id: string) => `/community/bundle/${encodeURIComponent(id)}`
export const communityMakerPath = (name: string) => `/community/by/${encodeURIComponent(name)}`

/** The screen an address opens, or null when it is not one of Community's. */
export function parseCommunityPath(path: string): CommunityScreen | null {
  const clean = (path.split('?')[0] ?? '').replace(/\/+$/, '')
  const place = COMMUNITY_PLACES.find(item => item.path === clean)
  if (place) return { kind: 'place', view: place.view }
  const item = clean.match(/^\/community\/(lesson|bundle|by)\/([^/]+)$/)
  if (!item) return null
  let id = item[2]!
  try {
    id = decodeURIComponent(id)
  } catch {
    // A broken address is looked up as it is written, and its page says there is nothing there.
  }
  return { kind: item[1] === 'by' ? 'maker' : (item[1] as 'lesson' | 'bundle'), id }
}
