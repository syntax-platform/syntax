import { useEffect, useMemo, useState } from 'react'
import { useAccount } from '../account'
import {
  ACCOUNT_COURSES_EVENT,
  loadAccountLibrary,
  type CourseRecord,
} from '../core/sync/courseRecord'
import { CLOUD_SYNC_APPLIED_EVENT } from '../core/sync/clerkSync'
import {
  buildSampleSiteCourses,
  finishedLessonCount,
  recordCourseProgressOpened,
  useSiteCourses,
  type SiteCourse,
} from '../courses'
import type { LibraryCourse } from './libraryModel'

export type LibraryLoadStatus = 'ready' | 'loading' | 'failed'

const LAST_COUNT_KEY = 'syntax.library.last-count.v1'

export function recordCourseOpened(courseId: string): void {
  recordCourseProgressOpened(courseId)
}

export function readLastKnownCourseCount(): number | null {
  try {
    const raw = localStorage.getItem(LAST_COUNT_KEY)
    if (raw === null) return null
    const parsed = Number.parseInt(raw, 10)
    if (Number.isFinite(parsed) && parsed >= 0) return parsed
  } catch {
    // Ignore storage errors.
  }
  return null
}

export function saveLastKnownCourseCount(count: number): void {
  try {
    localStorage.setItem(LAST_COUNT_KEY, String(Math.max(0, Math.floor(count))))
  } catch {
    // Ignore storage errors.
  }
}

/** The account course, shown by the library that already lists courses. */
export function accountCourseToLibraryCourse(course: CourseRecord): LibraryCourse {
  const addedAt = Date.parse(course.updatedAt)
  return {
    id: course.id,
    name: course.title,
    subject: null,
    author: 'Syntax',
    completedLessons: 0,
    totalLessons: course.pieces.length,
    hasOpenedLesson: false,
    lastOpenedAt: null,
    addedAt: Number.isFinite(addedAt) ? addedAt : 0,
    finishedAt: null,
    hue: 'blue',
    art: 'arc',
  }
}

/** Library cards for the courses on this account. A different account reads its own record. */
export function libraryCoursesForAccount(accountId: string | undefined): LibraryCourse[] {
  if (!accountId) return []
  return loadAccountLibrary(accountId).map(accountCourseToLibraryCourse)
}

export function siteCourseToLibraryCourse(course: SiteCourse): LibraryCourse {
  const completedLessons = finishedLessonCount(course)
  const totalLessons = course.lessons.length
  const hasOpenedLesson =
    completedLessons > 0 ||
    course.progress.lastOpenedLessonId !== null ||
    course.progress.lastOpenedAt !== null

  return {
    id: course.id,
    name: course.name,
    subject: course.subject,
    author: course.author,
    completedLessons,
    totalLessons,
    hasOpenedLesson,
    lastOpenedAt: course.progress.lastOpenedAt,
    addedAt: course.addedAt,
    finishedAt: course.progress.finishedAt,
    hue: course.cover.hue,
    art: course.cover.art,
    disabled: !course.enabled,
    needsConnection: course.needsConnection,
  }
}

/**
 * Generates deterministic invented sample courses for multi-course tests and previews.
 */
export function buildLibraryCoursesFromSamples(count: number): LibraryCourse[] {
  return buildSampleSiteCourses(count).map(siteCourseToLibraryCourse)
}

export function readPreviewModeOverride(): {
  courses?: LibraryCourse[]
  status?: LibraryLoadStatus
  offline?: boolean
} | null {
  if (typeof window === 'undefined') return null
  try {
    const mode = sessionStorage.getItem('syntax.library.preview-mode')
    if (!mode) return null
    if (mode === '3') {
      return { courses: buildLibraryCoursesFromSamples(3), status: 'ready' }
    }
    if (mode === '40') {
      return { courses: buildLibraryCoursesFromSamples(40), status: 'ready' }
    }
    if (mode === '400') {
      return { courses: buildLibraryCoursesFromSamples(400), status: 'ready' }
    }
    if (mode === 'empty') {
      return { courses: [], status: 'ready' }
    }
    if (mode === 'loading') {
      return { courses: [], status: 'loading' }
    }
    if (mode === 'failed') {
      return { courses: [], status: 'failed' }
    }
    if (mode === 'offline-empty') {
      return { courses: [], status: 'ready', offline: true }
    }
  } catch {
    // Ignore storage errors.
  }
  return null
}

export function useLibraryCourses(options?: { samples?: boolean }): {
  courses: LibraryCourse[]
  status: LibraryLoadStatus
  previewOffline: boolean
  retry: () => void
} {
  const { courses: siteCourses, refresh } = useSiteCourses({ samples: options?.samples })
  const account = useAccount()
  const [accountRevision, setAccountRevision] = useState(0)
  const preview = useMemo(() => readPreviewModeOverride(), [siteCourses])

  useEffect(() => {
    const bump = () => setAccountRevision(value => value + 1)
    window.addEventListener(ACCOUNT_COURSES_EVENT, bump)
    window.addEventListener(CLOUD_SYNC_APPLIED_EVENT, bump)
    return () => {
      window.removeEventListener(ACCOUNT_COURSES_EVENT, bump)
      window.removeEventListener(CLOUD_SYNC_APPLIED_EVENT, bump)
    }
  }, [])

  const courses = useMemo(() => {
    if (preview?.courses) return preview.courses
    const listed = siteCourses.map(siteCourseToLibraryCourse)
    const seen = new Set(listed.map(course => course.id))
    const attached = libraryCoursesForAccount(account?.uid).filter(course => !seen.has(course.id))
    return [...listed, ...attached]
  }, [preview, siteCourses, account?.uid, accountRevision])

  const status: LibraryLoadStatus = preview?.status ?? 'ready'

  useEffect(() => {
    if (status === 'ready') {
      saveLastKnownCourseCount(courses.length)
    }
  }, [status, courses.length])

  return {
    courses,
    status,
    previewOffline: Boolean(preview?.offline),
    retry: refresh,
  }
}
