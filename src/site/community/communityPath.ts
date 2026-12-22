export const COMMUNITY_PLACES = [
  { view: 'discover', path: '', label: 'Discover' },
  { view: 'courses', path: '/courses', label: 'Courses' },
  { view: 'bundles', path: '/bundles', label: 'Bundles' },
  { view: 'makers', path: '/makers', label: 'Makers' },
] as const

const KINDS = { course: 'course', bundle: 'bundle', by: 'maker' } as const

export type CommunityPlace = (typeof COMMUNITY_PLACES)[number]['view']

/** A subject on Courses has its own address, so Discover's subject cards and Back both land on it. */
export type CommunityScreen = { kind: 'place'; view: CommunityPlace; subject?: string } | { kind: 'course' | 'bundle' | 'maker'; id: string }

/** A broken address is looked up as it is written, and its page says there is nothing there. */
function decodeOr(text: string): string {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

const BASE = '/community'

/** Community's addresses: its four places, and a page for every course, bundle and maker. */
export const COMMUNITY = {
  place: (view: CommunityPlace) => BASE + COMMUNITY_PLACES.find(place => place.view === view)!.path,
  course: (id: string) => `${BASE}/course/${encodeURIComponent(id)}`,
  bundle: (id: string) => `${BASE}/bundle/${encodeURIComponent(id)}`,
  maker: (name: string) => `${BASE}/by/${encodeURIComponent(name)}`,
  subject: (name: string) => `${BASE}/courses/${encodeURIComponent(name)}`,
  /** The screen an address opens, or null when it is not one of Community's. */
  parse(path: string): CommunityScreen | null {
    const clean = (path.split('?')[0] ?? '').replace(/\/+$/, '')
    if (clean !== BASE && !clean.startsWith(`${BASE}/`)) return null
    const rest = clean.slice(BASE.length)
    const place = COMMUNITY_PLACES.find(item => item.path === rest)
    if (place) return { kind: 'place', view: place.view }
    const subject = rest.match(/^\/courses\/([^/]+)$/)
    if (subject) return { kind: 'place', view: 'courses', subject: decodeOr(subject[1]!) }
    const item = rest.match(/^\/(course|bundle|by)\/([^/]+)$/)
    return item && { kind: KINDS[item[1] as keyof typeof KINDS], id: decodeOr(item[2]!) }
  },
}
