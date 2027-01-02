// What a run of a learner's program means: the job a host runs, and the words for what came back. The running
// itself is the host's: a worker on the page, QuickJS when a course is worked out. No library is loaded here.

import { inEnglish } from '../../said.js'
import { pythonInWords } from './python-words.js'

export type RunLanguage = 'javascript' | 'typescript' | 'python' | 'html'
export type Given = Record<string, string | number | boolean>
export interface CodeTest { when?: Given; types?: readonly string[]; random?: readonly (number | string)[]; run?: string; gives?: unknown; prints?: string; hint?: string; find?: string; count?: number; text?: string; has?: Record<string, string>; style?: Record<string, string> }

/** The part of a write-code page that running it needs. */
export interface CodeTask {
  language: RunLanguage
  above?: string
  below?: string
  tests: readonly CodeTest[]
  /** Where chance starts in Python, so that a program run twice does the same. */
  seed?: number
}

export interface Stopped { name: string; message: string; line: number | null; atEnd?: boolean; /** Exactly where in its line, counted from 0, when the language says so. */ at?: number; /** Where the program has several files: the one it is in, without its ending. Left out for the one that runs. */ file?: string }

export interface RawTest {
  ok: boolean
  /** The value the call gave, written out, and its type. Null when nothing was called. */
  got: string | null
  type: string | null
  wanted: string | null
  printed: string | null
  stopped: Stopped | null
  /** Why it did not pass, where what ran it can say so better than its numbers. */
  said?: string
}

/** What the harness answers. A program that was cut off has the tests it finished and `stopped.name` "TimeLimit". */
export interface RawRun { printed: string[]; more: boolean; stopped: Stopped | null; tests: RawTest[]; /** What it drew, each as the address of a picture. */ pictures?: string[] }

export interface CodeRun extends RawRun {
  /** The learner's part, exactly as it was when it ran. */
  code: string
  right: boolean
  passed: number
  /** One or two sentences: what to look at next. Empty when every test passed. */
  note: string
}

/** What is fixed above, without the newline an AI often ends it with: that would be an empty line nobody wrote. */
export const aboveOf = ({ above }: Pick<CodeTask, 'above'>) => above?.replace(/\n$/, '')

/** The whole program: what is fixed above, the learner's part, and what is fixed below. */
export function wholeCode(task: Pick<CodeTask, 'above' | 'below'>, code: string): string {
  return [aboveOf(task), code, task.below].filter(part => part !== undefined && part !== '').join('\n')
}

/** A value the way it is written in the page's own language. */
export function written(value: unknown, language: RunLanguage = 'javascript'): string {
  const python = language === 'python'
  if (python && (value === null || value === undefined)) return 'None'
  if (python && typeof value === 'boolean') return value ? 'True' : 'False'
  if (Array.isArray(value)) return `[${value.map(item => written(item, language)).join(', ')}]`
  if (value && typeof value === 'object') {
    const fields = Object.entries(value).map(([key, item]) => `${!python && /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)}: ${written(item, language)}`)
    return python ? `{${fields.join(', ')}}` : fields.length ? `{ ${fields.join(', ')} }` : '{}'
  }
  return JSON.stringify(value) ?? 'undefined'
}

const tick = (text: string) => (text.includes('`') ? text : `\`${text}\``)

