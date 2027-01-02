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
import { toldIn } from '../certain.js'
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
  let { input } = checked
  const refuse = (at: string, code: keyof typeof writeCodeFixes, message: string): Checked<WriteCodeInput> => {
    const problem: Problem = { at, message, ...advice(writeCodeFixes, code) }
    return { ok: false, fixes: [`${message} ${problem.fix}`], problems: [problem] }
  }
  const bare = (tests: WriteCodeInput['tests']) => tests.map(({ hint, ...test }) => test)
  let run = runCode({ ...input, tests: bare(input.tests) }, input.solution)
  // A value the test writes another way than the solution gives it, "79" for 79, or printed lines joined by a typed \n, is the solution's own.
  if (!run.right && !run.stopped) {
    const tests = input.tests.map((test, n) => {
      const result = run.tests[n]
      if (!result || result.ok || result.stopped) return test
      const value = test.gives !== undefined ? sameValue(test.gives, result.got, result.type) : undefined
      if (value !== undefined) return { ...test, gives: value }
      const lines = test.prints !== undefined ? sameLines(test.prints, result.printed) : undefined
      return lines === undefined ? test : { ...test, prints: lines }
    })
    // Each mend stands by itself: it is kept when its own test then passes, whatever the others do.
    const again = tests.some((test, n) => test !== input.tests[n]) ? runCode({ ...input, tests: bare(tests) }, input.solution) : null
    if (again) {
      const kept = tests.map((test, n) => (again.tests[n]?.ok ? test : input.tests[n]!))
      input = { ...input, tests: kept }
      run = kept.every((test, n) => test === tests[n]) ? again : runCode({ ...input, tests: bare(kept) }, input.solution)
    }
  }
  if (!run.right) {
    const at = run.tests.findIndex(test => !test.ok)
    const test = at >= 0 ? input.tests[at] : undefined
    const result = at >= 0 ? run.tests[at] : undefined
    const lines = (text: string) => text.split('\n').map(line => `    ${line || '(a blank line)'}`).join('\n')
    return refuse('solution', 'code-solution-fails', run.stopped || at < 0
      ? `The solution does not run. ${run.stopped ? `It stops with ${errorSaid(run.stopped)}.` : run.note}`
      : result?.stopped
        ? `In tests[${at}], the solution stops with ${errorSaid(result.stopped)}.`
        : test?.gives !== undefined && result?.got != null
          ? `In tests[${at}], ${test.run ? `\`${test.run}\`` : 'the program'} gives \`${result.got}\`${result.type && result.type !== 'other' ? ` (${result.type === 'string' ? 'text' : result.type})` : ''} with the solution, and the test expects ${JSON.stringify(test.gives)}.`
          : test?.prints !== undefined && result?.printed != null
            ? `In tests[${at}], the solution prints:\n${lines(result.printed)}\nand the test expects:\n${lines(test.prints)}`
            : `The solution does not pass tests[${at}]. ${run.note}`)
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

/** The solution's own value, when a test writes that same value another way: 79 as "79", 3 as "\\"3\\"", True as
 *  "True". Only when the two read exactly alike once one layer of quotes is taken off. Undefined otherwise. */
