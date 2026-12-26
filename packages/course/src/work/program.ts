// Runs a program in a thread of its own and waits for it. A program that does not stop when its time is over is ended
// from outside with its thread, and the next one has a new thread. Waiting holds the caller still, so a server calls this
// from another thread (apart.ts).
import { fileURLToPath } from 'node:url'
import { MessageChannel, receiveMessageOnPort, Worker, type MessagePort } from 'node:worker_threads'
import { TIME_LIMIT, type CodeTest, type RawRun } from '../parts/code/run.js'
import { byAll, CLOCK_MS, limitOf } from './limit.js'

export interface Program { language: 'javascript' | 'python'; source: string; tests: readonly CodeTest[] }
/** What the threads agree on: the state of the one that runs. */
export const [STARTING, READY, RUNNING, DONE] = [0, 1, 2, 3]
export type Answer = ({ run: RawRun } | { failed: string }) & { worked: number }
export interface Start { state: Int32Array; port: MessagePort }

/** How long a program may work (limit.ts). */
export const RUN_MS = 400
/** How long it has after that to stop by itself, and to say so, before its thread is ended. */
export const MARGIN_MS = 250
/** How often it is looked at from outside. */
const LOOK_MS = 50
/** Starting the thread is not the program's time. This is only for a computer on which it never starts. */
const START_MS = 30_000
/** The programs' own memory is limited where they run. This is what the thread may hold beside it. */
const MOST_MB = 128

/** A thread is a file of the built package, also where a test reads the source. */
export const built = (file: string) => fileURLToPath(new URL(import.meta.url.endsWith('.ts') ? `../../dist/work/${file}` : `./${file}`, import.meta.url).href)

interface Runner extends Start { worker: Worker }
let ready: Runner | null = null

function open(): Runner {
  const { port1, port2 } = new MessageChannel()
  const state = new Int32Array(new SharedArrayBuffer(4))
  const worker = new Worker(built('program-thread.js'), {
    workerData: { state, port: port2 } satisfies Start, transferList: [port2], env: {}, execArgv: [], resourceLimits: { maxOldGenerationSizeMb: MOST_MB },
  })
  worker.unref()
  const runner = { worker, state, port: port1 }
  // It can end by itself, when a program takes all its memory.
  worker.on('error', () => close(runner))
  worker.on('exit', () => close(runner))
  return runner
}
function close(runner: Runner) {
  if (ready === runner) ready = null
  runner.port.close()
  void runner.worker.terminate()
}
/** Waits while the state is still this one. False when it stayed so for all that time. */
const past = ({ state }: Runner, was: number, ms: number) => Atomics.wait(state, 0, was, ms) !== 'timed-out'

/** Waits for its end. False when it has had its time and did not stop: by the clock, and by work, which is not more than
 *  all threads have done together. So one that has hardly had its turn on a busy computer is not ended. */
function ends(runner: Runner): boolean {
  const soonest = Date.now() + RUN_MS + MARGIN_MS
  const late = limitOf(RUN_MS + MARGIN_MS, CLOCK_MS + MARGIN_MS, byAll)
  while (!past(runner, RUNNING, LOOK_MS)) if (Date.now() > soonest && late()) return false
  return true
}

let work = 0
/** What all programs run from here have worked, in milliseconds. */
export const workOfPrograms = () => work

export function runProgram(program: Program): RawRun {
  const runner = ready ??= open()
  const begins = () => {
    if (!past(runner, STARTING, START_MS)) return false
    Atomics.store(runner.state, 0, READY)
    runner.port.postMessage(program)
    return past(runner, READY, START_MS)
  }
  if (!begins()) {
    close(runner)
    throw new Error('The thread that runs programs did not start.')
  }
  const answer = ends(runner) ? receiveMessageOnPort(runner.port)?.message as Answer | undefined : undefined
  work += answer?.worked ?? RUN_MS + MARGIN_MS
  if (!answer) {
    close(runner)
    return { printed: [], more: false, stopped: TIME_LIMIT, tests: [] }
  }
  if ('failed' in answer) throw new Error(answer.failed)
  return answer.run
}
