import { useMemo } from 'react'
import { useSiteCourses } from '../courses'
import type { CourseCoverHue } from '../library/libraryModel'
import { allCourseIdsOfClass } from '../student/demoData'
import { getAllJoinedActiveClasses, getJoinedSchools, useStudentState, type StudentState } from '../student/studentStore'
import { tabOfPath, type MainTabKey } from './mainTabs'
import type { CourseOrigin, RouteState } from './routeState'

/** The lesson or course you are in, as the bars show it. It comes from the address alone, so leaving the page ends it. */
export interface LessonTab {
  /** The course's id. */
  id: string
  path: string
  name: string
  hue?: CourseCoverHue
  /** The tab it belongs to, which stays lit: the school it is from, or the Library. */
  parent: MainTabKey
}

/** Where it was opened, or the school whose class has it, or the Library. */
export function parentOfLesson(student: StudentState, courseId: string, openedFrom: string | undefined): MainTabKey {
  const schools = student.mode === 'school' ? getJoinedSchools(student) : []
  const from = tabOfPath(openedFrom)
  if (schools.length === 0 || from === 'library') return 'library'
  if (schools.some(school => from === `school:${school.id}`)) return from!
  const inClass = getAllJoinedActiveClasses(student).find(cls => allCourseIdsOfClass(cls).includes(courseId))
  return inClass ? `school:${inClass.schoolId}` : 'library'
}

export function useLessonTab(route: RouteState, origin: CourseOrigin | undefined): LessonTab | null {
  const student = useStudentState()
  const { allKnown } = useSiteCourses()
  const courseId = route.area === 'course' || route.area === 'lesson' ? route.courseId : null
  const course = courseId ? allKnown.find(known => known.id === courseId) : undefined
  const name = course?.name ?? route.courseName ?? courseId ?? ''
  const hue = course?.cover.hue
  const parent = courseId ? parentOfLesson(student, courseId, origin?.path) : 'library'
  // The same object until something in it changes, so the tab is not drawn again for every page it is on.
  return useMemo(() => (courseId ? { id: courseId, path: `/course/${encodeURIComponent(courseId)}`, name, hue, parent } : null), [courseId, name, hue, parent])
}
