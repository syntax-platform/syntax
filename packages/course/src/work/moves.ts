// The moves of school algebra that a learner has to see done before a question asks for them, read from the lines of
// working on a page and proved with the same reader as the reasons beside worked lines (reasons.ts). Adding to both
// sides, dividing both sides, multiplying out one bracket, collecting like terms and putting a number in for a letter
// come from the grades before, so they are never one of these.
import type { PageDoc } from '../doc.js'
import { factorOf, joined, moveBetween, putIn, read, same, unmarked, type Equation } from './reasons.js'
import { valueAt } from './maths.js'

export type Move = 'put-in' | 'letter-alone' | 'add-equations' | 'subtract-equations' | 'scale-equation' | 'two-brackets' | 'factor'

/** What the learner does, as the sentence "This has them ..." ends. */
export const MOVE_SAID: Record<Move, string> = {
  'put-in': 'put what one equation says a letter equals into the other equation',
  'letter-alone': 'get a letter alone in an equation that has two letters',
  'add-equations': 'add the two equations',
  'subtract-equations': 'take one equation from the other',
  'scale-equation': 'multiply a whole equation by a number before adding or taking away',
  'two-brackets': 'multiply out two brackets',
  factor: 'factor an expression into brackets',
}

export interface Found { move: Move; line: string }

/** "x + 2y = 8", with or without its dollars and marks. An inequality, a sum of numbers or two equals signs is not one. */
export function equationIn(latex: string): Equation | null {
  const said = unmarked(latex.replace(/^\s*\$|\$\s*$/g, ''))
  if (/\\(?:ne|neq|le|ge|leq|geq|lt|gt|approx|quad|text)\b|[<>≠≤≥≈]/.test(said)) return null
  const sides = said.split('=')
  if (sides.length !== 2 || !sides.every(side => side.trim())) return null
  const equation = { left: sides[0]!.trim(), right: sides[1]!.trim() }
  return read(equation.left) && read(equation.right) ? equation : null
}

const lettersOf = (equation: Equation) => new Set([...read(equation.left)?.letters ?? [], ...read(equation.right)?.letters ?? []])
const said = (equation: Equation) => `${equation.left} = ${equation.right}`
const bare = (side: string) => side.replace(/\s/g, '')
/** The letter an equation says the value of, when the other side is made of other letters: "x = 8 - 2y". */
function aloneIn(equation: Equation): string | null {
  for (const [one, other] of [[equation.left, equation.right], [equation.right, equation.left]] as const) {
    if (!/^[a-zA-Z]$/.test(bare(one))) continue
    const rest = read(other)?.letters ?? []
    if (rest.length && !rest.includes(bare(one))) return bare(one)
  }
  return null
}

/** Two equations that say the same: one side minus the other is a number times the other's. */
export function equivalent(a: Equation, b: Equation): boolean {
  const from = read(`(${a.left})-(${a.right})`)
  const to = read(`(${b.left})-(${b.right})`)
  if (!from || !to) return false
  const letters = [...new Set([...from.letters, ...to.letters])]
  // A point on the line gives 0 over 0, so a second point with other values is tried.
  for (const values of [['7/3', '11/5', '5/7'], ['13/4', '2/9', '17/6']]) {
    const at = Object.fromEntries(letters.map((letter, n) => [letter, `\\frac{${values[n % 3]!.split('/')[0]}}{${values[n % 3]!.split('/')[1]}}`]))
    const one = valueAt(from, at), other = valueAt(to, at)
    if (!one.real || !other.real || Math.abs(one.n) < 1e-9) continue
    const k = other.n / one.n
    return Math.abs(k) > 1e-9 && same(`(${b.left})-(${b.right})`, `${k}\\cdot((${a.left})-(${a.right}))`)
  }
  return false
}

