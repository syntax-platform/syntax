// What the code pages ask for: run this, run its tests. Which engine does it is in engine/.
import { runPage } from '@syntax-platform/course/parts/code/web'
import { compile } from '@syntax-platform/course/parts/code/compile'
import { engineOf } from '@syntax-platform/course/languages'
import { jobOf, readWork, type WorkFiles, type WorkTask } from '@syntax-platform/course/parts/workspace/run'
import { readRun, wholeCode, type CodeRun, type CodeTask, type RawRun } from '@syntax-platform/course/parts/code/run'
import { languageOf, startLanguage, type Asks, type Language, type RunProgress } from './engine/language'
import { asRaw } from './engine/raw'
import { script } from './engine/script'

const LIMIT_MS = 2000
/** A page with one small program has no libraries. */
const PYTHON: Asks = { language: 'python', files: [] }

/** Gets the engine ready before it is needed, so the first run is as quick as the rest. */
export const warmUp = (language?: CodeTask['language']) => {
  if (language !== 'html') void (language === 'python' ? startLanguage(PYTHON) : script.load()).catch(() => undefined)
}
export const warmUpWork = (task: Asks) => void startLanguage(task).catch(() => undefined)

/** The few small files that ask for a language, so that its own are asked for the moment its lesson opens. Libraries
 *  are fetched as well: they would take longer than reading the task does. */
export const fetchWay = (task: Asks) => void languageOf(task).then(language => language.fetchAhead?.()).catch(() => undefined)

export async function runCode(task: CodeTask, code: string, onProgress: (step: RunProgress) => void = () => undefined, limit = LIMIT_MS): Promise<CodeRun> {
  const source = wholeCode(task, code)
  const { tests, seed, language } = task
  if (language === 'html') return readRun(task, code, runPage(source, tests))
  const watch = { limit, onStep: onProgress }
  if (language === 'python') return readRun(task, code, await (await startLanguage(PYTHON)).run({ source, tests, seed }, watch))
  const compiled = compile(language, source)
  return readRun(task, code, compiled.ok ? await script.run({ source: compiled.js, tests, seed }, watch) : { printed: [], more: false, stopped: compiled.stopped, tests: [] })
}

export interface WorkWatch {
  /** The language is here and started, and the program begins. */
  onBegin?(): void
  onProgress?(step: RunProgress): void
  signal?: AbortSignal
}

/** Runs it once the language is ready. Someone who will not wait for that is let go at once, and it goes on getting ready. */
async function whenReady(task: WorkTask, { onBegin, signal }: WorkWatch, work: (engine: Language) => Promise<RawRun>): Promise<RawRun> {
  const left = new Promise<null>(resolve => {
    if (signal?.aborted) resolve(null)
    signal?.addEventListener('abort', () => resolve(null), { once: true })
  })
  const engine = await Promise.race([startLanguage(task), left])
  if (!engine) return asRaw({ cut: 'halted' }, { printed: [], tests: [] })
  onBegin?.()
  return work(engine)
}

let ahead = 0
/** Makes the program as it stands, so that a press on Run only has to start it. Of several asked for while the language
 *  is on its way, the last is made. */
export async function prepareProgram(task: WorkTask, files: WorkFiles): Promise<void> {
  const mine = ++ahead
  const engine = await startLanguage(task)
  if (mine === ahead) await engine.prepare?.({ ...jobOf(task, files), tests: [{ types: [] }] })
}

/** Runs every test of a workspace against the files as they stand. */
export async function runWork(task: WorkTask, files: WorkFiles, watch: WorkWatch = {}): Promise<CodeRun> {
  return readWork(task, files, await whenReady(task, watch, engine =>
    engine.run({ ...jobOf(task, files), tests: task.tests }, { limit: engineOf(task).limits.page, onStep: watch.onProgress, signal: watch.signal })))
}

/** Runs the program and nothing else, with what was typed into it so far. */
export function runProgram(task: WorkTask, files: WorkFiles, typed: readonly string[], seed: number, watch: WorkWatch = {}): Promise<RawRun> {
  return whenReady(task, watch, engine =>
    engine.run({ ...jobOf(task, files), tests: [{ types: typed }], seed }, { limit: engineOf(task).limits.page, onStep: watch.onProgress, signal: watch.signal }))
}
