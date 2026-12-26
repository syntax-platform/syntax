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
/** Full Python takes more memory than all the rest, so on the whole server one job at a time may use it, from its first
 *  use to its end. This says which thread that is, and all threads see it. A job that finds it taken gives its own thread
 *  back and waits in the line, and is told to try again when it has waited this long. */
const turn = new Int32Array(new SharedArrayBuffer(4))
const TURN_MS = 30_000
/** How long a job may work, with the programs it runs, and the clock behind it (limit.ts). The clock is longer than Java's
 *  compiler may take to start and to make one program. */
const JOB_MS = 30_000
const JOB_CLOCK_MS = 75_000

interface Job { does: keyof Jobs; args: unknown[]; who: string | undefined; resolve(value: unknown): void; reject(error: Error): void; /** It wants full Python, and waits for its turn until this rings. */ waits?: NodeJS.Timeout; until?: number }
/** Stopped before an answer: it was `late`, its turn did not come (`busy`), or what works it out broke. `at` is the page
 *  it was on. */
class Unanswered extends Error {
  constructor(readonly at: string, readonly why: 'late' | 'busy' | 'broke', cause?: unknown) {
    super({ late: 'Working it out was stopped, because it took too long.', busy: 'Full Python was in use for too long.', broke: 'Working it out broke.' }[why], { cause })
  }
}

const line: Job[] = []
const busy = new Set<string>()
const free: Worker[] = []
let threads = 0

function next() {
  const taken = Atomics.load(turn, 0) !== 0
  const at = line.findIndex(({ who, waits }) => (!who || !busy.has(who)) && !(waits && taken))
  if (at < 0) return
  const worker = free.pop() ?? (threads < THREADS ? open() : null)
  if (worker) work(worker, line.splice(at, 1)[0]!)
}
function open(): Worker {
  threads++
  const worker = new Worker(built('apart-thread.js'), { workerData: { turn }, env: {}, execArgv: [] })
  const { threadId } = worker
  worker.once('exit', () => {
    threads--
    // Only now has a thread that was ended let go of the process it waited for.
    Atomics.compareExchange(turn, 0, threadId, 0)
    if (free.includes(worker)) free.splice(free.indexOf(worker), 1)
    next()
  })
  return worker
}
function work(worker: Worker, job: Job) {
  const { does, args, who, resolve, reject } = job
  let at = ''
  let programs = 0
  clearTimeout(job.waits)
  if (who) busy.add(who)
  const end = (then: () => void, ok = true) => {
    unwatch()
    if (who) busy.delete(who)
    worker.off('message', hear).off('error', broke).off('exit', gone)
    if (ok) {
      Atomics.compareExchange(turn, 0, worker.threadId, 0)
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
  const waitInLine = () => {
    job.until ??= Date.now() + TURN_MS
    job.waits = setTimeout(() => {
      line.splice(line.indexOf(job), 1)
      reject(new Unanswered(at, 'busy'))
    }, job.until - Date.now())
    line.unshift(job)
    next()
  }
  const hear = (said: { at: string } | { spent: number } | { took: true } | { taken: true } | { done: unknown } | { failed: string }) => {
    if ('at' in said) at = said.at
    else if ('spent' in said) programs += said.spent
    // A thread without work may still hold Java's compiler. There is no room for that beside full Python.
    else if ('took' in said) for (const idle of free.splice(0)) void idle.terminate()
    else if ('taken' in said) end(waitInLine)
    else if ('failed' in said) end(() => reject(new Unanswered(at, 'broke', said.failed)))
    else end(() => resolve(said.done))
  }
  const broke = (error: Error) => end(() => reject(new Unanswered(at, 'broke', error)), false)
  const gone = () => broke(new Error('The thread that works courses out has ended.'))
  const unwatch = watch(worker, JOB_MS, JOB_CLOCK_MS, () => end(() => reject(new Unanswered(at, 'late')), false), () => programs)
  worker.on('message', hear).on('error', broke).on('exit', gone)
  worker.ref()
  worker.postMessage({ does, args })
}
const ask = <Name extends keyof Jobs>(who: string | undefined, does: Name, ...args: Parameters<Jobs[Name]>) => new Promise<ReturnType<Jobs[Name]>>((resolve, reject) => {
  line.push({ does, args, who, resolve: resolve as (value: unknown) => void, reject })
  next()
})

const tooLong = (at: string): Problem => ({ at, code: 'code-solution-fails', message: 'Working this out took too long, so it was stopped.', fix: 'Make it smaller, then send it again.' })
/** The one problem that is ours: it broke, or its turn did not come. Nothing is saved, so a page is never kept unproved. */
export const NOT_CHECKED = 'work-not-checked'
const notChecked = (at: string): Problem => ({ at, code: NOT_CHECKED, message: 'Syntax could not check this just now. The fault is in Syntax, and nothing is known to be wrong here.', fix: 'Try again in a minute: send the same thing once more, without changes.' })
const orUnanswered = <T>(answer: (problem: Problem) => T, whole = '') => (error: unknown): T => {
  if (!(error instanceof Unanswered)) throw error
  if (error.why !== 'late') console.error(error)
  return answer((error.why === 'late' ? tooLong : notChecked)(error.at || whole))
}

/** `workPage`, apart. `who` is the account that asks. */
export const workPageApart = (kind: string, input: unknown, who?: string): Promise<Worked> => ask(who, 'page', kind, input).catch(orUnanswered((problem): Worked =>
  ({ ok: false, fixes: [`${problem.message} ${problem.fix}`], problems: [problem] })))

/** `workCourse`, apart. */
export const workCourseApart = (input: unknown, who?: string): Promise<WorkedCourse> =>
  ask(who, 'course', input).catch(orUnanswered(problem => ({ course: input, worked: 0, problems: [problem] }), '(the course)'))

/** `shownCodeProblems`, apart. It says only what is certain, so what gave no answer is let be. */
export const shownCodeProblemsApart = (course: Pick<CourseDoc, 'lessons'>, who?: string): Promise<Problem[]> => ask(who, 'shown', course).catch(orUnanswered((): Problem[] => []))
