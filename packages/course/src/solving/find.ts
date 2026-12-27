// Works a plan out, exactly: each line finds a point, a number or a line from what is known before it. What cannot be
// found is said to the author in words, with the line it is on.
import { asRatio, exactOf, ratio, ratioOfDecimal, sqrt, type Ratio } from '../parts/keypad/exact.js'
import { readEntry, valueAt, type Value } from '../parts/keypad/judge.js'
import { readTyped, type Row } from '../parts/keypad/entry.js'
import { parseFormula, type Formula } from '../lesson-types/formula.js'
import { factOf } from './facts.js'
import { findsOf, FINDS, NAME, POINT, type Finds, type ProblemInput, type Step } from './given.js'

export interface Place { x: Ratio; y: Ratio }
/** y = mx + b, or where it stands upright, x = at. */
export type Line = { m: Ratio; b: Ratio } | { at: Ratio }
/** A slope that is not there belongs to an upright line. */
export type Found =
  | { is: 'point'; name: string; place: Place; /** Its formulas with their numbers put in, where it has them. */ sums?: [Row, Row] }
  | { is: 'number'; name: string; value: Value; row: Row; /** What it is written as, where its name does not say which of several it is: m_{AB}. */ called?: string; /** The formula with its numbers put in, where there was one. */ sum?: Row }
  | { is: 'upright'; name: string; called?: string }
  | { is: 'line'; name: string; line: Line }
  /** (x - a)^2 + (y - b)^2 = square. */
  | { is: 'circle'; name: string; centre: Place; square: Ratio }
  /** What can be picked, and whether it is so. */
  | { is: 'picks'; name: string; picks: { say: string; true: boolean; why: string; reasons?: string[]; reply?: string }[] }

/** `second` is there where one line of the plan finds two of a sort, and `more` where it finds three or four. */
export interface Solved { finds: Finds; step: Step; found: Found; second?: Found; more?: Found[] }
export interface Known { points: Record<string, Place>; numbers: Record<string, Found & { is: 'number' | 'upright' }>; lines: Record<string, Line>; /** The given lines as they were written. */ said: Record<string, string> }

/** Something the author has to change. */
export class Unsolved extends Error {
  constructor(message: string, readonly fix: string, readonly path: (string | number)[] = []) { super(message) }
}

export const num = (n: number): Ratio => {
  const text = Math.abs(n).toFixed(6).replace(/\.?0+$/, '')
  const r = ratioOfDecimal(text)
  return n < 0 ? minus(r) : r
}
export const minus = (a: Ratio): Ratio => ratio(-a.n, a.d)
export const plus = (a: Ratio, b: Ratio): Ratio => ratio(a.n * b.d + b.n * a.d, a.d * b.d)
export const less = (a: Ratio, b: Ratio): Ratio => plus(a, minus(b))
export const times = (a: Ratio, b: Ratio): Ratio => ratio(a.n * b.n, a.d * b.d)
export const over = (a: Ratio, b: Ratio): Ratio => ratio(a.n * b.d, a.d * b.n)
export const same = (a: Ratio, b: Ratio): boolean => a.n === b.n && a.d === b.d
export const nought = (a: Ratio): boolean => a.n === 0n
export const asNumber = (a: Ratio): number => Number(a.n) / Number(a.d)
export const HALF = ratio(1n, 2n)
export const ratioIn = (value: Value): Ratio | null => (value.is === 'exact' ? asRatio(value.v) : null)
/** All that a line of the plan found. */
export const foundIn = ({ found, second, more = [] }: Solved): Found[] => (second ? [found, second, ...more] : [found])
export const slopeOf = (found: Found): Ratio | null => (found.is === 'number' ? ratioIn(found.value) : null)

/** The slope of what has this name, a slope or a line: null in it where that stands upright. */
export function steepness(known: Known, name: string): { m: Ratio | null } | null {
  const line = known.lines[name], found = known.numbers[name]
  if (line) return { m: 'at' in line ? null : line.m }
  return !found || (found.is === 'number' && !ratioIn(found.value)) ? null : { m: slopeOf(found) }
}

