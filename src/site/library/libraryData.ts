import {
  SITE_EXTENSIONS_STORAGE_KEY,
  finishedLessonCount,
  type SiteCourse,
} from '../courses'
import type { LibraryCourse } from './libraryModel'

export function siteCourseToLibraryCourse(course: SiteCourse): LibraryCourse {
  const completedLessons = finishedLessonCount(course)
  const totalLessons = course.lessons.length
  const lastPlayedAt = course.progress.lastPlayedAt ?? course.progress.lastOpenedAt
  const hasOpenedLesson =
    completedLessons > 0 ||
    course.progress.lastOpenedLessonId !== null ||
    lastPlayedAt !== null

  return {
    id: course.id,
    name: course.name,
    subject: course.subject,
    author: course.author,
    completedLessons,
    totalLessons,
    hasOpenedLesson,
    lastOpenedAt: lastPlayedAt,
    addedAt: course.addedAt,
    finishedAt: course.progress.finishedAt,
    hue: course.cover.hue,
    art: course.cover.art,
    disabled: !course.enabled,
  }
}

/** False when the browser refuses to read this device's saved lessons, so an empty Library would be a lie. */
export function canReadSavedLessons(): boolean {
  try {
    localStorage.getItem(SITE_EXTENSIONS_STORAGE_KEY)
    return true
  } catch {
    return false
  }
}
