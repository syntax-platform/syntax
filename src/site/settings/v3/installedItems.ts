import type { SiteCourse, SiteExtensionRecord } from '../../courses'
import type { CourseCoverCourse } from '../../components/CourseCover'
import { buildCoverCourseForExtension, buildExtensionItems, type ExtensionItemView } from '../extensionsData'

/** One row of Settings' Courses: something on this device, a course or a tool. */
export interface InstalledItem {
  id: string
  name: string
  kind: 'course' | 'tool'
  enabled: boolean
  brokenReason: string | null
  /** Its picture. A tool has none. */
  cover: CourseCoverCourse | null
  /** What is saved for it. The demo's own courses have none, so they cannot be turned off. */
  item: ExtensionItemView | null
}

/** The courses in the order the Library shows them, and the tools after. */
export function readInstalledItems(
  courses: readonly SiteCourse[],
  records: readonly SiteExtensionRecord[],
): { courses: InstalledItem[]; tools: InstalledItem[] } {
  const items = new Map(buildExtensionItems(records).map(item => [item.id, item]))
  return {
    courses: courses.map(course => {
      const item = items.get(course.id) ?? null
      return {
        id: course.id,
        name: course.name,
        kind: 'course' as const,
        enabled: item ? item.record.enabled : course.enabled,
        brokenReason: item?.brokenReason ?? null,
        cover: buildCoverCourseForExtension(course),
        item,
      }
    }),
    tools: [...items.values()]
      .filter(item => item.kind === 'tool')
      .map(item => ({
        id: item.id,
        name: item.name,
        kind: 'tool' as const,
        enabled: item.record.enabled,
        brokenReason: item.brokenReason,
        cover: null,
        item,
      })),
  }
}
