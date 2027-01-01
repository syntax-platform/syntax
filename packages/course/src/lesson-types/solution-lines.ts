// What a line of a written solution says, and whether it can be true.
//
// The true values of the letters are known. A line is wrong only when no true value fits it, however kindly it is read: a
// rounded number may stand for all that rounds to it, ± is either sign, and 3 = x is x = 3. A line with a letter that nobody
// named, or one that cannot be read, is never called wrong: nothing is said about it.
import { decimalOf, lettersOf, readEntry, valueAt, type Node, type Value } from '../parts/keypad/judge.js'
import { asRatio, equal } from '../parts/keypad/exact.js'
import { isBox, readTyped, type Item, type Row } from '../parts/keypad/entry.js'

export type Told = 'true' | 'wrong' | 'unknown'
/** One set of true values: a letter, and what it is worked out by. */
export type Truth = Readonly<Record<string, Node>>

const SIGNS = ['=', '≠', '<', '>', '≤', '≥', '≈']
const isSign = (item: Item | undefined): item is string => typeof item === 'string' && SIGNS.includes(item)

/** Maths with ± in it: read with a plus there, and the plus then put back as what it was. */
function readEither(text: string): Row {
  const either = [...text].filter(c => c === '+' || c === '±').map(c => c === '±')
  let at = 0
  const back = (row: Row): Row => row.map(item => (item === '+' ? (either[at++] ? '±' : '+') : isBox(item) ? { ...item, rows: item.rows.map(back) } : item))
  return back(readTyped(text.replaceAll('±', '+')))
}
/** A line as an author writes it: "3x + 2(2x - 1) = 12", "x = 3, y = 1", "(3, 1)". Throws where it cannot be read. */
export const readLine = (text: string): Row => {
  const pair = /^\s*\(([^(),]+),([^(),]+)\)\s*$/.exec(text)
  if (pair) return ['(', ...readEither(pair[1]!), ',', ...readEither(pair[2]!), ')']
  return text.replaceAll('<=', '≤').replaceAll('>=', '≥').replaceAll('!=', '≠').split(/([=≠<>≤≥≈,∴])/)
    .flatMap((part): Row => (/^[=≠<>≤≥≈,∴]$/.test(part) ? [part] : readEither(part)))
}

/** Cut where `at` says, outside every bracket. */
function cut(row: Row, at: (item: Item, i: number) => boolean): Row[] {
  const parts: Row[] = [[]]
  let deep = 0
  row.forEach((item, i) => {
    if (item === '(') deep++
    if (item === ')') deep--
    if (deep === 0 && at(item, i)) parts.push([])
    else parts.at(-1)!.push(item)
  })
  return parts
}

const isDigit = (item: Item | undefined) => typeof item === 'string' && /^\d$/.test(item)
/** 1,200 is one number, and "x = 1, y = 200" is two things. */
const inNumber = (row: Row, i: number) => isDigit(row[i - 1]) && [1, 2, 3].every(n => isDigit(row[i + n])) && !isDigit(row[i + 4])

/** Words between two things that are said. */
const WORDS = ['or', 'and']
/** Every way a line can be read, each as the things it says. A space may stand between two of them, or mean nothing. */
function readings(row: Row): Row[][] {
  const bare = row.filter(item => item !== '∴' && item !== '°')
  const joined = bare.filter((item, i) => !(item === ',' && inNumber(bare, i)))
  return [bare, ...(joined.length < bare.length ? [joined] : [])].flatMap(one => {
    const whole = cut(one.filter(item => item !== ' '), item => item === ',')
    if (!one.includes(' ')) return [whole]
    const parts = cut(one, item => item === ',' || item === ' '), said = parts.filter(part => !WORDS.includes(part.join('')))
    return said.length < parts.length ? [said] : [whole, said]
  }).map(parts => parts.filter(part => part.length))
}

interface Claim { sides: Node[]; signs: string[] }
/** ± is one plus or one minus, the same all along the line. */
const eitherSign = (row: Row): Row[] => {
  const as = (items: Row, sign: string): Row => items.map(item => (item === '±' ? sign : isBox(item) ? { ...item, rows: item.rows.map(inner => as(inner, sign)) } : item))
  return JSON.stringify(row).includes('±') ? [as(row, '+'), as(row, '-')] : [row]
}
/** What a part says of its sides, or null where it says nothing that can be read. `before` is what "= 7x - 2" goes on from. */
function claimOf(row: Row, before: Node | null): Claim | null {
  const signs = row.filter(isSign)
  if (!signs.length) return null
  const sides = cut(row, isSign).map((side, i) => (!side.length && i === 0 ? before : readEntry(side).node))
  return sides.length === signs.length + 1 && sides.every(side => side !== null) ? { sides, signs } : null
}
/** The last thing worked out on a line, for the next one to go on from. */
function lastOf(row: Row): Node | null {
  const said = cut(row.filter(item => item !== ' ' && item !== '∴' && item !== '°'), item => item === ',')
  return said.length === 1 ? readEntry(cut(said[0]!, isSign).at(-1)!).node : null
}

