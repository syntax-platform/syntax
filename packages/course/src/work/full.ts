// Proves programs that need full Python, each lesson's in one sealed process (sealed.ts) that is ended when it has had
// its time. Waiting holds the caller still, as in program.ts. It is the most memory a server ever takes, so there is one
// at a time (apart.ts), it is kept small, and where there is no room left it is what ends, never the server.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { pythonFiles, type Lock } from '../languages/python-full/files.js'
import { asRun, TIME_LIMIT, type RawRun, type Stopped } from '../parts/code/run.js'
import { built, letJavaGo, spendOn } from './program.js'
import { STARTED } from './realm.js'
import type { SealedAnswer, SealedJobs } from './sealed.js'

/** From nothing to the last word, on a busy computer. Python and all its libraries take most of it to start. */
const WHOLE_MS = 60_000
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

/** Another job of this server has full Python. */
export class Taken extends Error {}
let mayTake = () => true
/** Asked before each use of full Python, by a host with several threads. */
export const askBefore = (ask: typeof mayTake) => { mayTake = ask }
/** Milliseconds that went by while Python started. They are no program's time. */
export const starting = { ms: 0 }

export function runFullPython(libraries: readonly string[], jobs: object[], workMs: number): RawRun[] {
  if (!mayTake()) throw new Taken('Full Python is in use.')
  const lock = JSON.parse(readFileSync(own('python-full/pyodide-lock.json'), 'utf8')) as Lock
  const files = pythonFiles(lock, libraries)
  // The published package goes without them, since most never need them.
  if (!files.every(name => existsSync(own(`python-full/${name}`)))) spawnSync(process.execPath, [own('scripts/python-full.mjs')], { timeout: WHOLE_MS, stdio: 'ignore' })
  const node = [process.execPath, ...SMALL, '--permission', ...MAY_READ.map(path => `--allow-fs-read=${own(path)}`), built('sealed.js')]
  const [command, ...given] = process.platform === 'linux' ? ['/bin/sh', '-c', GOES_FIRST, String(MOST_ASKED), ...node] : node
  letJavaGo()
  const began = Date.now()
  const { stdout, error, signal, status } = spawnSync(command!, given, {
    input: JSON.stringify({ files, jobs, workMs, mostBytes: MOST_BYTES } satisfies SealedJobs),
    env: {}, timeout: WHOLE_MS, killSignal: 'SIGKILL', maxBuffer: MOST_SAID, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'],
  })
  const all = (stopped: Stopped): RawRun[] => jobs.map(() => ({ printed: [], more: false, stopped, tests: [] }))
  const begun = stdout?.startsWith(STARTED)
  if (begun && (error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT') {
    spendOn('running', WHOLE_MS)
    return all(TIME_LIMIT)
  }
  // Node ends itself so when a program has filled its memory. Ended from outside (SIGKILL), the fault may be another's.
  if (begun && signal && ['SIGABRT', 'SIGTRAP', 'SIGILL'].includes(signal)) return all(NO_ROOM)
  if (error || status !== 0) throw new Error(`Full Python ended early (${signal ?? status}).`, { cause: error })
  const answer = JSON.parse(stdout) as SealedAnswer
  starting.ms += Math.max(0, Date.now() - began - answer.spent)
  spendOn('running', answer.spent)
  if (begun && 'failed' in answer && /RangeError: .*allocation failed/.test(answer.failed)) return all(NO_ROOM)
  if ('failed' in answer) throw new Error(answer.failed)
  return answer.done.map(asRun)
}
