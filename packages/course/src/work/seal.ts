// Starts the sealed process (sealed.ts) and asks it to prove programs in Java or full Python. It is the most memory a
// server ever takes, so there is one at a time (apart.ts), it is kept small, and where there is no room left it is what
// ends, never the server. One that is not needed any more is gone, with all its memory, before the next is started.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { MessageChannel, receiveMessageOnPort, Worker, type MessagePort } from 'node:worker_threads'
import { pythonFiles, type Lock } from '../languages/python-full/files.js'
import { asRun, TIME_LIMIT, type RawRun, type Stopped } from '../parts/code/run.js'
import { built, spendOn, starting, startsLarge } from './program.js'
import type { Asked, Sealed, Told } from './sealed.js'

/** From nothing to a language that is there, on a busy computer. */
const START_MS = 60_000
const MOST_SAID = 4 * 1024 * 1024
const own = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url))
const MAY_READ = ['dist/', 'java/', 'python-full/', 'package.json']
/** How each is kept small. */
const SIZES: Record<Sealed['language'], { flags: string[]; mostBytes: number }> = {
  // The compiler and what it makes live in Node's own memory. A course of real lessons needs less than 96 MB of it, and a
  // program may have 128 MB beside that, and some to spare.
  java: { flags: ['--max-old-space-size=256'], mostBytes: 0 },
  // What Python, a program and its files may hold together. With all the libraries Python itself has 113 MB of it. A page
  // allows more. Of the engine's code only the plain form is kept: the better one takes 200 MB more.
  python: { flags: ['--liftoff-only', '--optimize-for-size', '--max-semi-space-size=1'], mostBytes: 192 * 1024 * 1024 },
}
/** In KB, all that it may ever ask Linux for. Most of it is never used: Java asks for 870 MB and holds 300. */
const MOST_ASKED = 1200 * 1024
/** Linux ends the process with the highest number when memory runs out. Any process may raise its own, so a shell does,
 *  and then becomes Node: the sealed process itself is given nothing for it. */
const GOES_FIRST = 'echo 1000 2>/dev/null >/proc/self/oom_score_adj; ulimit -d "$0" 2>/dev/null; exec "$@"'

export interface Work extends Asked { language: Sealed['language']; files: Sealed['files'] }
/** All that it said, and when it ended before it was done, how. `late`: it had its time and was ended for that. `ready`:
 *  the language was there by then, so the end may be a program's doing. */
export interface Ended { said: Told[]; gone: null | { how: string; late: boolean; ready: boolean } }

function open({ language, files }: Work) {
  const { flags, mostBytes } = SIZES[language]
  const node = [process.execPath, ...flags, '--permission', ...MAY_READ.map(path => `--allow-fs-read=${own(path)}`), built('sealed.js')]
  const [command, ...given] = process.platform === 'linux' ? ['/bin/sh', '-c', GOES_FIRST, String(MOST_ASKED), ...node] : node
  const child = spawn(command!, given, { env: {}, stdio: ['pipe', 'pipe', 'ignore'] })
  let [rest, size, late, ready, fault] = ['', 0, false, false, '']
  let clock: NodeJS.Timeout | undefined
  let asked: { said: Told[]; tell(ended: Ended): void } | null = null
  const within = (ms: number) => {
    clearTimeout(clock)
    clock = setTimeout(() => { late = true; end() }, ms)
  }
  const end = () => void child.kill('SIGKILL')
  const write = (what: Sealed | Asked) => child.stdin.write(JSON.stringify(what) + '\n')
  child.stdin.on('error', () => undefined)
  child.stdout.setEncoding('utf8').on('data', (text: string) => {
    size += text.length
    if (size > MOST_SAID) { fault = 'said too much'; return end() }
    const lines = (rest + text).split('\n')
    rest = lines.pop()!
    for (const line of lines) {
      const told = JSON.parse(line) as Told
      if ('ready' in told) ready = true
      else if ('within' in told) within(told.within)
      else if (!('over' in told)) asked?.said.push(told)
      else {
        clearTimeout(clock)
        asked?.tell({ said: asked.said, gone: null })
        asked = null
      }
    }
  })
  const gone = new Promise<void>(resolve => {
    const over = (how: string) => {
      clearTimeout(clock)
      asked?.tell({ said: asked.said, gone: { how: fault || how, late, ready } })
      asked = null
      left = true
      resolve()
    }
    child.on('error', error => over(String(error))).on('close', (status, signal) => over(String(signal ?? status)))
  })
  let left = false
  within(START_MS)
  write({ language, files, mostBytes } satisfies Sealed)
  return {
    end, gone,
    left: () => left,
    ask: ({ jobs, limit }: Asked) => new Promise<Ended>(tell => {
      size = 0
      asked = { said: [], tell }
      write({ jobs, limit })
    }),
  }
}

