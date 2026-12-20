import { syntaxCourse } from '../courses/realCourses'
import { makerName, repairSiteExtension, SYNTAX_MAKER, type SiteCourseCover, type SiteExtensionKind, type SiteExtensionRecord } from '../courses'
import type { CourseCoverCourse } from '../components/CourseCover'

export interface ExtensionItemView {
  record: SiteExtensionRecord
  id: string
  name: string
  kind: SiteExtensionKind
  kindLabel: string
  authorLabel: string
  coverCourse: CourseCoverCourse | null
  brokenReason: string | null
}

export function formatExtensionAuthor(author: string): string {
  const display = author.trim()
  return display ? `by ${display}` : 'no maker named'
}

export function formatExtensionKindLabel(kind: SiteExtensionKind): string {
  return kind === 'course' ? 'Course' : 'Tool'
}

export function buildCoverCourseForExtension(input: {
  id: string
  name: string
  cover?: SiteCourseCover
  disabled?: boolean
}): CourseCoverCourse {
  return {
    id: input.id,
    name: input.name,
    completedLessons: 0,
    totalLessons: 0,
    hasOpenedLesson: false,
    hue: input.cover?.hue ?? 'blue',
    art: input.cover?.art ?? 'letter',
    disabled: Boolean(input.disabled),
  }
}

export function buildExtensionItems(
  records: readonly SiteExtensionRecord[],
  brokenOverrides?: Record<string, string>,
): ExtensionItemView[] {
  return records.map(record => {
    const brokenReason = brokenOverrides?.[record.id] ?? record.brokenReason ?? null
    return {
      record,
      id: record.id,
      name: record.name,
      kind: record.kind,
      kindLabel: formatExtensionKindLabel(record.kind),
      authorLabel: formatExtensionAuthor(record.isSample || syntaxCourse(record.id) ? SYNTAX_MAKER.name : makerName(record.maker, record.author)),
      coverCourse:
        record.kind === 'course'
          ? buildCoverCourseForExtension({
              id: record.id,
              name: record.name,
              cover: record.cover,
              disabled: !record.enabled,
            })
          : null,
      brokenReason,
    }
  })
}

export function repairExtensionRecord(item: ExtensionItemView): boolean {
  return repairSiteExtension(item.id)
}

export function readExtensionsPreviewMode(): 'empty' | 'broken' | null {
  if (typeof window === 'undefined') return null
  try {
    const mode = sessionStorage.getItem('syntax.settings.preview-mode')
    if (mode === 'ext-empty') return 'empty'
    if (mode === 'ext-broken') return 'broken'
  } catch {
    // Ignore storage errors.
  }
  return null
}
