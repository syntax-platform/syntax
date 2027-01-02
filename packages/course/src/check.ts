// The checker: reads anything and returns every problem at once, each with where it is and what to
// write instead. The same code runs in Syntax, in Canvas, in the CLI and behind the MCP.
import type { z } from 'zod'
import { Course, type CourseDoc } from './doc.js'
import { extraFaults } from './extra-checks.js'
import type { LessonTypes } from './lesson-types.js'
import { advice, describeIssue, pathText, plainly, type Problem } from './problems.js'

export type { Problem } from './problems.js'
export type Warning = Problem

export const courseFixes = {
  'duplicate-lesson-id': 'Give each lesson a unique id.',
  'empty-lesson': 'Add at least one page.',
  'duplicate-page-id': 'Give each page in this lesson a unique id.',
  'unknown-kind': 'Choose an installed kind from the list.',
  'missing-why': 'Add a sentence explaining the answer in why.',
  'empty-course': 'Add at least one lesson.',
  'aloud-when': 'Leave "when" out to say it after the page, or move it to a page that asks something.',
  'aloud-help': 'Keep one "help" on the page, with one question in it.',
  'aloud-after': 'Copy a sentence of the page into "after", or leave it out to say this last.',
  'aloud-point': 'Copy what it points at from the page, or leave "point" out.',
  'aloud-answer': 'Say something that helps them think, or put it on a page that explains.',
}

export type CheckResult =
  | { ok: true; course: CourseDoc; problems: []; warnings: Warning[] }
  | { ok: false; problems: Problem[]; warnings: Warning[] }

function missingWhy(input: unknown): boolean {
  if (!input || typeof input !== 'object') return true
  const why = (input as { why?: unknown }).why
  return typeof why !== 'string' || why.trim().length === 0
}

function fromIssues(issues: readonly z.core.$ZodIssue[], prefix: readonly PropertyKey[] = []): Problem[] {
  return issues.map(issue => {
    const at = pathText([...prefix, ...issue.path]) || '(the course)'
    return describeIssue(issue, at, issue.message)
  })
}

/** Check a course document. Returns the parsed course (with defaults filled in) or every problem. */
export function checkCourse(input: unknown, lessonTypes: LessonTypes): CheckResult {
  const parsed = Course.safeParse(input, { error: plainly })
  if (!parsed.success) return { ok: false, problems: fromIssues(parsed.error.issues), warnings: [] }
  const course = parsed.data
  const problems: Problem[] = []
  const warnings: Warning[] = []

  const lessonIds = new Map<string, number>()
  course.lessons.forEach((lesson, li) => {
    const seen = lessonIds.get(lesson.id)
    if (seen !== undefined) {
      problems.push({ ...advice(courseFixes, 'duplicate-lesson-id'), at: `lessons[${li}].id`, message: `The id "${lesson.id}" is already used by lessons[${seen}]. Give each lesson its own id.` })
    } else lessonIds.set(lesson.id, li)

    if (lesson.pages.length === 0) {
      problems.push({ ...advice(courseFixes, 'empty-lesson'), at: `lessons[${li}].pages`, message: `"${lesson.name}" has no pages. Add at least one page.` })
    }
    const pageIds = new Map<string, number>()
    lesson.pages.forEach((page, pi) => {
      const at = `lessons[${li}].pages[${pi}]`
      const again = pageIds.get(page.id)
      if (again !== undefined) {
        problems.push({ ...advice(courseFixes, 'duplicate-page-id'), at: `${at}.id`, message: `The id "${page.id}" is already used by pages[${again}] in this lesson. Give each page its own id.` })
      } else pageIds.set(page.id, pi)

      const lessonType = lessonTypes.get(page.kind)
      if (!lessonType) {
        problems.push({ ...advice(courseFixes, 'unknown-kind'), at: `${at}.kind`, message: `No kind "${page.kind}" is installed. Use one of: ${lessonTypes.names().join(', ')}.` })
        return
      }
      const input = lessonType.input.safeParse(page.input, { error: plainly })
      if (!input.success) problems.push(...fromIssues(input.error.issues, ['lessons', li, 'pages', pi, 'input']))
      else if (lessonType.warnWithoutWhy && missingWhy(input.data)) {
        warnings.push({ ...advice(courseFixes, 'missing-why'), at: `${at}.input.why`, message: 'Add "why": one sentence the learner reads after answering.' })
      }
      if (pi && page.aloud?.some(({ when }) => when === 'hello')) warnings.push({ ...advice(courseFixes, 'aloud-when'), at: `${at}.aloud`, message: 'A lesson says "hello" on its first page only, so this is never said.', fix: 'Move it to the first page of the lesson, or leave it out.' })
      if (input.success && page.aloud) warnings.push(...extraFaults(page).map(({ n, field, code, message }) => ({ ...advice(courseFixes, code), at: `${at}.aloud[${n}].${field}`, message })))
    })
  })

  if (course.lessons.length === 0) {
    problems.push({ ...advice(courseFixes, 'empty-course'), at: 'lessons', message: 'The course has no lessons. Add at least one lesson.' })
  }

  return problems.length ? { ok: false, problems, warnings } : { ok: true, course, problems: [], warnings }
}
