import type { CourseDoc } from '@syntax-platform/course'
import { checkSiteCourse } from './checkSiteCourse'
import { makerName } from './maker'
import type { SiteCourseCover, SiteCourseLesson } from './types'

export interface ParsedExtensionDraft {
  id: string
  kind: 'course'
  name: string
  subject: string | null
  author: string
  quietLine: string
  cover?: SiteCourseCover
  lessons: SiteCourseLesson[]
  /** The checked document. */
  doc: CourseDoc
}

export type ParseExtensionResult =
  | { ok: true; draft: ParsedExtensionDraft }
  | { ok: false; errors: string[] }

/** A course file a person adds. Older course files are upgraded, and every problem comes back with where it is and what to write. */
export function validateExtensionPayload(raw: unknown): ParseExtensionResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: ['Expected a JSON object.'] }
  }
  const obj = raw as Record<string, unknown>
  const checked = checkSiteCourse(obj)
  if (!checked.ok) {
    return { ok: false, errors: checked.problems.slice(0, 8).map(problem => `${problem.at}: ${problem.message}`) }
  }
  const doc = checked.course
  return {
    ok: true,
    draft: {
      id: doc.id,
      kind: 'course',
      name: doc.name,
      subject: doc.subject ?? null,
      author: makerName(null, doc.author),
      quietLine: doc.description ?? 'Interactive lessons on this device.',
      lessons: doc.lessons,
      doc,
    },
  }
}

export async function parseExtensionFile(file: File): Promise<ParseExtensionResult> {
  try {
    const text = await file.text()
    const parsed = JSON.parse(text) as unknown
    return validateExtensionPayload(parsed)
  } catch {
    return { ok: false, errors: ['File could not be parsed as JSON.'] }
  }
}