export function sameValue(gives: unknown, got: string | null, type: string | null): unknown {
  if (got === null || !type) return undefined
  const value = type === 'number' ? Number(got)
    : /^(?:true|false|True|False)$/.test(got) && (type === 'boolean' || type === 'other') ? /^(?:true|True)$/.test(got)
      : type === 'string' ? unquoted(got)
        : undefined
  if (value === undefined || (typeof value === 'number' && !Number.isFinite(value))) return undefined
  const plain = typeof value === 'string' ? value : got
  const said = typeof gives === 'string' ? gives : JSON.stringify(gives)
  const ways = [said, unquoted(said)]
  try { const inner = JSON.parse(said); if (typeof inner === 'string') ways.push(inner, unquoted(inner)) } catch { /* not JSON */ }
  return ways.includes(plain) && JSON.stringify(value) !== JSON.stringify(gives) ? value : undefined
}
/** Printed text whose lines are written with a typed \\n, when the program prints just those lines. Undefined otherwise. */
export function sameLines(prints: string, printed: string | null): string | undefined {
  if (printed === null || !prints.includes('\\n')) return undefined
  const lines = prints.replace(/\\n/g, '\n')
  const tidy = (text: string) => text.split('\n').map(line => line.trimEnd()).join('\n').replace(/\n+$/, '')
  return tidy(lines) === tidy(printed) ? lines : undefined
}
/** An error named in full, as Python says it: KeyError: 'dan', never the key alone. */
export function errorSaid({ name, message }: { name: string; message: string }): string {
  if (!message) return name
  if (!/^[A-Z]\w*(?:Error|Exception|Interrupt|Exit)$/.test(name) || message.startsWith(`${name}:`)) return message
  return `${name}: ${message}`
}
/** Text with one layer of quotes taken off, if it has one. */
const unquoted = (text: string) => /^(["'])[\s\S]*\1$/.test(text) && text.length >= 2 ? text.slice(1, -1) : text

/** Run the program of a page: as it stands where it is read, and where it has holes, right and with each mistake alone.
 *  What it shows is all the learner has to go by. */
/** The lines a program could print that a reply says it prints: each text in quotes after \`print(\`, named after "prints". */
function saidPrinted(say: string | undefined, program: string): string[] {
  if (!say) return []
  const lines = [...new Set([...program.matchAll(/\bprint\(\s*(["'])((?:\\.|(?!\1).)+)\1\s*\)/g)].map(([, , line]) => line!))]
  const escaped = (line: string) => line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return lines.filter(line => new RegExp(`(?<!\\b(?:not|never|instead of|than)\\s+)\\b(?:prints?|shows?|displays?)\\s+[\`"']?${escaped(line)}(?![\\w])`, 'i').test(say))
}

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
    problems.push({ at, message: `With ${put.map(one => `\`${one}\``).join(' and ')} ${stopped ? `the program stops with ${errorSaid(stopped)}` : more ? 'the program prints too much' : 'the program prints nothing'}.`, ...advice(runCodeFixes, 'program-does-not-run') })
    return null
  }
  const wanted = show('code', right)
  // A mistake that shows just what the right answer shows is not a mistake: it is left out, if the hole keeps another.
  const same = new Set<string>()
  if (wanted !== null) input.holes.forEach((hole, i) => hole.others.forEach(({ put, say }, j) => {
    const program = withHoles(input, right.map((one, k) => (k === i ? put : one)))
    const shown = show(`holes[${i}].others[${j}].put`, right.map((one, k) => (k === i ? put : one)))
    if (shown === wanted) same.add(`${i} ${j}`)
    // "prints Too low": a reply that names what it prints is read right after it ran, so it has to be what came out.
    const named = shown === null ? undefined : saidPrinted(say, program).find(line => !shown.split('\n').some(out => out.trim() === line))
    if (named !== undefined) problems.push({ at: `holes[${i}].others[${j}].say`, message: `With \`${put}\` the program prints ${JSON.stringify(shown)}, and this says it prints ${JSON.stringify(named)}.`, ...advice(runCodeFixes, 'reply-prints-wrong') })
  }))
  const holes = input.holes.map((hole, i) => {
    const kept = hole.others.filter((_, j) => !same.has(`${i} ${j}`))
    return kept.length ? { ...hole, others: kept } : hole
  })
  for (const key of same) {
    const [i, j] = key.split(' ').map(Number) as [number, number]
    const put = input.holes[i]!.others[j]!.put
    if (holes[i]!.others.length === input.holes[i]!.others.length) problems.push({ at: `holes[${i}].others[${j}].put`, message: `With \`${put}\` the program shows ${JSON.stringify(wanted)} too, and the learner is told it is wrong.`, ...advice(runCodeFixes, 'mistake-does-the-same') })
  }
  return problems.length ? { ok: false, fixes: problems.map(({ message, fix }) => `${message} ${fix}`), problems } : { ok: true, input: { ...input, holes } }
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

const ERROR_NAMED = /\b(SyntaxError|TypeError|NameError|ValueError|IndentationError|ZeroDivisionError|AttributeError|IndexError|KeyError)\b/
const SWAPPED = /`([^`\n]+)`\s+(?:instead of|in place of)\s+`([^`\n]+)`/
/** Every Python program a page shows, as it stands. */
const pythonShown = (page: PageDoc) => {
  const fenced = (text: unknown) => (typeof text === 'string' ? [...text.matchAll(/```python\n([\s\S]*?)```/g)].map(([, code]) => code!) : [])
  const { body, prompt } = page.input as { body?: unknown; prompt?: unknown }
  return [
    ...(page.before ?? []).flatMap(part => ('figure' in part && (part.figure.type === 'code' || part.figure.type === 'program') && part.figure.language === 'python' ? [part.figure.code] : 'text' in part ? fenced(part.text) : [])),
    ...fenced(body), ...fenced(prompt),
  ].filter(code => !ASKS.test(code))
}
/** The sign or word alone, never a piece of a longer one: `=` is not the start of `==`. */
const alone = (piece: string) => {
  const sign = /^[=!<>+\-*/%]+$/.test(piece)
  return new RegExp(`${sign ? '(?<![=!<>+\\-*/%])' : '\\b'}${piece.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&')}${sign ? '(?![=!<>+\\-*/%])' : '\\b'}`, 'g')
}

/** "Using `=` instead of `==` stops it with a SyntaxError": Syntax makes that change in the code the page shows, runs
 *  it, and sees which error Python really gives. Said only when every changed line gives the same other error. */
function errorClaimProblems(page: PageDoc, at: string): Problem[] {
  const told: [string, string][] = [...toldIn(page), ...(page.before ?? []).flatMap((part, n): [string, string][] => ('text' in part ? [[`before[${n}].text`, part.text]] : []))]
  for (const [field, said] of told) for (const sentence of said.split(/(?<=[.!?])\s+/)) {
    const named = ERROR_NAMED.exec(sentence)?.[1], swap = SWAPPED.exec(sentence)
    if (!named || !swap) continue
    const [, put, was] = swap as unknown as [string, string, string]
    const tries = pythonShown(page).flatMap(code => code.split('\n').flatMap((line, n, lines) => {
      if (!alone(was).test(line)) return []
      const changed = line.replace(alone(was), put)
      const { stopped } = runRaw({ language: 'python', tests: [] }, lines.map((one, m) => (m === n ? changed : one)).join('\n'))
      return [{ line: changed.trim(), error: stopped?.name ?? null }]
    }))
    const other = tries[0]?.error
    if (!tries.length || tries.some(one => one.error === named) || !other || tries.some(one => one.error !== other)) continue
    return [{
      at: `${at}.input.${field}`, code: 'python-error',
      message: `This says ${named}. Syntax ran the code on this page with \`${put}\` in place of \`${was}\`, and \`${tries[0]!.line}\` stops with ${/^[AEIOU]/.test(other) ? 'an' : 'a'} ${other}.`,
      fix: 'Say the error this code really gives, or show the line where that error comes.',
    }]
  }
  return []
}

/** A loop that waits for one value: `while guess != secret:`, with `secret = 7` above it. Typing that value first, the
 *  loop should say nothing more, and then whatever comes after it. */
function waitedFor(code: string): { value: string; says: string[]; line: string } | null {
  const lines = code.split('\n')
  const at = lines.findIndex(line => /^\s*while\s+\w+\s*!=\s*\w+\s*:\s*$/.test(line))
  if (at < 0) return null
  const [, one, two] = /while\s+(\w+)\s*!=\s*(\w+)/.exec(lines[at]!)!
  const valueOf = (name: string) => /^-?\d+$/.test(name) ? name : lines.slice(0, at).map(line => new RegExp(`^${name}\\s*=\\s*(-?\\d+)\\s*$`).exec(line)?.[1]).filter(Boolean).at(-1)
  const value = valueOf(two!) ?? valueOf(one!)
  const depth = /^\s*/.exec(lines[at]!)![0].length
  const end = lines.findIndex((line, n) => n > at && line.trim() && /^\s*/.exec(line)![0].length <= depth)
  const body = lines.slice(at + 1, end < 0 ? undefined : end)
  const read = body.findIndex(line => ASKS.test(line))
  const says = body.slice(read + 1).flatMap(line => /^\s*print\(\s*"([^"\\]*)"\s*\)\s*$/.exec(line)?.[1] ?? [])
  return value && read >= 0 && says.length ? { value, says, line: lines[at]!.trim() } : null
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
  const ordered = (input.items ?? []).map(({ label = '' }) => label.replace(/^`+|`+$/g, '')).join('\n')
  const waits = page.kind === 'put-in-order' ? waitedFor(ordered) : null
  const typed = waits && runRaw({ language: 'python', tests: [{ types: [waits.value] }] }, ordered).tests[0]
  const said = typed?.printed?.split('\n') ?? []
  if (waits && typed && !typed.stopped && waits.says.some(line => said.includes(line))) return [{
    at: `${at}.items`, code: 'code-prints-other',
    message: `Syntax ran the right order and typed ${waits.value} first, the value \`${waits.line}\` waits for. It prints:\n${said.map(line => `    ${line}`).join('\n')}\nSo whoever types it at once still sees ${JSON.stringify(waits.says.find(line => said.includes(line)))}.`,
    fix: 'Change the lines so that this cannot happen: read the first value before the loop, and read the next one as the last line inside it.',
  }]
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
    const claimed = errorClaimProblems(page, `lessons[${li}].pages[${pi}]`)
    if (claimed.length) return claimed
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
