// The graph beside a question that is worked out. Its author names what to draw, "ABC" or "y = 2x + 1", and nothing else: where
// the points are is read from the question, and what is found on the way from the solution. It shows what is known so far and
// never the next step, and its window holds everything from the start, so nothing moves when something is found.
import { numberIn } from '../../../said-number.js'
import type { PlotInput } from '../../plot.js'
import { readLine, type Line } from '../plot/draw.js'

export type Place = readonly [x: number, y: number]
type Places = Readonly<Record<string, Place>>
/** y = rise * x + at */
export interface Slant { rise: number; at: number }

const POINT = /(^|[^A-Za-z])([A-Z])\s*\(([^(),]+),([^(),]+)\)/g
/** Every point that the question gives, as in "A(-4, 1)". */
export function pointsSaid(prompt: string): Record<string, Place> {
  const text = prompt.replace(/[$\u00a0]|\\left|\\right|\\[,;!: ]/g, ' ')
  return Object.fromEntries([...text.matchAll(POINT)].flatMap(([, , name, x, y]) => {
    const across = numberIn(x!.trim()), up = numberIn(y!.trim())
    return across === null || up === null ? [] : [[name!, [across, up] as const]]
  }))
}

const isNames = (text: string) => /^[A-Z]{1,6}$/.test(text)
/** What is wrong with one thing to draw, in a sentence. */
export function drawTrouble(text: string, points: Places): string | null {
  if (!isNames(text)) { const line = readLine(text); return typeof line === 'string' ? line : null }
  const lost = [...text].find(name => !points[name])
  return lost ? `The question never says where ${lost} is.` : null
}

const near = (value: number) => Math.round(value * 1e6) / 1e6 + 0
/** From the first place to the last, with the axes where they are near, and room round it for the names. */
function windowOf(places: readonly Place[]): Pick<PlotInput, 'x' | 'y'> {
  const range = (axis: 0 | 1) => {
    const all = places.map(place => place[axis]), low = Math.min(...all), high = Math.max(...all), wide = Math.max(4, high - low)
    const from = low > 0 && low <= wide ? 0 : low, to = high < 0 && -high <= wide ? 0 : high
    const air = Math.max(1, (to - from) * 0.1)
    return { min: Math.floor(from - air), max: Math.ceil(to + air) }
  }
  const x = range(0), y = range(1)
  // Neither a strip nor a tower. On a phone height is what there is least of, so it may lie flatter than it stands.
  const widen = (side: { min: number; max: number }, least: number) => {
    const more = Math.max(0, Math.ceil(least - (side.max - side.min)))
    return { min: side.min - Math.floor(more / 2), max: side.max + Math.ceil(more / 2) }
  }
  return { x: widen(x, (y.max - y.min) * 0.95), y: widen(y, (x.max - x.min) * 0.5) }
}

/** Two places that a line goes through. */
const twoOn = ({ a, b, c }: Line): Place[] => (b ? [[0, c / b], [1, (c - a) / b]] : [[c / a, 0], [c / a, 1]])
const alongIt = ({ rise, at }: Slant): Place[] => [[0, at], [1, rise + at]]
const said = (value: number) => String(Math.round(value * 100) / 100)
const onGraph = (value: number) => said(value).replace('-', '\u2212')

export interface OnGraph {
  draw: readonly string[]
  given: Places
  /** Everything that is found on the way, whether it is shown yet or not. */
  found: Places
  answer: Slant | null
}
export interface Now {
  /** The names of the points that are known by now. */
  found: readonly string[]
  answer: boolean
  /** The points that are given say where they are, for when the question is out of sight. */
  told?: boolean
  /** A line that was checked and is not the one. */
  mine?: Slant | null
}
export function drawnSolution({ draw, given, found, answer }: OnGraph, now: Now): Record<string, unknown> {
  const lines = draw.filter(one => !isNames(one)).map(readLine).filter((one): one is Line => typeof one !== 'string')
  const places = [...Object.values(given), ...Object.values(found)]
  // A line alone shows where it crosses the axes, or it would have no shape.
  if (places.length < 3) for (const { a, b, c } of lines) places.push(...(b ? [[0, c / b] as const] : []), ...(a ? [[c / a, 0] as const] : []))
  const line = (ends: readonly Place[], look: object) => ({ shape: 'line', of: ends.map(place => place.map(near)), ...look })
  const point = ([name, [x, y]]: readonly [string, Place], told: boolean, color: string) => ({ name, x: near(x), y: near(y), drag: 'none', label: told ? `${name}(${onGraph(x)}, ${onGraph(y)})` : name, color })
  return {
    ...windowOf(places),
    points: [
      ...Object.entries(given).map(one => point(one, !!now.told, 'blue')),
      ...Object.entries(found).filter(([name]) => now.found.includes(name)).map(one => point(one, true, 'orange')),
    ],
    shapes: [
      ...draw.filter(one => isNames(one) && one.length > 1).map(names => ({ shape: names.length > 2 ? 'polygon' : 'segment', of: [...names], color: 'blue' })),
      ...lines.map(one => line(twoOn(one), { color: 'blue' })),
      ...(now.answer && answer ? [line(alongIt(answer), { color: 'orange' })] : []),
      ...(now.mine ? [line(alongIt(now.mine), { color: 'orange', dashed: true })] : []),
    ],
  }
}

const same = (one: number, other: number) => Math.abs(one - other) < 1e-6
const isOn = ({ rise, at }: Slant, [x, y]: Place) => same(rise * x + at, y)
const maths = (text: string) => `$${text}$`
const placed = ([x, y]: Place) => maths(`(${said(x)}, ${said(y)})`)

/** What a wrong line misses, said with its own numbers. */
export function lineMisses({ given, answer }: OnGraph, mine: Slant): string {
  const through = Object.entries(given).filter(([, place]) => isOn(answer!, place)), steep = same(mine.rise, answer!.rise)
  const missed = through.find(([, place]) => !isOn(mine, place))
  if (missed) {
    const [name, place] = missed
    return `${steep ? 'The slope is right, but the' : 'The'} line has to go through ${maths(`${name}(${said(place[0])}, ${said(place[1])})`)}. At ${maths(`x = ${said(place[0])}`)}, yours is at ${maths(`y = ${said(mine.rise * place[0] + mine.at)}`)}.`
  }
  if (through.length) return `Your line goes through ${through.map(([name]) => maths(name)).join(' and ')}, as it should. Its slope is what is wrong.`
  return steep ? 'The slope is right. Put a point of the line into your equation, to find where it starts.' : 'Work the slope out once more, and then where the line starts.'
}

const sidesOf = (given: Places) => Object.entries(given).flatMap((one, i, all) => all.slice(i + 1).map(other => [one, other] as const))
/** A place that is not on the way to the answer, and is something else in the figure. */
export function placeIs(given: Places, [x, y]: Place): string | null {
  const side = sidesOf(given).find(([[, p], [, q]]) => same((p[0] + q[0]) / 2, x) && same((p[1] + q[1]) / 2, y))
  return side ? `${placed([x, y])} is the middle of ${maths(side[0][0] + side[1][0])}. Is that the side the question needs?` : null
}
export function slopeIs(given: Places, slope: number): string | null {
  const side = sidesOf(given).find(([[, p], [, q]]) => !same(p[0], q[0]) && same((q[1] - p[1]) / (q[0] - p[0]), slope))
  return side ? `That is the slope of ${maths(side[0][0] + side[1][0])}. Is that the slope the question needs?` : null
}
