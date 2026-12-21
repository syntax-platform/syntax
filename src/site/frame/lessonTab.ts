import { useMemo } from 'react'
import { useSiteCourses } from '../courses'
import type { CourseCoverHue } from '../library/libraryModel'
import { tabOfPath, type MainTabKey } from './mainTabs'
import type { RouteState } from './routeState'

/** The lesson or course you are in, as the bars show it. It comes from the address alone, so leaving the page ends it. */
export interface LessonTab {
  /** The course's id. */
  id: string
  path: string
  name: string
  hue?: CourseCoverHue
  /** The tab it was opened from, which stays lit, or null when it came from a page no tab marks (Community, Settings). */
  parent: MainTabKey | null
}

/** `openedFrom` is the address the course was opened from (the course's way back). */
export function useLessonTab(route: RouteState, openedFrom: string): LessonTab | null {
  const { allKnown } = useSiteCourses()
  const courseId = route.area === 'course' || route.area === 'lesson' ? route.courseId : null
  const course = courseId ? allKnown.find(known => known.id === courseId) : undefined
  const name = course?.name ?? route.courseName ?? courseId ?? ''
  const hue = course?.cover.hue
  const parent = tabOfPath(openedFrom)
  // The same object until something in it changes, so the tab is not drawn again for every page it is on.
  return useMemo(() => (courseId ? { id: courseId, path: `/course/${encodeURIComponent(courseId)}`, name, hue, parent } : null), [courseId, name, hue, parent])
}