const brackets = (side: string) => (side.match(/\(/g) ?? []).length
const TWO_BRACKETS = /\)\s*(?:\\cdot\s*|\\times\s*)?\(|\)\s*\^\s*\{?2/

/** The move that makes `to` out of the lines before it, most recent first, when it is one that has to be shown. */
function moveTo(known: readonly Equation[], to: Equation): Move | null {
  const letter = aloneIn(to)
  if (letter && known.some(one => lettersOf(one).size > 1 && lettersOf(one).has(letter) && aloneIn(one) !== letter && equivalent(one, to))) return 'letter-alone'
  // A whole equation of two letters multiplied, so that a letter lines up with the other equation's.
  for (const one of known) {
    if (lettersOf(one).size < 2) continue
    const k = factorOf(one, to)
    if (k && k[1] === 1 && Math.abs(k[0]) > 1 && same(to.left, `${k[0]}\\cdot(${one.left})`) && same(to.right, `${k[0]}\\cdot(${one.right})`)) return 'scale-equation'
  }
  const last = known[0]
  if (last && same(last.left, to.left) && same(last.right, to.right)) for (const [was, is] of [[last.left, to.left], [last.right, to.right]] as const) {
    if (bare(was) === bare(is)) continue
    if (TWO_BRACKETS.test(was) && brackets(is) < brackets(was) && /[a-zA-Z]/.test(was)) return 'two-brackets'
    if (TWO_BRACKETS.test(is) && !TWO_BRACKETS.test(was) && /[a-zA-Z]/.test(is)) return 'factor'
  }
  // A move of the grades before, such as taking a number from both sides, is what it is, whatever else it could be.
  if (known[0] && moveBetween(known[0], to) && !(same(known[0].left, to.left) && same(known[0].right, to.right))) return null
  // Two lines of the pair joined: both hold the letter that goes, or any two lines could be "taken from" each other.
  const pair = known.filter(one => lettersOf(one).size > 1).slice(0, 4)
  const join = joined(pair, to)
  if (join && pair.some(one => [...lettersOf(one)].some(letter => !lettersOf(to).has(letter)))) return join.startsWith('add') ? 'add-equations' : 'subtract-equations'
  const put = known.map(one => putIn(one, to, known)).find(Boolean)
  if (put) return read(/^put \$(.*)\$ in for/.exec(put)?.[1] ?? '')?.letters.length ? 'put-in' : null
  return null
}

/** The moves that make each line from `start` on out of the ones before it. */
export function movesIn(lines: readonly Equation[], start = 1): Found[] {
  const found: Found[] = []
  lines.forEach((to, n) => {
    const move = n && n >= start ? moveTo(lines.slice(0, n).reverse(), to) : null
    // Nothing is worked out in a line with no letter: any two true sums are "the same".
    if (move && lettersOf(to).size) found.push({ move, line: said(to) })
  })
  return found
}

/** The lines of maths standing alone in a body, with or without a reason beside: "$x + y = 7$ and $x - y = 3$" is two. */
const MATHS = /\$([^$]+)\$/g
function workedLines(line: string): string[] {
  const outside = line.replace(/\s*\([^()]*(?:\([^()]*\)[^()]*)*\)\s*[.:]?\s*$/, '').replace(MATHS, '')
  return /^[\s,;.:]*(?:(?:and|or)[\s,;.:]*)*$/i.test(outside) ? [...line.replace(/\([^()]*(?:\([^()]*\)[^()]*)*\)\s*[.:]?\s*$/, '').matchAll(MATHS)].map(([, latex]) => latex!) : []
}
/** "$\\mark{y} = x + 4$" and then "$\\mark{2x + 1} = x + 4$": an example that marks a letter and then what is put in for it. */
function marked(worked: readonly string[]): Found[] {
  const MARK = /\\mark\{((?:[^{}]|\{[^{}]*\})*)\}/
  return worked.flatMap((line, n) => {
    const was = MARK.exec(line), is = MARK.exec(worked[n + 1] ?? '')
    if (!was || !is || !/^[a-zA-Z]$/.test(was[1]!.trim()) || !read(is[1]!)?.letters.length) return []
    const same = line.slice(0, was.index) === worked[n + 1]!.slice(0, is.index) && line.slice(was.index + was[0].length) === worked[n + 1]!.slice(is.index + is[0].length)
    return same ? [{ move: 'put-in' as const, line: unmarked(worked[n + 1]!) }] : []
  })
}
const inlineOf = (text: unknown) => (typeof text === 'string' ? [...text.matchAll(MATHS)].map(([, latex]) => latex!) : [])
const equations = (all: readonly string[]) => all.map(equationIn).filter((one): one is Equation => !!one)

/** The moves a page shows done, in an explanation, and the moves it asks for, in a question. What a question says in
 *  its prompt is done for the learner; what it wants back, in its lines or its answers, is asked. */
export function movesOn(page: PageDoc): { shows: Found[]; asks: Found[] } {
  const input = (page.input ?? {}) as Record<string, unknown>
  const before = (page.before ?? []).flatMap(part => ('text' in part && typeof part.text === 'string' ? part.text.split('\n') : []))
  if (page.kind === 'text') {
    const lines = [...before, ...String(input.body ?? '').split('\n')]
    const worked = lines.flatMap(workedLines)
    // What the prose says in passing is known to the example, but only its own lines show a move.
    const said = equations(lines.flatMap(line => (workedLines(line).length ? [] : inlineOf(line))))
    return { shows: [...movesIn([...said, ...equations(worked)], Math.max(said.length, 1)), ...marked(worked)], asks: [] }
  }
  const strings = (value: unknown) => (Array.isArray(value) ? value.filter((one): one is string => typeof one === 'string') : [])
  // A mistake is a wrong line, and a reply speaks of one: neither is a move the page asks for.
  const choices = (Array.isArray(input.choices) ? input.choices : []).map(choice => (choice as { label?: unknown }).label)
  const given = equations(page.kind === 'solution' ? strings(input.given) : [...before, String(input.prompt ?? '')].flatMap(inlineOf))
  const wanted = equations(page.kind === 'solution' ? strings(input.solution) : [...choices, input.whyRight, input.why].flatMap(inlineOf))
  // A line the prompt already holds, said again in the answer, was done for them.
  const fresh = wanted.filter(one => !given.some(other => bare(said(other)) === bare(said(one))))
  return { shows: [], asks: movesIn([...given, ...fresh], Math.max(given.length, 1)) }
}
