// Working out for a server: in threads beside it, so that it goes on answering everybody else. A program is ended when its
// time is over (program.ts), and a course has its own limit (index.ts). The limits here are for what passes both, and for
// the one who asked: an answer comes while they still listen, and nothing is worked out for someone who has gone.
import { AsyncLocalStorage } from 'node:async_hooks'
import { MessageChannel, Worker, type MessagePort } from 'node:worker_threads'
import type { CourseDoc } from '../doc.js'
import type { Problem } from '../problems.js'
import type { Jobs, Said, Setup } from './apart-thread.js'
import { startFullPython } from './full.js'
import type { Worked, WorkedCourse } from './index.js'
import { watch } from './limit.js'
import { built } from './program.js'

/** An AI app hangs up on a tool after 60 seconds, unless it was told otherwise. The whole call is answered by then, with
 *  room left for the saving and the way back. */
const ANSWER_MS = 45_000
/** What needs a large language starts within this, or is not started: it takes up to 15 seconds. */
const START_MS = 30_000
/** How long a job may work, with the programs it runs. */
const JOB_MS = 30_000

interface Call { began: number; signal?: AbortSignal }
const calls = new AsyncLocalStorage<Call>()
/** All that is worked out inside belongs to one call. It keeps its place in the line and its time from now on, and stops
 *  when the signal says that the caller has gone. */
export const forCaller = <T>(signal: AbortSignal, work: () => T): T => calls.run({ began: Date.now(), signal }, work)

interface Job extends Call {
  does: keyof Jobs; args: unknown[]; who: string | undefined
  /** Whether it needs a large language, which only one thread may start. The other finds out where that is not known, one
   *  job after another, so that the first to ask is the first to have it. */
  large: boolean | undefined
  /** The page it is on. */
  at: string
  /** Ends its work. It is there while a thread has it. */
  cut?: (why: Why) => void
  starts?: NodeJS.Timeout
  resolve(value: unknown): void; reject(error: Error): void
}
type Why = 'late' | 'busy' | 'gone' | 'broke'
/** Stopped before an answer: it took too long itself, the time of its call was over, its caller has gone, or what works
 *  it out broke. */
class Unanswered extends Error {
  constructor(readonly at: string, readonly why: Why, cause?: unknown) {
    super({ late: 'Working it out was stopped, because it took too long.', busy: 'It could not be worked out in time.', gone: 'The caller has gone.', broke: 'Working it out broke.' }[why], { cause })
  }
}

/** Two at once, and one of them for each account. Only one of the two may start a large language (Java's compiler or full
 *  Python), and it holds one of them at a time: together they would take more memory than a server has. */
interface Seat { large: boolean; worker?: Worker; port?: MessagePort; state: Int32Array; taken: boolean }
const seats: Seat[] = [false, true].map(large => ({ large, state: new Int32Array(new SharedArrayBuffer(4)), taken: false }))
/** Who waits, the first to call first. */
const line: Job[] = []
const busy = new Set<string>()
/** Pages that passed. Each thread is told, so that what is sent again starts where it was stopped. */
const proved = new Set<string>()
const MOST_PROVED = 1000

/** Only a workspace is written in one. */
const mayBeLarge = (does: keyof Jobs, args: unknown[]): undefined | false => {
  if (does === 'page') return args[0] === 'workspace' ? undefined : false
  const { lessons } = (args[0] ?? {}) as { lessons?: unknown }
  const pages = does === 'course' && Array.isArray(lessons) ? lessons.flatMap((lesson: { pages?: unknown } | null) => (Array.isArray(lesson?.pages) ? lesson.pages : [])) : []
  return pages.some((page: { kind?: unknown } | null) => page?.kind === 'workspace') ? undefined : false
}
const first = (...large: Job['large'][]) => line.find(job => large.includes(job.large) && !(job.who && busy.has(job.who)))
function next() {
  for (const seat of seats) {
    if (seat.taken) continue
    const job = seat.large ? first(true) ?? first(false) : first(undefined, false)
    if (!job) continue
    line.splice(line.indexOf(job), 1)
    work(seat, job)
  }
}
/** Puts it in the line. It is told at once when it cannot start in time. */
function wait(job: Job) {
  const left = job.began + START_MS - Date.now()
  if (job.large && left <= 0) return job.reject(new Unanswered(job.at, 'busy'))
  const place = line.findIndex(({ began }) => began > job.began)
  line.splice(place < 0 ? line.length : place, 0, job)
  next()
  if (line.includes(job)) job.starts = setTimeout(() => stop(job, 'busy'), Math.max(0, left))
}
function stop(job: Job, why: Why) {
  if (job.cut) return job.cut(why)
  const place = line.indexOf(job)
  if (place < 0) return
  line.splice(place, 1)
  job.reject(new Unanswered(job.at, why))
}

