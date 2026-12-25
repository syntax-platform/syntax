import type { SiteCourse, SiteExtensionRecord } from '../../courses'
import type { CourseCoverCourse } from '../../components/CourseCover'
import { buildCoverCourseForExtension, buildExtensionItems, type ExtensionItemView } from '../extensionsData'

/** One row of Settings' Courses: a course on this device. */
export interface InstalledItem {
  id: string
  name: string
  enabled: boolean
  brokenReason: string | null
  cover: CourseCoverCourse
  /** What is saved for it. */
  item: ExtensionItemView | null
}

/** The courses in the order the Library shows them. A tool saved by an older Syntax stays saved and is not listed. */
export function readInstalledItems(courses: readonly SiteCourse[], records: readonly SiteExtensionRecord[]): InstalledItem[] {
  const items = new Map(buildExtensionItems(records).map(item => [item.id, item]))
  return courses.map(course => {
    const item = items.get(course.id) ?? null
    return {
      id: course.id,
      name: course.name,
      enabled: item ? item.record.enabled : course.enabled,
      brokenReason: item?.brokenReason ?? null,
      cover: buildCoverCourseForExtension(course),
      item,
    }
  })
}
