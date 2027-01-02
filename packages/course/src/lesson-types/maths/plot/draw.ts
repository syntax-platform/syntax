// Draw the lines of some equations, one at a time, and say where two of them meet. The author writes the equations and
// nothing else: two points anywhere on a line draw it, and what a wrong point is told is worked out from where it stands.
// Every part is an ordinary graph with a goal (`drawnPlot`), so it is drawn and held as every other one.
import type { Question } from '../../../lesson-types.js'
import { evaluate, FUNCTIONS, namesIn, parseFormula } from '../../formula.js'
import type { PlotInput } from '../../plot.js'

/** ax + by = c, and how its author wrote it. */
export interface Line { a: number; b: number; c: number; left: string; right: string }
type Values = Record<string, number>
type Place = readonly [x: number, y: number]

/** What is said of two lines: they meet at P, nowhere, or in every point. */
export const MEETS = ['At P', 'Nowhere', 'Everywhere'] as const
/** The learner's own colours come after those of lines that were there already. */
const INKS = ['blue', 'orange', 'teal', 'violet'] as const
const CROSSING_STEP = 0.5

const same = (one: number, other: number) => Math.abs(one - other) < 1e-6
const clean = (value: number) => Math.round(value * 1e9) / 1e9 + 0
const said = (value: number) => String(Math.round(value * 100) / 100).replace('-', '\u2212')
const pair = ([x, y]: Place) => `(${said(x)},\u00a0${said(y)})`

const readable = (side: string) => side.replace(/\\left|\\right|\\[,;!: ]/g, '').replace(/\\[dt]?frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)').replace(/\\cdot|\\times|·/g, '*').trim()
const mathsOf = (side: string) => side.replace(/\((\d+)\)\/\((\d+)\)|(\d+)\/(\d+)/g, (_, a, b, c, d) => `\\frac{${a ?? c}}{${b ?? d}}`).replace(/\*/g, '')
const maths = (side: string) => `$${mathsOf(side)}$`

/** The line of an equation, or what is wrong with it in a sentence. */
export function readLine(text: string): Line | string {
  const sides = text.replace(/\$/g, '').split('=').map(readable)
  if (sides.length !== 2 || !sides[0] || !sides[1]) return `"${text}" is not an equation. Write both sides, as in "2x + 3y = 12".`
  let gap: (x: number, y: number) => number
  try {
    const [left, right] = sides.map(side => parseFormula(side)) as [ReturnType<typeof parseFormula>, ReturnType<typeof parseFormula>]
    for (const side of [left, right]) {
      const { names, calls } = namesIn(side)
      const other = [...names].find(name => name !== 'x' && name !== 'y') ?? [...calls].find(call => !Object.hasOwn(FUNCTIONS, call))
      if (other) return `"${text}" has "${other}" in it. The equation of a line has x, y and numbers only.`
    }
    gap = (x, y) => (evaluate(left, { x, y }) as number) - (evaluate(right, { x, y }) as number)
  } catch (error) {
    return `"${text}" cannot be read: ${(error as Error).message}`
  }
  const c = -gap(0, 0), a = gap(1, 0) + c, b = gap(0, 1) + c
  if (![[2, 3], [-1.7, 0.6], [5, -4]].every(([x, y]) => same(gap(x!, y!), a * x! + b * y! - c))) return `"${text}" is not a straight line.`
  if (same(a, 0) && same(b, 0)) return `"${text}" is true everywhere or nowhere, so it draws no line.`
  return { a: clean(a), b: clean(b), c: clean(c), left: sides[0], right: sides[1] }
}

const linesOf = (q: PlotInput) => (q.draw ?? []).map(readLine).filter((line): line is Line => typeof line !== 'string')
const offBy = ({ a, b, c }: Line, [x, y]: Place) => a * x + b * y - c
const isOn = (line: Line, place: Place) => same(offBy(line, place), 0)
const sayLine = ({ left, right }: Line) => `${left} = ${right}`.replace(/\*/g, '').replace(/-/g, '\u2212')

/** The places of a grid that are on the paper, from left to right. */
function places({ x, y }: Pick<PlotInput, 'x' | 'y'>, step: number): Place[] {
  const along = ({ min, max }: { min: number; max: number }) => {
    const first = Math.ceil(min / step - 1e-6)
    return Array.from({ length: Math.max(0, Math.floor(max / step + 1e-6) - first + 1) }, (_, i) => clean((first + i) * step))
  }
  return along(x).flatMap(across => along(y).map((up): Place => [across, up]))
}

/** Ones where every line goes through two corners of the grid, and else halves. */
const stepOf = (q: PlotInput): number => [1, 0.5].find(step => linesOf(q).every(line => places(q, step).filter(place => isOn(line, place)).length > 1)) ?? 0.5

