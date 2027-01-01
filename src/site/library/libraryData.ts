import {
  SAVED_COURSES_KEY,
  finishedLessonCount,
  type SiteCourse,
} from '../courses'
import type { LibraryCourse } from './libraryModel'

export function siteCourseToLibraryCourse(course: SiteCourse): LibraryCourse {
  const completedLessons = finishedLessonCount(course)
  const totalLessons = course.lessons.length
  const { lastPlayedAt, lastOpenedAt, lastOpenedLessonId } = course.progress
  // Looking at a course is not opening it. Only a place saved before the two were told apart has no lastPlayedAt.
  const hasOpenedLesson =
    completedLessons > 0 ||
    lastOpenedLessonId !== null ||
    (lastPlayedAt === undefined ? lastOpenedAt : lastPlayedAt) !== null

  return {
    id: course.id,
    name: course.name,
    subject: course.subject,
    author: course.author,
    completedLessons,
    totalLessons,
    hasOpenedLesson,
    lastOpenedAt: hasOpenedLesson ? lastPlayedAt ?? lastOpenedAt : null,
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
    localStorage.getItem(SAVED_COURSES_KEY)
    return true
  } catch {
    return false
  }
}
