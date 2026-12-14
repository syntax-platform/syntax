import { finishedLessonCount, type SiteCourse } from '../courses'
import type { LibraryCourse } from './libraryModel'

/** A course as Home, Profile, Search and the course page draw its cover. */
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
