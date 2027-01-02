// A whole question worked out by hand and written down line by line, as on paper. The author writes the question and the
// whole solution. The true values are read from that solution, and every line of the author's and of the learner's is held
// against them (solution-lines.ts).
import { z } from 'zod'
import type { LessonType } from '../lesson-types.js'
import { item } from '../parts/keypad/answer.js'
import { asTyped, entryLatex, type Row } from '../parts/keypad/entry.js'
import { decimalOf, sameForEveryValue, valueAt, valueLatexOf, type Node } from '../parts/keypad/judge.js'
import { placesOf } from '../parts/keypad/rounded.js'
import { equal } from '../parts/keypad/exact.js'
import { figureOf, heightsOf, insteadOf, isCurve, missedLine, slantOf, type Figure } from './maths/solution/figure.js'
import { drawnSolution, drawTrouble, pointsSaid } from './maths/solution/graph.js'
import { curveIn, givenIn, isValue, pointOf, readLine, samePoint, sidesOf, toldOfLines, type Given, type Told, type Truth } from './solution-lines.js'

export const solutionFixes = {
  'solution-line': 'Write one line of maths, as in "3x + 2(2x - 1) = 12". Words go in "prompt" or "why".',
  'solution-wrong': 'Work this line out again. Every line has to be true for the values that your last lines give.',
  'solution-find': 'End "solution" with a line for each letter in "find", such as "x = 2" and "y = 3".',
  'solution-letter': 'Say in "prompt" what the letter stands for: "Let $h$ be the height in metres."',
  'solution-places': 'End "solution" with the answer rounded as the question asks.',
  'solution-hidden': 'Put the equations the learner has to write in "given", or leave "hideGiven" out.',
  'solution-graph': 'In "graph" name what to draw: "ABC" for a triangle, "AB" for a side, "P" for a point, or the equation of a line. Write where each point is in "prompt", as in "A(-4, 1)".',
  'solution-mistake': 'Write a line that is wrong, as the learner would write it, or take this mistake out.',
}

export const MOST_LINES = 40
const line = z.string().min(1).max(120)

export interface SolutionInput {
  prompt: string
  given?: string[]
  /** The learner writes these equations too, so they are shown only once the page is over. */
  hideGiven?: boolean
  find: string[]
  solution: string[]
  mistakes?: { line: string; say: string }[]
  hints?: string[]
  why: string
  /** What is drawn beside the question, from the points that it names. */
  graph?: string[]
}
/** `mine` is what the learner had written when the solution took its place. `tried` is the last answer that was wrong. */
export interface SolutionAnswer { lines: Row[]; mine?: Row[]; tried?: string }

const rowOf = (text: string): Row | null => {
  try { return readLine(text) } catch { return null }
}
interface Worked {
  lines: Row[]
  given: Row[]
  /** Each letter with every value it has. More than one only where one letter is asked for. */
  values: Record<string, { by: Node; places: number | null }[]>
  truths: Truth[]
  /** The answer is the equation of a line, and this is what its letter is. */
  curve: Node | null
  figure: Figure | null
}
const sameNumber = (a: Node, b: Node) => isValue(a, b, null)
/** The places an answer is rounded to: those of the author's own, where it is not the true value itself. */
const placesAsked = ({ by, as }: Given) => (sameNumber(as, by) ? null : placesOf(as) ?? 0)

const works = new WeakMap<SolutionInput, Worked>()
export function workedSolution(input: SolutionInput): Worked {
  let made = works.get(input)
  if (!made) {
    const lines = input.solution.map(text => rowOf(text) ?? []), all = givenIn(lines, input.find)
    const values = Object.fromEntries(input.find.map(letter => {
      const its = all.filter(one => one.letter === letter), last = Math.max(...its.map(one => one.line))
      return [letter, its.filter(one => one.line === last).map(({ given }) => ({ by: given.by, places: placesAsked(given) }))]
    }))
    const [only] = input.find
    const truths: Truth[] = input.find.length === 1 ? values[only!]!.map(({ by }) => ({ [only!]: by }))
      : input.find.every(letter => values[letter]!.length) ? [Object.fromEntries(input.find.map(letter => [letter, values[letter]![0]!.by]))] : []
    const curve = isCurve(input) ? curveIn(lines, only!) : null
    works.set(input, made = { lines, given: (input.given ?? []).map(text => rowOf(text) ?? []), values, truths, curve, figure: input.graph ? figureOf(input, lines, curve) : null })
  }
  return made
}

