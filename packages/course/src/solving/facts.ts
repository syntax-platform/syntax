// What can be true of a figure, written as somebody would say it: "AB parallel CD", "M halfway AC and AC perpendicular BD".
// Syntax decides it from the points, exactly, and says why. An author never says which answer is right.
import { asRatio, exactOf, ratio, sqrt, type Ratio } from '../parts/keypad/exact.js'
import { less, nought, over, plus, same, times, HALF, Unsolved, type Place } from './find.js'
import { onGrid, placeInWords } from './write.js'

type Points = Readonly<Record<string, Place>>
export interface Fact { true: boolean; /** Why it is so, or why it is not, as rich text. */ why: string }

const HOW = 'Join facts with "and": "AB parallel CD", "AB perpendicular BC", "AB equals CD", "M halfway AC", "P on AB", "AB : DE = BC : EF", each with "not" before it if you like.'
const maths = (text: string) => `$${text}$`

function slopeIn(points: Points, [a, b]: string): Ratio | null {
  const [p, q] = [points[a!]!, points[b!]!]
  const run = less(q.x, p.x)
  return nought(run) ? null : over(less(q.y, p.y), run)
}
const squared = (points: Points, [a, b]: string): Ratio => {
  const [p, q] = [points[a!]!, points[b!]!]
  const [x, y] = [less(q.x, p.x), less(q.y, p.y)]
  return plus(times(x, x), times(y, y))
}
const steep = (m: Ratio | null) => (m === null ? 'undefined' : maths(m.d === 1n ? onGrid(m) : `${m.n < 0n ? '-' : ''}\\frac{${m.n < 0n ? -m.n : m.n}}{${m.d}}`))
const long = (square: Ratio) => {
  const root = asRatio(sqrt(exactOf(square))!)
  return maths(root ? onGrid(root) : `\\sqrt{${onGrid(square)}}`)
}

/** The rules, each with the letters it speaks of. */
const RULES: { reads: RegExp; is(points: Points, ...parts: string[]): Fact }[] = [
  { reads: /^([A-Z]{2}) (?:is )?parallel (?:to )?([A-Z]{2})$/i, is(points, a, b) {
    const [m, n] = [slopeIn(points, a!), slopeIn(points, b!)]
    const yes = m === null || n === null ? m === n : same(m, n)
    return { true: yes, why: yes ? `${a} and ${b} are parallel: both slopes are ${steep(m)}.` : `${a} and ${b} are not parallel: their slopes are ${steep(m)} and ${steep(n)}.` }
  } },
  { reads: /^([A-Z]{2}) (?:is )?perpendicular (?:to )?([A-Z]{2})$/i, is(points, a, b) {
    const [m, n] = [slopeIn(points, a!), slopeIn(points, b!)]
    const yes = m === null ? n !== null && nought(n) : n === null ? nought(m) : same(times(m, n), ratio(-1n))
    const slopes = `the slopes are ${steep(m)} and ${steep(n)}`
    return { true: yes, why: yes ? `${a} and ${b} meet at 90°: ${slopes}.` : `${a} and ${b} do not meet at 90°: ${slopes}.` }
  } },
  { reads: /^([A-Z]{2}) (?:equals|=) ([A-Z]{2})$/i, is(points, a, b) {
    const [p, q] = [squared(points, a!), squared(points, b!)], yes = same(p, q)
    return { true: yes, why: yes ? `${a} and ${b} are the same length: ${long(p)}.` : `${a} and ${b} are not the same length: ${long(p)} and ${long(q)}.` }
  } },
  { reads: /^([A-Z]) (?:is )?halfway ([A-Z]{2})$/i, is(points, m, pair) {
    const [p, q] = [points[pair![0]!]!, points[pair![1]!]!], place = points[m!]!
    const half: Place = { x: times(plus(p.x, q.x), HALF), y: times(plus(p.y, q.y), HALF) }
    const yes = same(half.x, place.x) && same(half.y, place.y)
    return { true: yes, why: yes ? `${m} is the middle of ${pair}: ${placeInWords(half)}.` : `${m} is not the middle of ${pair}. The middle is ${placeInWords(half)}.` }
  } },
  { reads: /^([A-Z]) (?:is )?on ([A-Z]{2})$/i, is(points, p, pair) {
    const [a, b] = [`${pair![0]}${p}`, pair!], end = points[pair![0]!]!, place = points[p!]!
    const there = same(end.x, place.x) && same(end.y, place.y)
    const [m, n] = [there ? null : slopeIn(points, a), slopeIn(points, b)]
    const yes = there || (m === null || n === null ? m === n : same(m, n))
    return { true: yes, why: yes ? `${p} is on the line ${pair}.` : `${p} is not on the line ${pair}: the slopes are ${steep(m)} and ${steep(n)}.` }
  } },
  { reads: /^([A-Z]{2}) ?: ?([A-Z]{2}) ?= ?([A-Z]{2}) ?: ?([A-Z]{2})$/i, is(points, a, b, c, d) {
    const [p, q, r, s] = [a, b, c, d].map(pair => squared(points, pair!)) as [Ratio, Ratio, Ratio, Ratio]
    const yes = same(times(p, s), times(q, r))
    const said = (x: Ratio, y: Ratio) => long(over(x, y))
    return { true: yes, why: yes ? `${a} : ${b} and ${c} : ${d} are the same: ${said(p, q)}.` : `${a} : ${b} is ${said(p, q)}, but ${c} : ${d} is ${said(r, s)}.` }
  } },
]

function oneFact(text: string, points: Points): Fact {
  const not = /^not /i.test(text), rest = text.replace(/^not /i, '').trim()
  for (const { reads, is } of RULES) {
    const parts = reads.exec(rest)?.slice(1).map(part => part.toUpperCase())
    if (!parts) continue
    for (const letter of parts.join('')) if (!(letter in points)) throw new Unsolved(`There is no point ${letter} yet.`, `Use a point that is given or was found by an earlier line: ${Object.keys(points).join(', ')}.`)
    for (const pair of parts) if (pair.length === 2 && nought(squared(points, pair))) throw new Unsolved(`${pair[0]} and ${pair[1]} are the same place.`, 'Name two different points.')
    const fact = is(points, ...parts)
    return { ...fact, true: fact.true !== not }
  }
  throw new Unsolved(`"${text}" does not read as something that is true or not.`, HOW)
}

/** All of it, or the first part that is not so. */
export function factOf(text: string, points: Points): Fact {
  const parts = text.trim().split(/\s+and\s+/i).map(part => oneFact(part.trim().replace(/\s+/g, ' '), points))
  const no = parts.find(part => !part.true)
  return no ?? { true: true, why: parts.map(part => part.why).join(' ') }
}
