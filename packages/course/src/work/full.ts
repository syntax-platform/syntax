// Proves programs that need full Python, each lesson's in one sealed process (sealed.ts) that is ended when it has had
// its time. Waiting holds the caller still, as in program.ts.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { pythonFiles, type Lock } from '../languages/python-full/files.js'
import { asRun, TIME_LIMIT, type RawRun } from '../parts/code/run.js'
import { built, spendOn } from './program.js'
import { STARTED } from './realm.js'
import type { SealedAnswer, SealedJobs } from './sealed.js'

/** From nothing to the last word, on a busy computer. Python and all its libraries take most of it to start. */
const WHOLE_MS = 60_000
const MOST_SAID = 4 * 1024 * 1024
const own = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url))
const MAY_READ = ['dist/', 'python-full/', 'package.json']

export function runFullPython(libraries: readonly string[], jobs: object[], workMs: number): RawRun[] {
  const lock = JSON.parse(readFileSync(own('python-full/pyodide-lock.json'), 'utf8')) as Lock
  const files = pythonFiles(lock, libraries)
  // The published package goes without them, since most never need them.
  if (!files.every(name => existsSync(own(`python-full/${name}`)))) spawnSync(process.execPath, [own('scripts/python-full.mjs')], { timeout: WHOLE_MS, stdio: 'ignore' })
  const { stdout, error, signal, status } = spawnSync(process.execPath, ['--permission', ...MAY_READ.map(path => `--allow-fs-read=${own(path)}`), built('sealed.js')], {
    input: JSON.stringify({ files, jobs, workMs } satisfies SealedJobs),
    env: {}, timeout: WHOLE_MS, killSignal: 'SIGKILL', maxBuffer: MOST_SAID, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'],
  })
  if (signal && (error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT' && stdout.startsWith(STARTED)) {
    spendOn('running', WHOLE_MS)
    return jobs.map(() => ({ printed: [], more: false, stopped: TIME_LIMIT, tests: [] }))
  }
  if (error || status !== 0) throw new Error(`Full Python ended early (${signal ?? status}).`, { cause: error })
  const answer = JSON.parse(stdout) as SealedAnswer
  spendOn('running', answer.spent)
  if ('failed' in answer) throw new Error(answer.failed)
  return answer.done.map(asRun)
}
