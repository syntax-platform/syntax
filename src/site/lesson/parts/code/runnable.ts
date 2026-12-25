// Code put together from pieces, and whether it is a program that can be run as it stands.
import type { RunLanguage } from '@syntax-platform/course/parts/code/run'

const WHOLE = /^(\s*)`([^`]+)`$/

/** Lines to put in order are code when every one of them is. Their language is told by what only it has. */
export function codeInOrder(labels: readonly string[]): { language: RunLanguage; lines: string[] } | null {
  const lines = labels.map(label => WHOLE.exec(label)?.slice(1).join(''))
  if (!lines.every(line => line !== undefined)) return null
  const all = lines.join('\n')
  const language = lines.some(line => /^\s*<[a-z!]/i.test(line)) ? 'html' : /\bconsole\.log\(/.test(all) ? 'javascript' : /(?:^|[^.\w])(?:print|input)\(/.test(all) ? 'python' : null
  return language && { language, lines }
}

const RUNS: Partial<Record<string, RunLanguage>> = { javascript: 'javascript', typescript: 'typescript', python: 'python', html: 'html' }
/** A Python program that asks the person something. */
export const asksSomething = (language: RunLanguage, code: string) => language === 'python' && /\binput\(/.test(code)

/** Only what shows something is worth running. */
export function runnable(language: string | undefined, code: string): RunLanguage | null {
  const runs = RUNS[language ?? '']
  if (!runs || (runs !== 'html' && !/\binput\(|print\(|console\.log\(/.test(code))) return null
  return runs
}
