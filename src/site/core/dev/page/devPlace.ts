/** The places of the Dev page, in the order they stand. The other pages under /dev are pages of Syntax's own frame (routeState.ts). */
export const DEV_PLACES = [
  { value: 'overview', label: 'Overview', path: '/dev' },
  { value: 'states', label: 'States', path: '/dev/states' },
  { value: 'courses', label: 'Courses', path: '/dev/courses' },
  { value: 'setup', label: 'Setup', path: '/dev/setup' },
  { value: 'logs', label: 'Logs', path: '/dev/logs' },
] as const
export type DevTab = (typeof DEV_PLACES)[number]['value']

export interface DevPlace {
  tab: DevTab
  /** What is open in it: a group of states, a course, a choice or one log. */
  id: string | null
  /** How the course that is open was made. */
  made?: true
}

/** The place an address opens, or null when it is not the Dev page's. */
export function devPlace(path: string): DevPlace | null {
  const [, first, tab, id, part, more] = (path.split('?')[0] ?? '').replace(/\/$/, '').split('/')
  if (first !== 'dev' || more !== undefined || (part !== undefined && (tab !== 'courses' || part !== 'made'))) return null
  if (!tab) return { tab: 'overview', id: null }
  const place = DEV_PLACES.find(({ value }) => value === tab && value !== 'overview')
  return place ? { tab: place.value, id: id ? decodeURIComponent(id) : null, ...(part ? { made: true as const } : {}) } : null
}
