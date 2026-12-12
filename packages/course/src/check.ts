// The checker: reads anything and returns every problem at once, each with where it is and what to
// write instead. The same code runs in Syntax, in Canvas, in the CLI and behind the MCP.
import type { z } from 'zod'
import { Course, type CourseDoc } from './doc.js'
import type { KindRegistry } from './kinds.js'

export interface Problem {
  /** Where the problem is, as a readable path: `lessons[1].pages[0].input.answer`. */
  at: string
  /** What is wrong and what to write instead, in one or two plain sentences. */
  message: string
}

/** A course can still open. The author should fix it, and the checker says where. */
export interface Warning {
  at: string
  message: string
}

export type CheckResult =
  | { ok: true; course: CourseDoc; problems: []; warnings: Warning[] }
  | { ok: false; problems: Problem[]; warnings: Warning[] }

function missingWhy(input: unknown): boolean {
  if (!input || typeof input !== 'object') return true
  const why = (input as { why?: unknown }).why
  return typeof why !== 'string' || why.trim().length === 0
}

function pathText(path: readonly PropertyKey[]): string {
  let out = ''
  for (const part of path) {
    if (typeof part === 'number') out += `[${part}]`
    else out += out ? `.${String(part)}` : String(part)
  }
  return out || '(the course)'
}

function fromIssues(issues: readonly z.core.$ZodIssue[], prefix: readonly PropertyKey[] = []): Problem[] {
  return issues.map(issue => {
    const at = pathText([...prefix, ...issue.path])
    let message = issue.message
    if (issue.code === 'unrecognized_keys') {
      message = `Remove ${issue.keys.map(key => `"${key}"`).join(', ')}: the course format has no such field here.`
    } else if (issue.code === 'invalid_type' && /received undefined/.test(issue.message)) {
      message = `This field is missing. Expected ${issue.expected}.`
    }
    return { at, message }
  })
}

/** Check a course document. Returns the parsed course (with defaults filled in) or every problem. */
export function checkCourse(input: unknown, kinds: KindRegistry): CheckResult {
  const parsed = Course.safeParse(input)
  if (!parsed.success) return { ok: false, problems: fromIssues(parsed.error.issues), warnings: [] }
  const course = parsed.data
  const problems: Problem[] = []
  const warnings: Warning[] = []

  const lessonIds = new Map<string, number>()
  course.lessons.forEach((lesson, li) => {
    const seen = lessonIds.get(lesson.id)
    if (seen !== undefined) {
      problems.push({ at: `lessons[${li}].id`, message: `The id "${lesson.id}" is already used by lessons[${seen}]. Give each lesson its own id.` })
    } else lessonIds.set(lesson.id, li)

    if (lesson.pages.length === 0) {
      problems.push({ at: `lessons[${li}].pages`, message: `"${lesson.name}" has no pages. Add at least one page.` })
    }
    const pageIds = new Map<string, number>()
    lesson.pages.forEach((page, pi) => {
      const at = `lessons[${li}].pages[${pi}]`
      const again = pageIds.get(page.id)
      if (again !== undefined) {
        problems.push({ at: `${at}.id`, message: `The id "${page.id}" is already used by pages[${again}] in this lesson. Give each page its own id.` })
      } else pageIds.set(page.id, pi)

      const kind = kinds.get(page.kind)
      if (!kind) {
        problems.push({ at: `${at}.kind`, message: `No kind "${page.kind}" is installed. Use one of: ${kinds.names().join(', ')}.` })
        return
      }
      const input = kind.input.safeParse(page.input)
      if (!input.success) problems.push(...fromIssues(input.error.issues, ['lessons', li, 'pages', pi, 'input']))
      else if (kind.warnWithoutWhy && missingWhy(input.data)) {
        warnings.push({ at: `${at}.input.why`, message: 'Add "why": one sentence the learner reads after answering.' })
      }
    })
  })

  if (course.lessons.length === 0) {
    problems.push({ at: 'lessons', message: 'The course has no lessons. Add at least one lesson.' })
  }

  return problems.length ? { ok: false, problems, warnings } : { ok: true, course, problems: [], warnings }
}
