export const COMMUNITY_PLACES = [
  { view: 'discover', path: '', label: 'Discover', title: 'Find Something to Learn', lead: 'Courses picked by hand, bundles to add in one go, and every course by subject.' },
  { view: 'courses', path: '/courses', label: 'Courses', title: 'Courses', lead: 'Every course anyone can add to Syntax, and each subject on its own shelf.' },
  { view: 'bundles', path: '/bundles', label: 'Bundles', title: 'Bundles', lead: 'A few courses put together, added in one go.' },
  { view: 'makers', path: '/makers', label: 'Makers', title: 'Makers', lead: 'The people and schools who make the courses.' },
] as const

const KINDS = { course: 'course', lesson: 'course', bundle: 'bundle', by: 'maker' } as const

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

/**
 * Community's addresses: its four places, and a page for every course, bundle and maker. They start at `base`, because
 * the same screens stand on the Community website ('') and inside Settings ('/settings/community'). Courses were once
 * called lessons here, so links that say `/lesson/<id>` and `/lessons` open the same screens.
 */
export function communityPaths(base: string) {
  return {
    place: (view: CommunityPlace) => base + COMMUNITY_PLACES.find(place => place.view === view)!.path || '/',
    course: (id: string) => `${base}/course/${encodeURIComponent(id)}`,
    bundle: (id: string) => `${base}/bundle/${encodeURIComponent(id)}`,
    maker: (name: string) => `${base}/by/${encodeURIComponent(name)}`,
    subject: (name: string) => `${base}/courses/${encodeURIComponent(name)}`,
    /** The screen an address opens, or null when it is not one of Community's. */
    parse(path: string): CommunityScreen | null {
      const clean = (path.split('?')[0] ?? '').replace(/\/+$/, '')
      if (clean !== base && !clean.startsWith(`${base}/`)) return null
      const rest = clean.slice(base.length)
      const place = COMMUNITY_PLACES.find(item => item.path === (rest === '/lessons' ? '/courses' : rest))
      if (place) return { kind: 'place', view: place.view }
      const subject = rest.match(/^\/courses\/([^/]+)$/)
      if (subject) return { kind: 'place', view: 'courses', subject: decodeOr(subject[1]!) }
      const item = rest.match(/^\/(course|lesson|bundle|by)\/([^/]+)$/)
      if (!item) return null
      return { kind: KINDS[item[1] as keyof typeof KINDS], id: decodeOr(item[2]!) }
    },
  }
}

export type CommunityPaths = ReturnType<typeof communityPaths>

/** Community inside Settings. */
export const SETTINGS_COMMUNITY = communityPaths('/settings/community')
