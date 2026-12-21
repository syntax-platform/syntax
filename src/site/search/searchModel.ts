import {
  formatLessonProgressLine,
  normalizeSearchText,
  type CourseArtKind,
  type CourseCoverHue,
  type LibraryCourse,
} from '../library/libraryModel'
import type { ColorModePreference, ResolvedColorMode } from '../core/theme/colorMode'

export type SearchGroupId = 'your-courses' | 'lessons' | 'more-to-add' | 'settings'

export type SearchLessonStatus = 'finished' | 'in-progress' | 'next' | 'not-started' | 'locked'

/** The same words as a lesson row on the course page. A lesson is one page until the player has more. */
export const LESSON_LIST_PAGE_WORDS = 'Page 1 of 1'

export function lessonMarkLine(status: SearchLessonStatus): string {
  if (status === 'finished') return 'Finished'
  if (status === 'in-progress') return `In progress, ${LESSON_LIST_PAGE_WORDS}`
  if (status === 'next') return 'Next'
  if (status === 'locked') return 'Locked'
  return 'Not started'
}

export type SearchCatalogStatus = 'ready' | 'loading' | 'failed'

export type SearchSettingIcon =
  | 'sound'
  | 'theme'
  | 'settings'
  | 'extensions'
  | 'add'
  | 'account'
  | 'backup'

export type SearchSettingAction =
  | 'toggle-sound'
  | 'set-dark'
  | 'set-light'
  | 'set-system'
  | 'open-settings'
  | 'open-extensions'
  | 'open-add'
  | 'sign-out'
  | 'download-backup'

export interface SearchLessonItem {
  id: string
  courseId: string
  courseName: string
  lessonNumber: number
  title: string
  status: SearchLessonStatus
  lockedBy?: { number: number; name: string } | null
  path: string
}

export interface SearchSettingItem {
  id: string
  label: string
  keywords: string
  icon: SearchSettingIcon
  action: SearchSettingAction
}

export interface SearchRecentEntry {
  id: string
  kind: 'course' | 'lesson'
  title: string
  meta: string
  path: string
  hue: CourseCoverHue
  art: CourseArtKind
  openedAt: number
}

export type SearchResultRow =
  | {
      kind: 'your-course'
      id: string
      course: LibraryCourse
      title: string
      meta: string
      path: string
    }
  | {
      kind: 'lesson'
      id: string
      lesson: SearchLessonItem
      title: string
      meta: string
      path: string
    }
  | {
      kind: 'more-to-add'
      id: string
      course: LibraryCourse
      title: string
      meta: string
      path: string
    }
  | {
      kind: 'setting'
      id: string
      setting: SearchSettingItem
      title: string
      meta: string
    }
  | {
      kind: 'see-all'
      id: string
      groupId: SearchGroupId
      title: string
      totalCount: number
    }

export interface SearchResultGroup {
  id: SearchGroupId
  label: string
  rows: SearchResultRow[]
  allRows: SearchResultRow[]
  totalCount: number
  hasMore: boolean
  seeAllLabel: string | null
  isLoadingPlaceholder?: boolean
}

export interface SearchQueryInput {
  query: string
  installedCourses: readonly LibraryCourse[]
  lessons: readonly SearchLessonItem[]
  catalogCourses: readonly LibraryCourse[]
  settings: readonly SearchSettingItem[]
  isOffline: boolean
  catalogStatus: SearchCatalogStatus
}

export interface SettingsEntriesInput {
  soundOn: boolean
  colorMode: ColorModePreference
  resolvedTheme: ResolvedColorMode
  isSignedIn: boolean
}

export const GROUP_ROW_LIMIT = 4

export const GROUP_LABELS: Record<SearchGroupId, string> = {
  'your-courses': 'Your Courses',
  lessons: 'Lessons',
  'more-to-add': 'More to Add',
  settings: 'Settings',
}

export function formatSeeAllLabel(groupId: SearchGroupId, total: number): string {
  if (groupId === 'lessons') {
    return `See all ${total} lessons`
  }
  if (groupId === 'settings') {
    return `See all ${total} settings`
  }
  return `See all ${total} courses`
}

export function formatSearchResultCount(count: number): string {
  return count === 1 ? '1 result' : `${count} results`
}

