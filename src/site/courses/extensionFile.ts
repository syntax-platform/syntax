import { checkCourse, upgradeCourse, type CourseDoc } from '@syntax-platform/course'
import { siteCourseKinds } from '../course/kinds'
import { sanitizeId } from './deviceStore'
import { makerName } from './maker'
import type { SiteCourseCover, SiteCourseLesson, SiteExtensionKind } from './types'

export interface ParsedExtensionDraft {
  id: string
  kind: SiteExtensionKind
  name: string
  subject: string | null
  author: string
  quietLine: string
  cover?: SiteCourseCover
  lessons?: SiteCourseLesson[]
  /** For a course, its checked document. */
  doc?: CourseDoc
}

export type ParseExtensionResult =
  | { ok: true; draft: ParsedExtensionDraft }
  | { ok: false; errors: string[] }

/**
 * A file a person adds. A course is read by the course core like every other course: older course
 * files are upgraded, and every problem comes back with where it is and what to write. A tool says
 * `"kind": "tool"` and needs only an id and a name.
 */
export function validateExtensionPayload(raw: unknown): ParseExtensionResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: ['Expected a JSON object.'] }
  }
  const obj = raw as Record<string, unknown>
  const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null)
  if (obj.kind === 'tool') {
    const id = typeof obj.id === 'string' ? sanitizeId(obj.id) : ''
    const name = text(obj.name)
    if (!id || !name) return { ok: false, errors: [...(id ? [] : ['Missing id.']), ...(name ? [] : ['Missing name.'])] }
    return {
      ok: true,
      draft: { id, kind: 'tool', name, subject: text(obj.subject), author: makerName(null, text(obj.author)), quietLine: text(obj.description) ?? 'Tool for Syntax.' },
    }
  }
  const checked = checkCourse(upgradeCourse(obj).input, siteCourseKinds)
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