/** The digits of a number as they are typed, a fraction as a fraction. */
export function rowOf(r: Ratio): Row {
  const n = r.n < 0n ? -r.n : r.n
  const digits = (value: bigint): Row => [...value.toString()]
  return [...(r.n < 0n ? ['-'] : []), ...(r.d === 1n ? digits(n) : [{ box: 'fraction' as const, rows: [digits(n), digits(r.d)] }])]
}
/** The right side of a line's equation, as it is typed. */
export function lineRow(line: Line): Row {
  if ('at' in line) return rowOf(line.at)
  const { m, b } = line
  if (nought(m)) return rowOf(b)
  const steep = same(m, ratio(1n)) ? [] : same(m, ratio(-1n)) ? ['-'] : rowOf(m)
  return [...steep, 'x', ...(nought(b) ? [] : b.n > 0n ? ['+', ...rowOf(b)] : rowOf(b))]
}

/** The formula with every name put in as a number, as it is typed. Null for a name that stands for no number. */
export function typed(node: Formula, valueOf: (name: string) => string | null): string {
  /** Brackets only where they are needed: round a sum in a product, and round a number less than zero that follows a sign. */
  const inner = (part: Formula, over: number, first = false): string => {
    const text = typed(part, valueOf), own = part.t === 'bin' ? { '+': 1, '-': 1, '*': 2, '/': 2, '^': 3 }[part.op] : part.t === 'neg' ? 1 : 4
    return own < over || (!first && text.startsWith('-')) || (over > 2 && /[-/]/.test(text)) ? `(${text})` : text
  }
  switch (node.t) {
    case 'num': return String(node.v)
    case 'name': {
      const said = node.name === 'pi' ? 'pi' : valueOf(node.name)
      if (said === null) throw new Unsolved(`"${node.name}" is not known here.`, 'Use only the points and the numbers that are given or were found by an earlier line: "A.x", "m".')
      return said
    }
    case 'neg': return `-${inner(node.a, 2)}`
    case 'bin': {
      if (node.op === '/') return `(${typed(node.a, valueOf)})/(${typed(node.b, valueOf)})`
      const own = { '+': 1, '-': 1, '*': 2, '^': 3 }[node.op]
      return `${inner(node.a, own, true)}${node.op}${node.op === '^' ? `(${typed(node.b, valueOf)})` : inner(node.b, node.op === '-' ? 2 : own)}`
    }
    case 'call': return `${node.fn}(${node.args.map(arg => typed(arg, valueOf)).join(',')})`
    default: throw new Unsolved('A value is worked out with + - * / ^ and sqrt( ).', 'Write a formula, not a test.')
  }
}
const written = (r: Ratio) => (r.d === 1n ? r.n.toString() : `(${r.n})/(${r.d})`)

interface Sides { x: Ratio; y: Ratio; c: Ratio }
const flat = (c: Ratio): Sides => ({ x: ratio(0n), y: ratio(0n), c })
const both = (a: Sides, b: Sides, how: (a: Ratio, b: Ratio) => Ratio): Sides => ({ x: how(a.x, b.x), y: how(a.y, b.y), c: how(a.c, b.c) })
/** One side of the equation of a line: so many x, so many y and a number. */
function sideOf(node: Formula): Sides {
  const bent = () => new Unsolved('That is not the equation of a line.', 'Write it like "y = 2x - 10", "3x + y = -2" or "x = 4".')
  const plain = (side: Sides) => nought(side.x) && nought(side.y)
  switch (node.t) {
    case 'num': return flat(num(node.v))
    case 'name':
      if (node.name === 'x') return { ...flat(ratio(0n)), x: ratio(1n) }
      if (node.name === 'y') return { ...flat(ratio(0n)), y: ratio(1n) }
      throw bent()
    case 'neg': return both(sideOf(node.a), flat(ratio(0n)), a => minus(a))
    case 'bin': {
      const [a, b] = [sideOf(node.a), sideOf(node.b)]
      if (node.op === '+') return both(a, b, plus)
      if (node.op === '-') return both(a, b, less)
      if (node.op === '*' && plain(a)) return both(b, b, r => times(r, a.c))
      if (node.op === '*' && plain(b)) return both(a, a, r => times(r, b.c))
      if (node.op === '/' && plain(b) && !nought(b.c)) return both(a, a, r => over(r, b.c))
      throw bent()
    }
    default: throw bent()
  }
}