/** The two sides of a line that is one equation, with the values of `truth` in place of its letters. */
export function sidesOf(row: Row, truth: Truth = {}): readonly [Node, Node] | null {
  const claim = claimOf(row.filter(item => item !== ' ' && item !== '∴' && item !== '°'), null)
  return claim && claim.sides.length === 2 && claim.signs[0] === '=' ? [withValues(claim.sides[0]!, truth), withValues(claim.sides[1]!, truth)] : null
}

const isTree = (value: unknown): value is Node => typeof value === 'object' && value !== null && 't' in value
/** The same maths, with something put in place of some of it. */
function put(node: Node, by: (node: Node) => Node | null): Node {
  const other = by(node)
  if (other) return other
  return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, isTree(value) ? put(value, by) : value])) as unknown as Node
}
const withValues = (node: Node, truth: Truth) => put(node, one => (one.t === 'letter' && truth[one.name] ? { t: 'group', a: truth[one.name]! } : null))
/** Every number that may have been rounded: it has a point, or it stands alone where the true value is no short number. */
function rounded(sides: readonly Node[], inexact: boolean): number {
  let found = 0
  const look = (node: Node, alone: boolean) => put(node, one => {
    if (one.t === 'num' && (one.text.includes('.') || (alone && inexact))) found++
    return null
  })
  sides.forEach(side => look(side, side.t === 'num'))
  return found
}
/** The sides with each of those numbers moved by half its last place, up or down as `ways` says. */
function moved(sides: readonly Node[], inexact: boolean, ways: number): Node[] {
  let at = 0
  return sides.map(side => put(side, one => {
    if (one.t !== 'num' || !(one.text.includes('.') || (side.t === 'num' && inexact))) return null
    const places = one.text.split('.')[1]?.length ?? 0
    const by = ((ways >> at++) & 1 ? 1n : -1n), over = 2n * 10n ** BigInt(places)
    return { ...one, value: { n: one.value.n * over + by * one.value.d, d: one.value.d * over } }
  }))
}

/** Nearer than this part of the largest term and the two may be one number, rounded on the way. */
const NEAR = 0.02
const largestTerm = (node: Node): number => (node.t === 'add' || node.t === 'sub' ? Math.max(largestTerm(node.a), largestTerm(node.b))
  : node.t === 'neg' || node.t === 'plus' || node.t === 'group' ? largestTerm(node.a) : Math.abs(decimalOf(valueAt(node, {}))) || 0)
const MOST_ROUNDED = 6

/** A value no short decimal says, such as 1/3, so that whoever writes it as a decimal has rounded it. */
function isLong(value: Value): boolean {
  const ratio = value.is === 'exact' ? asRatio(value.v) : null
  return !ratio || 1000n % ratio.d !== 0n
}

function holds(claim: Claim, truth: Truth): Told {
  const sides = claim.sides.map(side => withValues(side, truth))
  const values = sides.map(side => valueAt(side, {}))
  if (values.some(value => value.is === 'none')) return 'unknown'
  const inexact = Object.values(truth).some(node => valueAt(node, {}).is !== 'exact') || values.some(value => value.is !== 'exact')
  const loose = rounded(sides, inexact), long = Object.values(truth).some(node => isLong(valueAt(node, {})))
  const told = claim.signs.map((sign, i): Told => relation(sign, values[i]!, values[i + 1]!, () => {
    if (!loose && !inexact && !long) return false
    const [x, y] = [decimalOf(values[i]!), decimalOf(values[i + 1]!)]
    if (Math.abs(x - y) <= NEAR * Math.max(largestTerm(sides[i]!), largestTerm(sides[i + 1]!))) return true
    if (!loose) return false
    if (loose > MOST_ROUNDED) return true
    const apart = Array.from({ length: 2 ** loose }, (_, ways) => moved(sides, inexact, ways)).map(all => decimalOf(valueAt(all[i]!, {})) - decimalOf(valueAt(all[i + 1]!, {})))
    return apart.some(Number.isNaN) || (Math.min(...apart) <= 0 && Math.max(...apart) >= 0)
  }))
  return told.includes('wrong') ? 'wrong' : told.includes('unknown') ? 'unknown' : 'true'
}
function relation(sign: string, a: Value, b: Value, mayBeSame: () => boolean): Told {
  const exact = a.is === 'exact' && b.is === 'exact'
  const [x, y] = [decimalOf(a), decimalOf(b)]
  const same = exact ? equal(a.v, b.v) : Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x), Math.abs(y))
  const close = same || mayBeSame()
  if (sign === '=' || sign === '≈') return same ? 'true' : close ? 'unknown' : 'wrong'
  if (sign === '≠') return same && exact ? 'wrong' : close ? 'unknown' : 'true'
  if (same ? sign === '≤' || sign === '≥' : (x < y) === (sign === '<' || sign === '≤')) return 'true'
  return close && !(same && exact) ? 'unknown' : 'wrong'
}

