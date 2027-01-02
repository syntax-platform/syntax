import { hasPart } from '../core/channel'
import { isLabEnabled } from '../core/labs'
import { CREATE_ADDRESS } from '../create/createPlace'

type FrameArea = 'main' | 'course' | 'settings' | 'lesson' | 'create'
type SettingsTab = 'general' | 'labs' | 'about' | 'courses'

/** Profile's tabs, each at its own address. `admin` is only there for who runs Syntax; `account` opens Overview with the account window over it. */
export const PROFILE_TABS = ['overview', 'statistics', 'admin', 'account'] as const
export type ProfileTab = (typeof PROFILE_TABS)[number]

const plain = (path: string) => (path.split('?')[0] ?? '').replace(/\/$/, '')

/** Whether an address belongs to the admin portal. Which places it has inside, only the portal knows. */
export const inAdmin = (path: string) => /^\/admin(\/|$)/.test(plain(path))

/** The Profile tab an address opens, or null when it is not a Profile address. */
export function profileTabOf(path: string): ProfileTab | null {
  const [, first, tab, more] = plain(path).split('/')
  if (first !== 'profile' || more) return null
  if (!tab) return 'overview'
  return PROFILE_TABS.find(known => known === tab && known !== 'overview') ?? null
}

/** The address of a Profile tab: `/profile` is Overview, the others are `/profile/<tab>`. */
export function profilePath(tab: ProfileTab): string {
  return tab === 'overview' ? '/profile' : `/profile/${tab}`
}

/**
 * Where an address of something taken out of Syntax now leads: School and its links (DECISIONS N144) open Home,
 * its tabs in Settings and Profile open those pages. Null for every other address.
 */
export function movedAddress(path: string): string | null {
  const clean = plain(path)
  if (/^\/(school|join|invite|welcome)(\/|$)/.test(clean)) return '/'
  if (clean === '/settings/ai') return '/create/ai'
  if (clean === '/settings/classes') return '/settings'
  if (clean === '/profile/classes') return '/profile'
  if (clean === '/installed' || clean === '/others') return '/library'
  // Community was taken out (DECISIONS N241). A shared course or bundle is added as its link would add it.
  const shared = /^\/community\/(course|bundle)\/([^/]+)$/.exec(clean)
  if (shared) return `/get/${shared[1]}/${shared[2]}`
  if (/^\/community(\/|$)/.test(clean)) return '/library'
  return null
}

/** An AI's link names a course by its id on the server, and the Library knows it by one of its own. Null when it is not such a link. */
export function libraryAddress(path: string, libraryIdOf: (serverId: string) => string | undefined): string | null {
  const [, serverId, rest = ''] = /^\/course\/([^/?]+)(.*)$/.exec(path) ?? []
  const id = serverId && libraryIdOf(safeDecode(serverId))
  return id ? `/course/${encodeURIComponent(id)}${rest}` : null
}

export interface RouteState {
  cleanPath: string
  area: FrameArea
  /** Pages with the same key are one page, so moving between Settings' tabs does not build it again. */
  pageKey: string
  screenTitle: string
  settingsTab: SettingsTab | null
  courseId: string | null
  lessonId: string | null
  isNotHere: boolean
}

type Named = Pick<RouteState, 'pageKey' | 'screenTitle'> & Partial<RouteState>

const PAGES: Record<string, Named> = {
  '/': { pageKey: 'home', screenTitle: 'Home' },
  '/library': { pageKey: 'library', screenTitle: 'Library' },
  '/settings': { area: 'settings', pageKey: 'settings', screenTitle: 'Settings', settingsTab: 'general' },
  '/settings/general': { area: 'settings', pageKey: 'settings', screenTitle: 'Settings', settingsTab: 'general' },
  '/settings/labs': { area: 'settings', pageKey: 'settings', screenTitle: 'Settings', settingsTab: 'labs' },
  '/settings/about': { area: 'settings', pageKey: 'settings', screenTitle: 'Settings', settingsTab: 'about' },
  '/settings/courses': { area: 'settings', pageKey: 'settings', screenTitle: 'Settings', settingsTab: 'courses' },
  '/settings/extensions': { area: 'settings', pageKey: 'settings', screenTitle: 'Settings', settingsTab: 'courses' },
  '/add': { area: 'settings', pageKey: 'add', screenTitle: 'Add a Course', settingsTab: 'courses' },
  '/whats-new': { pageKey: 'whats-new', screenTitle: "What's New" },
  '/connect': { pageKey: 'connect', screenTitle: 'Connect an AI' },
}

