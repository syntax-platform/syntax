// The graph of a problem: what is given, and what the plan has found so far. Its window is the same from the first line
// to the last, so nothing moves when something is found.
import type { PlotInput } from '../lesson-types/plot.js'
import { asNumber, foundIn, meeting, nought, pairOf, plus, same, times, type Known, type Line, type Place, type Solved } from './find.js'
import { ratio, type Ratio } from '../parts/keypad/exact.js'
import type { ProblemInput } from './given.js'
import { COMPARED, inksOf, leftToRight, placeInWords } from './write.js'

const near = (n: number) => Math.round(n * 1e6) / 1e6
const at = ({ x, y }: Place): [number, number] => [near(asNumber(x)), near(asNumber(y))]

/** From the first point to the last, with the axes where they are near, and air round it for the names. */
function windowOf(places: Place[], share: number, lines: Line[], circles: { centre: Place; square: Ratio }[]): Pick<PlotInput, 'x' | 'y'> {
  const spots = places.map(at)
  // A line shows where it crosses the axes, or it would have no shape.
  if (spots.length < 3) for (const line of lines) if ('m' in line) spots.push([0, near(asNumber(line.b))])
  // Lines alone show where they cross each other, or where they stand.
  if (!spots.length) for (const line of lines) if ('at' in line) spots.push([near(asNumber(line.at)), 0])
  if (!places.length) lines.forEach((line, i) => lines.slice(i + 1).forEach(other => { const place = meeting(line, other); if (place) spots.push(at(place)) }))
  for (const { centre, square } of circles) {
    const [x, y] = at(centre), r = Math.sqrt(asNumber(square))
    spots.push([x - r, y - r], [x + r, y + r])
  }
  const range = (axis: 0 | 1) => {
    const all = spots.map(spot => spot[axis])
    const [low, high] = [Math.min(...all), Math.max(...all)]
    const wide = Math.max(4, high - low)
    const [from, to] = [low > 0 && low <= wide ? 0 : low, high < 0 && -high <= wide ? 0 : high]
    const air = Math.max(share < 0.16 ? 1 : 1.5, (to - from) * share)
    return { min: Math.floor(from - air), max: Math.ceil(to + air) }
  }
  const [x, y] = [range(0), range(1)]
  // Neither a strip nor a tower: the shorter side gets only as many steps as it needs, shared by both ends. One too many
  // would make it a tower, which is drawn without equal steps, and then 90° does not look like it. On a phone height is
  // what there is least of, so it may lie flatter.
  const widen = (side: { min: number; max: number }, least: number) => {
    const more = Math.ceil(least - (side.max - side.min))
    return more > 0 ? { min: side.min - Math.floor(more / 2), max: side.max + Math.ceil(more / 2) } : side
  }
  return { x: widen(x, (y.max - y.min) * 0.95), y: widen(y, (x.max - x.min) * (share < 0.16 ? 0.5 : 0.85)) }
}

export interface Shown {
  /** The lines of the plan that have been done. */
  done: readonly number[]
  /** The line being worked on. */
  open?: number | null
  /** The working of that line is shown, with its steps up and across. */
  told?: boolean
  /** The points that show their numbers. The others say only their letter. Left out, all of them do. */
  named?: readonly string[]
}