function formatCourseMeta(course: LibraryCourse): string {
  if (course.totalLessons <= 0) {
    return 'Course'
  }
  if (course.completedLessons > 0) {
    return formatLessonProgressLine(course.completedLessons, course.totalLessons)
  }
  return course.totalLessons === 1 ? '1 lesson' : `${course.totalLessons} lessons`
}

function matchesNormalized(candidate: string, normalizedQuery: string): boolean {
  return normalizeSearchText(candidate).includes(normalizedQuery)
}

export function buildSettingsEntries({
  soundOn,
  colorMode,
  resolvedTheme,
  isSignedIn,
}: SettingsEntriesInput): SearchSettingItem[] {
  const entries: SearchSettingItem[] = [
    {
      id: 'setting-sound',
      label: soundOn ? 'Turn Sounds Off' : 'Turn Sounds On',
      keywords: 'sound sounds audio mute quiet volume effects',
      icon: 'sound',
      action: 'toggle-sound',
    },
  ]

  if (resolvedTheme !== 'dark') {
    entries.push({
      id: 'setting-dark',
      label: 'Use Dark Mode',
      keywords: 'dark mode night color colour appearance theme',
      icon: 'theme',
      action: 'set-dark',
    })
  }

  if (resolvedTheme !== 'light') {
    entries.push({
      id: 'setting-light',
      label: 'Use Light Mode',
      keywords: 'light mode day bright color colour appearance theme',
      icon: 'theme',
      action: 'set-light',
    })
  }

  if (colorMode !== 'system') {
    entries.push({
      id: 'setting-system-theme',
      label: "Match the Device's Color Mode",
      keywords: 'match device system auto color colour mode appearance dark light',
      icon: 'theme',
      action: 'set-system',
    })
  }

  entries.push(
    {
      id: 'setting-open-settings',
      label: 'Open Settings',
      keywords: 'settings preferences sema color colour sound',
      icon: 'settings',
      action: 'open-settings',
    },
    {
      id: 'setting-open-extensions',
      label: 'Open Your Courses',
      keywords: 'extensions tools manage courses repair',
      icon: 'extensions',
      action: 'open-extensions',
    },
    {
      id: 'setting-add-course',
      label: 'Add a Course',
      keywords: 'add course file link new install',
      icon: 'add',
      action: 'open-add',
    },
    // Signing in happens only on the welcome (DECISIONS N87), so Search offers only Sign Out.
    ...(isSignedIn
      ? [
          {
            id: 'setting-sign-out',
            label: 'Sign Out',
            keywords: 'sign out log out logout account profile',
            icon: 'account',
            action: 'sign-out',
          } as const,
        ]
      : []),
    {
      id: 'setting-backup',
      label: 'Download a Backup',
      keywords: 'backup download save data progress file export',
      icon: 'backup',
      action: 'download-backup',
    },
  )

  return entries
}

