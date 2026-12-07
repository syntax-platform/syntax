import { topics } from '../../courses/catalog'
import type { SyntaxPackageManifest } from '../../core/packages'
import type { InstalledPackageRecord } from '../../core/registry'
import {
  MPM2D_LESSON_INDEX,
  THINKING_IN_CODE_LESSONS,
  readMpm2dProgressSummary,
  readThinkingInCodeProgressSummary,
} from '../../packages/courseMeta'
import { readHomeRecency } from '../../services/lessonActivity'
import {
  resolveSharedCourseCoverStyle,
  type CourseArtKind,
  type CourseCoverHue,
} from '../components/CourseCover'

export interface HomeCourseItem {
  id: string
  name: string
  hue: CourseCoverHue
  art: CourseArtKind
  completedLessons: number
  totalLessons: number
  /** True when at least one lesson has been opened (including resume state) and not all are finished. */
  hasOpenedLesson: boolean
  nextLessonId: string
  nextLessonTitle: string
  /** 1-based position of the next lesson in the course. */
  nextLessonNumber: number
  lastOpenedAt: number
  installedAt: number
  inLibrary: boolean
  needsConnection?: boolean
  loadFailed?: boolean
  disabled?: boolean
}

export type HomeLeadChoice =
  | {
      kind: 'lesson'
      course: HomeCourseItem
      verb: 'Continue' | 'Start'
      unavailableOffline: boolean
      loadError: boolean
    }
  | {
      kind: 'state'
      variant:
        | 'all-finished-with-try-next'
        | 'all-finished-none'
        | 'empty-library'
        | 'load-error'
    }

export interface HomeViewModel {
  lead: HomeLeadChoice
  alsoInProgress: HomeCourseItem[]
  hasMoreInProgress: boolean
  lastRowKind: 'not-started' | 'try-next' | null
  lastRowCourses: HomeCourseItem[]
  lastRowShowSeeAll: boolean
}

export function cleanDisplayWords(text: string): string {
  return text.replace(/\s*&\s*/g, ' and ').replace(/\s*\(MPM2D\)\s*$/i, '').trim()
}

export function slugFromTopicRoute(route: string): string {
  const parts = route.split('/').filter(Boolean)
  return parts[parts.length - 1] ?? route
}

export function buildTryNextCandidates(
  installedCourseIds: ReadonlySet<string>,
  catalogPackages: readonly SyntaxPackageManifest[],
): HomeCourseItem[] {
  const items: HomeCourseItem[] = []
  const seen = new Set<string>(installedCourseIds)

  for (const pkg of catalogPackages) {
    if (pkg.kind !== 'course' || seen.has(pkg.id)) continue
    seen.add(pkg.id)
    const style = resolveSharedCourseCoverStyle(pkg.id, pkg.accentColor, Boolean(pkg.iconSvg))
    items.push({
      id: pkg.id,
      name: cleanDisplayWords(pkg.name),
      hue: style.hue,
      art: style.art,
      completedLessons: 0,
      totalLessons: 8,
      hasOpenedLesson: false,
      nextLessonId: 'lesson-1',
      nextLessonTitle: cleanDisplayWords(pkg.name),
      nextLessonNumber: 1,
      lastOpenedAt: 0,
      installedAt: 0,
      inLibrary: false,
      needsConnection: true,
    })
  }

  for (const topic of topics) {
    for (const course of topic.courses) {
      const slug = slugFromTopicRoute(course.route)
      if (!slug || seen.has(slug)) continue
      if (slug === 'coordinate-geometry' && installedCourseIds.has('mpm2d-analytic-geometry')) {
        continue
      }
      seen.add(slug)
      const displayName = cleanDisplayWords(course.title)
      const style = resolveSharedCourseCoverStyle(slug, topic.capturedTabUnderline, true)
      items.push({
        id: slug,
        name: displayName,
        hue: style.hue,
        art: style.art,
        completedLessons: 0,
        totalLessons: 12,
        hasOpenedLesson: false,
        nextLessonId: 'lesson-1',
        nextLessonTitle: displayName,
        nextLessonNumber: 1,
        lastOpenedAt: 0,
        installedAt: 0,
        inLibrary: false,
        needsConnection: true,
      })
    }
  }

  return items
}

