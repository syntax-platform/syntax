import {
  getNextLessonForCourse,
  getSiteCourses,
  installSiteExtension,
  recordCourseProgressOpened,
  type SiteCourse,
} from '../courses'
import { logInfo } from '../core/log'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import type { LibraryCourse } from '../library/libraryModel'
import { recordRecentSearch } from '../search/searchData'
import { markHasHadCourse } from './hadCourse'

/** The course a new account starts with: short first lesson, no prior knowledge (blueprint onboarding-v2, Moment 4). */
export const STARTER_COURSE_ID = 'sample-boolean-circuits'

export interface FirstLesson {
  sourceCourse: SiteCourse
  course: LibraryCourse
  lessonId: string
  lessonTitle: string
  lessonPath: string
}

/** The starter course's next lesson, or the first course Syntax has when the starter is missing. */
export function getFirstLesson(): FirstLesson | null {
  const { allKnown } = getSiteCourses()
  const course = allKnown.find(item => item.id === STARTER_COURSE_ID) ?? allKnown[0]
  if (!course) return null
  const next = getNextLessonForCourse(course)
  return {
    sourceCourse: course,
    course: siteCourseToLibraryCourse(course),
    lessonId: next.lessonId,
    lessonTitle: next.lessonTitle,
    lessonPath: `/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(next.lessonId)}`,
  }
}

/** Adds the course to this device's Library and returns the lesson's address to open. */
export function startFirstLesson(first: FirstLesson): string {
  const { sourceCourse } = first
  installSiteExtension({
    id: sourceCourse.id,
    kind: 'course',
    name: sourceCourse.name,
    subject: sourceCourse.subject,
    author: sourceCourse.author,
    quietLine: sourceCourse.quietLine,
    cover: sourceCourse.cover,
    lessons: sourceCourse.lessons,
    doc: sourceCourse.doc,
    source: sourceCourse.isSample ? 'sample' : 'device',
    isSample: sourceCourse.isSample,
  })
  markHasHadCourse()
  recordCourseProgressOpened(sourceCourse.id, first.lessonId)
  recordRecentSearch({
    id: `lesson:${sourceCourse.id}:${first.lessonId}`,
    kind: 'lesson',
    title: first.lessonTitle,
    meta: `Lesson in ${sourceCourse.name}`,
    path: first.lessonPath,
    hue: first.course.hue,
    art: first.course.art,
  })
  logInfo('welcome', 'welcome.first_lesson_started', 'Started the first lesson from the welcome.', {
    courseId: sourceCourse.id,
    lessonId: first.lessonId,
  })
  return first.lessonPath
}
