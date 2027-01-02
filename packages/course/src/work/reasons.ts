// The reason beside each line of a worked example, written by Syntax where it can prove the move. Between two lines of an
// equation the move is known: the same added to both sides, both sides multiplied, one side multiplied out, or a letter
// given what an earlier line says it is. Each is proved with the maths library (maths.ts), for every value of the letters;
// a move it cannot prove is left without a reason. A page gets them only when most of its lines can have one.
import type { PageDoc } from '../doc.js'
import { readMaths, simplified, valueAt, type Maths } from './maths.js'
import { sameForEveryValue } from './marking.js'

interface Equation { left: string; right: string }

/** "$x + 1 = 4$" on a line of its own, with nothing beside it. */
const LINE = /^\s*\$([^$]+)\$\s*$/
const unmarked = (latex: string) => latex.replace(/\\mark\{((?:[^{}]|\{[^{}]*\})*)\}/g, '$1')

function equationOf(line: string): Equation | null {
  const latex = LINE.exec(line)?.[1]
  if (!latex || /\\(?:ne|neq|le|ge|leq|geq|lt|gt|approx)\b|[<>≠≤≥≈]/.test(latex)) return null
  const sides = unmarked(latex).split('=')
  return sides.length === 2 && sides.every(side => side.trim()) ? { left: sides[0]!.trim(), right: sides[1]!.trim() } : null
}

const read = (latex: string): Maths | null => readMaths(latex, false)
function same(a: string, b: string): boolean {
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
function factorOf(from: Equation, to: Equation): [number, number] | null {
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

const inMaths = (said: string) => `$${said}$`

/** Why `to` follows from `from`, the line before it, or null when no one move does it. */
function moveBetween(from: Equation, to: Equation): string | null {
  if (same(from.left, to.left) && same(from.right, to.right)) {
    if (from.left.replace(/\s/g, '') === to.left.replace(/\s/g, '') && from.right.replace(/\s/g, '') === to.right.replace(/\s/g, '')) return null
    // A number or a letter in front of a bracket is multiplied in; a bare bracket only goes.
    const brackets = (side: string) => /[\w)}]\s*\(/.test(side)
    const changed = from.left.replace(/\s/g, '') !== to.left.replace(/\s/g, '') ? [from.left, to.left] : [from.right, to.right]
    const sum = /\d+\s*\(\s*-?\d+\s*\)/.exec(changed[0]!)?.[0]
    if (sum && !changed[1]!.includes(sum)) return `work out ${inMaths(sum)}`
    return brackets(changed[0]!) && !brackets(changed[1]!) ? 'multiply out the brackets' : 'collect like terms'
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
function putIn(from: Equation, to: Equation, known: readonly Equation[]): string | null {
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
function joined(known: readonly Equation[], to: Equation): string | null {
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
    if (move) reasons.set(n, move)
  })
  if (reasons.size < 2 || reasons.size * 2 < tried) return body
  return lines.map((line, n) => (reasons.has(n) ? `${line.trimEnd()} (${reasons.get(n)})` : line)).join('\n')
}

/** A text page of maths with the reasons beside its worked lines. Any other page is as it was. */
export function reasonsBeside(page: PageDoc): PageDoc {
  const body = (page.input as { body?: unknown } | undefined)?.body
  if (page.kind !== 'text' || typeof body !== 'string' || !body.includes('$')) return page
  const said = withReasons(body)
  return said === body ? page : { ...page, input: { ...(page.input as object), body: said } } as PageDoc
}
