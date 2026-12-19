import { schoolIsOn } from '../core/schoolSwitch'
import { SETTINGS_COMMUNITY } from '../community/communityPath'
import { getDemoClass, getDemoSchool } from '../student/demoData'

export type FrameArea = 'main' | 'course' | 'settings' | 'lesson' | 'create'
export type MainTab = 'home' | 'library' | `school:${string}`
export type PhoneTab = 'home' | 'library' | 'profile'
export type SettingsTab = 'settings' | 'extensions' | 'add' | 'general' | 'classes' | 'courses' | 'community' | 'ai'

/** Profile's tabs, each at its own address: `/profile` is Overview, the others are `/profile/<tab>`. */
/** 'account' is not a tab any more: its address opens Overview with the account window (EXPERIENCE.md 7b). */
export const PROFILE_TABS = ['overview', 'classes', 'statistics', 'account'] as const
export type ProfileTab = (typeof PROFILE_TABS)[number]

/** The Profile tab an address opens, or null when it is not a Profile address. */
export function profileTabOf(path: string): ProfileTab | null {
  const clean = (path.split('?')[0] ?? '').replace(/\/$/, '')
  if (clean === '/profile') return 'overview'
  const tab = clean.startsWith('/profile/') ? clean.slice('/profile/'.length) : ''
  // School is put away for now (DECISIONS N87): its old address opens Overview.
  if (tab === 'classes' && !schoolIsOn()) return 'overview'
  return tab !== 'overview' && (PROFILE_TABS as readonly string[]).includes(tab) ? (tab as ProfileTab) : null
}

/** The address of a Profile tab. */
export function profilePath(tab: ProfileTab): string {
  return tab === 'overview' ? '/profile' : `/profile/${tab}`
}

export interface SettingsOrigin {
  path: string
  label: string
  phoneTab: PhoneTab
}

export interface CourseOrigin {
  path: string
  label: string
  fromHistory: boolean
}

export interface RouteState {
  cleanPath: string
  area: FrameArea
  pageKey: string
  screenTitle: string
  mainTab: MainTab | null
  phoneTab: PhoneTab
  settingsTab: SettingsTab | null
  courseId: string | null
  courseName: string | null
  lessonId: string | null
  schoolId?: string | null
  classId?: string | null
  isNotHere: boolean
  showSearchInPhoneTop: boolean
}

/** Arriving in the settings area by a link: back goes Home, and as no tab led
 * here, the Profile tab is marked (map 5). */
export const DEFAULT_SETTINGS_ORIGIN: SettingsOrigin = {
  path: '/',
  label: 'Home',
  phoneTab: 'profile',
}

export function isSettingsAreaPath(path: string): boolean {
  const clean = path.split('?')[0] ?? path
  return clean === '/add' || clean === '/settings' || clean.startsWith('/settings/')
}

/** The same way back, with the Profile tab marked: used when Search or the Menu,
 * not a page that a tab marks, led into the settings area. */
export function settingsOriginWithoutTab(origin: SettingsOrigin): SettingsOrigin {
  return origin.phoneTab === 'profile' ? origin : { ...origin, phoneTab: 'profile' }
}

export const DEFAULT_COURSE_ORIGIN: CourseOrigin = {
  path: '/library',
  label: 'Library',
  fromHistory: false,
}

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

