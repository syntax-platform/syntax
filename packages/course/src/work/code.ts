// Runs a write-code page's solution against its tests, so a course never asks for something its own answer cannot
// do. The code is a stranger's, so it runs in QuickJS: a JavaScript engine of its own inside WebAssembly, with no
// files, no network, a memory limit and a deadline.
import { readFileSync } from 'node:fs'
import variant from '@jitl/quickjs-wasmfile-release-sync'
import { newQuickJSWASMModuleFromVariant, shouldInterruptAfterDeadline } from 'quickjs-emscripten-core'
import { checkInput, type Checked } from '../parts/core/check-input.js'
import type { Kind } from '../parts/core/contract.js'
import { compile } from '../parts/code/compile.js'
import { HARNESS } from '../parts/code/harness.js'
import { runPage } from '../parts/code/web.js'
import { PYTHON_HARNESS } from '../parts/code/python-harness.js'
import { runCodeInput, withHoles, type RunCodeInput } from '../kinds/run-code.js'
import { gapPieces, rightWays, type FillGapsInput } from '../kinds/fill-gaps.js'
import { asRun, readRun, TIME_LIMIT, wholeCode, type CodeRun, type CodeTask, type RawRun } from '../parts/code/run.js'
import { codeSignature, RUN_LANGUAGES, writeCodeFixes, writtenCode, type WriteCodeInput } from '../parts/write-code/declaration.js'
import type { CourseDoc, PageDoc } from '../doc.js'
import { advice, type Problem } from '../problems.js'

const quickjs = await newQuickJSWASMModuleFromVariant(variant as unknown as Parameters<typeof newQuickJSWASMModuleFromVariant>[0])
const RUN_MS = 400

type Python = (module: WebAssembly.Module, job: object, emit: () => void, late: () => boolean) => unknown
let python: { module: WebAssembly.Module; run: Python } | null = null
/** Python can reach nothing here but the clock, so it needs no box of its own. It asks the clock as it goes. */
function runPython(source: string, tests: CodeTask['tests']): RawRun {
  python ??= { module: new WebAssembly.Module(readFileSync(new URL('../../python/python.wasm', import.meta.url))), run: (0, eval)(PYTHON_HARNESS) as Python }
  const until = Date.now() + RUN_MS
  return asRun(python.run(python.module, { source, tests }, () => undefined, () => Date.now() > until))
}

function runRaw(task: CodeTask, code: string): RawRun {
  if (task.language === 'html') return runPage(wholeCode(task, code), task.tests)
  if (task.language === 'python') return runPython(wholeCode(task, code), task.tests)
  const nothing = { printed: [], more: false, tests: [] }
  const built = compile(task.language, wholeCode(task, code))
  if (!built.ok) return { ...nothing, stopped: built.stopped }
  const vm = quickjs.newContext()
  try {
    vm.runtime.setMemoryLimit(8 * 1024 * 1024)
    vm.runtime.setMaxStackSize(256 * 1024)
    vm.runtime.setInterruptHandler(shouldInterruptAfterDeadline(Date.now() + RUN_MS))
    const job = JSON.stringify(JSON.stringify({ source: built.js, tests: task.tests }))
    const started = vm.evalCode(`${HARNESS}(JSON.parse(${job}), () => {}).then(run => { globalThis.answer = JSON.stringify(run) }); 0`, 'harness.js')
    if (started.error) {
      started.error.dispose()
      return { ...nothing, stopped: TIME_LIMIT }
    }
    started.value.dispose()
    const jobs = vm.runtime.executePendingJobs()
    if (jobs.error) jobs.error.dispose()
    const answer = vm.getProp(vm.global, 'answer')
    const text = vm.typeof(answer) === 'string' ? vm.getString(answer) : null
    answer.dispose()
    return text === null ? { ...nothing, stopped: TIME_LIMIT } : asRun(JSON.parse(text))
  } finally {
    try { vm.dispose() } catch { /* A program cut off in the middle can leave values behind. Its memory is its own. */ }
  }
}

/** Run a learner's part against a page's tests, as the page itself would. */
export function runCode(task: CodeTask, code: string): CodeRun {
  return readRun(task, code, runRaw(task, code))
}