const DEV_PAGES: Record<string, Named> = {
  '/dev/sema': { pageKey: 'dev-sema', screenTitle: 'Sema Sizes' },
  '/dev/ui': { pageKey: 'dev-ui', screenTitle: 'Controls' },
  '/dev/popups': { pageKey: 'dev-popups', screenTitle: 'Pop-ups' },
  '/dev/catalogue': { pageKey: 'dev-catalogue', screenTitle: 'Catalogue' },
  '/dev/parts': { pageKey: 'dev-parts', screenTitle: 'Questions' },
  '/dev/flow': { pageKey: 'dev-flow', screenTitle: 'Every Page' },
  '/dev/ai-window': { pageKey: 'dev-ai-window', screenTitle: 'AI Window' },
}

export const NOT_HERE = { area: 'main', pageKey: 'not-here', screenTitle: 'Not Here', settingsTab: null, courseId: null, lessonId: null, isNotHere: true } as const

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

export function defaultResolveCourseName(courseId: string): string {
  return courseId
    .split('-')
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function namedPage(path: string, courseName: (id: string) => string, dev: boolean): Named | null {
  const known = PAGES[path] ?? (dev ? DEV_PAGES[path] : undefined)
  if (known) return known
  if (profileTabOf(path)) return { pageKey: 'profile', screenTitle: 'Profile' }
  // To anyone who does not run Syntax, /admin is a wrong address, bar and all. The portal is AdminPage's work.
  if (inAdmin(path)) return null
  // Create's steps and tabs are one page, so going between them builds nothing again.
  if (CREATE_ADDRESS.test(path) && !path.startsWith('/create/course/')) return { area: 'create', pageKey: 'create', screenTitle: 'Create' }

  const [, first, second, third, fourth, more] = path.split('/')
  // Only while it is switched on in Settings, Labs.
  if (first === 'assignments' && !fourth) return isLabEnabled('assignments') ? { pageKey: second ? `assignment:${second}` : 'assignments', screenTitle: 'Assignments' } : null
  // Only on the versions whose menu leads to it.
  if (path === '/logs') return hasPart('logs') ? { pageKey: 'logs', screenTitle: 'Logs' } : null
  if (!second || more !== undefined) return null
  if (first === 'course') {
    const courseId = safeDecode(second)
    if (!third) return { area: 'course', pageKey: `course:${courseId}`, screenTitle: courseName(courseId), courseId }
    if (third !== 'lesson' || !fourth) return null
    const lessonId = safeDecode(fourth)
    return { area: 'lesson', pageKey: `lesson:${courseId}:${lessonId}`, screenTitle: courseName(courseId), courseId, lessonId }
  }
  if (fourth) return null
  if (first === 'create' && third) {
    const screenTitle = { course: 'Your Course', edit: 'Edit Course' }[second]
    return screenTitle ? { area: 'create', pageKey: `create:${path}`, screenTitle } : null
  }
  // A course or bundle from a shared link, being added to the Library (GetPage.tsx).
  if (first === 'get' && third && (second === 'course' || second === 'bundle')) return { pageKey: `get:${path}`, screenTitle: 'Your Library' }
  if (first === 'maker' && !third) return { pageKey: 'maker', screenTitle: 'Maker' }
  return null
}

export function parseSiteRoute(
  location: string,
  resolveCourseName: (id: string) => string = defaultResolveCourseName,
  allowDevRoutes = false,
): RouteState {
  const cleanPath = plain(location) || '/'
  const page = namedPage(cleanPath, resolveCourseName, allowDevRoutes)
  return { area: 'main', settingsTab: null, courseId: null, lessonId: null, isNotHere: false, ...(page ?? NOT_HERE), cleanPath }
}