export function buildSearchGroups(input: SearchQueryInput): {
  groups: SearchResultGroup[]
  totalMatches: number
} {
  const normalizedQuery = normalizeSearchText(input.query)
  if (!normalizedQuery) {
    return { groups: [], totalMatches: 0 }
  }

  const groups: SearchResultGroup[] = []
  let totalMatches = 0

  // 1. Your Courses
  const installedMatches: SearchResultRow[] = input.installedCourses
    .filter(
      course =>
        matchesNormalized(course.name, normalizedQuery) ||
        (course.subject ? matchesNormalized(course.subject, normalizedQuery) : false),
    )
    .map(course => ({
      kind: 'your-course',
      id: `course:${course.id}`,
      course,
      title: course.name,
      meta: formatCourseMeta(course),
      path: `/course/${encodeURIComponent(course.id)}`,
    }))

  if (installedMatches.length > 0) {
    totalMatches += installedMatches.length
    const hasMore = installedMatches.length > GROUP_ROW_LIMIT
    const seeAllLabel = hasMore ? formatSeeAllLabel('your-courses', installedMatches.length) : null
    const capped = hasMore ? installedMatches.slice(0, GROUP_ROW_LIMIT) : installedMatches
    groups.push({
      id: 'your-courses',
      label: GROUP_LABELS['your-courses'],
      rows: seeAllLabel
        ? [
            ...capped,
            {
              kind: 'see-all',
              id: 'see-all:your-courses',
              groupId: 'your-courses',
              title: seeAllLabel,
              totalCount: installedMatches.length,
            },
          ]
        : capped,
      allRows: installedMatches,
      totalCount: installedMatches.length,
      hasMore,
      seeAllLabel,
    })
  }

  // 2. Lessons
  const lessonMatches: SearchResultRow[] = input.lessons
    .filter(
      lesson =>
        matchesNormalized(lesson.title, normalizedQuery) ||
        matchesNormalized(lesson.courseName, normalizedQuery),
    )
    .map(lesson => {
      const mark =
        lesson.status === 'locked' && lesson.lockedBy
          ? `Locked, finish Lesson ${lesson.lockedBy.number} first`
          : lessonMarkLine(lesson.status)
      return {
        kind: 'lesson',
        id: `lesson:${lesson.courseId}:${lesson.id}`,
        lesson,
        title: lesson.title,
        meta: `${mark}. ${lesson.courseName}, lesson ${lesson.lessonNumber}`,
        path: lesson.path,
      }
    })

  if (lessonMatches.length > 0) {
    totalMatches += lessonMatches.length
    const hasMore = lessonMatches.length > GROUP_ROW_LIMIT
    const seeAllLabel = hasMore ? formatSeeAllLabel('lessons', lessonMatches.length) : null
    const capped = hasMore ? lessonMatches.slice(0, GROUP_ROW_LIMIT) : lessonMatches
    groups.push({
      id: 'lessons',
      label: GROUP_LABELS.lessons,
      rows: seeAllLabel
        ? [
            ...capped,
            {
              kind: 'see-all',
              id: 'see-all:lessons',
              groupId: 'lessons',
              title: seeAllLabel,
              totalCount: lessonMatches.length,
            },
          ]
        : capped,
      allRows: lessonMatches,
      totalCount: lessonMatches.length,
      hasMore,
      seeAllLabel,
    })
  }

  // 3. More to Add (omitted when offline or failed; skeleton rows while loading)
  if (!input.isOffline) {
    if (input.catalogStatus === 'loading') {
      groups.push({
        id: 'more-to-add',
        label: GROUP_LABELS['more-to-add'],
        rows: [],
        allRows: [],
        totalCount: 0,
        hasMore: false,
        seeAllLabel: null,
        isLoadingPlaceholder: true,
      })
    } else if (input.catalogStatus === 'ready') {
      const installedIds = new Set(input.installedCourses.map(c => c.id))
      const catalogMatches: SearchResultRow[] = input.catalogCourses
        .filter(course => !installedIds.has(course.id))
        .filter(
          course =>
            matchesNormalized(course.name, normalizedQuery) ||
            (course.subject ? matchesNormalized(course.subject, normalizedQuery) : false),
        )
        .map(course => ({
          kind: 'more-to-add',
          id: `catalog:${course.id}`,
          course,
          title: course.name,
          meta: course.author ? `by ${course.author}` : 'no maker named',
          path: `/course/${encodeURIComponent(course.id)}`,
        }))

      if (catalogMatches.length > 0) {
        totalMatches += catalogMatches.length
        const hasMore = catalogMatches.length > GROUP_ROW_LIMIT
        const seeAllLabel = hasMore ? formatSeeAllLabel('more-to-add', catalogMatches.length) : null
        const capped = hasMore ? catalogMatches.slice(0, GROUP_ROW_LIMIT) : catalogMatches
        groups.push({
          id: 'more-to-add',
          label: GROUP_LABELS['more-to-add'],
          rows: seeAllLabel
            ? [
                ...capped,
                {
                  kind: 'see-all',
                  id: 'see-all:more-to-add',
                  groupId: 'more-to-add',
                  title: seeAllLabel,
                  totalCount: catalogMatches.length,
                },
              ]
            : capped,
          allRows: catalogMatches,
          totalCount: catalogMatches.length,
          hasMore,
          seeAllLabel,
        })
      }
    }
  }

  // 4. Settings
  const settingMatches: SearchResultRow[] = input.settings
    .filter(
      setting =>
        matchesNormalized(setting.label, normalizedQuery) ||
        matchesNormalized(setting.keywords, normalizedQuery),
    )
    .map(setting => ({
      kind: 'setting',
      id: `setting:${setting.id}`,
      setting,
      title: setting.label,
      meta: 'action',
    }))

  if (settingMatches.length > 0) {
    totalMatches += settingMatches.length
    const hasMore = settingMatches.length > GROUP_ROW_LIMIT
    const seeAllLabel = hasMore ? formatSeeAllLabel('settings', settingMatches.length) : null
    const capped = hasMore ? settingMatches.slice(0, GROUP_ROW_LIMIT) : settingMatches
    groups.push({
      id: 'settings',
      label: GROUP_LABELS.settings,
      rows: seeAllLabel
        ? [
            ...capped,
            {
              kind: 'see-all',
              id: 'see-all:settings',
              groupId: 'settings',
              title: seeAllLabel,
              totalCount: settingMatches.length,
            },
          ]
        : capped,
      allRows: settingMatches,
      totalCount: settingMatches.length,
      hasMore,
      seeAllLabel,
    })
  }

  return { groups, totalMatches }
}

