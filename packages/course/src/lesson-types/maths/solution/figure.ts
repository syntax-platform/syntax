// A question about a figure, worked out line by line: what the author's own lines find on the way to the answer, and what is
// said of a line of the learner's that is about something else in the figure. Its answer can be the equation of a line.
import { decimalOf, readEntry, valueAt, valueLatexOf, type Node } from '../../../parts/keypad/judge.js'
import { asRatio } from '../../../parts/keypad/exact.js'
import type { Row } from '../../../parts/keypad/entry.js'
import type { SolutionInput } from '../../solution.js'
import { curveIn, givenIn, pointOf, readLine, told, withValues, type Along, type Truth } from '../../solution-lines.js'
import { lineMisses, placeIs, pointsSaid, said, slopeIs, type OnGraph, type Place, type Slant } from './graph.js'

/** Beside a graph, y is the equation of a line. */
export const isCurve = ({ graph, find }: Pick<SolutionInput, 'graph' | 'find'>): boolean => !!graph && find.length === 1 && find[0] === 'y'

const SAMPLES = [0n, 1n, -7n]
/** How high the answer stands at three places: the same numbers, the same line. */
export const heightsOf = (curve: Node): number[] => SAMPLES.map(x => decimalOf(valueAt(curve, { x: { n: x, d: 1n } })))
/** The line that y = `curve` is, or null where it is not one. */
export function slantOf(curve: Node): Slant | null {
  const [at, one, far] = heightsOf(curve) as [number, number, number]
  return Number.isFinite(at + one + far) && Math.abs(far - at + 7 * (one - at)) < 1e-6 ? { rise: one - at, at } : null
}

const numberNode = (value: number | bigint): Node => readEntry(readLine(String(value))).node!
const valueOf = (node: Node) => decimalOf(valueAt(node, {}))
const placeOf = ([x, y]: readonly [Node, Node]): Place => [valueOf(x), valueOf(y)]
const isLetter = (item: unknown): item is string => typeof item === 'string' && /^[a-zA-Z]$/.test(item)

export interface Figure { along: Along; graph: OnGraph }
export function figureOf(input: SolutionInput, lines: readonly Row[], curve: Node | null): Figure {
  const given = pointsSaid(input.prompt), found: Record<string, Place> = {}
  const points = Object.fromEntries(Object.entries(given).map(([name, [x, y]]) => [name, [[numberNode(x), numberNode(y)] as const]]))
  for (const row of lines) {
    const point = pointOf(row), pair = point?.pairs.at(-1)
    if (!point?.name || !pair || given[point.name]) continue
    points[point.name] = [...points[point.name] ?? [], pair]
    found[point.name] = placeOf(pair)
  }
  const named = [...new Set(lines.flat().filter(isLetter))].filter(letter => !curve || (letter !== 'x' && letter !== 'y'))
  const letters: Record<string, Node[]> = {}
  for (const { letter, given: value } of givenIn(lines, named)) letters[letter] = [...letters[letter] ?? [], value.by]
  const on: Truth[] = curve ? SAMPLES.map(at => { const x = numberNode(at); return { x, y: withValues(curve, { x }) } }) : [{}]
  return { along: { points, letters, on }, graph: { draw: input.graph!, given, found, answer: curve && slantOf(curve) } }
}

/** How high a line is at x, as its own writer would write it: a fraction where it has one, and otherwise a decimal. */
function heightSaid(mine: Node, x: number): string {
  const at = valueAt(numberNode(x), {}), ratio = at.is === 'exact' ? asRatio(at.v) : null, high = ratio && valueAt(mine, { x: ratio })
  const fraction = /"t":"div"/.test(told(mine)) && !told(mine).includes('.') ? high && valueLatexOf(high) : null
  return fraction ?? said(high ? decimalOf(high) : NaN)
}

/** What a wrong equation misses. */
export function missedLine({ graph }: Figure, mine: Node): string {
  const slant = slantOf(mine)
  return slant ? lineMisses(graph, slant, x => heightSaid(mine, x)) : 'The answer is a straight line, so $x$ has no power and is not under a fraction.'
}
/** What a line that is not on the way is about, where it can be told. */
export function insteadOf(figure: Figure, row: Row): string | null {
  const point = pointOf(row), mine = curveIn([row], 'y')
  if (point) return placeIs(figure.graph.given, placeOf(point.pairs.at(-1)!))
  if (mine) return figure.graph.answer && missedLine(figure, mine)
  const [value] = givenIn([row], Object.keys(figure.along.letters).filter(letter => letter !== 'b'))
  return value ? slopeIs(figure.graph.given, valueOf(value.given.as)) : null
}