export function parseSiteRoute(
  location: string,
  resolveCourseName: (id: string) => string = defaultResolveCourseName,
  allowDevRoutes = false,
): RouteState {
  const raw = location.split('?')[0] || '/'
  const cleanPath = raw.length > 1 && raw.endsWith('/') ? raw.slice(0, -1) : raw

  if (cleanPath === '/' || cleanPath === '') {
    return {
      cleanPath: '/',
      area: 'main',
      pageKey: 'home',
      screenTitle: 'Home',
      mainTab: 'home',
      phoneTab: 'home',
      settingsTab: null,
      courseId: null,
      courseName: null,
      lessonId: null,
      isNotHere: false,
      showSearchInPhoneTop: true,
    }
  }

  if (cleanPath === '/welcome') {
    return {
      cleanPath,
      area: 'main',
      pageKey: 'welcome',
      screenTitle: 'Welcome',
      mainTab: 'home',
      phoneTab: 'home',
      settingsTab: null,
      courseId: null,
      courseName: null,
      lessonId: null,
      isNotHere: false,
      showSearchInPhoneTop: true,
    }
  }

  // Installed and Others were tabs of their own once; their addresses open the Library.
  if (cleanPath === '/library' || cleanPath === '/installed' || cleanPath === '/others') {
    return {
      cleanPath: '/library',
      area: 'main',
      pageKey: 'library',
      screenTitle: 'Library',
      mainTab: 'library',
      phoneTab: 'library',
      settingsTab: null,
      courseId: null,
      courseName: null,
      lessonId: null,
      schoolId: null,
      classId: null,
      isNotHere: false,
      showSearchInPhoneTop: true,
    }
  }

  if (cleanPath.startsWith('/school/')) {
    const rest = cleanPath.slice('/school/'.length)
    const parts = rest.split('/').filter(Boolean)
    const schoolId = parts[0] ? safeDecode(parts[0]) : null
    if (schoolId) {
      const school = getDemoSchool(schoolId)
      const schoolName = school?.name ?? defaultResolveCourseName(schoolId)
      if (parts.length === 1) {
        return {
          cleanPath,
          area: 'main',
          pageKey: `school:${schoolId}`,
          screenTitle: schoolName,
          mainTab: `school:${schoolId}`,
          phoneTab: 'library',
          settingsTab: null,
          courseId: null,
          courseName: null,
          lessonId: null,
          schoolId,
          classId: null,
          isNotHere: false,
          showSearchInPhoneTop: false,
        }
      }
      if (parts[1] === 'class' && parts[2] && parts.length === 3) {
        const classId = safeDecode(parts[2])
        const cls = getDemoClass(classId)
        return {
          cleanPath,
          area: 'main',
          pageKey: `class:${schoolId}:${classId}`,
          screenTitle: cls?.name ?? defaultResolveCourseName(classId),
          mainTab: `school:${schoolId}`,
          phoneTab: 'library',
          settingsTab: null,
          courseId: null,
          courseName: null,
          lessonId: null,
          schoolId,
          classId,
          isNotHere: false,
          showSearchInPhoneTop: false,
        }
      }
    }
  }

  if (profileTabOf(cleanPath)) {
    return {
      cleanPath,
      area: 'main',
      pageKey: 'profile',
      screenTitle: 'Profile',
      mainTab: null,
      phoneTab: 'profile',
      settingsTab: null,
      courseId: null,
      courseName: null,
      lessonId: null,
      isNotHere: false,
      showSearchInPhoneTop: true,
    }
  }

  // Settings (EXPERIENCE.md section 9): General, Classes, Courses and Community. The old addresses of
  // Courses and Tools and of Add open Courses (Add opens its sheet).
  // Its tabs share one page, as Profile's do, so moving between them keeps the page and the pill slides across
  // instead of the whole page being built again.
  const settingsSections: Record<string, { tab: SettingsTab; pageKey: string; title: string }> = {
    '/settings': { tab: 'general', pageKey: 'settings', title: 'Settings' },
    '/settings/classes': { tab: 'classes', pageKey: 'settings', title: 'Settings' },
    '/settings/courses': { tab: 'courses', pageKey: 'settings', title: 'Settings' },
    '/settings/community': { tab: 'community', pageKey: 'settings', title: 'Settings' },
    '/settings/ai': { tab: 'ai', pageKey: 'settings-ai', title: 'AI' },
    '/settings/extensions': { tab: 'courses', pageKey: 'settings', title: 'Settings' },
    '/add': { tab: 'courses', pageKey: 'add', title: 'Add Lessons' },
  }
  // Community inside Settings has a page for each of its places and for every lesson, bundle and maker on it.
  const section = settingsSections[cleanPath] ?? (SETTINGS_COMMUNITY.parse(cleanPath) ? settingsSections['/settings/community'] : undefined)
  if (section) {
    return {
      cleanPath,
      area: 'settings',
      pageKey: section.pageKey,
      screenTitle: section.title,
      mainTab: null,
      phoneTab: 'profile',
      settingsTab: section.tab,
      courseId: null,
      courseName: null,
      lessonId: null,
      isNotHere: false,
      showSearchInPhoneTop: false,
    }
  }

  if (cleanPath.startsWith('/course/')) {
    const rest = cleanPath.slice('/course/'.length)
    const parts = rest.split('/').filter(Boolean)
    const courseId = parts[0] ? safeDecode(parts[0]) : null
    if (courseId && parts.length === 1) {
      const courseName = resolveCourseName(courseId)
      return {
        cleanPath,
        area: 'course',
        pageKey: `course:${courseId}`,
        screenTitle: courseName,
        mainTab: null,
        phoneTab: 'library',
        settingsTab: null,
        courseId,
        courseName,
        lessonId: null,
        isNotHere: false,
        showSearchInPhoneTop: false,
      }
    }
    if (courseId && parts[1] === 'lesson' && parts[2] && parts.length === 3) {
      const courseName = resolveCourseName(courseId)
      const lessonId = safeDecode(parts[2])
      return {
        cleanPath,
        area: 'lesson',
        pageKey: `lesson:${courseId}:${lessonId}`,
        screenTitle: courseName,
        mainTab: null,
        phoneTab: 'library',
        settingsTab: null,
        courseId,
        courseName,
        lessonId,
        isNotHere: false,
        showSearchInPhoneTop: false,
      }
    }
  }

  if (cleanPath === '/create' || cleanPath.startsWith('/create/')) {
    const waiting = /^\/create\/waiting\/[^/]+$/.test(cleanPath)
    const made = /^\/create\/course\/[^/]+$/.test(cleanPath)
    const known = cleanPath === '/create' || cleanPath === '/create/courses' || waiting || made
    if (!known) {
      return {
        cleanPath,
        area: 'main',
        pageKey: 'not-here',
        screenTitle: 'Not Here',
        mainTab: null,
        phoneTab: 'home',
        settingsTab: null,
        courseId: null,
        courseName: null,
        lessonId: null,
        isNotHere: true,
        showSearchInPhoneTop: false,
      }
    }
    const screenTitle = cleanPath === '/create/courses'
      ? 'Your Courses'
      : waiting
        ? 'Paste the Answer'
        : made
          ? 'Your Course'
          : 'Create'
    return {
      cleanPath,
      area: 'create',
      pageKey: `create:${cleanPath}`,
      screenTitle,
      mainTab: null,
      phoneTab: 'home',
      settingsTab: null,
      courseId: null,
      courseName: null,
      lessonId: null,
      isNotHere: false,
      showSearchInPhoneTop: false,
    }
  }

  // Something handed over by the Community website, being added to the Library (GetPage.tsx).
  if (/^\/get\/(lesson|bundle)\/[^/]+$/.test(cleanPath)) {
    return {
      cleanPath,
      area: 'main',
      pageKey: `get:${cleanPath}`,
      screenTitle: 'Adding to Your Library',
      mainTab: null,
      phoneTab: 'library',
      settingsTab: null,
      courseId: null,
      courseName: null,
      lessonId: null,
      isNotHere: false,
      showSearchInPhoneTop: false,
    }
  }

  if (allowDevRoutes && cleanPath === '/dev/sema') {
    return {
      cleanPath,
      area: 'main',
      pageKey: 'dev-sema',
      screenTitle: 'Sema sizes',
      mainTab: null,
      phoneTab: 'home',
      settingsTab: null,
      courseId: null,
      courseName: null,
      lessonId: null,
      isNotHere: false,
      showSearchInPhoneTop: false,
    }
  }

  if (allowDevRoutes && cleanPath === '/dev/ui') {
    return {
      cleanPath,
      area: 'main',
      pageKey: 'dev-ui',
      screenTitle: 'UI kit',
      mainTab: null,
      phoneTab: 'home',
      settingsTab: null,
      courseId: null,
      courseName: null,
      lessonId: null,
      isNotHere: false,
      showSearchInPhoneTop: false,
    }
  }

  if (allowDevRoutes && cleanPath === '/dev/planets') {
    return {
      cleanPath,
      area: 'main',
      pageKey: 'dev-planets',
      screenTitle: 'Planets',
      mainTab: null,
      phoneTab: 'home',
      settingsTab: null,
      courseId: null,
      courseName: null,
      lessonId: null,
      isNotHere: false,
      showSearchInPhoneTop: false,
    }
  }

  if (cleanPath === '/whats-new') {
    return {
      cleanPath,
      area: 'main',
      pageKey: 'whats-new',
      screenTitle: "What's New",
      mainTab: null,
      phoneTab: 'home',
      settingsTab: null,
      courseId: null,
      courseName: null,
      lessonId: null,
      isNotHere: false,
      showSearchInPhoneTop: false,
    }
  }

  if (allowDevRoutes && cleanPath === '/dev/flow') {
    return {
      cleanPath,
      area: 'main',
      pageKey: 'dev-flow',
      screenTitle: 'Every Page',
      mainTab: null,
      phoneTab: 'home',
      settingsTab: null,
      courseId: null,
      courseName: null,
      lessonId: null,
      isNotHere: false,
      showSearchInPhoneTop: false,
    }
  }

  return {
    cleanPath,
    area: 'main',
    pageKey: 'not-here',
    screenTitle: 'Not Here',
    mainTab: null,
    phoneTab: 'home',
    settingsTab: null,
    courseId: null,
    courseName: null,
    lessonId: null,
    isNotHere: true,
    showSearchInPhoneTop: false,
  }
}