/** Check an author's page and run its solution. The result carries "worked", which says these exact tests were passed. */
export function checkCode(raw: unknown): Checked<WriteCodeInput> {
  const checked = checkInput({ input: writtenCode } as unknown as Kind<ReturnType<typeof writtenCode.parse>, unknown>, raw)
  if (!checked.ok) return checked
  const { input } = checked
  const refuse = (at: string, code: keyof typeof writeCodeFixes, message: string): Checked<WriteCodeInput> => {
    const problem: Problem = { at, message, ...advice(writeCodeFixes, code) }
    return { ok: false, fixes: [`${message} ${problem.fix}`], problems: [problem] }
  }
  const run = runCode({ ...input, tests: input.tests.map(({ hint, ...test }) => test) }, input.solution)
  if (!run.right) {
    const at = run.tests.findIndex(test => !test.ok)
    return refuse('solution', 'code-solution-fails', run.stopped || at < 0
      ? `The solution does not run. ${run.note}`
      : `The solution does not pass tests[${at}]. ${run.note.replace(/^\d+ of \d+ tests pass\. /, '')}${run.tests[at]!.printed !== null ? ` It printed ${JSON.stringify(run.tests[at]!.printed)}.` : ''}`)
  }
  if (runCode(input, input.code).right) return refuse('code', 'code-already-right', 'The starting code already passes every test, so there is nothing to write.')
  return { ok: true, input: { ...input, worked: { ran: codeSignature(input) } } }
}

export const runCodeFixes = {
  'program-does-not-run': 'Change the program, or that answer, so that it runs to its end.',
  'mistake-does-the-same': 'Take a mistake that shows something else, or change the program so that this one does.',
}

/** Run the program of a page with holes: right, and with each mistake alone. What it shows is all the learner has to go by. */
export function checkHoles(raw: unknown): Checked<RunCodeInput> {
  const checked = checkInput({ input: runCodeInput } as unknown as Kind<RunCodeInput, unknown>, raw)
  if (!checked.ok) return checked
  const { input } = checked
  const right = input.holes.map(hole => hole.answer)
  const problems: Problem[] = []
  const show = (at: string, put: string[]): string | null => {
    const { stopped, more, printed } = runRaw({ language: 'python', tests: [] }, withHoles(input, put))
    if (!stopped && !more && printed.length) return printed.join('\n')
    problems.push({ at, message: `With ${put.map(one => `\`${one}\``).join(' and ')} ${stopped ? `the program stops: ${stopped.message}` : more ? 'the program prints too much' : 'the program prints nothing'}.`, ...advice(runCodeFixes, 'program-does-not-run') })
    return null
  }
  const wanted = show('code', right)
  if (wanted !== null) input.holes.forEach((hole, i) => hole.others.forEach(({ put }, j) => {
    const at = `holes[${i}].others[${j}].put`
    if (show(at, right.map((one, k) => (k === i ? put : one))) === wanted) problems.push({ at, message: `With \`${put}\` the program shows ${JSON.stringify(wanted)} too, and the learner is told it is wrong.`, ...advice(runCodeFixes, 'mistake-does-the-same') })
  }))
  return problems.length ? { ok: false, fixes: problems.map(({ message, fix }) => `${message} ${fix}`), problems } : { ok: true, input }
}

