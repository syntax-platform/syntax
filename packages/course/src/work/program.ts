// Runs a program in a thread of its own and waits for it. A program that does not stop when its time is over is ended
// from outside with its thread, and the next one has a new thread. Waiting holds the caller still, so a server calls this
// from another thread (apart.ts).
import { fileURLToPath } from 'node:url'
import { MessageChannel, receiveMessageOnPort, Worker, type MessagePort } from 'node:worker_threads'
import type { JavaJob, Ran } from '../languages/java/program.js'
import { TIME_LIMIT, type CodeTest, type RawRun } from '../parts/code/run.js'
import { byAll, CLOCK_MS, limitOf } from './limit.js'

export interface Program { language: 'javascript' | 'python'; source: string; files?: readonly { name: string; code: string }[]; tests: readonly CodeTest[]; each?: true; workMs: number }
/** A Java program that was made, and what to start it with, once for each. */
export interface JavaStarts { made: Uint8Array<ArrayBuffer>; starts: string[][] }

/** What two threads agree on: the state of the one that works. */
export const [STARTING, READY, RUNNING, DONE] = [0, 1, 2, 3]
export interface Start { state: Int32Array; port: MessagePort }
/** Work, in milliseconds: of the programs, and of the compiler that makes them. */
export interface Spent { running: number; making: number }
export type Answer<T> = { done: T; spent: Spent } | { failed: string }
/** What was spent since this thread began. A whole course has its limits too (index.ts). */
export const spent: Spent = { running: 0, making: 0 }
let hear: (ms: number) => void = () => undefined
/** Hears what a program spent, each time one has ended. */
export const onSpent = (tell: typeof hear) => { hear = tell }
const spend = ({ running = 0, making = 0 }: Partial<Spent>) => {
  spent.running += running
  spent.making += making
  hear(running + making)
}

/** Milliseconds that went by while a large language started. They are no program's time. */
export const starting = { ms: 0 }
/** Asked before Java's compiler or full Python is used, by a server that lets one thread use them. */
export let startsLarge = () => {}
export const beforeLarge = (ask: () => void) => { startsLarge = ask }

export const spendOn = (what: keyof Spent, ms: number) => spend({ [what]: ms })

/** How long a program may work (limit.ts). */
export const RUN_MS = 400
/** How long it has after that to stop by itself, and to say so, before its thread is ended. */
export const MARGIN_MS = 250
/** What Python has more: it runs the program once again to find the loop that never ends (python-harness.ts). */
const FIND_LOOP_MS = 350
/** How often it is looked at from outside. */
const LOOK_MS = 50
/** Starting a thread is not the program's time. This is only for a computer on which it never starts. */
const START_MS = 60_000

/** A thread is a file of the built package, also where a test reads the source. */
export const built = (file: string) => fileURLToPath(new URL(import.meta.url.endsWith('.ts') ? `../../dist/work/${file}` : `./${file}`, import.meta.url).href)

interface Running extends Start { worker: Worker }

/** A thread that does one job after another. `mostMb` is what it may hold, beside the programs' own memory. */
function threadOf<Job, Result>(file: string, mostMb: number, what: keyof Spent) {
  let ready: Running | null = null
  const close = (one: Running) => {
    if (ready === one) ready = null
    one.port.close()
    void one.worker.terminate()
  }
  const open = (): Running => {
    const { port1, port2 } = new MessageChannel()
    const state = new Int32Array(new SharedArrayBuffer(4))
    const worker = new Worker(built(file), {
      workerData: { state, port: port2 } satisfies Start, transferList: [port2], env: {}, execArgv: [], resourceLimits: { maxOldGenerationSizeMb: mostMb },
    })
    worker.unref()
    const one = { worker, state, port: port1 }
    // It can end by itself, when a program takes all its memory.
    worker.on('error', () => close(one))
    worker.on('exit', () => close(one))
    return one
  }
  /** Waits while the state is still this one. False when it stayed so for all that time. */
  const past = ({ state }: Running, was: number, ms: number) => Atomics.wait(state, 0, was, ms) !== 'timed-out'
  /** Waits for its end. False when it has had its time and did not stop: by the clock, and by work, which is not more than
   *  all threads have done together. So one that has hardly had its turn on a busy computer is not ended. */
  const ends = (one: Running, clockMs: number, workMs: number) => {
    const soonest = Date.now() + workMs
    const late = limitOf(workMs, clockMs, byAll)
    while (!past(one, RUNNING, LOOK_MS)) if (Date.now() > soonest && late()) return false
    return true
  }
  /** Null when it was ended. */
  const run = (job: Job, clockMs: number, workMs = clockMs): Result | null => {
    const one = ready ??= open()
    const begins = () => {
      const from = Date.now()
      if (!past(one, STARTING, START_MS)) return false
      starting.ms += Date.now() - from
      Atomics.store(one.state, 0, READY)
      one.port.postMessage(job)
      return past(one, READY, START_MS)
    }
    if (!begins()) {
      close(one)
      throw new Error(`The thread ${file} did not start.`)
    }
    const answer = ends(one, clockMs, workMs) ? receiveMessageOnPort(one.port)?.message as Answer<Result> | undefined : undefined
    if (!answer) {
      close(one)
      spendOn(what, workMs)
      return null
    }
    if ('failed' in answer) {
      // It may have stopped half way through something, so the next job gets a new one.
      close(one)
      throw new Error(answer.failed)
    }
    spend(answer.spent)
    return answer.done
  }
  return Object.assign(run, { letGo: () => { if (ready) close(ready) } })
}

const inProgramThread = threadOf<Program | JavaStarts, unknown>('program-thread.js', 128, 'running')
const inJavaThread = threadOf<JavaJob & { limit: number }, RawRun>('java-thread.js', 768, 'making')
const LATE: RawRun = { printed: [], more: false, stopped: TIME_LIMIT, tests: [] }

export function runProgram(program: Program): RawRun {
  const after = MARGIN_MS + (program.language === 'python' ? FIND_LOOP_MS : 0)
  return (inProgramThread(program, CLOCK_MS + after, RUN_MS + after) as RawRun | null) ?? LATE
}
/** Each time it was started. Null when they took too long together. */
export const startJava = (starts: JavaStarts, limit: number): Ran[] | null => inProgramThread(starts, limit + MARGIN_MS) as Ran[] | null

/** The compiler goes on holding some 400 MB after its work. The next Java program starts it again. */
export const letJavaGo = () => inJavaThread.letGo()

/** Making a program is the compiler's time, and on a busy computer it takes a while. */
const MAKE_MS = 40_000
export const runJavaProgram = (job: JavaJob, limit: number): RawRun => {
  startsLarge()
  return inJavaThread({ ...job, limit }, MAKE_MS) ?? LATE
}
