import { useEffect, useMemo } from 'react'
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
  /** Every course this device knows, kept or not: a school's courses come from here. */
  known: LibraryCourse[]
  status: LibraryLoadStatus
  previewOffline: boolean
  retry: () => void
} {
  const { courses: siteCourses, allKnown, refresh } = useSiteCourses({ samples: options?.samples })
  const known = useMemo(() => allKnown.map(siteCourseToLibraryCourse), [allKnown])
  const preview = useMemo(() => readPreviewModeOverride(), [siteCourses])

  const courses = useMemo(() => {
    if (preview?.courses) return preview.courses
    return siteCourses.map(siteCourseToLibraryCourse)
  }, [preview, siteCourses])

  const status: LibraryLoadStatus = preview?.status ?? 'ready'

  useEffect(() => {
    if (status === 'ready') {
      saveLastKnownCourseCount(courses.length)
    }
  }, [status, courses.length])

  return {
    courses,
    known,
    status,
    previewOffline: Boolean(preview?.offline),
    retry: refresh,
  }
}