export function readInstalledHomeCourses(
  records: readonly InstalledPackageRecord[],
): HomeCourseItem[] {
  const recency = readHomeRecency()
  const result: HomeCourseItem[] = []

  for (const record of records) {
    if (record.manifest.kind !== 'course' || !record.enabled) continue
    const id = record.manifest.id
    const installedAt = Date.parse(record.installedAt) || 0
    const openedEntry = recency.lastOpenedByCourse[id]
    const lastOpenedAt = openedEntry?.at ?? 0

    if (id === 'mpm2d-analytic-geometry') {
      const summary = readMpm2dProgressSummary()
      const nextIdx = MPM2D_LESSON_INDEX.findIndex(l => l.id === summary.nextLessonId)
      const nextNumber = nextIdx >= 0 ? nextIdx + 1 : 1
      result.push({
        id,
        name: 'Analytic Geometry',
        hue: 'blue',
        art: 'slope',
        completedLessons: summary.completedCount,
        totalLessons: summary.totalLessons,
        hasOpenedLesson: summary.completedCount > 0 || summary.hasResume || lastOpenedAt > 0,
        nextLessonId: summary.nextLessonId,
        nextLessonTitle: cleanDisplayWords(summary.nextLessonTitle),
        nextLessonNumber: nextNumber,
        lastOpenedAt,
        installedAt,
        inLibrary: true,
        needsConnection: false,
      })
      continue
    }

    if (id === 'thinking-in-code') {
      const summary = readThinkingInCodeProgressSummary()
      const nextIdx = THINKING_IN_CODE_LESSONS.findIndex(l => l.id === summary.nextLessonId)
      const nextNumber = nextIdx >= 0 ? nextIdx + 1 : 1
      result.push({
        id,
        name: 'Thinking in Code',
        hue: 'violet',
        art: 'path',
        completedLessons: summary.completedCount,
        totalLessons: summary.totalLessons,
        hasOpenedLesson: summary.completedCount > 0 || lastOpenedAt > 0,
        nextLessonId: summary.nextLessonId,
        nextLessonTitle: cleanDisplayWords(summary.nextLessonTitle),
        nextLessonNumber: nextNumber,
        lastOpenedAt,
        installedAt,
        inLibrary: true,
        needsConnection: false,
      })
      continue
    }

    const style = resolveSharedCourseCoverStyle(
      id,
      record.manifest.accentColor,
      Boolean(record.manifest.iconSvg),
    )
    result.push({
      id,
      name: cleanDisplayWords(record.manifest.name),
      hue: style.hue,
      art: style.art,
      completedLessons: 0,
      totalLessons: 6,
      hasOpenedLesson: lastOpenedAt > 0,
      nextLessonId: 'lesson-1',
      nextLessonTitle: cleanDisplayWords(record.manifest.name),
      nextLessonNumber: 1,
      lastOpenedAt,
      installedAt,
      inLibrary: true,
      needsConnection: !record.manifest.builtIn,
    })
  }

  return result
}

export function isCourseFinished(course: HomeCourseItem): boolean {
  return course.totalLessons > 0 && course.completedLessons >= course.totalLessons
}

export function isCourseInProgress(course: HomeCourseItem): boolean {
  if (isCourseFinished(course)) return false
  return course.completedLessons > 0 || course.hasOpenedLesson
}

