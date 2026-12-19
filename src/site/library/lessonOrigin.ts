import type { SiteCourse, SiteExtensionRecord } from '../courses'
import { allCourseIdsOfClass } from '../student/demoData'
import { getAllJoinedActiveClasses, type StudentState } from '../student/studentStore'

/** Where a lesson in the Library came from. */
export type LessonOrigin = 'class' | 'you' | 'community' | 'syntax'

export const ORIGIN_LABELS: ReadonlyArray<readonly [LessonOrigin, string]> = [
  ['class', 'My Classes'],
  ['you', 'Made by You'],
  ['community', 'Community'],
  ['syntax', 'Syntax'],
]

export function classLessonIds(student: StudentState): ReadonlySet<string> {
  if (student.mode !== 'school') return new Set()
  return new Set(getAllJoinedActiveClasses(student).flatMap(allCourseIdsOfClass))
}

export function originOf(
  course: Pick<SiteCourse, 'id' | 'author' | 'isSample'>,
  record: Pick<SiteExtensionRecord, 'source'> | undefined,
  fromClasses: ReadonlySet<string>,
): LessonOrigin {
  if (fromClasses.has(course.id)) return 'class'
  // A file or a link is someone else's lesson, even when it does not say who made it.
  if (record?.source === 'file' || record?.source === 'link') return 'community'
  if (course.isSample || course.author === 'Syntax') return 'syntax'
  return 'you'
}
