// Working questions out: the one entry that carries the maths library and the engine that runs code. A
// course file's keypad and tiles pages are written by an author without an answer, and a write-code page's
// solution has to be proved; this fills in each page's "worked" part, or says what to change. The CLI's
// `work` command and the server use it.
// A learner's page never imports it.
import type { Problem } from '../check.js'
import { wentOn } from '../goes-on.js'
import type { Checked } from '../parts/core/check-input.js'
import { checkCode, checkProgram } from './code.js'
import { checkKeypad } from './keypad.js'
import { WORKED_KINDS, type WorkedKind } from './lesson-types.js'
import { limitOf } from './limit.js'
import { spent, starting } from './program.js'
import { checkTiles } from './tiles.js'
import { checkWorkspace } from './workspace.js'

export { checkCode, runCode, shownCodeProblems } from './code.js'
export { checkKeypad } from './keypad.js'
export { checkTiles } from './tiles.js'
export { reasonsBeside, withReasons } from './reasons.js'
export { checkWorkspace, runWorkspace } from './workspace.js'

const WORKERS: Record<WorkedKind, (raw: unknown) => Checked<unknown>> = {
  keypad: checkKeypad,
  'build-from-tiles': checkTiles,
  'write-code': checkCode,
  'run-code': checkProgram,
  workspace: checkWorkspace,
}

export { WORKED_KINDS } from './lesson-types.js'

export type Worked = Checked<unknown>

/**
 * Work one page's question out. "worked" is always made again from what the author wrote, so a
 * hand-written or stale "worked" can never get through.
 */
export function workPage(kind: string, input: unknown): Worked {
  const check = Object.hasOwn(WORKERS, kind) ? WORKERS[kind as WorkedKind] : undefined
  if (!check) return { ok: true, input }
  const written = input && typeof input === 'object' && !Array.isArray(input) ? { ...(input as Record<string, unknown>) } : input
  if (written && typeof written === 'object') delete (written as Record<string, unknown>).worked
  return check(written)
}

export interface WorkedCourse {
  /** The course with every such page worked out. Pages with problems are left as they were. */
  course: unknown
  /** How many pages were worked out. */
  worked: number
  problems: Problem[]
}

/** The lesson types whose proof is a run of a program. */
const RUNS_CODE = ['write-code', 'run-code', 'workspace']
/** Longest a whole course may spend running code, so one course cannot hold a server up: the work of its programs and
 *  of the compiler that makes them, and by the clock (limit.ts). */
const COURSE_MS = 4000
const COURSE_CLOCK_MS = 12_000

/** Work out every keypad, tiles and write-code page of a course document, read as plain data. `tell` hears each page as
 *  it is begun, for a host that may have to stop it. Only a host that serves others is in a `hurry`. */
export function workCourse(input: unknown, tell: (at: string) => void = () => undefined, hurry = false): WorkedCourse {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { course: input, worked: 0, problems: [{ at: '(the course)', code: 'shape-invalid-type', fix: 'Send a course object with an id, a name and lessons, each lesson with pages.', message: 'A course is one JSON object.' }] }
  }
  const course = structuredClone(input) as { lessons?: unknown }
  const problems: Problem[] = []
  let worked = 0
  const [before, lateHere] = [{ ...spent }, limitOf(COURSE_MS, COURSE_CLOCK_MS, undefined, () => Date.now() - starting.ms)]
  const late = () => lateHere() || spent.running - before.running > COURSE_MS
  const lessons = Array.isArray(course.lessons) ? course.lessons : []
  lessons.forEach((lesson, li) => {
    const sent = lesson && typeof lesson === 'object' && Array.isArray((lesson as { pages?: unknown }).pages) ? (lesson as { pages: unknown[] }).pages : []
    const went = wentOn(sent)
    if ('fix' in went) problems.push({ at: `lessons[${li}].pages[${went.at}].goesOn`, code: 'goes-on-nothing', fix: went.fix, message: 'This page cannot go on with the page before it.' })
    else if (sent.length) (lesson as { pages: unknown[] }).pages = went.pages
    const pages = 'fix' in went ? sent : went.pages
    pages.forEach((page, pi) => {
      if (!page || typeof page !== 'object') return
      const { kind, input: pageInput } = page as { kind?: unknown; input?: unknown }
      if (typeof kind !== 'string' || !WORKED_KINDS.includes(kind)) return
      if (hurry && RUNS_CODE.includes(kind) && late()) {
        problems.push({ at: `lessons[${li}].pages[${pi}].input.solution`, code: 'code-solution-fails', fix: 'Send the course in smaller parts, a few lessons at a time. If a solution is slow, make it finish sooner.', message: 'The solutions before this one took too long to run, so it was not tried.' })
        return
      }
      tell(`lessons[${li}].pages[${pi}].input`)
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
