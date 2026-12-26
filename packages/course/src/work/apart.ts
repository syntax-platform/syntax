// Working out for a server: in threads beside it, so that it goes on answering everybody else. A program is ended when its
// time is over (program.ts), and a course has its own limit (index.ts). The limit here is for what passes both.
import { Worker } from 'node:worker_threads'
import type { CourseDoc } from '../doc.js'
import type { Problem } from '../problems.js'
import type { Jobs } from './apart-thread.js'
import type { Worked, WorkedCourse } from './index.js'
import { watch } from './limit.js'
import { built } from './program.js'

/** At once, and one of them for each account. The others wait in line. The second is made when the first is busy. */
const THREADS = 2
/** How long a job may work, with the programs it runs, and the clock behind it (limit.ts). The clock is longer than Java's
 *  compiler may take to start and to make one program. */
const JOB_MS = 30_000
const JOB_CLOCK_MS = 75_000

interface Job { does: keyof Jobs; args: unknown[]; who: string | undefined; resolve(value: unknown): void; reject(error: Error): void }
/** Stopped before an answer: it was `late`, or what works it out broke. `at` is the page it was on. */
class Unanswered extends Error {
  constructor(readonly at: string, readonly late: boolean, cause?: unknown) { super(late ? 'Working it out was stopped, because it took too long.' : 'Working it out broke.', { cause }) }
}

const line: Job[] = []
const busy = new Set<string>()
const free: Worker[] = []
let threads = 0

function next() {
  const at = line.findIndex(({ who }) => !who || !busy.has(who))
  if (at < 0) return
  const worker = free.pop() ?? (threads < THREADS ? open() : null)
  if (worker) work(worker, line.splice(at, 1)[0]!)
}
function open(): Worker {
  threads++
  const worker = new Worker(built('apart-thread.js'), { env: {}, execArgv: [] })
  worker.once('exit', () => {
    threads--
    if (free.includes(worker)) free.splice(free.indexOf(worker), 1)
    next()
  })
  return worker
}
function work(worker: Worker, { does, args, who, resolve, reject }: Job) {
  let at = ''
  let programs = 0
  if (who) busy.add(who)
  const end = (then: () => void, ok = true) => {
    unwatch()
    if (who) busy.delete(who)
    worker.off('message', hear).off('error', broke).off('exit', gone)
    if (ok) {
      // A server that closes does not wait for a thread without work.
      worker.unref()
      free.push(worker)
    } else {
      worker.on('error', () => undefined)
      void worker.terminate()
    }
    next()
    then()
  }
  const hear = (said: { at: string } | { spent: number } | { done: unknown } | { failed: string }) => {
    if ('at' in said) at = said.at
    else if ('spent' in said) programs += said.spent
    else if ('failed' in said) end(() => reject(new Unanswered(at, false, said.failed)))
    else end(() => resolve(said.done))
  }
  const broke = (error: Error) => end(() => reject(new Unanswered(at, false, error)), false)
  const gone = () => broke(new Error('The thread that works courses out has ended.'))
  const unwatch = watch(worker, JOB_MS, JOB_CLOCK_MS, () => end(() => reject(new Unanswered(at, true)), false), () => programs)
  worker.on('message', hear).on('error', broke).on('exit', gone)
  worker.ref()
  worker.postMessage({ does, args })
}
const ask = <Name extends keyof Jobs>(who: string | undefined, does: Name, ...args: Parameters<Jobs[Name]>) => new Promise<ReturnType<Jobs[Name]>>((resolve, reject) => {
  line.push({ does, args, who, resolve: resolve as (value: unknown) => void, reject })
  next()
})

const tooLong = (at: string): Problem => ({ at, code: 'code-solution-fails', message: 'Working this out took too long, so it was stopped.', fix: 'Make it smaller, then send it again.' })
/** The one problem that is ours. Nothing is saved, so a page is never kept unproved. */
export const NOT_CHECKED = 'work-not-checked'
const notChecked = (at: string): Problem => ({ at, code: NOT_CHECKED, message: 'Syntax could not check this just now. The fault is in Syntax, and nothing is known to be wrong here.', fix: 'Try again: send the same thing once more, without changes.' })
const orUnanswered = <T>(answer: (problem: Problem) => T, whole = '') => (error: unknown): T => {
  if (!(error instanceof Unanswered)) throw error
  if (!error.late) console.error(error)
  return answer((error.late ? tooLong : notChecked)(error.at || whole))
}

/** `workPage`, apart. `who` is the account that asks. */
export const workPageApart = (kind: string, input: unknown, who?: string): Promise<Worked> => ask(who, 'page', kind, input).catch(orUnanswered((problem): Worked =>
  ({ ok: false, fixes: [`${problem.message} ${problem.fix}`], problems: [problem] })))

/** `workCourse`, apart. */
export const workCourseApart = (input: unknown, who?: string): Promise<WorkedCourse> =>
  ask(who, 'course', input).catch(orUnanswered(problem => ({ course: input, worked: 0, problems: [problem] }), '(the course)'))

/** `shownCodeProblems`, apart. It says only what is certain, so what gave no answer is let be. */
export const shownCodeProblemsApart = (course: Pick<CourseDoc, 'lessons'>, who?: string): Promise<Problem[]> => ask(who, 'shown', course).catch(orUnanswered((): Problem[] => []))