/** Holds one sealed process at most, for as long as the same one is asked for. */
export function sealer() {
  let now: (ReturnType<typeof open> & { of: string }) | undefined
  let closed = false
  const end = async () => {
    now?.end()
    await now?.gone
    now = undefined
  }
  return {
    /** Ends it, and starts no other. */
    close() {
      closed = true
      return end()
    },
    async ask(work: Work): Promise<Ended> {
      const of = JSON.stringify([work.language, work.files])
      if (now?.of !== of || now.left()) await end()
      if (closed) return { said: [], gone: { how: 'closed', late: false, ready: false } }
      now ??= { ...open(work), of }
      return now.ask(work)
    },
  }
}

/** Has another thread ask, and stands still until the answer is there. */
export function asks(state: Int32Array, port: MessagePort, send: (work: Work) => void) {
  return (work: Work): Ended => {
    Atomics.store(state, 0, 0)
    send(work)
    Atomics.wait(state, 0, 0)
    return receiveMessageOnPort(port)!.message as Ended
  }
}
export function answers(state: Int32Array, port: MessagePort | undefined, ended: Ended) {
  port?.postMessage(ended)
  Atomics.store(state, 0, 1)
  Atomics.notify(state, 0)
}
function inThread(work: Work): Ended {
  const { port1, port2 } = new MessageChannel()
  const state = new Int32Array(new SharedArrayBuffer(4))
  const worker = new Worker(built('seal-thread.js'), { workerData: { state, port: port2 }, transferList: [port2], env: {}, execArgv: [] })
  worker.unref()
  ask = asks(state, port1, one => worker.postMessage(one))
  return ask(work)
}
let ask = inThread
/** For a thread of a server, which has the server itself ask. */
export const askBy = (host: typeof ask) => { ask = host }

const JAVA_FILES = { 'runtime.js': 'java/runtime.js', 'compiler.bin': 'java/compiler.wasm', 'library.bin': 'java/library.bin', 'classes.bin': 'java/classes.bin', 'traces.bin': 'java/traces.wasm' }
function filesOf(language: Sealed['language'], libraries: readonly string[]): Record<string, string> {
  if (language === 'java') return JAVA_FILES
  const files = Object.fromEntries(pythonFiles(JSON.parse(readFileSync(own('python-full/pyodide-lock.json'), 'utf8')) as Lock, libraries).map(name => [name, `python-full/${name}`]))
  // The published package goes without them, since most never need them.
  if (!Object.values(files).every(path => existsSync(own(path)))) spawnSync(process.execPath, [own('scripts/python-full.mjs')], { timeout: START_MS, stdio: 'ignore' })
  return files
}

/** Runs each program with its tests, in order. */
export function runSealed(language: Sealed['language'], libraries: readonly string[], jobs: object[], limit: number): RawRun[] {
  startsLarge()
  const began = Date.now()
  const { said, gone } = ask({ language, files: filesOf(language, libraries), jobs, limit })
  const done = said.flatMap(told => ('done' in told ? [told] : []))
  const spent = done.reduce((sum, one) => sum + one.spent, 0)
  starting.ms += Math.max(0, Date.now() - began - spent)
  spendOn(spent)
  const runs = done.map(one => asRun(one.done))
  if (!gone) return runs
  const failed = said.flatMap(told => ('failed' in told ? [told.failed] : []))[0]
  // The rest came to nothing because of the one it was at.
  const all = (stopped: Stopped) => jobs.map((_, n) => runs[n] ?? { printed: [], more: false, stopped, tests: [] })
  if (gone.ready) {
    if (gone.late) {
      spendOn(limit)
      return all(TIME_LIMIT)
    }
    // Node ends itself so when a program has filled its memory. Ended from outside (SIGKILL), the fault may be another's.
    if (['SIGABRT', 'SIGTRAP', 'SIGILL'].includes(gone.how) || /RangeError: .*allocation failed/.test(failed ?? '')) return all(language === 'java' ? TIME_LIMIT : { name: 'MemoryError', message: '', line: null })
  }
  throw new Error(failed ?? `The sealed process ended early (${gone.how}).`)
}
