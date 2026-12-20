// Working questions out: the one entry that carries the maths library. A course file's keypad and
// tiles pages are written by an author without an answer; this fills in each page's "worked" part,
// the answer a page plays from, or says what to change. The CLI's `work` command and Canvas use it.
// A learner's page never imports it.
import type { Problem } from '../check.js'
import type { Checked } from '../parts/core/check-input.js'
import { checkKeypad } from './keypad.js'
import { checkTiles } from './tiles.js'

export { checkKeypad } from './keypad.js'
export { checkTiles } from './tiles.js'

const WORKERS: Record<string, (raw: unknown) => Checked<unknown>> = {
  keypad: checkKeypad,
  'build-from-tiles': checkTiles,
}

/** The page kinds whose questions are worked out here. */
export const WORKED_KINDS: readonly string[] = Object.keys(WORKERS)

export type Worked = Checked<unknown>

/**
 * Work one page's question out. "worked" is always made again from what the author wrote, so a
 * hand-written or stale "worked" can never get through.
 */
export function workPage(kind: string, input: unknown): Worked {
  const check = Object.hasOwn(WORKERS, kind) ? WORKERS[kind] : undefined
  if (!check) return { ok: true, input }
  const written = input && typeof input === 'object' && !Array.isArray(input) ? { ...(input as Record<string, unknown>) } : input
  if (written && typeof written === 'object') delete (written as Record<string, unknown>).worked
  return check(written)
}

export interface WorkedCourse {
  /** The course with every keypad and tiles page worked out. Pages with problems are left as they were. */
  course: unknown
  /** How many pages were worked out. */
  worked: number
  problems: Problem[]
}

/** Work out every keypad and tiles page of a course document, read as plain data. `each` hears how far it is. */
export function workCourse(input: unknown, each?: (done: number, all: number) => void): WorkedCourse {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { course: input, worked: 0, problems: [{ at: '(the course)', code: 'shape-invalid-type', fix: 'Send a course object with an id, a name and lessons, each lesson with pages.', message: 'A course is one JSON object.' }] }
  }
  const course = structuredClone(input) as { lessons?: unknown }
  const problems: Problem[] = []
  let worked = 0
  const lessons = Array.isArray(course.lessons) ? course.lessons : []
  const pagesOf = (lesson: unknown) => (lesson && typeof lesson === 'object' && Array.isArray((lesson as { pages?: unknown }).pages) ? (lesson as { pages: unknown[] }).pages : [])
  const all = lessons.flatMap(pagesOf).filter(page => WORKED_KINDS.includes((page as { kind?: string } | null)?.kind ?? '')).length
  let done = 0
  lessons.forEach((lesson, li) => {
    const pages = pagesOf(lesson)
    pages.forEach((page, pi) => {
      if (!page || typeof page !== 'object') return
      const { kind, input: pageInput } = page as { kind?: unknown; input?: unknown }
      if (typeof kind !== 'string' || !WORKED_KINDS.includes(kind)) return
      each?.(done++, all)
      const result = workPage(kind, pageInput)
      if (result.ok) {
        ;(page as { input: unknown }).input = result.input
        worked += 1
      } else {
        for (const problem of result.problems) {
          const at = `lessons[${li}].pages[${pi}].input`
          problems.push({ ...problem, at: problem.at ? at + '.' + problem.at : at })
        }
      }
    })
  })
  return { course, worked, problems }
}