export function nextSettingsOrigin(prev: SettingsOrigin, route: RouteState): SettingsOrigin {
  if (route.area === 'lesson' || route.area === 'settings' || route.area === 'create' || route.isNotHere) {
    return prev
  }
  let next: SettingsOrigin
  if (route.area === 'course' && route.courseId) {
    next = {
      path: `/course/${encodeURIComponent(route.courseId)}`,
      label: route.courseName ?? 'Course',
      phoneTab: 'library',
    }
  } else if (route.cleanPath === '/library') {
    next = { path: '/library', label: 'Library', phoneTab: 'library' }
  } else if (route.schoolId) {
    next = { path: route.cleanPath, label: route.screenTitle, phoneTab: 'library' }
  } else if (profileTabOf(route.cleanPath)) {
    next = { path: route.cleanPath, label: 'Profile', phoneTab: 'profile' }
  } else {
    next = { path: '/', label: 'Home', phoneTab: 'home' }
  }
  if (prev.path === next.path && prev.label === next.label && prev.phoneTab === next.phoneTab) {
    return prev
  }
  return next
}

export function nextCourseOrigin(
  prev: CourseOrigin,
  route: RouteState,
  searchString: string,
): CourseOrigin {
  if (route.area === 'course' || route.area === 'lesson' || route.area === 'create' || route.isNotHere) {
    return prev
  }
  const cleanSearch = searchString
    ? searchString.startsWith('?')
      ? searchString
      : `?${searchString}`
    : ''
  const fullPath = `${route.cleanPath}${cleanSearch}`
  let next: CourseOrigin
  if (route.cleanPath === '/library') {
    next = { path: fullPath, label: 'Library', fromHistory: true }
  } else if (route.schoolId) {
    next = { path: fullPath, label: route.screenTitle, fromHistory: true }
  } else if (profileTabOf(route.cleanPath)) {
    next = { path: fullPath, label: 'Profile', fromHistory: true }
  } else if (route.cleanPath === '/add' || route.cleanPath === '/settings/extensions' || route.cleanPath === '/settings/courses') {
    next = { path: fullPath, label: 'Courses', fromHistory: true }
  } else if (route.settingsTab === 'community') {
    next = { path: fullPath, label: 'Community', fromHistory: true }
  } else if (route.cleanPath === '/settings/classes') {
    next = { path: fullPath, label: 'Classes', fromHistory: true }
  } else if (route.cleanPath === '/settings') {
    next = { path: fullPath, label: 'Settings', fromHistory: true }
  } else if (route.cleanPath === '/welcome') {
    next = { path: fullPath, label: 'Welcome', fromHistory: true }
  } else {
    next = { path: fullPath, label: 'Home', fromHistory: true }
  }
  if (
    prev.path === next.path &&
    prev.label === next.label &&
    prev.fromHistory === next.fromHistory
  ) {
    return prev
  }
  return next
}
