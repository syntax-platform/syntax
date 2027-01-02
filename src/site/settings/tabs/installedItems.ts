import { iconOf } from '@syntax-platform/course/icons'
import type { SavedCourse, SiteCourse, SiteCourseCover } from '../../courses'
import type { CourseCoverCourse } from '../../components/CourseCover'

/** One row of Settings' Courses: a course on this device. */
export interface InstalledItem {
  id: string
  name: string
  enabled: boolean
  /** Whether this device saved it, so it can be turned on and off. */
  saved: boolean
  brokenReason: string | null
  cover: CourseCoverCourse
}

/** A course's picture with no progress on it. */
export const plainCover = (course: { id: string; name: string; cover?: SiteCourseCover }): CourseCoverCourse => ({
  id: course.id,
  name: course.name,
  completedLessons: 0,
  totalLessons: 0,
  hasOpenedLesson: false,
  hue: course.cover?.hue ?? 'blue',
  art: course.cover?.art ?? iconOf(course),
  disabled: false,
})

/** The courses in the order the Library shows them. */
export function readInstalledItems(courses: readonly SiteCourse[], saved: readonly SavedCourse[]): InstalledItem[] {
  const records = new Map(saved.map(record => [record.id, record]))
  return courses.map(course => {
    const record = records.get(course.id)
    return {
      id: course.id,
      name: course.name,
      enabled: record?.enabled ?? course.enabled,
      saved: Boolean(record),
      brokenReason: record?.brokenReason ?? null,
      cover: plainCover(course),
    }
  })
}