/** What went wrong while the program ran, in words a beginner can use. */
export function stoppedInWords(stopped: Stopped, source = '', language: RunLanguage = 'javascript'): string {
  const { name, message, line, atEnd } = stopped
  const where = line ? ` on line ${line}` : ''
  if (name === 'TimeLimit' || name === 'PrintLimit') {
    const loops = line ? [line] : source.split('\n').flatMap((text, i) => (/\b(while|for)\b/.test(text) ? [i + 1] : []))
    return `${name === 'TimeLimit' ? 'The program was still running, so it was stopped.' : 'The program went on printing, so it was stopped.'} ${loops.length === 1 ? `Does the loop on line ${loops[0]} ever end?` : 'Look for a loop that never ends.'}`
  }
  if (name === 'Halted') return 'You stopped the program.'
  if (name === 'NoRunner' || name === 'Page') return message
  if (language === 'python') return pythonInWords(stopped, source)
  const missing = /^(?:Can't find variable: (\S+)|'?([\w$]+)'? is not defined)/.exec(message)
  if (missing) return `There is no ${tick(missing[1] ?? missing[2]!)}${where}. Check its spelling, or make it first with \`let\` or \`const\`.`
  if (/constant variable|readonly property|read-only|invalid assignment to const/i.test(message)) return `Something made with \`const\` is changed${where}. A \`const\` keeps its first value; use \`let\` for one that changes.`
  const early = /^(?:Cannot access '([\w$]+)' before initialization|can't access lexical declaration '([\w$]+)'|(?:Cannot access )?'?([\w$]+)'? is not initialized)/.exec(message)
  if (early) return `${tick(early[1] ?? early[2] ?? early[3]!)} is used${where}, before the line that makes it.`
  const notCallable = /^(.+?) is not a function/.exec(message)
  if (notCallable) return `${tick(notCallable[1]!)} is used like a function${where}, and it is not one.`
  if (/not a function/.test(message)) return `Something is used like a function${where}, and it is not one.`
  if (/(undefined|null)/.test(message) && name === 'TypeError') return `Something${where} is ${/null/.test(message) && !/undefined/.test(message) ? '`null`' : '`undefined`'}, so nothing can be read from it. Print it just before to see why.`
  if (name === 'RangeError' && /call stack|recursion/i.test(message)) return `A function keeps calling itself${where} and never stops. Give it a case where it returns.`
  if (/stack overflow|too much recursion|Maximum call/i.test(message)) return `A function keeps calling itself${where} and never stops. Give it a case where it returns.`
  if (name === 'SyntaxError') {
    if (atEnd) return 'The code ends before it is finished. Look for a bracket or a quote that is opened and never closed.'
    if (/already been declared|redeclar|redefinition/i.test(message)) return `The same name is made twice${where}. Make it once, then change it without \`let\`.`
    if (/import|export/i.test(message)) return 'This page runs one small program, so `import` and `export` are not used here.'
    return `The code stops making sense${where || ' somewhere'}. Look there${line === 1 ? '' : ', and on the line before,'} for a missing bracket, quote or comma.`
  }
  if (/out of memory|allocation|array length/i.test(message)) return `The program kept more and more until there was no room${where}. Look for a list or text that never stops growing.`
  return `The program stopped${where}: ${message}`
}

/** The same words and numbers, so that only capitals, spaces or signs such as "!" differ. "3.5" is not "35", nor 5 -5. */
const lettersOf = (text: string) => text.toLowerCase().replace(/[\s"'`.,!?:;]/g, (mark, at: number, all: string) =>
  // Written without looking behind: Safari before 16.4 cannot read that.
  /[.,!?:;]/.test(mark) && /\d/.test(all[at - 1] ?? '') && /\d/.test(all[at + 1] ?? '') ? mark : '')
/** The one line that is nearly right, beside what it should be. Every line is there, and no other is further off. */
function nearlyRight(test: CodeTest, result: RawTest): string {
  if (test.prints === undefined || !result.printed) return ''
  const [got, wanted] = [printedText(result.printed).split('\n'), printedText(test.prints).split('\n')]
  if (got.length !== wanted.length || got.some((line, n) => lettersOf(line) !== lettersOf(wanted[n]!))) return ''
  const n = got.findIndex((line, at) => line !== wanted[at])
  return n < 0 ? '' : `Almost. It shows ${tick(got[n]!)}, and it should show ${tick(wanted[n]!)}.`
}
const printedText = (text: string) => text.split('\n').map(line => line.trimEnd()).join('\n').replace(/\n+$/, '')

/** How a language prints, writes a value, and calls what gives one back. */
export interface Tongue { print: string; written(value: unknown): string; part: string }
const TONGUE = (language: RunLanguage): Tongue => ({ print: language === 'python' ? 'print()' : 'console.log', written: value => written(value, language), part: 'function' })

/** Why one test did not pass, in one or two sentences. */
export function testInWords(test: CodeTest, result: RawTest, source = '', language: RunLanguage = 'javascript', { print, written, part } = TONGUE(language)): string {
  if (result.said) return result.said
  if (result.stopped) return stoppedInWords(result.stopped, source, language)
  const when = Object.entries(test.when ?? {}).map(([name, value]) => `${tick(name)} is ${tick(written(value))}`).concat(test.random?.length ? `\`random\` gives ${test.random.map(value => tick(written(value))).join(', then ')}` : []).concat(test.types?.length ? `${test.types.map(tick).join(', then ')} is typed` : []).join(' and ')
  const what = test.run ? tick(test.run) : when ? 'the program' : 'The program'
  const call = when ? `When ${when}, ${what}` : what
  if (result.wanted !== null && result.got !== null && test.gives !== undefined && !result.ok && (result.printed === null || result.printed === printedText(test.prints ?? ''))) {
    if (result.type === 'undefined') {
      return `${call} gives nothing back. ${/\breturn\b/.test(source) ? 'Does it reach its `return`?' : `A ${part} answers with \`return\`.`}`
    }
    if (result.type === 'string' && typeof test.gives === 'number' || result.type === 'number' && typeof test.gives === 'string') {
      return `${call} gives ${tick(result.got)}, which is ${result.type === 'string' ? 'text' : 'a number'}. It should be ${typeof test.gives === 'string' ? 'text' : 'a number'}: ${tick(result.wanted)}.`
    }
    return `${call} gives ${tick(result.got)}, and it should give ${tick(result.wanted)}.`
  }
  const heard = result.printed ?? ''
  if (!heard) return `${call} prints nothing yet. Use \`${print}\` to print.`
  const almost = nearlyRight(test, result)
  if (almost) return almost
  if (test.prints !== undefined && (heard.includes('\n') || test.prints.includes('\n'))) {
    const got = printedText(heard).split('\n')
    const wanted = printedText(test.prints).split('\n')
    let n = 0
    while (n < got.length && got[n] === wanted[n]) n++
    const actual = got[n], expected = wanted[n]
    const line = (value: string) => value === '' ? 'a blank line' : tick(value.length > 80 ? value.slice(0, 79) + '…' : value)
    if (actual === undefined && expected !== undefined) return `${call} stops after ${line(got[n - 1]!)}. The next line should be ${line(expected)}.`
    if (actual !== undefined && expected === undefined) return `${call} prints an extra line at ${n + 1}: ${line(actual)}.`
    if (actual !== undefined && expected !== undefined) return `${call} prints ${line(actual)} on line ${n + 1}. That line should be ${line(expected)}.`
  }
  return `${call} prints something else. ${`${heard}${test.prints}`.includes('\n') ? 'Compare the two line by line.' : 'Compare the two.'}`
}

/** What a host was handed back, if it is a run. A program can meddle with the very things that report on it. */
export function asRun(value: unknown): RawRun {
  const run = value as Partial<RawRun> | null
  if (run && Array.isArray(run.printed) && Array.isArray(run.tests)) return run as RawRun
  return { printed: [], more: false, tests: [], stopped: { name: 'Error', message: 'it changed a part of JavaScript that running it needs.', line: null } }
}

/** The run with its verdict and what to tell the learner. */
export function readRun(task: CodeTask, code: string, raw: RawRun): CodeRun {
  const source = wholeCode(task, code)
  const passed = raw.tests.filter(test => test.ok).length
  const right = !raw.stopped && raw.tests.length === task.tests.length && passed === task.tests.length
  let note = ''
  if (raw.stopped) note = stoppedInWords(raw.stopped, source, task.language)
  else if (!right) {
    const at = raw.tests.findIndex(test => !test.ok)
    const [test, result] = [task.tests[at], raw.tests[at]]
    // An author's hint has to cover every mistake at once. This one can be named.
    const almost = test && result && !result.stopped && inEnglish(test.hint ?? 'the') ? nearlyRight(test, result) : ''
    note = almost || (test?.hint ?? (raw.tests[at] ? testInWords(task.tests[at]!, raw.tests[at], source, task.language) : ''))
  }
  return { ...raw, code, right, passed, note }
}

/** The line to mark in the code, counted from 1 in the whole program. */
export function lineToMark(run: RawRun): number | null {
  return run.stopped?.line ?? run.tests.find(test => !test.ok)?.stopped?.line ?? null
}

export const TIME_LIMIT: Stopped = { name: 'TimeLimit', message: 'The program ran too long.', line: null }