export function readLine(text: string): Line {
  const [left, right, more] = text.split('=')
  if (!left?.trim() || !right?.trim() || more !== undefined) throw new Unsolved(`"${text}" is not the equation of a line.`, 'Write it like "y = 2x - 10".')
  let sides: Sides
  try {
    sides = both(sideOf(parseFormula(left)), sideOf(parseFormula(right)), less)
  } catch (error) {
    if (error instanceof Unsolved) throw error
    throw new Unsolved(`"${text}" does not read as an equation. ${(error as Error).message}`, 'Write it like "y = 2x - 10".')
  }
  if (nought(sides.y)) {
    if (nought(sides.x)) throw new Unsolved(`"${text}" has no x and no y in it.`, 'Write it like "y = 2x - 10".')
    return { at: over(minus(sides.c), sides.x) }
  }
  return { m: over(minus(sides.x), sides.y), b: over(minus(sides.c), sides.y) }
}

export const isSameLine = (a: Line, b: Line): boolean => ('at' in a ? 'at' in b && same(a.at, b.at) : 'm' in b && same(a.m, b.m) && same(a.b, b.b))
export const heightAt = (line: Line, x: Ratio): Ratio | null => ('at' in line ? null : plus(times(line.m, x), line.b))
export const isOn = (line: Line, { x, y }: Place): boolean => ('at' in line ? same(line.at, x) : same(heightAt(line, x)!, y))

export function meeting(a: Line, b: Line): Place | null {
  if ('at' in a) return 'at' in b ? null : { x: a.at, y: heightAt(b, a.at)! }
  if ('at' in b) return { x: b.at, y: heightAt(a, b.at)! }
  if (same(a.m, b.m)) return null
  const x = over(less(b.b, a.b), less(a.m, b.m))
  return { x, y: heightAt(a, x)! }
}

const FIRST: Partial<Record<Finds, string>> = { slope: 'm', perpendicular: 'mp', length: 'd', line: 'l', isolate: 'l', value: 'n', circle: 'c', choose: 'z' }
const isPoint = (finds: Finds) => finds === 'midpoint' || finds === 'meet' || finds === 'point'

export function givenOf(input: Pick<ProblemInput, 'points' | 'lines'>): Known {
  const known: Known = { points: {}, numbers: {}, lines: {}, said: { ...input.lines } }
  for (const [name, [x, y]] of Object.entries(input.points)) known.points[name] = { x: num(x), y: num(y) }
  for (const [name, text] of Object.entries(input.lines ?? {})) {
    try {
      known.lines[name] = readLine(text)
    } catch (error) {
      throw error instanceof Unsolved ? new Unsolved(error.message, error.fix, ['lines', name]) : error
    }
  }
  return known
}

const listed = (names: string[]) => names.join(', ') || 'none'

/** The two points that a slope or a length is about: the first pair, or a later one. */
export const pairOf = (step: Step, at = 0): string | undefined => {
  const pairs = step.slope ?? step.length
  return typeof pairs === 'string' ? (at ? undefined : pairs) : pairs?.[at]
}

