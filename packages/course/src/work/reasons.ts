// The reason beside each line of a worked example, written by Syntax where it can prove the move. Between two lines of an
// equation the move is known: the same added to both sides, both sides multiplied, one side multiplied out, or a letter
// given what an earlier line says it is. Each is proved with the maths library (maths.ts), for every value of the letters;
// a move it cannot prove is left without a reason. A page gets them only when most of its lines can have one.
import type { PageDoc } from '../doc.js'
import { readMaths, simplified, valueAt, type Maths } from './maths.js'
import { sameForEveryValue } from './marking.js'

export interface Equation { left: string; right: string }

/** "$x + 1 = 4$" on a line of its own, with nothing beside it. */
const LINE = /^\s*\$([^$]+)\$\s*$/
export const unmarked = (latex: string) => latex.replace(/\\mark\{((?:[^{}]|\{[^{}]*\})*)\}/g, '$1')

function equationOf(line: string): Equation | null {
  const latex = LINE.exec(line)?.[1]
  if (!latex || /\\(?:ne|neq|le|ge|leq|geq|lt|gt|approx)\b|[<>≠≤≥≈]/.test(latex)) return null
  const sides = unmarked(latex).split('=')
  if (sides.length !== 2 || !sides.every(side => side.trim())) return null
  const [left, right] = [sides[0]!.trim(), sides[1]!.trim()]
  // "y - (-3y) = 4y" and "2(2) + 3 = 7" are sums worked out beside the example, true whatever the letters are: no step of it.
  return same(left, right) ? null : { left, right }
}

export const read = (latex: string): Maths | null => readMaths(latex, false)
export function same(a: string, b: string): boolean {
  const one = read(a)
  const other = read(b)
  return !!one && !!other && sameForEveryValue(one, other).outcome === 'same'
}
/** Two equations whose sides are the same, either way round. */
const sameEquation = (a: Equation, b: Equation) => (same(a.left, b.left) && same(a.right, b.right)) || (same(a.left, b.right) && same(a.right, b.left))

/** One term, as "3", "x" or "2x", with its sign apart. */
function term(latex: string | null): { minus: boolean; said: string } | null {
  const tidy = latex?.replace(/\s+/g, '')
  if (!tidy || tidy === '0' || /[+=]|(?<!^)-/.test(tidy)) return null
  return { minus: tidy.startsWith('-'), said: tidy.replace(/^-/, '') }
}

/** What both sides were multiplied by, as a fraction in lowest terms, when it is one. */
export function factorOf(from: Equation, to: Equation): [number, number] | null {
  const a = read(from.left)
  const b = read(to.left)
  if (!a || !b) return null
  const at = Object.fromEntries([...new Set([...a.letters, ...b.letters])].map(letter => [letter, '\\frac{7}{3}']))
  const before = valueAt(a, at)
  const after = valueAt(b, at)
  if (!before.real || !after.real || Math.abs(before.n) < 1e-9) return null
  const k = after.n / before.n
  for (let down = 1; down <= 12; down++) {
    const up = Math.round(k * down)
    if (Math.abs(k * down - up) < 1e-9 && up !== 0) return [up, down]
  }
  return null
}