/** Whether each line can be true, as the page knows it. */
export function toldIn(page: SolutionInput, lines: readonly Row[]): Told[] {
  const { truths, figure } = workedSolution(page)
  return toldOfLines(lines, truths, figure?.along)
}
/** An equation of some other line in the figure is no mistake. */
const onlyXY = (row: Row): boolean => !/[a-wz]/i.test(asTyped(row))

/** Whether the question, or what is given, has this letter in it. "a" and "I" are words as well. */
function isNamed(letter: string, { prompt, given = [], hideGiven }: Pick<SolutionInput, 'prompt' | 'given' | 'hideGiven'>): boolean {
  const maths = [...prompt.match(/\$[^$]+\$/g) ?? [], ...(hideGiven ? [] : given)].join(' ').replace(/\\?[a-z]{2,}/gi, ' ')
  return maths.includes(letter) || new RegExp(/[ai]/i.test(letter) ? `\\b(?:let|find|call) ${letter}(?=\\s*(?:and|be|,|\\.|$))` : `\\b${letter}\\b`, 'i').test(prompt)
}
const COUNTS: Record<string, number> = { one: 1, two: 2, three: 3 }
function roundedTo(prompt: string): number | undefined {
  const asked = /\b(one|two|three|[1-3]) decimal places?\b/i.exec(prompt)?.[1]?.toLowerCase()
  return asked === undefined ? undefined : COUNTS[asked] ?? Number(asked)
}

const input = z.strictObject({
  prompt: z.string().min(1).max(500),
  given: z.array(line).min(1).max(4).optional(),
  hideGiven: z.boolean().optional(),
  find: z.array(z.string().regex(/^[a-zA-Z]$/, 'Name each letter alone, as in "x".')).min(1).max(3),
  solution: z.array(line).min(2).max(14),
  mistakes: z.array(z.strictObject({ line, say: z.string().min(1).max(200) })).max(8).optional(),
  hints: z.array(z.string().min(1).max(200)).max(3).optional(),
  why: z.string().min(1).max(400),
  graph: z.array(z.string().trim().min(1).max(60)).min(1).max(4).optional(),
}).superRefine((page, ctx) => {
  const say = (code: keyof typeof solutionFixes, path: (string | number)[], message: string, fix = solutionFixes[code]) => ctx.addIssue({ code: 'custom', path, message, params: { code, fix } })
  if (page.hideGiven && !page.given) say('solution-hidden', ['hideGiven'], 'There is nothing to hide: the page has no "given".')
  const read = (text: string, path: (string | number)[]) => rowOf(text) ?? (say('solution-line', path, `"${text}" cannot be read as a line of maths.`), null)
  const rows = [...page.solution.map((text, i) => read(text, ['solution', i])), ...(page.given ?? []).map((text, i) => read(text, ['given', i])), ...(page.mistakes ?? []).map((one, i) => read(one.line, ['mistakes', i, 'line']))]
  if (rows.includes(null)) return
  const { lines, given, values, truths } = workedSolution(page)
  const points = pointsSaid(page.prompt)
  for (const [i, text] of (page.graph ?? []).entries()) { const trouble = drawTrouble(text, points); if (trouble) return say('solution-graph', ['graph', i], trouble) }
  const { curve } = workedSolution(page), last = ['solution', page.solution.length - 1]
  if (isCurve(page) && !curve) return say('solution-find', last, 'The solution never says what the equation is.', 'End "solution" with the equation, as in "y = -x + 2".')
  if (curve && !slantOf(curve)) return say('solution-find', last, 'That is not the equation of a straight line.', 'Ask for a line, or leave "graph" out.')
  const missing = curve ? [] : page.find.filter(letter => !values[letter]!.length)
  if (missing.length) return say('solution-find', ['solution', page.solution.length - 1], `The solution never says what ${missing.join(' and ')} is.`)
  if (page.find.length > 1 && page.find.some(letter => values[letter]!.length > 1)) return say('solution-find', ['solution', page.solution.length - 1], 'Two letters can have only one value each here.', 'Ask for one letter, or change the question so that it has one answer.')
  for (const letter of curve ? [] : page.find) if (!isNamed(letter, page)) say('solution-letter', ['prompt'], `The question never says what ${letter} is.`)
  const places = roundedTo(page.prompt)
  if (places !== undefined) for (const letter of page.find) for (const value of values[letter]!) {
    const has = value.places ?? placesOf(value.by)
    if (has && has !== places) say('solution-places', ['solution', page.solution.length - 1], `The question asks for ${places} decimal place${places > 1 ? 's' : ''}, and ${letter} has ${has}.`)
  }
  toldIn(page, lines).forEach((told, i) => (told === 'wrong' || (told === 'apart' && !onlyXY(lines[i]!))) && say('solution-wrong', ['solution', i], `"${page.solution[i]}" is not true for ${saidOf(page)}.`))
  if (!curve) given.forEach((row, i) => {
    const told = truths.map(truth => toldOfLines([row], [truth])[0])
    if (told.includes('wrong')) say('solution-wrong', ['given', i], `"${page.given![i]}" is not true for ${saidOf(page)}.`, 'Change what is given, or work the solution out again, so that the answer fits it.')
  })
  page.mistakes?.forEach(({ line: text }, i) => {
    if (!['wrong', 'apart'].includes(toldIn(page, [rowOf(text)!])[0]!)) say('solution-mistake', ['mistakes', i, 'line'], `"${text}" is not wrong: it is true for ${saidOf(page)}, or Syntax cannot tell.`)
  })
})