export function graphOf(input: ProblemInput, { solved, given, known }: { solved: readonly Solved[]; given: Known; known: Known }, { done, open = null, told = false, named }: Shown): Record<string, unknown> {
  const inks = inksOf(input, solved)
  const places = [...Object.values(given.points), ...solved.flatMap(({ found }) => (found.is === 'point' ? [found.place] : []))]
  const window = windowOf(places, named ? 0.1 : 0.16, Object.values(known.lines), solved.flatMap(({ found }) => (found.is === 'circle' ? [found] : [])))
  const found = solved.filter((_, i) => done.includes(i))
  const points = [...Object.entries(given.points), ...found.flatMap(({ found }) => (found.is === 'point' ? [[found.name, found.place] as const] : []))]
    // Two that are found in one place are one point with both names.
    .flatMap(([name, place], i, all) => (all.findIndex(([, other]) => same(other.x, place.x) && same(other.y, place.y)) < i ? [] : [[name, place, all.filter(([, other]) => same(other.x, place.x) && same(other.y, place.y)).map(([one]) => one).join(' and ')] as const]))
    .map(([name, place, names]) => ({ name, label: named && !names.split(' and ').some(one => named.includes(one)) ? names : `${names}${placeInWords(place)}`, x: at(place)[0], y: at(place)[1], drag: 'none', color: inks[name] ?? 'blue' }))
  /** Two places of a line, both far enough out to cross the window. */
  const through = (line: Line) => ('at' in line
    ? [[near(asNumber(line.at)), window.y.min], [near(asNumber(line.at)), window.y.max]]
    : [window.x.min, window.x.max].map(x => [x, near(asNumber(line.m) * x + asNumber(line.b))]))
  const corners = input.draw ?? (Object.keys(input.points).length > 2 ? [Object.keys(input.points).join('')] : [])
  const now = open === null ? undefined : solved[open]
  const pair = now && !now.second ? pairOf(now.step) : undefined
  /** Two that are still to be compared have one colour that nothing else has, so that it does not say how they compare. */
  const taken = found.flatMap(one => (one.second ? foundIn(one).map(({ name }) => inks[name]) : []))
  const asking = COMPARED.find(ink => !taken.includes(ink)) ?? 'orange'
  /** Colours on the sides mean one thing at a time: equal slopes or equal lengths, whichever was compared last. */
  const latest = now?.second ? now.finds : found.filter(one => one.second).at(-1)?.finds
  const shapes = [
    ...corners.map(names => ({ shape: names.length > 2 ? 'polygon' : 'segment', of: [...names], color: 'blue' })),
    ...Object.entries(given.lines).map(([name, line]) => ({ shape: 'line', of: through(line), color: inks[name] ?? 'blue' })),
    // The two points that a slope or a length is about are joined as soon as it is their turn.
    ...solved.filter(one => one === now || found.includes(one)).flatMap(one => [0, 1, 2, 3].flatMap(which => {
      const names = pairOf(one.step, which)
      return names && (one === now || one.second || !corners.some(shape => sideIn(shape, names))) ? [{ shape: 'segment', of: [...names], color: !one.second ? 'teal' : one.finds !== latest ? 'blue' : one === now && !told && !found.includes(one) ? asking : inks[foundIn(one)[which]!.name] }] : []
    })),
    ...found.flatMap(({ found, finds }) => (found.is === 'line' && finds === 'line' ? [{ shape: 'line', of: through(found.line), color: inks[found.name] }] : [])),
    ...found.flatMap(({ found, step }) => (found.is === 'circle' ? [{ shape: 'circle', of: [step.circle!.centre, step.circle!.through], color: inks[found.name] }] : [])),
    ...found.flatMap(one => squareOf(one, known)),
    ...(told && pair && now?.found.is !== 'upright' ? [{ shape: 'rise', of: leftToRight(pair, known), color: 'orange', measure: true }] : []),
  ]
  return { ...window, points, shapes }
}

/** The small square where two lines are found to meet at a right angle. */
function squareOf({ found, step }: Solved, known: Known): Record<string, unknown>[] {
  if (found.is !== 'point' || !step.meet) return []
  const [a, b] = step.meet.map(name => known.lines[name]!) as [Line, Line]
  const square = 'at' in a ? 'm' in b && nought(b.m) : 'at' in b ? nought(a.m) : same(times(a.m, b.m), ratio(-1n))
  if (!square) return []
  const beside = (line: Line): [number, number] => at('at' in line ? { x: found.place.x, y: plus(found.place.y, ratio(1n)) } : { x: plus(found.place.x, ratio(1n)), y: plus(found.place.y, line.m) })
  return [{ shape: 'angle', of: [beside(a), found.name, beside(b)], color: 'gray' }]
}

/** Whether two points are the ends of a side that is drawn already. */
function sideIn(shape: string, [a, b]: string): boolean {
  const [i, j] = [shape.indexOf(a!), shape.indexOf(b!)]
  const far = Math.abs(i - j)
  return i >= 0 && j >= 0 && (far === 1 || (far === shape.length - 1 && shape.length > 2))
}