/** How two lines stand to each other, as one of MEETS, and where. */
function meeting(one: Line, other: Line): { meet: number; at: Place | null } {
  const turn = one.a * other.b - other.a * one.b
  if (!same(turn, 0)) return { meet: 0, at: [clean((one.c * other.b - other.c * one.b) / turn), clean((one.a * other.c - other.a * one.c) / turn)] }
  return { meet: same(one.a * other.c, other.a * one.c) && same(one.b * other.c, other.b * one.c) ? 2 : 1, at: null }
}

/** Two points beside each other, level, and on none of the lines: nothing is drawn yet, and nothing is given away. A phone
 *  numbers every second place, and a line between two numbers runs through neither. */
function startsOf(q: PlotInput): [Place, Place] {
  const lines = linesOf(q), step = stepOf(q)
  const at = (part: number) => {
    const near = clean(Math.round((q.x.min + (q.x.max - q.x.min) * part) / step) * step)
    return same(near, 0) ? step : near
  }
  const [left, right] = [at(0.3), at(0.7)]
  const clear = (place: Place) => Math.min(...lines.map(line => Math.abs(offBy(line, place)) / Math.hypot(line.a, line.b)))
  const middle = (q.y.min + q.y.max) / 2
  const level = [...new Set(places(q, step).map(([, y]) => y))].filter(y => !same(y, 0) && y > q.y.min && y < q.y.max)
    .sort((a, b) => Math.min(1.2, clear([left, b]), clear([right, b])) - Math.min(1.2, clear([left, a]), clear([right, a])) || Number(same(a % 2, 0)) - Number(same(b % 2, 0)) || Math.abs(a - middle) - Math.abs(b - middle))[0] ?? middle
  return [[left, level], [right, level]]
}

/** P waits well clear of the lines and of the numbers, as near to the middle as it can. */
function waitsAt(q: PlotInput): Place {
  const lines = linesOf(q), [mx, my] = [(q.x.min + q.x.max) / 2, (q.y.min + q.y.max) / 2]
  const clear = (place: Place) => Math.min(2, ...place.map(Math.abs), ...lines.map(line => Math.abs(offBy(line, place)) / Math.hypot(line.a, line.b)))
  return places(q, 1).filter(([x, y]) => x > q.x.min && x < q.x.max && y > q.y.min && y < q.y.max)
    .sort((a, b) => clear(b) - clear(a) || Math.hypot(a[0] - mx, a[1] - my) - Math.hypot(b[0] - mx, b[1] - my))[0] ?? [mx, my]
}

const partOf = (a: Values) => a.part ?? 0
/** The last part of two lines asks where they meet. */
const lastOf = (q: PlotInput) => (q.draw!.length > 1 ? q.draw!.length : 0)
const placed = (a: Values, name: string): Place => [a[`${name}.x`]!, a[`${name}.y`]!]

const beginning = (q: PlotInput, part = 0): Values => {
  const [[ax, ay], [bx, by]] = startsOf(q), [px, py] = waitsAt(q)
  return { 'A.x': ax, 'A.y': ay, 'B.x': bx, 'B.y': by, 'P.x': px, 'P.y': py, part, meet: 0 }
}

/** Each line that is asked for: its equation as maths, and the colour it is drawn in. */
export function linesToDraw(q: PlotInput): { maths: string; color: (typeof INKS)[number] }[] {
  const used = q.curves.map(({ color }, i) => color ?? INKS[i])
  const free = INKS.filter(ink => !used.includes(ink))
  return linesOf(q).map(({ left, right }, i) => ({ maths: `$${mathsOf(left)} = ${mathsOf(right)}$`, color: free[i] ?? INKS[i]! }))
}