const ASKS_WHAT_IT_PRINTS = /^what (?:does|will|do) (?:this|the|these|it)(?: \w+)? (?:print|show|log|output|display)(?: now| here| on the screen)?\s*\??$/i
const asPrinted = (text: string) => text.replace(/[`'"]/g, '').replace(/,? (?:and |and then |then )|\s*[,\n]\s*/g, ' ').trim()
const SHOWN_MS = 1500

/** What a shown program prints, when the page asks exactly that and it runs to its end. */
function prints(page: PageDoc): string | null {
  const figures = (page.before ?? []).flatMap(part => ('figure' in part && (part.figure.type === 'code' || part.figure.type === 'program') ? [part.figure] : []))
  const [shown] = figures
  if (figures.length !== 1 || !runs(shown!.language) || !ASKS_WHAT_IT_PRINTS.test(String((page.input as { prompt?: unknown }).prompt ?? '').trim())) return null
  const run = runRaw({ language: shown!.language, tests: [] }, shown!.code)
  return run.stopped || run.more || !run.printed.length ? null : run.printed.join('\n')
}

/** A program that prints. A page is looked at instead. */
const runs = (language: string | undefined): language is CodeTask['language'] => language !== 'html' && (RUN_LANGUAGES as readonly (string | undefined)[]).includes(language)
const VALUE = '(?:-?\\d+(?:\\.\\d+)?|"[^"\\n]+"|`[^`\\n]+`)'
const SAID_TO_SHOW = new RegExp(`(?<!not |never |n't )\\b(?:shows?|prints?)\\s+(${VALUE}(?:(?:,? then |,? and |, )${VALUE})*)(?=[\\s.,;:!?]|$)`, 'gi')
const MOST_WAYS = 60
const bare = (text: string) => text.replace(/^[`"]+|[`"]+$/g, '')

/** What the page itself says the program shows: "It should show 8, then 10." */
const saidToShow = (told: string) => [...told.matchAll(SAID_TO_SHOW)].flatMap(([, all]) => [...all!.matchAll(new RegExp(VALUE, 'g'))].map(([one]) => bare(one)))

/** Every way to put some of the tiles in the gaps, or none when there are too many to try. */
function waysToFill(tiles: string[], gaps: number): string[][] {
  let ways: string[][] = [[]]
  for (let gap = 0; gap < gaps; gap++) {
    ways = ways.flatMap(way => {
      const left = [...tiles]
      for (const tile of way) left.splice(left.indexOf(tile), 1)
      return [...new Set(left)].map(tile => [...way, tile])
    })
    if (ways.length > MOST_WAYS) return []
  }
  return ways
}

/** A program the learner builds, run as it stands when it is right: it shows what the page says, and no other way of
 *  building it does the same and is refused. */
function builtCodeProblems(page: PageDoc, at: string, until: number): Problem[] {
  const input = page.input as { prompt?: string; items?: { label?: string }[] } & Partial<FillGapsInput>
  const told = [input.prompt ?? '', ...(page.before ?? []).map(part => ('text' in part ? part.text : ''))].join('\n')
  const run = (code: string) => {
    const language = code.includes('console.log(') ? 'typescript' : /^\s*print\(/m.test(code) && !/\binput\(/.test(code) ? 'python' : null
    if (!language) return null
    const { printed, stopped, more } = runRaw({ language, tests: [] }, code)
    return stopped || more || !printed.length ? null : printed.join('\n')
  }
  const fill = (way: string[]) => gapPieces(input.text!).map((piece, i) => piece + (way[i] ?? '')).join('')
  const gaps = page.kind === 'fill-gaps' && runs(input.language)
  if (!gaps && page.kind !== 'put-in-order') return []
  const out = run(gaps ? fill(input.answers!) : (input.items ?? []).map(({ label = '' }) => label.replace(/^`+|`+$/g, '')).join('\n'))
  if (out === null) return []
  const missing = saidToShow(told).find(value => !out.includes(value))
  if (missing !== undefined) return [{
    at: gaps ? `${at}.answers` : `${at}.items`, code: 'code-prints-other',
    message: `The page says it shows ${JSON.stringify(missing)}. Syntax ran the right answer, and it prints ${JSON.stringify(out)}.`,
    fix: 'Put right the lines, or what the page says they show.',
  }]
  // Only where the page says what has to come out. Otherwise the question may ask for more than the same result.
  if (!gaps || !out.split('\n').every(line => told.includes(line))) return []
  const right = rightWays(input as FillGapsInput).map(way => way.join('\n'))
  // A tile with a reply of its own is refused on purpose: the reply says why.
  const silent = input.extra!.filter(tile => !input.mistakes?.some(({ put }) => put === tile))
  const other = waysToFill([...input.answers!, ...silent], input.answers!.length).find(way => Date.now() < until && !right.includes(way.join('\n')) && run(fill(way)) === out)
  return other ? [{
    at: `${at}.extra`, code: 'refuses-what-works',
    message: `With ${other.map(tile => `\`${tile}\``).join(' and ')} the code shows ${JSON.stringify(out)} too, and the learner is told it is wrong.`,
    fix: 'Change the extra tiles so that only one answer shows it. If this way is as good, add it to "also".',
  }] : []
}

/** Questions about what a program prints, whose answer is not what it prints. Only a plain difference counts: another
 *  choice is exactly what came out, or both are numbers. */
export function shownCodeProblems(course: Pick<CourseDoc, 'lessons'>): Problem[] {
  const began = Date.now()
  return course.lessons.flatMap((lesson, li) => lesson.pages.flatMap((page, pi): Problem[] => {
    if (Date.now() - began > SHOWN_MS) return []
    if (page.kind !== 'choose-one' && page.kind !== 'keypad') return builtCodeProblems(page, `lessons[${li}].pages[${pi}].input`, began + SHOWN_MS)
    const out = prints(page)
    if (out === null) return []
    const input = page.input as { answer?: string; choices?: { id: string; label: string }[]; sameAs?: string }
    const said = page.kind === 'keypad' ? input.sameAs ?? '' : input.choices?.find(choice => choice.id === input.answer)?.label ?? ''
    const wrong = page.kind === 'keypad'
      ? /^-?\d+(?:\.\d+)?$/.test(said) && /^-?\d+(?:\.\d+)?$/.test(out) && Number(said) !== Number(out)
      : asPrinted(said) !== asPrinted(out) && !!input.choices?.some(choice => choice.id !== input.answer && asPrinted(choice.label) === asPrinted(out))
    return wrong ? [{
      at: `lessons[${li}].pages[${pi}].input.${page.kind === 'keypad' ? 'sameAs' : 'answer'}`, code: 'code-prints-other',
      message: `The answer here is ${JSON.stringify(said)}. Syntax ran the code, and it prints ${JSON.stringify(out)}.`,
      fix: 'Put right the answer and the "why", or change the code.',
    }] : []
  }))
}