/** What one line of the plan finds. */
function findOne(step: Step, finds: Finds, name: string, known: Known, at: number, slopes: readonly string[]): Found {
  const place = (letter: string, field: string) => {
    const found = known.points[letter]
    if (!found) throw new Unsolved(`There is no point ${letter} yet.`, `Use a point that is given or was found by an earlier line: ${listed(Object.keys(known.points))}.`, [field])
    return found
  }
  const line = (which: string, field = 'meet') => {
    const found = known.lines[which]
    if (!found) throw new Unsolved(`There is no line ${which} yet.`, `Use a line that is given or was found by an earlier line: ${listed(Object.keys(known.lines))}.`, [field])
    return found
  }
  const slope = (which: string, field: string) => {
    const found = steepness(known, which)
    if (!found) throw new Unsolved(`There is no slope ${which} yet.`, `Use a slope or a line that is given or was found by an earlier line: ${listed([...Object.keys(known.numbers), ...Object.keys(known.lines)])}.`, [field])
    return found.m
  }
  const ends = (pair: string, field: string) => {
    const [a, b] = [place(pair[0]!, field), place(pair[1]!, field)]
    if (same(a.x, b.x) && same(a.y, b.y)) throw new Unsolved(`${pair[0]} and ${pair[1]} are the same place.`, 'Name two different points.', [field])
    return [a, b] as const
  }
  const number = (value: Value, row: Row): Found => ({ is: 'number', name, value, row })
  const exactly = (r: Ratio) => number({ is: 'exact', v: exactOf(r) }, rowOf(r))
  switch (finds) {
    case 'midpoint': {
      const [a, b] = ends(step.midpoint!, 'midpoint')
      return { is: 'point', name, place: { x: times(plus(a.x, b.x), HALF), y: times(plus(a.y, b.y), HALF) } }
    }
    case 'slope': {
      const [a, b] = ends(pairOf(step, at)!, 'slope')
      const run = less(b.x, a.x)
      return nought(run) ? { is: 'upright', name } : exactly(over(less(b.y, a.y), run))
    }
    case 'perpendicular': {
      const m = slope(step.perpendicular!, 'perpendicular')
      if (m === null) return exactly(ratio(0n))
      return nought(m) ? { is: 'upright', name } : exactly(over(ratio(-1n), m))
    }
    case 'line': {
      const { through, slope: which } = step.line!
      const p = place(through, 'line')
      const m = slope(which, 'line')
      return { is: 'line', name, line: m === null ? { at: p.x } : { m, b: less(p.y, times(m, p.x)) } }
    }
    case 'meet': {
      const [a, b] = step.meet!.map(which => line(which)) as [Line, Line]
      const found = meeting(a, b)
      if (!found) throw new Unsolved(isSameLine(a, b) ? 'These two are the same line, so they meet everywhere.' : 'These two lines never meet: they have the same slope.', 'Name two lines that cross, or ask how many solutions there are with "choose" and the facts "l meets n", "l parallel n" and "l same n".', ['meet'])
      return { is: 'point', name, place: found }
    }
    case 'length': {
      const [a, b] = ends(pairOf(step, at)!, 'length')
      const [across, up] = [less(b.x, a.x), less(b.y, a.y)]
      const squared = plus(times(across, across), times(up, up))
      const root = sqrt(exactOf(squared))!
      const whole = asRatio(root)
      return number({ is: 'exact', v: root }, whole ? rowOf(whole) : [{ box: 'root', rows: [rowOf(squared)] }])
    }
    case 'isolate': return { is: 'line', name, line: line(step.isolate!, 'isolate') }
    case 'choose': {
      const picks = step.choose!.map(({ say, if: fact, reply }, i) => {
        try {
          return { say, reply, ...factOf(fact, known.points, known.lines, slopes) }
        } catch (error) {
          throw error instanceof Unsolved ? new Unsolved(error.message, error.fix, ['choose', i, 'if']) : error
        }
      })
      if (!picks.some(pick => pick.true)) throw new Unsolved(`None of these is true. ${picks.map(pick => pick.why).join(' ')}`, 'Offer at least one that is true, or change what is given.', ['choose'])
      if (picks.every(pick => pick.true)) throw new Unsolved('All of these are true, so there is nothing to decide.', 'Offer one that is not true.', ['choose'])
      return { is: 'picks', name, picks }
    }
    case 'value': {
      const { row, value } = worthOf(step.value!, known, ['value']), whole = ratioIn(value)
      return { ...number(value, whole ? rowOf(whole) : row), sum: row } as Found
    }
    case 'point': {
      const [x, y] = step.point!.map((formula, i) => {
        const { row, value } = worthOf(formula, known, ['point', i]), exact = ratioIn(value)
        if (!exact) throw new Unsolved('This does not come out as a whole number or a fraction, so it cannot be a place.', 'Use + - * / with the numbers of the points.', ['point', i])
        return { row, exact }
      }) as [{ row: Row; exact: Ratio }, { row: Row; exact: Ratio }]
      return { is: 'point', name, place: { x: x.exact, y: y.exact }, sums: [x.row, y.row] }
    }
    case 'circle': {
      const [centre, on] = ends(`${step.circle!.centre}${step.circle!.through}`, 'circle'), [across, up] = [less(on.x, centre.x), less(on.y, centre.y)]
      return { is: 'circle', name, centre, square: plus(times(across, across), times(up, up)) }
    }
  }
}

