// What a run of a program with several files means: the job a host runs, and the words for what came back. The running
// itself is the host's, as for `code/run.ts`, whose tests and words these are.
import { testInWords, type CodeRun, type CodeTest, type RawRun, type Stopped } from '../code/run.js'
import { inOrder, shortHash } from '../core/signature.js'
import { rulesOf, type WorkLanguage } from '../../languages/index.js'

export interface WorkFile { name: string; code: string; solution?: string; locked?: boolean }
export interface WorkTest extends CodeTest { hidden?: boolean }
export interface WorkTask { language: WorkLanguage; files: readonly WorkFile[]; tests: readonly WorkTest[] }
/** What stands in each file the learner may change, by its name. */
export type WorkFiles = Readonly<Record<string, string>>

/** Every file as it stands now. A locked one is always as the author wrote it. */
export const filesNow = (task: Pick<WorkTask, 'files'>, files: WorkFiles): { name: string; code: string }[] =>
  task.files.map(({ name, code, locked }) => ({ name, code: locked ? code : files[name] ?? code }))
export const startFiles = (task: Pick<WorkTask, 'files'>): Record<string, string> => Object.fromEntries(task.files.filter(file => !file.locked).map(file => [file.name, file.code]))
/** The learner's files, finished. One the author gave no solution stays as it was. */
export const solvedFiles = (task: Pick<WorkTask, 'files'>): Record<string, string> => Object.fromEntries(task.files.filter(file => !file.locked).map(file => [file.name, file.solution ?? file.code]))

/** A short name for exactly this code, to know whether it was run. */
export const markOfFiles = (files: WorkFiles): string => shortHash(inOrder(files))
const moduleOf = (name: string) => name.replace(/\.\w+$/, '')

export interface WorkJob { source: string; files: { name: string; code: string }[]; each: true }
/** The first file is the one that runs. It brings in the others. */
export function jobOf(task: Pick<WorkTask, 'files'>, files: WorkFiles): WorkJob {
  const [main, ...others] = filesNow(task, files)
  return { source: main!.code, files: others.map(({ name, code }) => ({ name: moduleOf(name), code })), each: true }
}

/** The file a mistake is in. */
export const fileOf = (task: Pick<WorkTask, 'files'>, stopped: Stopped): string =>
  task.files.find(file => moduleOf(file.name) === stopped.file)?.name ?? task.files[0]!.name

/** What went wrong, in words a beginner can use. */
export function workStopped(task: WorkTask, files: WorkFiles, stopped: Stopped): string {
  const now = filesNow(task, files)
  const where = fileOf(task, stopped)
  return rulesOf(task.language).explain(stopped, now.find(file => file.name === where)!, now)
}

/** Stopped from outside, so the language itself has said nothing. */
const FROM_OUTSIDE = ['TimeLimit', 'PrintLimit', 'Halted', 'NoRunner']
/** The message as the language itself gives it, which a learner has to learn to read. */
export const workMessage = (task: WorkTask, stopped: Stopped): string =>
  FROM_OUTSIDE.includes(stopped.name) ? '' : rulesOf(task.language).says(stopped, fileOf(task, stopped))

export interface Mistake { file: string; line: number; /** Two places in that line, counted from 0. */ from: number; to: number }
/** Exactly where a mistake is, or null when no line is to blame. */
export function placeOf(task: WorkTask, files: WorkFiles, stopped: Stopped): Mistake | null {
  if (!stopped.line) return null
  const file = fileOf(task, stopped)
  const text = filesNow(task, files).find(now => now.name === file)!.code.split('\n')[stopped.line - 1] ?? ''
  const [from, to] = rulesOf(task.language).about(stopped, text) ?? [/^\s*/.exec(text)![0].length, text.trimEnd().length]
  return { file, line: stopped.line, from: Math.min(from, to), to }
}

export const HIDDEN_FAILS = 'The hidden test does not pass yet. It tries values that the other tests do not.'

/** The run with its verdict and the one thing to look at next. `code` is the mark of what was run. */
export function readWork(task: WorkTask, files: WorkFiles, raw: RawRun): CodeRun {
  const passed = raw.tests.filter(test => test.ok).length
  const right = !raw.stopped && raw.tests.length === task.tests.length && passed === task.tests.length
  let note = ''
  if (raw.stopped) note = workStopped(task, files, raw.stopped)
  else if (!right) {
    const at = raw.tests.findIndex(test => !test.ok)
    const [test, result] = [task.tests[at], raw.tests[at]]
    const all = filesNow(task, files).map(file => file.code).join('\n')
    const words = !test || !result ? '' : result.stopped ? workStopped(task, files, result.stopped)
      : test.hint ?? (test.hidden ? HIDDEN_FAILS : testInWords(test, result, all, 'javascript', rulesOf(task.language).tongue))
    note = `${passed ? `${passed} of ${task.tests.length} tests pass. ` : ''}${words}`
  }
  return { ...raw, code: markOfFiles(files), right, passed, note }
}
