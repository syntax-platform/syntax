import { SUBJECT_SHELVES, typeOf } from '@syntax-platform/course'
import type { SiteCourse, SavedCourse } from '../courses'
import { isMadeWithAi } from './aiLessons'
import { originOf, type LessonOrigin } from './lessonOrigin'
import { siteCourseToLibraryCourse } from './libraryData'
import { getAvailableSubjects, type LibraryCourse } from './libraryModel'

export interface YourLesson {
  site: SiteCourse
  course: LibraryCourse
  origin: LessonOrigin
  madeWithAi: boolean
  /** Lessons it has got since you finished it. */
  newLessons: number
}

export function readYourLessons(
  courses: readonly SiteCourse[],
  records: readonly SavedCourse[],
): YourLesson[] {
  const recordById = new Map(records.map(record => [record.id, record]))
  return courses.map(site => {
    const course = siteCourseToLibraryCourse(site)
    return {
      site,
      course,
      origin: originOf(site, recordById.get(site.id)),
      madeWithAi: site.origin === 'madeWithAi' || isMadeWithAi(site.author),
      newLessons: site.newLessons ?? 0,
    }
  })
}

/** The subjects there are courses of, in the order they always stand in, so one is found where it was. */
export function subjectsOf(lessons: readonly YourLesson[]): string[] {
  const place = (subject: string) => (SUBJECT_SHELVES as readonly string[]).indexOf(subject) >>> 0
  return getAvailableSubjects(lessons.map(lesson => lesson.course)).sort((a, b) => place(a) - place(b) || a.localeCompare(b))
}

export const inSubject = (lessons: readonly YourLesson[], subject: string | null): YourLesson[] =>
  lessons.filter(lesson => !subject || typeOf(lesson.course.subject) === subject)