/** A formula of the author with its numbers put in, and what it comes to. */
function worthOf(formula: string, known: Known, path: (string | number)[]): { row: Row; value: Value } {
  let row: Row
  try {
    row = readTyped(typed(parseFormula(formula), part => {
      const [letter, axis] = part.split('.') as [string, string | undefined]
      if (axis) return known.points[letter] ? written(known.points[letter][axis as 'x' | 'y']) : null
      const found = known.numbers[part], r = found && slopeOf(found)
      return r ? written(r) : null
    }))
  } catch (error) {
    throw error instanceof Unsolved ? new Unsolved(error.message, error.fix, path) : new Unsolved(`"${formula}" does not read as a formula. ${(error as Error).message}`, 'Write it like "(A.x + B.x) / 2".', path)
  }
  const { node } = readEntry(row), value: Value = node ? valueAt(node, {}) : { is: 'none' }
  if (value.is === 'none') throw new Unsolved('This formula has no value: it divides by zero, or takes the root of a negative number.', 'Change the formula or the points.', path)
  return { row, value }
}

/** Every line of the plan with what it finds, and all that is known at the end. */
export function solvePlan(input: ProblemInput): { solved: Solved[]; given: Known; known: Known } {
  const given = givenOf(input)
  const known: Known = { points: { ...given.points }, numbers: {}, lines: { ...given.lines }, said: given.said }
  const solved = input.plan.map((step, i): Solved => {
    try {
      const said = FINDS.filter(name => step[name] !== undefined)
      if (said.length !== 1) throw new Unsolved(said.length ? `This line finds ${said.length} things: ${said.join(', ')}.` : 'This line does not say what it finds.', `Give it exactly one of: ${FINDS.join(', ')}.`)
      const finds = findsOf(step)
      const point = isPoint(finds), several = Array.isArray(step.slope ?? step.length)
      if (Array.isArray(step.as) !== several && step.as !== undefined) throw new Unsolved(several ? 'This line finds two things or more.' : 'This line finds one thing.', several ? 'Give a name for each in "as", such as ["m1", "m2"].' : 'Give one name in "as".', ['as'])
      const pairs = step.slope ?? step.length, count = Array.isArray(pairs) ? pairs : []
      if (Array.isArray(step.as) && step.as.length !== count.length) throw new Unsolved(`This line finds ${count.length} things and has ${step.as.length} names.`, 'Give one name for each in "as", or leave it out.', ['as'])
      const names = Array.isArray(step.as) ? step.as : several ? count.map((_, i) => `${FIRST[finds]}${i + 1}`) : [step.as ?? (finds === 'isolate' ? step.isolate : FIRST[finds])]
      if (step.to !== undefined && finds !== 'length' && finds !== 'value') throw new Unsolved('Only a length or a value is rounded.', 'Take "to" away. A slope, a point or an equation stays exact.', ['to'])
      const [found, second, ...more] = names.map((name, at) => {
        if (!name) throw new Unsolved('The point it finds has no letter.', 'Add "as", a capital letter such as "M".', ['as'])
        if (!(point ? POINT : NAME).test(name)) throw new Unsolved(`"${name}" cannot be the name of ${point ? 'a point' : 'a number or a line'}.`, point ? 'Use one capital letter, such as "M".' : 'Use a small letter, such as "m" or "m2".', ['as'])
        const taken = name in known.points || name in known.numbers || (name in known.lines && !(finds === 'isolate' && step.isolate === name)) || name === 'x' || name === 'y'
        if (taken && finds !== 'choose') throw new Unsolved(`"${name}" is already the name of something else.`, 'Give this one another name in "as".', ['as'])
        const one = findOne(step, finds, name, known, at, input.plan.slice(0, i).flatMap(before => before.slope ?? []))
        const made: Found = several && (one.is === 'number' || one.is === 'upright') ? { ...one, called: finds === 'length' ? count[at]! : `m_{${count[at]!}}` } : one
        if (made.is === 'point') known.points[name] = made.place
        else if (made.is === 'line') known.lines[name] = made.line
        else if (made.is === 'number' || made.is === 'upright') known.numbers[name] = made
        return made
      })
      return { finds, step, found: found!, ...(second ? { second } : {}), ...(more.length ? { more } : {}) }
    } catch (error) {
      throw error instanceof Unsolved ? new Unsolved(error.message, error.fix, ['plan', i, ...error.path]) : error
    }
  })
  return { solved, given, known }
}
