// The checker: reads anything and returns every problem at once, each with where it is and what to
// write instead. The same code runs in Syntax, in Canvas, in the CLI and behind the MCP.
import type { z } from 'zod'
import { Course, type CourseDoc } from './doc.js'
import { voiceFaults } from './say-checks.js'
import { introductionFaults } from './lesson-types/core/introduction.js'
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
  'point-not-there': 'Copy what it points at from the page, or leave "point" out.',
  'pick-wrong': 'Name 2 to 4 parts that are there. Each wrong one says what to look at, and the right one says nothing.',
  'introduction-place': 'Put it first in the first lesson, or make it a "text" page about the subject.',
  'introduction-say': 'Leave out "say", "point" and "help", and put what matters in the page itself.',
  'introduction-picture': 'Show its case in "before": a graph, a picture, or the finished program.',
  'help-wrong': 'Ask one thing that helps them think, on a page that asks something, or leave "help" out.',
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
      if (input.success) warnings.push(...voiceFaults(page).map(({ field, code, message }) => ({ ...advice(courseFixes, code), at: `${at}.${field}`, message })))
    })
  })

  warnings.push(...introductionFaults(course).map(({ lesson, page, code, message }) => ({ ...advice(courseFixes, code), at: `lessons[${lesson}].pages[${page}]`, message })))

  if (course.lessons.length === 0) {
    problems.push({ ...advice(courseFixes, 'empty-course'), at: 'lessons', message: 'The course has no lessons. Add at least one lesson.' })
  }

  return problems.length ? { ok: false, problems, warnings } : { ok: true, course, problems: [], warnings }
}
