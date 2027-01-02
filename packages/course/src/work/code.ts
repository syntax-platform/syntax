// Runs a write-code page's solution against its tests, so a course never asks for something its own answer cannot
// do. The code is a stranger's, so it runs in a thread of its own (program.ts), in an engine that can reach nothing
// (engines.ts).
import { checkInput, type Checked } from '../parts/core/check-input.js'
import type { Kind } from '../parts/core/contract.js'
import { compile } from '../parts/code/compile.js'
import { runPage } from '../parts/code/web.js'
import { MOST_PRINTED, printsTheSame, programMark, runCodeFixes, withHoles, writtenRunCode, type RunCodeInput } from '../lesson-types/run-code.js'
import { gapPieces, rightWays, type FillGapsInput } from '../lesson-types/fill-gaps.js'
import { readRun, wholeCode, type CodeRun, type CodeTask, type RawRun } from '../parts/code/run.js'
import { codeSignature, RUN_LANGUAGES, writeCodeFixes, writtenCode, type WriteCodeInput } from '../parts/write-code/declaration.js'
import type { CourseDoc, PageDoc } from '../doc.js'
import { advice, type Problem } from '../problems.js'
import { RUN_MS, runProgram } from './program.js'

function runRaw(task: CodeTask, code: string): RawRun {
  const source = wholeCode(task, code), { language, tests } = task
  if (language === 'html') return runPage(source, tests)
  if (language === 'python') return runProgram({ language, source, tests, workMs: RUN_MS })
  const built = compile(language, source)
  return built.ok ? runProgram({ language: 'javascript', source: built.js, tests, workMs: RUN_MS }) : { printed: [], more: false, tests: [], stopped: built.stopped }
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

const ASKS = /\binput\s*\(/

/** Run a program the learner reads, and keep the one line it prints: that is the answer. */
function checkPrinted(input: RunCodeInput): Checked<RunCodeInput> {
  const problems: Problem[] = []
  const refuse = (at: string, code: keyof typeof runCodeFixes, message: string) => { problems.push({ at, message, ...advice(runCodeFixes, code) }) }
  const { stopped, more, printed } = ASKS.test(input.code) ? { stopped: null, more: false, printed: [] } : runRaw({ language: 'python', tests: [] }, input.code)
  const prints = printed.join('\n').trim()
  if (ASKS.test(input.code)) refuse('code', 'program-asks', 'The program asks for something, so what it prints depends on the person.')
  else if (stopped) refuse('code', 'program-does-not-run', `The program stops: ${stopped.message}`)
  else if (!prints) refuse('code', 'program-does-not-run', 'The program prints nothing, and the learner is asked what it prints.')
  else if (more || prints.includes('\n') || prints.length > MOST_PRINTED) refuse('code', 'program-prints-more', `The program prints ${more || prints.length > 80 ? 'too much' : JSON.stringify(prints)}, which is too much to type.`)
  else input.mistakes.forEach(({ entry }, i) => {
    if (printsTheSame(entry, prints)) refuse(`mistakes[${i}].entry`, 'mistake-is-right', `Syntax ran the program, and it prints ${JSON.stringify(prints)}. So this is the right answer, not a mistake.`)
  })
  return problems.length ? { ok: false, fixes: problems.map(({ message, fix }) => `${message} ${fix}`), problems } : { ok: true, input: { ...input, worked: { prints, ran: programMark(input.code) } } }
}

/** Run the program of a page: as it stands where it is read, and where it has holes, right and with each mistake alone.
 *  What it shows is all the learner has to go by. */
export function checkProgram(raw: unknown): Checked<RunCodeInput> {
  const checked = checkInput({ input: writtenRunCode } as unknown as Kind<RunCodeInput, unknown>, raw)
  if (!checked.ok) return checked
  const { input } = checked
  if (!input.holes.length) return checkPrinted(input)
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
