// What can be true of a figure, written as somebody would say it: "AB parallel CD", "M halfway AC and AC perpendicular BD".
// Syntax decides it from the points, exactly, and says why. An author never says which answer is right.
import { asRatio, exactOf, ratio, sqrt, type Ratio } from '../parts/keypad/exact.js'
import { asNumber, isSameLine, less, meeting, nought, over, plus, same, times, HALF, Unsolved, type Line, type Place } from './find.js'
import { lineLatex, lineName, onGrid, placeInWords } from './write.js'

type Points = Readonly<Record<string, Place>>
export interface Fact { true: boolean; /** Why it is so, or why it is not, as rich text. */ why: string; /** The same, a line for each, where several things make it so. */ reasons?: string[]; /** How it reads where the slopes of these two were found already. */ sloped?: { pairs: [string, string]; why: string } }

const HOW = 'Join facts with "and": "AB parallel CD", "AB perpendicular BC", "AB equals CD", "M halfway AC", "P on AB", "AB : DE = BC : EF", "angle ABC equals angle DEF", or of two lines "l meets n", "l parallel n", "l same n", each with "not" before it if you like.'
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
  { reads: /^angle ([A-Z]{3}) (?:equals|=) angle ([A-Z]{3})$/i, is(points, a, b) {
    const [p, q] = [turnIn(points, a!), turnIn(points, b!)], yes = same(p.share, q.share)
    return { true: yes, why: yes ? `Angle ${a} and angle ${b} are the same: ${p.degrees}.` : `Angle ${a} is ${p.degrees}, and angle ${b} is ${q.degrees}.` }
  } },
  { reads: /^([A-Z]{2}) (?:is )?parallel (?:to )?([A-Z]{2})$/i, is(points, a, b) {
    const [m, n] = [slopeIn(points, a!), slopeIn(points, b!)]
    const yes = m === null || n === null ? m === n : same(m, n)
    return { true: yes, sloped: { pairs: [a!, b!], why: `${a} and ${b} are parallel.` }, why: yes ? `${a} and ${b} are parallel: both slopes are ${steep(m)}.` : `${a} and ${b} are not parallel: their slopes are ${steep(m)} and ${steep(n)}.` }
  } },
  { reads: /^([A-Z]{2}) (?:is )?perpendicular (?:to )?([A-Z]{2})$/i, is(points, a, b) {
    const [m, n] = [slopeIn(points, a!), slopeIn(points, b!)]
    const yes = m === null ? n !== null && nought(n) : n === null ? nought(m) : same(times(m, n), ratio(-1n))
    const slopes = `the slopes are ${steep(m)} and ${steep(n)}`
    return { true: yes, sloped: { pairs: [a!, b!], why: `${a} and ${b} meet at 90°.` }, why: yes ? `${a} and ${b} meet at 90°: ${slopes}.` : `${a} and ${b} do not meet at 90°: ${slopes}.` }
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

/** Two lines by their names: they cross once, never, or are one line. */
const OF_LINES = /^([a-z][a-z0-9]{0,3}) (?:is )?(meets|parallel|same)(?: to| as)? ([a-z][a-z0-9]{0,3})$/
function ofLines([, a, how, b]: RegExpExecArray, lines: Readonly<Record<string, Line>>): Fact {
  const [l, n] = [a!, b!].map(name => {
    if (!lines[name]) throw new Unsolved(`There is no line ${name} yet.`, `Use a line that is given or was found by an earlier line: ${Object.keys(lines).join(', ') || 'none'}.`)
    return lines[name]
  }) as [Line, Line]
  const place = meeting(l, n), is = place ? 'meets' : isSameLine(l, n) ? 'same' : 'parallel'
  const said = (line: Line) => maths(`${lineName(line)} = ${lineLatex(line)}`)
  const why = place ? `They cross once, at ${placeInWords(place)}.` : is === 'same' ? `Both are ${said(l)}, so every point on one is on the other.`
    : 'm' in l && 'm' in n ? `Both slopes are ${steep(l.m)}, but one starts at ${maths(onGrid(l.b))} and the other at ${maths(onGrid(n.b))}. They never meet.` : 'Both stand upright, side by side. They never meet.'
  return { true: is === how, why }
}

/** The angle at the middle letter: how much of it lies along the other side, as a square with its sign, so that it is exact. */
function turnIn(points: Points, [a, b, c]: string): { share: Ratio; degrees: string } {
  const [p, q, r] = [points[a!]!, points[b!]!, points[c!]!], [ux, uy, vx, vy] = [less(p.x, q.x), less(p.y, q.y), less(r.x, q.x), less(r.y, q.y)]
  const along = plus(times(ux, vx), times(uy, vy)), square = over(times(along, along), times(plus(times(ux, ux), times(uy, uy)), plus(times(vx, vx), times(vy, vy))))
  const degrees = Math.acos(Math.sign(asNumber(along)) * Math.sqrt(asNumber(square))) * 180 / Math.PI
  return { share: along.n < 0n ? times(square, ratio(-1n)) : square, degrees: `${Math.round(degrees * 10) / 10}°` }
}

function oneFact(text: string, points: Points, lines: Readonly<Record<string, Line>>): Fact {
  const not = /^not /i.test(text), rest = text.replace(/^not /i, '').trim()
  const two = OF_LINES.exec(rest)
  if (two) {
    const fact = ofLines(two, lines)
    return { ...fact, true: fact.true !== not }
  }
  for (const { reads, is } of RULES) {
    const parts = reads.exec(rest)?.slice(1).map(part => part.toUpperCase())
    if (!parts) continue
    for (const letter of parts.join('')) if (!(letter in points)) throw new Unsolved(`There is no point ${letter} yet.`, `Use a point that is given or was found by an earlier line: ${Object.keys(points).join(', ')}.`)
    for (const [a, b, c] of parts.filter(part => part.length === 3)) if ([[a, b], [b, c]].some(([p, q]) => same(points[p!]!.x, points[q!]!.x) && same(points[p!]!.y, points[q!]!.y))) throw new Unsolved(`${a}${b}${c} is not an angle: two of its points are the same place.`, 'Name three different points, the corner in the middle.')
    for (const pair of parts) if (pair.length === 2 && nought(squared(points, pair))) throw new Unsolved(`${pair[0]} and ${pair[1]} are the same place.`, 'Name two different points.')
    const fact = is(points, ...parts)
    return { ...fact, true: fact.true !== not, ...(not ? { sloped: undefined } : {}) }
  }
  throw new Unsolved(`"${text}" does not read as something that is true or not.`, HOW)
}

/** All of it, or the first part that is not so. `slopes` are the pairs whose slope the plan has found, which its reasons do not say again. */
export function factOf(text: string, points: Points, lines: Readonly<Record<string, Line>> = {}, slopes: readonly string[] = []): Fact {
  const parts = text.trim().split(/\s+and\s+/i).map(part => oneFact(part.trim().replace(/\s+/g, ' '), points, lines))
  const no = parts.find(part => !part.true)
  if (no) return no
  const reasons = (said: readonly Fact[]) => reasonsIn(text, said, points)
  const has = (pair: string) => slopes.some(one => one === pair || one === `${pair[1]}${pair[0]}`)
  return { true: true, why: reasons(parts).join(' '), reasons: reasons(parts.map(part => (part.sloped?.pairs.every(has) ? { ...part, why: part.sloped.why } : part))) }
}

const EQUAL = /^([A-Z]{2}) (?:equals|=) ([A-Z]{2})$/i
const ROUND: Record<number, string> = { 3: 'All three sides', 4: 'All four sides' }
/** Whether these sides close: every corner is on two of them. */
const isRound = (sides: readonly string[]) => new Set(sides.join('')).size === sides.length && [...sides.join('')].every((corner, _, all) => all.filter(other => other === corner).length === 2)

/** Three lengths or more that are the same are said once, in place of a sentence for every two of them. */
function reasonsIn(text: string, facts: readonly Fact[], points: Points): string[] {
  let chains: { sides: string[]; at: number }[] = []
  text.trim().split(/\s+and\s+/i).forEach((part, at) => {
    const two = EQUAL.exec(part.trim().replace(/\s+/g, ' '))?.slice(1).map(side => side.toUpperCase()) ?? []
    const joined = chains.filter(({ sides }) => two.some(side => sides.includes(side)))
    chains = [...chains.filter(chain => !joined.includes(chain)), { sides: [...new Set([...joined.flatMap(({ sides }) => sides), ...two])], at: joined[0]?.at ?? at }]
  })
  return chains.sort((a, b) => a.at - b.at).map(({ sides, at }) => {
    if (sides.length < 3) return facts[at]!.why
    const all = (isRound(sides) && ROUND[sides.length]) || `${sides.slice(0, -1).join(', ')} and ${sides.at(-1)}`
    return `${all} are ${long(squared(points, sides[0]!))}.`
  })
}