const latexOf = (row: Row) => entryLatex(row)
const inWords = (letters: readonly string[]) => new Intl.ListFormat('en-GB').format(letters)
/** "x = 2 and y = 3" */
function saidOf(page: SolutionInput): string {
  const { values, curve } = workedSolution(page)
  if (curve) return page.solution.at(-1)!
  return page.find.map(letter => `${letter} = ${values[letter]!.map(({ by }) => numberOf(by)).join(' or ')}`).join(' and ')
}
const numberOf = (node: Node): string => {
  const value = valueAt(node, {})
  return value.is === 'none' ? '?' : String(Math.round(decimalOf(value) * 1e4) / 1e4)
}

/** What the learner says each letter is: the last thing said, or everything said of a letter with several values. */
function answerIn(page: SolutionInput, lines: readonly Row[]): Record<string, Given[]> {
  const all = givenIn(lines, page.find), { values } = workedSolution(page)
  return Object.fromEntries(page.find.map(letter => {
    const its = all.filter(one => one.letter === letter).map(one => one.given)
    return [letter, values[letter]!.length > 1 ? its.filter((one, i) => its.findIndex(other => sameNumber(other.as, one.as)) === i) : its.slice(-1)]
  }))
}
/** The equation that the learner ends with, where one is asked for. */
const curveOf = (page: SolutionInput, lines: readonly Row[]): Node | null => (isCurve(page) ? curveIn(lines, 'y') : null)
function keyOf(page: SolutionInput, lines: readonly Row[]): string {
  const mine = curveOf(page, lines)
  if (mine) return heightsOf(mine).join(' ')
  return Object.entries(answerIn(page, lines)).map(([letter, all]) => `${letter}=${all.map(({ as }) => numberOf(as)).join('|')}`).join(' ')
}
/** Every letter has a value on the sheet. */
export const isAnswered = (page: SolutionInput, lines: readonly Row[]): boolean => (isCurve(page) ? !!curveOf(page, lines) : Object.values(answerIn(page, lines)).every(all => all.length))

function isRight(page: SolutionInput, lines: readonly Row[]): boolean {
  const { curve } = workedSolution(page), mine = curveOf(page, lines)
  if (curve) return !!mine && sameForEveryValue(mine, curve).outcome === 'same'
  const said = answerIn(page, lines), { values, given } = workedSolution(page)
  if (page.find.every(letter => said[letter]!.length === values[letter]!.length && values[letter]!.every(({ by, places }) => said[letter]!.some(({ as }) => isValue(as, by, places))))) return true
  // Something else that fits all that is given is right too, though the author never thought of it.
  if (page.find.some(letter => said[letter]!.length !== 1 || values[letter]!.length !== 1) || given.length < page.find.length) return false
  return toldOfLines(given, [Object.fromEntries(page.find.map(letter => [letter, said[letter]![0]!.as]))]).every(told => told === 'true')
}

/** Whether two lines say the same: the same equation, perhaps with its sides or its signs turned round. */
function sameLine(a: Row, b: Row): boolean {
  if (samePoint(a, b)) return true
  const [one, other] = [sidesOf(a), sidesOf(b)]
  if (!one || !other) return asTyped(a) === asTyped(b)
  const apart = ([x, y]: readonly [Node, Node]): Node => ({ t: 'sub', a: x, b: { t: 'group', a: y } })
  return [other, [other[1], other[0]] as const].some(turned => sameForEveryValue(apart(one), apart(turned)).outcome === 'same')
}

