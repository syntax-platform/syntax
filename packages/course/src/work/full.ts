// Proves programs that need full Python, each lesson's in one sealed process (sealed.ts) that is ended when it has had
// its time. Waiting holds the caller still, as in program.ts. It is the most memory a server ever takes, so there is one
// at a time (apart.ts), it is kept small, and where there is no room left it is what ends, never the server.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { pythonFiles, type Lock } from '../languages/python-full/files.js'
import { asRun, TIME_LIMIT, type RawRun, type Stopped } from '../parts/code/run.js'
import { built, letJavaGo, spendOn, starting, startsLarge } from './program.js'
import { STARTED } from './realm.js'
import type { SealedAnswer, SealedJobs } from './sealed.js'

/** From nothing to the last word, on a busy computer. Python and all its libraries take most of it to start. */
const WHOLE_MS = 60_000
/** Longest for the programs after that, on a server. Each ends itself much sooner, but for one that cannot be interrupted. */
const RUNNING_MS = 12_000
const MOST_SAID = 4 * 1024 * 1024
const own = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url))
const MAY_READ = ['dist/', 'python-full/', 'package.json']
/** What Python and a program may hold together. With all the libraries Python itself has 113 MB of it. A page allows more. */
const MOST_BYTES = 192 * 1024 * 1024
/** Little memory before speed. Of the engine's code only the plain form is kept: the better one takes 200 MB more. */
const SMALL = ['--liftoff-only', '--optimize-for-size', '--max-semi-space-size=1']
/** Linux ends the process with the highest number when memory runs out. Any process may raise its own, so a shell does,
 *  and then becomes Node: the sealed process itself is given nothing for it. */
const GOES_FIRST = 'echo 1000 2>/dev/null >/proc/self/oom_score_adj; ulimit -d "$0" 2>/dev/null; exec "$@"'
/** In KB, all that it may ever ask Linux for, which also holds what a program keeps outside Python, as in files. Most of
 *  it is asked for and never used: with all the libraries that is 960 MB, of which it holds 290. */
const MOST_ASKED = 1200 * 1024
const NO_ROOM: Stopped = { name: 'MemoryError', message: '', line: null }

/** One start of the sealed process, and what came of it. `late`: it had its time and did not end. */
export interface FullPython { files: string[]; jobs: object[]; workMs: number }
export interface Ended { stdout: string; status: number | null; signal: string | null; late: boolean; fault?: string }

function processOf({ files, jobs, workMs }: FullPython) {
  const node = [process.execPath, ...SMALL, '--permission', ...MAY_READ.map(path => `--allow-fs-read=${own(path)}`), built('sealed.js')]
  const [command, ...given] = process.platform === 'linux' ? ['/bin/sh', '-c', GOES_FIRST, String(MOST_ASKED), ...node] : node
  return { command: command!, given, input: JSON.stringify({ files, jobs, workMs, mostBytes: MOST_BYTES } satisfies SealedJobs) }
}
function runHere(python: FullPython): Ended {
  const { command, given, input } = processOf(python)
  const { stdout, status, signal, error } = spawnSync(command, given, { input, env: {}, timeout: WHOLE_MS, killSignal: 'SIGKILL', maxBuffer: MOST_SAID, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] })
  const late = (error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT'
  return { stdout: stdout ?? '', status, signal, late, ...(error && !late ? { fault: String(error) } : {}) }
}
/** The same for a server, which must be able to end it. */
export function startFullPython(python: FullPython): { ended: Promise<Ended>; end(): void } {
  const { command, given, input } = processOf(python)
  const child = spawn(command, given, { env: {}, stdio: ['pipe', 'pipe', 'ignore'] })
  const end = () => void child.kill('SIGKILL')
  let [stdout, late, fault] = ['', false, undefined as string | undefined]
  let clock: NodeJS.Timeout | undefined
  child.stdout.setEncoding('utf8').on('data', (text: string) => {
    stdout += text
    // Python is there, and the programs begin.
    clock ??= setTimeout(() => { late = true; end() }, RUNNING_MS)
    if (stdout.length > MOST_SAID) { fault = 'It said too much.'; end() }
  })
  child.stdin.on('error', () => undefined).end(input)
  const ended = new Promise<Ended>(resolve => {
    const over = (status: number | null, signal: string | null) => {
      clearTimeout(clock)
      resolve({ stdout, status, signal, late, ...(fault ? { fault } : {}) })
    }
    child.on('error', error => { fault = String(error); over(null, null) }).on('close', over)
  })
  return { ended, end }
}
let run = runHere
/** For a thread of a server, which has the server start it. */
export const runBy = (host: typeof run) => { run = host }

export function runFullPython(libraries: readonly string[], jobs: object[], workMs: number): RawRun[] {
  startsLarge()
  const lock = JSON.parse(readFileSync(own('python-full/pyodide-lock.json'), 'utf8')) as Lock
  const files = pythonFiles(lock, libraries)
  // The published package goes without them, since most never need them.
  if (!files.every(name => existsSync(own(`python-full/${name}`)))) spawnSync(process.execPath, [own('scripts/python-full.mjs')], { timeout: WHOLE_MS, stdio: 'ignore' })
  letJavaGo()
  const began = Date.now()
  const { stdout, status, signal, late, fault } = run({ files, jobs, workMs })
  const all = (stopped: Stopped): RawRun[] => jobs.map(() => ({ printed: [], more: false, stopped, tests: [] }))
  const begun = stdout.startsWith(STARTED)
  if (begun && late) {
    spendOn('running', RUNNING_MS)
    return all(TIME_LIMIT)
  }
  // Node ends itself so when a program has filled its memory. Ended from outside (SIGKILL), the fault may be another's.
  if (begun && signal && ['SIGABRT', 'SIGTRAP', 'SIGILL'].includes(signal)) return all(NO_ROOM)
  if (fault || status !== 0) throw new Error(`Full Python ended early (${fault ?? signal ?? status}).`)
  const answer = JSON.parse(stdout) as SealedAnswer
  starting.ms += Math.max(0, Date.now() - began - answer.spent)
  spendOn('running', answer.spent)
  if (begun && 'failed' in answer && /RangeError: .*allocation failed/.test(answer.failed)) return all(NO_ROOM)
  if ('failed' in answer) throw new Error(answer.failed)
  return answer.done.map(asRun)
}