/**
 * Extract the current course ID from a site route path like `/course/curves` or
 * `/course/curves/lesson/cm-1`. Returns null outside a course.
 */
export function extractCourseIdFromPath(routePath?: string): string | null {
  if (!routePath) return null
  const match = /^\/course\/([^/?#]+)/.exec(routePath)
  if (!match?.[1]) return null
  try {
    return decodeURIComponent(match[1])
  } catch {
    return match[1]
  }
}

function lessonEmptyPanelRank(status: SearchLessonStatus): number {
  if (status === 'in-progress' || status === 'next') return 0
  if (status === 'not-started') return 1
  if (status === 'locked') return 2
  return 3
}

/**
 * Inside a course, the empty search panel shows that course's lessons first,
 * ordered with the next (or in-progress) lesson first, then upcoming, then finished.
 */
export function getCourseLessonsForEmptyPanel(
  lessons: readonly SearchLessonItem[],
  courseId: string | null,
  limit = GROUP_ROW_LIMIT,
): SearchLessonItem[] {
  if (!courseId) return []
  return lessons
    .filter(lesson => lesson.courseId === courseId)
    .sort(
      (a, b) =>
        lessonEmptyPanelRank(a.status) - lessonEmptyPanelRank(b.status) ||
        a.lessonNumber - b.lessonNumber,
    )
    .slice(0, limit)
}

/**
 * Filter recent entries so the course the person is already inside never appears in Recent,
 * and lessons already shown in the current-course group are not duplicated right below.
 */
export function filterRecentForRoute(
  recent: readonly SearchRecentEntry[],
  currentCourseId: string | null,
  shownCourseLessonPaths?: ReadonlySet<string>,
): SearchRecentEntry[] {
  if (!currentCourseId) return [...recent]
  const currentCoursePath = `/course/${encodeURIComponent(currentCourseId)}`
  return recent.filter(entry => {
    if (entry.kind === 'course' && entry.id === currentCourseId) return false
    if (entry.path === currentCoursePath) return false
    if (shownCourseLessonPaths && shownCourseLessonPaths.has(entry.path)) return false
    return true
  })
}

/**
 * Courses offered before a first search, most recently opened first, then most progress.
 * They use the recent-row shape so the keyboard and click handling stay the same.
 */
export function suggestCourses(
  courses: readonly LibraryCourse[],
  limit = 4,
  excludeCourseId?: string | null,
): SearchRecentEntry[] {
  return [...courses]
    .filter(course => !excludeCourseId || course.id !== excludeCourseId)
    .sort(
      (a, b) =>
        (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0) ||
        b.completedLessons - a.completedLessons ||
        a.name.localeCompare(b.name),
    )
    .slice(0, limit)
    .map(course => ({
      id: course.id,
      kind: 'course' as const,
      title: course.name,
      meta: formatLessonProgressLine(course.completedLessons, course.totalLessons),
      path: `/course/${encodeURIComponent(course.id)}`,
      hue: course.hue,
      art: course.art,
      openedAt: course.lastOpenedAt ?? 0,
    }))
}