export interface Slip { line: number; say: string }
/** The first line that cannot be true, and what is said of it. A value written down with no working over it waits until it is
 *  checked, or anybody could try one number after another. */
export function slipIn(page: SolutionInput, lines: readonly Row[], checked = false): Slip | null {
  const told = toldIn(page, lines), { figure } = workedSolution(page)
  const only = new Set(checked ? [] : givenIn(lines, page.find).map(one => one.line))
  const at = told.findIndex((one, i) => (one === 'wrong' || (checked && one === 'apart')) && !(only.has(i) && !told.slice(0, i).includes('true')))
  if (at < 0) return null
  const own = page.mistakes?.find(one => sameLine(readLine(one.line), lines[at]!))
  if (own) return { line: at, say: own.say }
  const other = figure && told[at] === 'apart' ? insteadOf(figure, lines[at]!) : null
  if (other) return { line: at, say: other }
  const last = told.slice(0, at).lastIndexOf('true')
  return { line: at, say: last < 0 ? `Line ${at + 1} does not agree with the question. Read it once more.` : `Line ${last + 1} is right and line ${at + 1} is not, so look at the step between them.` }
}

/** The equations were the learner's to write. The real ones are never spoken of, only how to find which part went wrong. */
function intoYourOwn(page: SolutionInput, lines: readonly Row[]): string {
  const said = answerIn(page, lines), many = page.given!.length > 1
  const values = inWords(page.find.map(letter => `$${letter} = ${valueLatexOf(valueAt(said[letter]![0]!.as, {}))}$`))
  return `Put ${values} into your own equation${many ? 's' : ''}. If ${page.find.length > 1 ? 'they fit' : 'it fits'}, ${many ? 'an' : 'the'} equation is wrong. If not, the mistake is in your solving.`
}

/** What becomes of the question when the learner's numbers are put into it. */
function putBack(page: SolutionInput, lines: readonly Row[]): string | null {
  if (page.hideGiven) return intoYourOwn(page, lines)
  const said = answerIn(page, lines), { given } = workedSolution(page)
  const truth = Object.fromEntries(page.find.map(letter => [letter, said[letter]![0]!.as]))
  const at = toldOfLines(given, [truth]).indexOf('wrong')
  const sides = at < 0 ? null : sidesOf(given[at]!, truth)
  if (!sides) return null
  const [a, b] = sides.map(side => valueLatexOf(valueAt(side, {})))
  if (!a || !b) return null
  const values = inWords(page.find.map(letter => `$${letter} = ${valueLatexOf(valueAt(truth[letter]!, {}))}$`))
  return `Put ${values} into $${latexOf(given[at]!)}$. The left side is ${`$${a}$`} and the right side is ${`$${b}$`}.`
}
const noLetter = (row: Row): boolean => row.every(part => (typeof part === 'string' ? !/[a-zA-Z=≈]/.test(part) : part.rows.every(noLetter)))
/** Worked out on paper, an answer is a value for each letter and nothing else, so no line is ever spoken of. */
function onlyValues(page: SolutionInput, lines: readonly Row[]): boolean {
  const written = lines.filter(one => one.length)
  if (isCurve(page)) return written.length > 0 && written.every(one => curveOf(page, [one]))
  return written.length > 0 && written.every(([letter, equals, ...rest]) => typeof letter === 'string' && page.find.includes(letter) && equals === '=' && noLetter(rest))
}
const NTH = ['first', 'second', 'third', 'fourth']
/** Which equation the numbers miss. What its sides come to is left out: with one letter right, a side can be the value of the other. */
function missedBy(page: SolutionInput, lines: readonly Row[]): string {
  const { given, truths } = workedSolution(page), said = answerIn(page, lines)
  const own = lines.filter(one => one.length && toldOfLines([one], truths)[0] === 'wrong').map(one => page.mistakes?.find(mistake => sameLine(readLine(mistake.line), one))).find(Boolean)
  if (own) return own.say
  if (page.hideGiven) return intoYourOwn(page, lines)
  const several = page.find.length > 1
  const tries: Truth[] = several ? [Object.fromEntries(page.find.map(letter => [letter, said[letter]![0]!.as]))] : said[page.find[0]!]!.map(({ as }) => ({ [page.find[0]!]: as }))
  for (const truth of tries) {
    const told = given.map(one => toldOfLines([one], [truth])[0])
    const nth = (which: Told) => told.flatMap((one, i) => (one === which ? [NTH[i]!] : []))
    const fits = nth('true'), misses = nth('wrong')
    if (!misses.length) continue
    const numbers = inWords(page.find.map(letter => `$${letter} = ${valueLatexOf(valueAt(truth[letter]!, {}))}$`))
    if (fits.length) return `${numbers} ${several ? 'fit' : 'fits'} the ${inWords(fits)} equation${fits.length > 1 ? 's' : ''}, but not the ${inWords(misses)}.`
    return `${numbers} ${several ? 'do' : 'does'} not fit ${given.length > 1 ? `the ${misses[0]} equation` : `$${latexOf(given[0]!)}$`}.`
  }
  return 'Those numbers do not fit the question. Look through your working once more.'
}
function whyWrong(page: SolutionInput, lines: readonly Row[]): string {
  const mine = curveOf(page, lines)
  if (mine) return slipIn(page, lines, true)?.say ?? missedLine(workedSolution(page).figure!, mine)
  const said = answerIn(page, lines), { values } = workedSolution(page)
  for (const letter of page.find) {
    if (values[letter]!.length > said[letter]!.length && said[letter]!.every(({ as }) => values[letter]!.some(({ by, places }) => isValue(as, by, places)))) return `That is right, and $${letter}$ has another value too.`
  }
  const near = page.find.find(letter => values[letter]!.length === 1 && !isValue(said[letter]![0]!.as, values[letter]![0]!.by, values[letter]![0]!.places))
  if (near) {
    const { by, places } = values[near]![0]!, [mine, true_] = [said[near]![0]!.as, by].map(node => decimalOf(valueAt(node, {}))) as [number, number]
    if (Math.abs(mine - true_) <= 0.02 * Math.abs(true_)) return places === null ? `$${near}$ is very close to that. Write it exactly.` : `$${near}$ is very close to that. Keep every digit until the end, and round only then.`
  }
  if (onlyValues(page, lines)) return missedBy(page, lines)
  const slip = slipIn(page, lines)
  return slip?.say ?? putBack(page, lines) ?? slipIn(page, lines, true)?.say ?? 'Put your numbers back into the question and see whether they fit.'
}