/** The graph of the part an answer is on. Once that is `closed`, its line stands as its equation draws it. */
export function drawnPlot(q: PlotInput, a: Values, closed = false): PlotInput {
  const { draw: _draw, why: _why, ...page } = q
  const lines = linesOf(q), part = Math.min(partOf(a), lastOf(q)), inks = linesToDraw(q), now = lines[part]
  const done = lines.slice(0, closed ? part + 1 : part)
  const color = (i: number) => inks[i]!.color
  const isShape = (line: Line) => same(line.b, 0)
  const one = done.length > 1 && meeting(done[0]!, done[1]!).meet === 2
  const full = done.flatMap((line, i) => (isShape(line) ? [] : [{ name: `line${i}`, formula: `(${-line.a / line.b})*x + (${line.c / line.b})`, label: sayLine(line), color: color(i) }]))
  const upright = done.flatMap((line, i) => (isShape(line) ? [{ shape: 'line' as const, of: [[line.c / line.a, q.y.min], [line.c / line.a, q.y.max]] as [number, number][], label: sayLine(line), color: color(i), ...(one && i ? { dashed: true } : {}) }] : []))
  const point = (name: string, [x, y]: Place, step: number, ink: (typeof INKS)[number], label = '') => ({ name, label, x, y, drag: 'both' as const, step, color: ink })
  const starts = beginning(q, part)
  const graph = { ...page, curves: [...q.curves, ...full], sliders: [] }
  if (now) {
    return {
      ...graph,
      shapes: [...(q.shapes ?? []), ...upright, ...(closed ? [] : [{ shape: 'line' as const, of: ['A', 'B'], color: color(part) }])],
      points: [...q.points, point('A', placed(starts, 'A'), stepOf(q), color(part)), point('B', placed(starts, 'B'), stepOf(q), color(part))],
      goal: { say: '', all: ['A', 'B'].map(name => ({ value: `(${now.a})*${name}.x + (${now.b})*${name}.y`, equals: now.c })) },
    }
  }
  const { at } = meeting(lines[0]!, lines[1]!), atP = (a.meet ?? 0) === 0
  return {
    ...graph,
    shapes: [...(q.shapes ?? []), ...upright],
    points: [...q.points, ...(atP ? [point('P', placed(starts, 'P'), CROSSING_STEP, 'violet', 'P')] : [])],
    goal: at && atP ? { say: pair(at), all: [{ value: 'P.x', equals: at[0] }, { value: 'P.y', equals: at[1] }] } : undefined,
  }
}

/** What an equation says at a place: "At (3, 1), 2x + 3y is 9, not 12." Only what is true of that place. */
function missed(line: Line, place: Place, before: boolean): string {
  const values = { x: place[0], y: place[1] }
  const [left, right] = [line.left, line.right].map(side => said(evaluate(parseFormula(side), values) as number)) as [string, string]
  const fixed = namesIn(parseFormula(line.right)).names.size === 0
  const at = `At ${pair(place)},`
  if (fixed) return before ? `${at} it is ${left}.` : `${at} ${maths(line.left)} is ${left}, not ${right}.`
  return `${at} ${maths(line.left)} is ${left}, but ${maths(line.right)} is ${right}.`
}

function noteFor(q: PlotInput, a: Values): string {
  const lines = linesOf(q), line = lines[partOf(a)]
  if (line) {
    const [p, r] = [placed(a, 'A'), placed(a, 'B')]
    const off = [p, r].filter(place => !isOn(line, place))
    if (!off.length) return 'A and B are in the same place. It takes two points to draw a line.'
    return off.map((place, i) => missed(line, place, i > 0)).join(' ')
  }
  const { meet } = meeting(lines[0]!, lines[1]!), chosen = a.meet ?? 0
  if (chosen === 0) {
    if (meet === 2 && isOn(lines[0]!, placed(a, 'P'))) return 'P is on both lines. Is that the only place where they meet?'
    const at = placed(a, 'P'), off = lines.filter(one => !isOn(one, at))
    return off.length < 2 ? `P is on one line only. ${missed(off[0]!, at, false)}` : 'P is on neither line.'
  }
  if (meet === 2) return 'Pick a point on one line. Is it on the other one too?'
  if (chosen === 2) return 'Pick a point on one line. Is it always on the other one too?'
  return 'Follow both lines with your finger. Do they stay as far apart?'
}

const isRight = (q: PlotInput, a: Values): boolean => {
  const lines = linesOf(q), line = lines[partOf(a)]
  if (line) return isOn(line, placed(a, 'A')) && isOn(line, placed(a, 'B')) && !isSame(a)
  const { meet, at } = meeting(lines[0]!, lines[1]!)
  return (a.meet ?? 0) === meet && (!at || (same(a['P.x']!, at[0]) && same(a['P.y']!, at[1])))
}
const isSame = (a: Values) => same(a['A.x']!, a['B.x']!) && same(a['A.y']!, a['B.y']!)

/** Two places that draw a line: where it is nearest to the middle of the paper, and one well away from there. */
function shownOn(q: PlotInput, line: Line): [Place, Place] {
  const all = places(q, stepOf(q)).filter(place => isOn(line, place))
  const near = all.reduce((one, other) => (Math.hypot(...other) < Math.hypot(...one) ? other : one))
  const far = ([x, y]: Place) => Math.hypot(x - near[0], y - near[1])
  const others = all.filter(place => far(place) > 0).sort((one, other) => far(one) - far(other))
  const next = others[Math.min(1, others.length - 1)]!
  return near[0] <= next[0] ? [near, next] : [next, near]
}

/** What the learner has found out about two lines: (3, 2), Nowhere or Everywhere. */
export function whereTheyMeet(q: PlotInput): string {
  const { meet, at } = meeting(...(linesOf(q) as [Line, Line]))
  return at ? pair(at) : MEETS[meet]!
}

const KEYS = ['A.x', 'A.y', 'B.x', 'B.y', 'P.x', 'P.y', 'part', 'meet']