function open(seat: Seat): Worker {
  const { port1, port2 } = new MessageChannel()
  const worker = new Worker(built('apart-thread.js'), { workerData: { large: seat.large, state: seat.state, port: port2 } satisfies Setup, transferList: [port2], env: {}, execArgv: [] })
  seat.port = port1
  worker.once('exit', () => {
    port1.close()
    seat.worker = undefined
  })
  return worker
}
function work(seat: Seat, job: Job) {
  const { does, args, who, resolve, reject } = job
  const worker = seat.worker ??= open(seat)
  let programs = 0
  let python: ReturnType<typeof startFullPython> | undefined
  clearTimeout(job.starts)
  seat.taken = true
  if (who) busy.add(who)
  const end = (then: () => void) => {
    unwatch()
    if (who) busy.delete(who)
    job.cut = undefined
    worker.off('message', hear).off('error', broke).off('exit', gone)
    then()
  }
  const rest = (then: () => void) => end(() => {
    // A server that closes does not wait for a thread without work.
    worker.unref()
    seat.taken = false
    then()
    next()
  })
  /** The seat is free again once the thread and its Python are really gone, and their memory with them. */
  const close = (error: Unanswered) => end(() => {
    worker.on('error', () => undefined)
    python?.end()
    void Promise.all([worker.terminate(), python?.ended]).then(() => {
      seat.taken = false
      next()
    })
    reject(error)
  })
  const hear = (said: Said) => {
    if ('at' in said) job.at = said.at
    else if ('spent' in said) programs += said.spent
    else if ('proved' in said) {
      if (proved.size >= MOST_PROVED) proved.clear()
      proved.add(said.proved)
    } else if ('python' in said) {
      python = startFullPython(said.python)
      void python.ended.then(ended => {
        seat.port?.postMessage(ended)
        Atomics.store(seat.state, 0, 1)
        Atomics.notify(seat.state, 0)
      })
    } else if ('large' in said) rest(() => wait(Object.assign(job, { large: true })))
    else if ('failed' in said) rest(() => reject(new Unanswered(job.at, 'broke', said.failed)))
    else rest(() => resolve(said.done))
  }
  const broke = (error: Error) => close(new Unanswered(job.at, 'broke', error))
  const gone = () => broke(new Error('The thread that works courses out has ended.'))
  job.cut = why => close(new Unanswered(job.at, why))
  const unwatch = watch(worker, JOB_MS, ANSWER_MS, () => job.cut?.('late'), () => programs)
  worker.on('message', hear).on('error', broke).on('exit', gone)
  worker.ref()
  worker.postMessage({ does, args, proved: [...proved] })
}
const ask = <Name extends keyof Jobs>(who: string | undefined, does: Name, ...args: Parameters<Jobs[Name]>) => new Promise<ReturnType<Jobs[Name]>>((resolve, reject) => {
  const { began, signal } = calls.getStore() ?? { began: Date.now() }
  const left = () => stop(job, 'gone')
  const over = setTimeout(() => stop(job, 'busy'), Math.max(0, began + ANSWER_MS - Date.now()))
  const settle = <T>(then: (value: T) => void) => (value: T) => {
    clearTimeout(over)
    clearTimeout(job.starts)
    signal?.removeEventListener('abort', left)
    then(value)
  }
  const job: Job = { does, args, who, large: mayBeLarge(does, args), began, signal, at: '', resolve: settle(resolve as (value: unknown) => void), reject: settle(reject) }
  if (signal?.aborted) return job.reject(new Unanswered('', 'gone'))
  signal?.addEventListener('abort', left)
  wait(job)
})

const tooLong = (at: string): Problem => ({ at, code: 'code-solution-fails', message: 'Working this out took too long, so it was stopped.', fix: 'Make it smaller, then send it again.' })
/** The one problem that is ours: it broke, or there was no time for it. Nothing is saved, so a page is never kept unproved. */
export const NOT_CHECKED = 'work-not-checked'
const notChecked = (at: string, broke: boolean): Problem => ({
  at, code: NOT_CHECKED,
  message: broke ? 'Syntax could not check this just now. The fault is in Syntax, and nothing is known to be wrong here.' : 'Syntax is busy and could not check this in time. Nothing was saved, and nothing is wrong with the course.',
  fix: 'Try again in a minute: send the same thing once more, without changes.',
})
const orUnanswered = <T>(answer: (problem: Problem, why: Why) => T, whole = '') => (error: unknown): T => {
  if (!(error instanceof Unanswered)) throw error
  if (error.why === 'broke') console.error(error)
  const at = error.at || whole
  return answer(error.why === 'late' ? tooLong(at) : notChecked(at, error.why === 'broke'), error.why)
}

/** `workPage`, apart. `who` is the account that asks. */
export const workPageApart = (kind: string, input: unknown, who?: string): Promise<Worked> => ask(who, 'page', kind, input).catch(orUnanswered((problem): Worked =>
  ({ ok: false, fixes: [`${problem.message} ${problem.fix}`], problems: [problem] })))

/** `workCourse`, apart. */
export const workCourseApart = (input: unknown, who?: string): Promise<WorkedCourse> =>
  ask(who, 'course', input).catch(orUnanswered(problem => ({ course: input, worked: 0, problems: [problem] }), '(the course)'))

/** `shownCodeProblems`, apart. It says only what is certain, so what gave no answer is let be, unless there was no time. */
export const shownCodeProblemsApart = (course: Pick<CourseDoc, 'lessons'>, who?: string): Promise<Problem[]> =>
  ask(who, 'shown', course).catch(orUnanswered((problem, why): Problem[] => (why === 'busy' || why === 'gone' ? [problem] : []), '(the course)'))