/** What is drawn beside the question, where each given point says its place if it is `told`: what is given, what the learner's own true lines have found, and all of it once it is over. */
export function graphNow(page: SolutionInput, lines: readonly Row[], how: 'asking' | 'wrong' | 'over', told = false): Record<string, unknown> | null {
  const { figure, curve } = workedSolution(page)
  if (!figure) return null
  if (how === 'over') return drawnSolution(figure.graph, { found: Object.keys(figure.graph.found), answer: !!curve })
  const holds = toldIn(page, lines), mine = how === 'wrong' ? curveOf(page, lines) : null
  return drawnSolution(figure.graph, { told, found: lines.flatMap((row, i) => (holds[i] === 'true' && pointOf(row)?.name) || []), answer: false, mine: mine && slantOf(mine) })
}

const row = z.array(z.union([item, z.string().regex(/^_[0-9a-zA-Z]$/)])).max(200)
const answer: z.ZodType<SolutionAnswer> = z.strictObject({ lines: z.array(row).min(1).max(MOST_LINES), mine: z.array(row).max(MOST_LINES).optional(), tried: z.string().max(400).optional() })

export const solutionType: LessonType<SolutionInput, SolutionAnswer> = {
  kind: 'solution',
  name: 'Write a Solution',
  does: 'Work It Out on Paper',
  purpose: 'The learner works a whole question out on paper and writes the solution line by line. Syntax looks at each line, shows the first that cannot be true, and ends when every letter has its value.',
  task: 'Work it out',
  input,
  inWords: () => 'prompt, given?: ["3(x + 2) = 15"], hideGiven?: true, graph?: ["ABC"], find: ["x"], solution: ["3x + 6 = 15", "3x = 9", "x = 3"], mistakes?: [{ line: "3x + 2 = 15", say }], hints?: [], why. Lines are maths alone. "prompt" says what each letter is. Two answers: "x = 2 or x = 3". Rounded: "h = 5 sin(72) = 4.8". "graph" draws points the prompt names, as in "A(-4, 1)": "ABC" a triangle, "AB" a side, "P" a point, or a line, "y = 2x + 1". With it, find ["y"] asks for the equation of a line: solution ["M = (-1, 3)", "m = -1", "y = -x + 2"]',
  example: {
    prompt: 'Solve the system by substitution.',
    given: ['y = 2x - 1', '3x + 2y = 12'],
    find: ['x', 'y'],
    solution: ['3x + 2(2x - 1) = 12', '3x + 4x - 2 = 12', '7x = 14', 'x = 2', 'y = 2(2) - 1 = 3'],
    mistakes: [{ line: '3x + 4x - 1 = 12', say: 'You multiplied the $2x$ by 2 and left the $-1$ as it was. Multiply both by the 2 in front of the brackets.' }],
    hints: ['The first equation says what $y$ is. Write that in place of $y$ in the second.'],
    why: 'One equation gave $y$ in terms of $x$, so the other could be written with $x$ alone.',
  },
  advice: [
    'Ask one question that takes three lines or more on paper. For one short answer use keypad.',
    'Name every letter in the question: "Let a be the number of adult tickets".',
    'On the last page of a word problem the learner writes the equations too, as on a test: put them in "given" and add "hideGiven": true. They are shown once the page is over.',
    'Write the whole solution, one step on each line, and end with each letter alone: "x = 2".',
    'For a rounded answer show both, as in "h = 5 sin(72) = 4.8", and say in the question how to round.',
    'Put "graph" beside a question about points, triangles or lines. What the learner finds, such as a midpoint, comes onto it by itself once they have written it, so never say in the question what to find on the way.',
    'In "mistakes" put the wrong lines people really write, each with a reply of two short sentences: what they did, then what to do with that line. "You took 1 from the right side only. Take 1 from the left side too, and the two sides stay equal."',
  ],
  question: {
    first: 'Write Your Solution First',
    inParts: true,
    patient: true,
    answer,
    begin: () => ({ lines: [[]] }),
    canCheck: (page, a) => isAnswered(page, a.lines) && keyOf(page, a.lines) !== a.tried,
    whyNoCheck(page, a) {
      const values = onlyValues(page, a.lines)
      if (isAnswered(page, a.lines)) return `You tried that answer already. ${values ? 'Look through your working once more.' : 'Find the line that went wrong.'}`
      if (isCurve(page)) return 'Write the equation, with $y$ alone on the left.'
      return `Write what ${inWords(page.find.map(letter => `$${letter}$`))} ${page.find.length > 1 ? 'are' : 'is'}${values ? '' : ', each on a line'}.`
    },
    judge: (page, a) => (!isAnswered(page, a.lines) ? null : isRight(page, a.lines) ? { outcome: 'right' } : { outcome: 'wrong', note: whyWrong(page, a.lines) }),
    retry: (page, a) => ({ ...a, tried: keyOf(page, a.lines) }),
    reveal: (page, a) => ({ lines: workedSolution(page).lines, ...(a.lines.some(one => one.length) ? { mine: a.lines } : {}) }),
    rightWords(page) {
      const { values, curve, lines } = workedSolution(page)
      if (curve) return `$${latexOf(lines.at(-1)!)}$`
      return page.find.map(letter => `$${letter} = ${values[letter]!.map(({ by, places }) => (places === null ? valueLatexOf(valueAt(by, {})) : decimalOf(valueAt(by, {})).toFixed(places))).join('$ or $')}$`).join(', ')
    },
    why: page => page.why,
    hints: page => page.hints ?? [],
    everyNote: page => (page.mistakes ?? []).map(({ say }) => say),
    act(page, a, call) {
      const at = Number(call.line) - 1
      if (call.action !== 'write' || !Number.isInteger(at) || at < 0 || at > a.lines.length || at >= MOST_LINES) return { ok: false, fix: `Use "write" with "line", from 1 to ${a.lines.length + 1}, and "text".` }
      const written = rowOf(String(call.text ?? ''))
      if (!written) return { ok: false, fix: solutionFixes['solution-line'] }
      return { ok: true, value: { ...a, lines: Object.assign([...a.lines], { [at]: written }) } }
    },
    offers: (_, a) => [{ action: 'write', purpose: 'Write a line of the solution, or write over one.', args: {
      line: { purpose: 'Its number.', oneOf: Array.from({ length: Math.min(a.lines.length + 1, MOST_LINES) }, (_, i) => String(i + 1)) },
      text: { purpose: 'The line, as in "3x + 2(2x - 1) = 12".', oneOf: [], text: true },
    } }],
  },
}
export type { Told }