export const drawQuestion = {
  begin: q => beginning(q),
  graded: () => true,
  valid(q, a) {
    const inside = (value: number, { min, max }: { min: number; max: number }) => value >= min - 1e-6 && value <= max + 1e-6
    return KEYS.every(key => Number.isFinite(a[key])) && Object.keys(a).every(key => KEYS.includes(key) || key === 'slipped') &&
      ['A', 'B', 'P'].every(name => inside(a[`${name}.x`]!, q.x) && inside(a[`${name}.y`]!, q.y)) &&
      Number.isInteger(a.part) && a.part! >= 0 && a.part! <= lastOf(q) && [0, 1, 2].includes(a.meet!)
  },
  canCheck(q, a) {
    const start = beginning(q)
    if (q.draw![partOf(a)]) return !isSame(a) && ['A.x', 'A.y', 'B.x', 'B.y'].some(key => a[key] !== start[key])
    return a.meet !== 0 || a['P.x'] !== start['P.x'] || a['P.y'] !== start['P.y']
  },
  judge: (q, a) => (isRight(q, a) ? { outcome: 'right' } : { outcome: 'wrong', note: noteFor(q, a) }),
  reveal(q, a) {
    const lines = linesOf(q), line = lines[partOf(a)]
    if (line) {
      const [[ax, ay], [bx, by]] = shownOn(q, line)
      return { ...a, 'A.x': ax, 'A.y': ay, 'B.x': bx, 'B.y': by }
    }
    const { meet, at } = meeting(lines[0]!, lines[1]!)
    return { ...a, meet, ...(at ? { 'P.x': at[0], 'P.y': at[1] } : {}) }
  },
  onward: (q, a, how) => (partOf(a) < lastOf(q) ? { ...beginning(q, partOf(a) + 1), ...(how !== 'first' || a.slipped ? { slipped: 1 } : {}) } : null),
  slipped: a => !!a.slipped,
  rightWords(q, a) {
    const lines = linesOf(q), line = lines[a ? partOf(a) : lastOf(q)]
    if (line) return shownOn(q, line).map(pair).join(' and ')
    return whereTheyMeet(q)
  },
  why: (q, a) => (a && partOf(a) < lastOf(q) ? '' : q.why ?? ''),
  everyNote(q) {
    const start = beginning(q), parts = Array.from({ length: lastOf(q) + 1 }, (_, part) => part)
    const notes = parts.flatMap(part => (q.draw![part] ? [noteFor(q, { ...start, part })] : [0, 1, 2].map(meet => ({ ...start, part, meet })).filter(one => !isRight(q, one)).map(one => noteFor(q, one))))
    return [...new Set(notes)]
  },
} satisfies Partial<Question<PlotInput, Values>>

const ACROSS = 24
/** Why these equations cannot be drawn on this graph, for who writes the page. */
export function drawFaults(q: PlotInput): { at: (string | number)[]; say: string }[] {
  const read = q.draw!.map(readLine)
  const unread = read.flatMap((line, i) => (typeof line === 'string' ? [{ at: ['draw', i], say: line }] : []))
  if (unread.length) return unread
  const faults: { at: (string | number)[]; say: string }[] = []
  const mine = ['A', 'B', 'P']
  if (q.goal || q.sliders.length) faults.push({ at: [q.goal ? 'goal' : 'sliders'], say: 'Syntax works out what is right from "draw". Leave out "goal" and "sliders".' })
  if (q.points.some(({ drag, name }) => drag !== 'none' || mine.includes(name))) faults.push({ at: ['points'], say: 'Syntax puts the points A, B and P there itself. Another point has "drag": "none" and another name.' })
  if (q.x.max - q.x.min > ACROSS || q.y.max - q.y.min > ACROSS) return [...faults, { at: ['x'], say: `A graph that lines are drawn on is counted in ones, so it goes at most ${ACROSS} across and ${ACROSS} up.` }]
  const lines = read as Line[]
  lines.forEach((line, i) => {
    if (places(q, 0.5).filter(place => isOn(line, place)).length < 2) faults.push({ at: ['draw', i], say: `"${q.draw![i]}" goes through fewer than two corners of this graph, so nobody can put two points on it. Make the graph larger, or change the numbers.` })
  })
  if (lines.length === 2) {
    const { at } = meeting(lines[0]!, lines[1]!)
    if (at && (at[0] < q.x.min || at[0] > q.x.max || at[1] < q.y.min || at[1] > q.y.max)) faults.push({ at: ['x'], say: `The lines meet at ${pair(at)}, which is not on this graph. Make it go that far.` })
    else if (at && !at.every(value => same(value * 2, Math.round(value * 2)))) faults.push({ at: ['draw'], say: `The lines meet at ${pair(at)}, which cannot be read off a graph. Choose lines that meet on a whole or a half.` })
  }
  return faults
}