const known = (claim: Claim, truths: readonly Truth[]) => claim.sides.every(side => lettersOf(side).every(letter => truths.every(truth => letter in truth)))

function toldOfPart(part: Row, before: Node | null, truths: readonly Truth[]): Told {
  const claims = eitherSign(part).map(one => claimOf(one, before))
  if (claims.some(claim => !claim || !known(claim, truths))) return 'unknown'
  const all = claims.flatMap(claim => truths.map(truth => holds(claim!, truth)))
  return all.includes('true') ? 'true' : all.includes('unknown') ? 'unknown' : 'wrong'
}

/** Whether each line can be true. */
export function toldOfLines(lines: readonly Row[], truths: readonly Truth[]): Told[] {
  return lines.map((row, i) => {
    const before = i ? lastOf(lines[i - 1]!) : null
    const all = readings(row).map(parts => {
      const told = parts.map(part => toldOfPart(part, before, truths))
      return told.includes('wrong') ? 'wrong' : told.length && told.every(one => one === 'true') ? 'true' : 'unknown'
    })
    return all.includes('true') ? 'true' : all.length && all.every(one => one === 'wrong') ? 'wrong' : 'unknown'
  })
}

/** What was given for a letter: how it was got, and the number it was left as. */
export interface Given { by: Node; as: Node }

/** A number that nothing is left to do to: 4, -1.5, 2/3. */
export function isPlain(node: Node): boolean {
  if (node.t === 'neg' || node.t === 'group') return isPlain(node.a)
  if (node.t === 'num') return true
  if (node.t !== 'div' || node.how !== 'box' || node.a.t !== 'num' || node.b.t !== 'num') return false
  const whole = (text: string) => !text.includes('.')
  if (!whole(node.a.text) || !whole(node.b.text)) return false
  let [a, b] = [node.a.value.n, node.b.value.n]
  while (b) [a, b] = [b, a % b]
  return a === 1n && node.b.value.n > 1n
}
/** A root or π that no number says exactly may stay as it is. */
const isLeft = (node: Node): boolean => isPlain(node) || (lettersOf(node).length === 0 && !/"t":"(?:add|sub|fn)"/.test(told(node)) && /"t":"(?:root|pi)"/.test(told(node)))
const told = (node: Node) => JSON.stringify(node, (_, value) => (typeof value === 'bigint' ? String(value) : value))

/** Everything the lines give as the value of one of `letters`, in turn: "x = 28/7 = 4", "4 = x", and "(4, 1)" for two. */
export function givenIn(lines: readonly Row[], letters: readonly string[]): { letter: string; line: number; given: Given }[] {
  return lines.flatMap((row, line) => readings(row).flatMap(parts => parts.flatMap(part => {
    const pair = part[0] === '(' && part.at(-1) === ')' ? cut(part.slice(1, -1), item => item === ',') : []
    if (letters.length === 2 && pair.length === 2) {
      const both = pair.map(one => readEntry(one).node)
      return both.every(one => one && isLeft(one)) ? both.map((one, i) => ({ letter: letters[i]!, line, given: { by: one!, as: one! } })) : []
    }
    return eitherSign(part).flatMap(one => {
      const claim = claimOf(one, null)
      if (!claim || claim.signs.some(sign => sign !== '=' && sign !== '≈')) return []
      const at = claim.sides.findIndex(side => side.t === 'letter' && letters.includes(side.name))
      if (at !== 0 && at !== claim.sides.length - 1) return []
      const rest = at ? claim.sides.slice(0, -1).reverse() : claim.sides.slice(1)
      const numbers = rest.filter(side => !lettersOf(side).length)
      if (!numbers.length || !isLeft(numbers.at(-1)!)) return []
      return [{ letter: (claim.sides[at] as { name: string }).name, line, given: { by: numbers[0]!, as: numbers.at(-1)! } }]
    })
  })).filter((one, i, all) => all.findIndex(other => other.letter === one.letter && told(other.given.as) === told(one.given.as)) === i))
}

/** Whether a number is the true one, or the true one rounded no more than `places` allows. */
export function isValue(said: Node, true_: Node, places: number | null): boolean {
  const [a, b] = [valueAt(said, {}), valueAt(true_, {})]
  if (a.is === 'none' || b.is === 'none') return false
  if (a.is === 'exact' && b.is === 'exact' && equal(a.v, b.v)) return true
  const apart = Math.abs(decimalOf(a) - decimalOf(b))
  return apart <= 1e-9 * Math.max(1, Math.abs(decimalOf(b))) || (places !== null && apart <= 0.5 * 10 ** -places + 1e-9)
}