export const inMaths = (said: string) => `$${said}$`
/** "4x - 2x + 1" has three terms. A sign after another sign, a bracket or a power belongs to what follows it. */
const termsIn = (latex: string) => latex.replace(/\s/g, '').replace(/^[+-]/, '').match(/(?<![+\-*/^({=]|\\cdot|\\times)[+-]/g)?.length ?? 0

/** Why `to` follows from `from`, the line before it, or null when no one move does it. */
export function moveBetween(from: Equation, to: Equation): string | null {
  if (same(from.left, to.left) && same(from.right, to.right)) {
    if (from.left.replace(/\s/g, '') === to.left.replace(/\s/g, '') && from.right.replace(/\s/g, '') === to.right.replace(/\s/g, '')) return null
    const [was, is] = from.left.replace(/\s/g, '') !== to.left.replace(/\s/g, '') ? [from.left, to.left] : [from.right, to.right]
    const sum = /\d+\s*\(\s*-?\d+\s*\)/.exec(was!)?.[0]
    if (sum && !is!.includes(sum)) return `work out ${inMaths(sum)}`
    // What really changed names the move: brackets that went, terms that became fewer, or both.
    const brackets = (side: string) => (side.match(/\(/g) ?? []).length
    const gone = brackets(was!) > brackets(is!)
    const fewer = termsIn(is!) < termsIn(was!.replace(/\\left|\\right|[()]/g, ''))
    // A number or a letter in front of a bracket is multiplied in; a minus turns each sign inside; a bare bracket only goes.
    const opened = /[\w)}]\s*\(/.test(was!) ? 'multiply out the brackets' : /-\s*\(/.test(was!) ? 'take the brackets away: the minus turns each sign inside' : 'take the brackets away'
    return gone ? (fewer ? `${opened}, then collect like terms` : opened) : fewer ? 'collect like terms' : null
  }
  const added = `(${to.left})-(${from.left})`
  if (same(added, `(${to.right})-(${from.right})`)) {
    const one = term(simplified(added))
    if (!one) return null
    return one.minus ? `take ${inMaths(one.said)} from both sides` : `add ${inMaths(one.said)} to both sides`
  }
  const k = factorOf(from, to)
  if (!k) return null
  const [up, down] = k
  const factor = down === 1 ? String(up) : `${up < 0 ? '-' : ''}\\frac{${Math.abs(up)}}{${down}}`
  if (up === 1 && down === 1) return null
  if (!same(to.left, `${factor}\\cdot(${from.left})`) || !same(to.right, `${factor}\\cdot(${from.right})`)) return null
  return Math.abs(up) === 1 ? `divide both sides by ${inMaths(String(up * down))}` : `multiply both sides by ${inMaths(factor)}`
}

/** "put $3$ in for $x$": `to` is `from` with a letter given what an earlier line says it is. */
export function putIn(from: Equation, to: Equation, known: readonly Equation[]): string | null {
  for (const given of known) {
    const letter = /^[a-zA-Z]$/.test(given.left) ? given.left : null
    if (!letter || given === from) continue
    const inFrom = new RegExp(`(?<![a-zA-Z\\\\])${letter}(?![a-zA-Z])`, 'g')
    if (!inFrom.test(`${from.left}=${from.right}`)) continue
    const put = (side: string) => side.replace(inFrom, `(${given.right})`)
    if (sameEquation({ left: put(from.left), right: put(from.right) }, to)) return `put ${inMaths(given.right)} in for ${inMaths(letter)}`
  }
  return null
}

/** "add the two equations": `to` is two earlier lines added side by side, or one taken from the other. */
export function joined(known: readonly Equation[], to: Equation): string | null {
  const recent = known.slice(0, 4)
  const said = (one: Equation) => inMaths(`${one.left} = ${one.right}`)
  for (const [i, one] of recent.entries()) for (const other of recent.slice(i + 1)) {
    const by = (a: Equation, sign: string, b: Equation) => same(`(${a.left})${sign}(${b.left})`, to.left) && same(`(${a.right})${sign}(${b.right})`, to.right)
    if (by(other, '+', one)) return 'add the two equations'
    if (by(other, '-', one)) return `take ${said(one)} from ${said(other)}`
    if (by(one, '-', other)) return `take ${said(other)} from ${said(one)}`
  }
  return null
}

/** A body with the reason beside each line of its worked examples, where every one it adds is proved. */
export function withReasons(body: string): string {
  const lines = body.split('\n')
  const equations = lines.map(equationOf)
  const reasons = new Map<number, string>()
  let tried = 0
  equations.forEach((to, n) => {
    if (!to) return
    const before = equations.slice(0, n).map((one, at) => [one, at] as const).filter(([one]) => one)
    const known = before.map(([one]) => one!).reverse()
    // A check, with a number for every letter, proves nothing: any two true sums are "the same".
    if (!known.length || !/[a-zA-Z]/.test(`${to.left}${to.right}`.replace(/\\[a-zA-Z]+/g, ''))) return
    tried++
    const last = known[0]!
    const move = (moveBetween(last, to) ?? putIn(last, to, known))
      || known.map(one => putIn(one, to, known)).find(Boolean)
      || joined(known, to)
      || known.map(one => (factorOf(one, to) ? moveBetween(one, to)?.replace('both sides', `both sides of ${inMaths(`${one.left} = ${one.right}`)}`) : null)).find(move => move?.startsWith('multiply'))
      // A letter got alone in an equation further up: "take $3y$ from both sides of $x + 3y = 9$".
      || known.slice(1).map(one => moveBetween(one, to)).map((move, n) => (move && /^(?:add|take) .* both sides$/.test(move) ? `${move} of ${inMaths(`${known[n + 1]!.left} = ${known[n + 1]!.right}`)}` : null)).find(Boolean)
    if (move) reasons.set(n, move)
  })
  if (reasons.size < 2 || reasons.size * 2 < tried) return withoutLeadIns(body)
  return withoutLeadIns(lines.map((line, n) => (reasons.has(n) ? `${line.trimEnd()} (${reasons.get(n)})` : line)).join('\n'))
}

/** "$7x = 14$ (add $2$ to both sides)": a worked line and the reason beside it. */
const REASONED = /^\s*\$[^$]+\$\s*\((.+)\)\s*$/
/**
 * "Add two to both sides, then divide by seven:" above the lines that say each of those beside themselves is the moves
 * told twice, and it goes. A lead-in that says why, or more than the lines under it, stays.
 */
function withoutLeadIns(body: string): string {
  const lines = body.split('\n')
  const gone = new Set<number>()
  lines.forEach((line, n) => {
    if (!leadIn(line)) return
    const from = lines.slice(n + 1).findIndex(one => one.trim()) + n + 1
    const reasons: string[] = []
    for (let at = from; at < lines.length && REASONED.test(lines[at]!); at++) reasons.push(REASONED.exec(lines[at]!)![1]!)
    const clauses = line.trim().replace(/:\s*$/, '').split(/\s*,\s*(?:and\s+)?(?:then\s+)?|\s+(?:and\s+)?then\s+|\s+and\s+/i).filter(Boolean)
    if (clauses.length && clauses.length <= reasons.length && clauses.every((clause, i) => TOLD_AS.some(([said, words]) => said.test(reasons[i]!) && words.test(clause)))) {
      gone.add(n)
      if (!lines[n + 1]?.trim()) gone.add(n + 1)
    }
  })
  return gone.size ? lines.filter((_, n) => !gone.has(n)).join('\n') : body
}

/** The words each move is told in, for each reason Syntax writes. */
const TOLD_AS: [reason: RegExp, words: RegExp][] = [
  [/^multiply both sides/, /\b(?:multipl|times|doubl|tripl|scal)/i],
  [/^divide both sides/, /\b(?:divid|halv)/i],
  [/both sides$/, /\b(?:add|take|subtract|minus|move)/i],
  [/^put /, /\b(?:put|plug|substitut|replac|swap)/i],
  [/^add the two equations/, /\badd/i],
  [/^take \$.*\$ from \$/, /\b(?:take|subtract)/i],
  [/brackets/, /\b(?:bracket|parenthes|expand|distribut|multiply out|sign)/i],
  [/collect like terms$/, /\b(?:collect|combin|simplif|tidy|gather)/i],
  [/^work out/, /\b(?:work out|multipl|calculat|simplif)/i],
]
/** A short line that leads into the lines under it and only says their moves, with no why in it. */
const leadIn = (line: string) => !LINE.test(line) && !REASONED.test(line) && /:\s*$/.test(line) && line.trim().split(/\s+/).length <= 14
  && !/\b(?:because|since|so|which|to (?:get|make|find|see|check)|until|cancel\w*)\b/i.test(line)

/** A text page of maths with the reasons beside its worked lines. Any other page is as it was. */
export function reasonsBeside(page: PageDoc): PageDoc {
  const body = (page.input as { body?: unknown } | undefined)?.body
  if (page.kind !== 'text' || typeof body !== 'string' || !body.includes('$')) return page
  const said = withReasons(body)
  return said === body ? page : { ...page, input: { ...(page.input as object), body: said } } as PageDoc
}