export function buildHomeViewModel(input: {
  libraryCourses: readonly HomeCourseItem[]
  tryNextCourses: readonly HomeCourseItem[]
  offline: boolean
  tryNextFailed?: boolean
  loadError?: boolean
}): HomeViewModel {
  const { libraryCourses, tryNextCourses, offline, tryNextFailed = false, loadError = false } = input

  if (loadError) {
    return {
      lead: { kind: 'state', variant: 'load-error' },
      alsoInProgress: [],
      hasMoreInProgress: false,
      lastRowKind: null,
      lastRowCourses: [],
      lastRowShowSeeAll: false,
    }
  }

  const availableTryNext =
    offline || tryNextFailed ? [] : tryNextCourses.slice(0, 5)

  if (libraryCourses.length === 0) {
    return {
      lead: { kind: 'state', variant: 'empty-library' },
      alsoInProgress: [],
      hasMoreInProgress: false,
      lastRowKind: availableTryNext.length > 0 ? 'try-next' : null,
      lastRowCourses: availableTryNext,
      lastRowShowSeeAll: availableTryNext.length > 0,
    }
  }

  const inProgress = libraryCourses
    .filter(isCourseInProgress)
    .sort((a, b) => b.lastOpenedAt - a.lastOpenedAt || b.installedAt - a.installedAt)

  const notStarted = libraryCourses
    .filter(c => !isCourseFinished(c) && !isCourseInProgress(c))
    .sort((a, b) => b.installedAt - a.installedAt)

  const allFinished = inProgress.length === 0 && notStarted.length === 0
  if (allFinished) {
    return {
      lead: {
        kind: 'state',
        variant:
          availableTryNext.length > 0 ? 'all-finished-with-try-next' : 'all-finished-none',
      },
      alsoInProgress: [],
      hasMoreInProgress: false,
      lastRowKind: availableTryNext.length > 0 ? 'try-next' : null,
      lastRowCourses: availableTryNext,
      lastRowShowSeeAll: availableTryNext.length > 0,
    }
  }

  let leadCourse: HomeCourseItem | null = null
  let leadVerb: 'Continue' | 'Start' = 'Continue'
  let unavailableOffline = false

  if (inProgress.length > 0) {
    const usableInProgress = offline
      ? inProgress.find(c => !c.needsConnection)
      : inProgress[0]
    if (usableInProgress) {
      leadCourse = usableInProgress
      leadVerb = 'Continue'
    } else {
      const usableNotStarted = offline ? notStarted.find(c => !c.needsConnection) : undefined
      if (usableNotStarted) {
        leadCourse = usableNotStarted
        leadVerb = 'Start'
      } else {
        leadCourse = inProgress[0]!
        leadVerb = 'Continue'
        unavailableOffline = true
      }
    }
  } else {
    const usableNotStarted = offline
      ? notStarted.find(c => !c.needsConnection)
      : notStarted[0]
    if (usableNotStarted) {
      leadCourse = usableNotStarted
      leadVerb = 'Start'
    } else {
      leadCourse = notStarted[0]!
      leadVerb = 'Start'
      unavailableOffline = true
    }
  }

  const remainingInProgress = inProgress.filter(c => c.id !== leadCourse!.id)
  const alsoInProgress = remainingInProgress.slice(0, 5)
  const hasMoreInProgress = remainingInProgress.length > 5

  const remainingNotStarted = notStarted.filter(c => c.id !== leadCourse!.id)

  let lastRowKind: 'not-started' | 'try-next' | null = null
  let lastRowCourses: HomeCourseItem[] = []
  let lastRowShowSeeAll = false

  if (remainingNotStarted.length > 0) {
    lastRowKind = 'not-started'
    lastRowCourses = remainingNotStarted.slice(0, 5)
    lastRowShowSeeAll = remainingNotStarted.length > 5
  } else if (availableTryNext.length > 0) {
    lastRowKind = 'try-next'
    lastRowCourses = availableTryNext
    lastRowShowSeeAll = true
  }

  return {
    lead: {
      kind: 'lesson',
      course: leadCourse!,
      verb: leadVerb,
      unavailableOffline,
      loadError: Boolean(leadCourse!.loadFailed),
    },
    alsoInProgress,
    hasMoreInProgress,
    lastRowKind,
    lastRowCourses,
    lastRowShowSeeAll,
  }
}

export function resolveCatalogCourseTitle(courseId: string): string | null {
  for (const topic of topics) {
    for (const course of topic.courses) {
      if (slugFromTopicRoute(course.route) === courseId) {
        return cleanDisplayWords(course.title)
      }
    }
  }
  return null
}
