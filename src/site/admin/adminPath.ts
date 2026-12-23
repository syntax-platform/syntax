// The portal's places and their addresses.
export const ADMIN_TABS = [
  { value: 'overview', label: 'Overview', path: '/admin' },
  { value: 'inbox', label: 'Inbox', path: '/admin/inbox' },
  { value: 'people', label: 'People', path: '/admin/people' },
  { value: 'courses', label: 'Courses', path: '/admin/courses' },
  { value: 'record', label: 'Record', path: '/admin/record' },
] as const
export type AdminTab = (typeof ADMIN_TABS)[number]['value']

export interface AdminPlace {
  tab: AdminTab
  /** One person, one course, or one thing that waits. */
  id: string | null
}

export function adminPlace(path: string): AdminPlace | null {
  const [, first, second, id, more] = path.split('/')
  if (first !== 'admin' || more !== undefined) return null
  if (!second) return { tab: 'overview', id: null }
  const tab = ADMIN_TABS.find(tab => tab.value === second && tab.value !== 'overview')?.value
  if (!tab || (id && tab === 'record')) return null
  try {
    return { tab, id: id ? decodeURIComponent(id) : null }
  } catch {
    return null
  }
}

export const personPath = (personId: string) => `/admin/people/${encodeURIComponent(personId)}`
export const coursePath = (courseId: string) => `/admin/courses/${encodeURIComponent(courseId)}`
export const waitPath = (waitId: string) => `/admin/inbox/${encodeURIComponent(waitId)}`
