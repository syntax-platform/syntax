import { z } from 'zod'
import { CONSTANTS, FUNCTIONS, namesIn, parseFormula } from '../lesson-types/formula.js'
import { curveNames, curvesAt, plotInputShape, refinePlot, runsStraight, shapesAt, startValues, valueOf, type PlotInput } from '../lesson-types/plot.js'
import { numberIn, sayNumber } from '../said-number.js'
import type { Said } from '../lesson-types.js'

/** A graph over a question. It asks nothing itself. */
export const GraphShown = plotInputShape.omit({ draw: true }).extend({
  prompt: z.string().max(400).default('').describe('Leave it out. The question of the page says what to do.'),
}).strict().superRefine((plot, ctx) => refinePlot(plot, ctx, ['answer'])).refine(plot => !plot.goal, 'Put the goal on the main plot. A figure cannot ask a second question.')

const Coordinate = z.union([z.number().finite(), z.string().trim().min(1).max(60)])
export const GraphAnswer = z.union([
  z.strictObject({ point: z.union([z.literal('answer'), z.tuple([Coordinate, Coordinate])]) }),
  z.strictObject({ curve: z.string().trim().min(1).max(120) }),
]).describe('How a checked answer is drawn into the graph, "answer" being what the learner answered: { "point": [2, "answer"] } for a height at x = 2, { "point": ["answer", 0] } for a crossing, { "point": "answer" } where the answers are points such as (2, 3), { "curve": "answer*x + 1" } for a slope, { "curve": "answer" } where the answers are equations such as y = 2x + 1.')
export type GraphAnswer = z.infer<typeof GraphAnswer>

export type Landing = { point: [x: number, y: number] } | { curve: (x: number) => number; says: string }

/** The right side of an equation as a learner reads it, as a formula: "$y = \frac{1}{2}x + 1$" is ((1)/(2))x + 1. */
export const plain = (said: string): string => said
  .replace(/[$`]|\\left|\\right|\\[,;!: ]/g, '')
  // A tile stands in braces of its own.
  .replace(/\{\s*\{([^{}]*)\}\s*\}/g, '{$1}')
  .replace(/\\[dt]?frac\{([^{}]+)\}\{([^{}]+)\}/g, '(($1)/($2))')
  .replace(/\\sqrt\{([^{}]+)\}/g, 'sqrt($1)').replace(/\\(sin|cos|tan|ln|log)\b/g, '$1').replace(/\\cdot|\\times|·/g, '*')
  .replace(/\{/g, '(').replace(/\}/g, ')').replace(/²/g, '^2').replace(/³/g, '^3')
  .replace(/^\s*(?:y|[A-Za-z]\(x\))\s*=\s*/, '').trim()

const PAIR = /^[^()]*\(([^(),]+),([^(),]+)\)[^()]*$/

function pointIn(said: Said): [number, number] | null {
  if (said && typeof said === 'object') {
    const { x, y } = said as Partial<Record<string, unknown>>
    return typeof x === 'number' && typeof y === 'number' ? [x, y] : null
  }
  const pair = typeof said === 'string' ? PAIR.exec(said.replace(/[$`]|\\left|\\right/g, '')) : null
  const [x, y] = pair ? [numberIn(pair[1]!), numberIn(pair[2]!)] : [null, null]
  return x === null || y === null ? null : [x, y]
}

/** What is typed under a graph stands in its formulas as "answer". */
const TYPED = /\banswer\b/
const placesOf = (shape: NonNullable<PlotInput['shapes']>[number]) => shape.of.flatMap(place => (typeof place === 'string' ? [] : place.filter(value => typeof value === 'string')))

/** Whether a graph draws what is typed, as it is typed. */
export const drawsAnswer = (plot: Pick<PlotInput, 'curves' | 'shapes'>): boolean =>
  plot.curves.some(({ formula }) => TYPED.test(formula)) || !!plot.shapes?.some(shape => placesOf(shape).some(place => TYPED.test(place)))

/** What of a graph hangs on the typed answer: its curves, its shapes, and `under` the lines and angles that carry the
 *  typed number in place of their letter. Curves by name, the rest by where they stand among the shapes. */
export interface Follows { curves: string[]; shapes: number[]; under: number[] }

/** The graph with what is typed drawn into it. A curve is there from the first key. A side or an angle has only its number
 *  until the answer is checked: drawn before, it would be tried until it fits. */
export function withAnswer(plot: PlotInput, said: Said, checked: boolean): { plot: PlotInput; follows: Follows } {
  const words = said === null || said === '' || typeof said === 'object' ? null : typeof said === 'number' ? String(said) : plain(said)
  const follows: Follows = { curves: [], shapes: [], under: [] }
  const values = startValues(plot)
  const put = (formula: string, by = words) => formula.replace(/\banswer\b/g, by === null ? '' : `(${by})`)
  const reads = (formula: string, more: readonly string[] = []) => {
    try { return [...namesIn(parseFormula(formula)).names].every(name => more.includes(name) || Object.hasOwn(values, name) || Object.hasOwn(CONSTANTS, name)) } catch { return false }
  }
  const curves = plot.curves.flatMap(curve => {
    if (!TYPED.test(curve.formula)) return [curve]
    const formula = put(curve.formula)
    if (words === null || !reads(formula, ['x'])) return []
    follows.curves.push(curve.name)
    return [{ ...curve, formula }]
  })
  type Shape = NonNullable<PlotInput['shapes']>[number]
  const filled = (shape: Shape, by = words): Shape => ({ ...shape, of: shape.of.map(place => (typeof place === 'string' ? place : place.map(value => (typeof value === 'string' ? put(value, by) : value)) as typeof place)) })
  const isTyped = (shape: Shape) => placesOf(shape).some(place => TYPED.test(place))
  /** Where a line or an angle starts and which way it runs, whatever is typed. */
  const wayOf = (shape: Shape) => {
    if (shape.shape !== 'segment' && shape.shape !== 'angle') return null
    const at = shapesAt({ ...plot, curves, shapes: [filled(shape, '1')] }, values)[0]?.at
    if (!at) return null
    const [from, to] = shape.shape === 'segment' ? [at[0]!, at[1]!] : [at[1]!, at[0]!]
    return { shape: shape.shape, from, turn: Math.atan2(to[1] - from[1], to[0] - from[0]) }
  }
  const all = plot.shapes ?? []
  const ways = all.filter(isTyped).map(wayOf)
  const number = typeof said === 'number'
  const shapes: Shape[] = []
  for (const shape of all) {
    if (isTyped(shape)) {
      const now = filled(shape)
      if (!checked || !number || !placesOf(now).every(place => reads(place))) continue
      follows.shapes.push(shapes.length)
      const own = wayOf(shape)
      const named = all.some(other => !isTyped(other) && other.label && alike(own, wayOf(other)))
      shapes.push(named ? { ...now, measure: undefined } : now)
      continue
    }
    const way = shape.label && number ? wayOf(shape) : null
    if (!way || !ways.some(one => alike(one, way))) { shapes.push(shape); continue }
    follows.under.push(shapes.length)
    shapes.push({ ...shape, label: `${sayNumber(said as number)}${shape.shape === 'angle' ? '°' : ''}` })
  }
  return { plot: { ...plot, curves, ...(plot.shapes ? { shapes } : {}) }, follows }
}
type Way = { shape: string; from: readonly [number, number]; turn: number } | null
const alike = (a: Way, b: Way) => !!a && !!b && a.shape === b.shape && Math.hypot(a.from[0] - b.from[0], a.from[1] - b.from[1]) < 1e-6 && Math.abs(a.turn - b.turn) < 1e-6

/** Where an answer lands on the graph, or null where there is nothing to draw it with. */
export function landsOnGraph(plot: PlotInput, answer: GraphAnswer, said: Said): Landing | null {
  if (said === null || said === '') return null
  if ('point' in answer && answer.point === 'answer') {
    const point = pointIn(said)
    return point && { point }
  }
  if (typeof said === 'object') return null
  const words = typeof said === 'number' ? String(said) : plain(said)
  const values = startValues(plot)
  const curves = curvesAt(plot, values)
  const put = (formula: string) => formula.replace(/\banswer\b/g, `(${words})`)
  if ('point' in answer) {
    const [x, y] = (answer.point as [number | string, number | string]).map(one => (typeof one === 'number' ? one : valueOf(put(one), values, curves))) as [number, number]
    return Number.isFinite(x) && Number.isFinite(y) ? { point: [x, y] } : null
  }
  try {
    const formula = put(answer.curve)
    const used = namesIn(parseFormula(formula))
    if ([...used.names].some(name => name !== 'x' && !Object.hasOwn(values, name) && !Object.hasOwn(CONSTANTS, name))) return null
    if ([...used.calls].some(name => !Object.hasOwn(FUNCTIONS, name) && !Object.hasOwn(curves, name))) return null
    return { curve: x => valueOf(formula, { ...values, x }, curves), says: typeof said === 'number' ? sayNumber(said) : said.replace(/[$`]/g, '').replace(/(^|[^A-Za-z}_^])\{([^{}]*)\}\s?/g, '$1$2').trim() }
  } catch { return null }
}

const near = (a: number, b: number, reach: number) => Math.abs(a - b) <= reach * 1e-6
const pair = ([x, y]: readonly [number, number]) => `(${sayNumber(x)}, ${sayNumber(y)})`
const inside = ({ x, y }: PlotInput, [a, b]: readonly [number, number]) => a >= x.min && a <= x.max && b >= y.min && b <= y.max

/** Places across the plane, whole ones first, where two curves can be held against each other. */
function across({ x }: PlotInput): number[] {
  const whole = Array.from({ length: Math.min(200, Math.floor(x.max) - Math.ceil(x.min) + 1) }, (_, i) => Math.ceil(x.min) + i).sort((a, b) => Math.abs(a) - Math.abs(b) || b - a)
  return [...whole, ...Array.from({ length: 41 }, (_, i) => x.min + ((x.max - x.min) * i) / 40)]
}
const parts = (plot: PlotInput, a: (x: number) => number, b: (x: number) => number) =>
  across(plot).find(x => (Number.isFinite(a(x)) !== Number.isFinite(b(x))) || (Number.isFinite(a(x)) && !near(a(x), b(x), plot.y.max - plot.y.min)))

/** What the graph shows once an answer is drawn into it: how it misses, and never where it should have been. */
export function landingOnGraphInWords(plot: PlotInput, answer: GraphAnswer, said: Said): string {
  const landing = landsOnGraph(plot, answer, said)
  if (!landing) return ''
  const curves = Object.values(curvesAt(plot, startValues(plot)))
  const names = curveNames(plot, startValues(plot))
  const name = (i: number) => names[i]!
  if ('point' in landing) {
    const [x, y] = landing.point
    const drawn = curves.map((curve, i) => ({ i, at: curve(x) })).filter(({ at }) => Number.isFinite(at))
    const on = drawn.filter(({ at }) => near(at, y, plot.y.max - plot.y.min)).map(({ i }) => name(i))
    const off = drawn.map(({ i }) => name(i)).filter(one => !on.includes(one))
    const alone = 'point' in answer && answer.point !== 'answer' && drawn.length === 1 && x >= plot.x.min && x <= plot.x.max
    if (!alone && !inside(plot, landing.point)) return `${pair(landing.point)} is off this graph.`
    if (!alone) return !drawn.length ? `This is ${pair(landing.point)}.` : on.length ? `${pair(landing.point)} is on ${on.join(' and ')}${off.length ? `, but not on ${off.join(' or ')}` : ''}.` : `${pair(landing.point)} is not on ${off.join(' or ')}.`
    const place = plot.x.label && plot.x.label !== 'x' ? `Where ${plot.x.label} is ${sayNumber(x)}` : `At x = ${sayNumber(x)}`
    return `${place}, ${name(drawn[0]!.i)} is ${on.length ? 'at' : drawn[0]!.at > y ? 'higher than' : 'lower than'} ${sayNumber(y)}.`
  }
  const says = numberIn(landing.says) === null ? landing.says : 'your line'
  if (curves.some(curve => parts(plot, curve, landing.curve) === undefined)) return `${says === 'your line' ? 'Your line' : says} is the same line.`
  const at = curves[0] ? parts(plot, curves[0], landing.curve)! : 0
  const [mine, theirs] = [landing.curve(at), curves[0]?.(at) ?? NaN]
  return Number.isFinite(mine) ? `At x = ${sayNumber(at)}, ${says} is at ${sayNumber(mine)}${Number.isFinite(theirs) ? `, and ${name(0)} is at ${sayNumber(theirs)}` : ''}.` : ''
}

export function graphInWords(plot: PlotInput, values = startValues(plot)): string {
  const curves = curvesAt(plot, values)
  const names = curveNames(plot, values)
  const from = plot.x.min <= 0 && plot.x.max >= 1 ? 0 : plot.x.min
  return [
    `Graph.${plot.x.label ? ` Across: ${plot.x.label}.` : ''}${plot.y.label ? ` Up: ${plot.y.label}.` : ''}`,
    `It goes from ${sayNumber(plot.x.min)} to ${sayNumber(plot.x.max)} across and ${sayNumber(plot.y.min)} to ${sayNumber(plot.y.max)} up.`,
    // A straight line is known by two of its places, and any other by where it begins, is half way and ends.
    ...plot.curves.map(({ name, to = plot.x.max }, i) => {
      const places = (runsStraight(plot, curves[name]!) ? (to < plot.x.max ? [to > from ? from : plot.x.min, to] : [from, from + (to - from) / 2]) : [plot.x.min, (plot.x.min + to) / 2, to])
        .map(x => [x, curves[name]!(x)] as [number, number]).filter(([, y]) => Number.isFinite(y))
      const said = places.map(([x, y]) => pair([Math.round(x * 100) / 100, Math.round(y * 100) / 100]))
      return said.length ? `${names[i]!.replace(/^t/, 'T')} goes through ${said.slice(0, -1).join(', ')}${said.length > 1 ? ' and ' : ''}${said.at(-1)}${to < plot.x.max ? ', and stops there' : ''}.` : ''
    }),
    ...plot.points.filter(point => point.label).map(point => `Point ${point.label}.`),
  ].filter(Boolean).join(' ')
}

/** Why this graph would show a learner something false, or null. For the maker of a course, never for the reader of one. */
export function graphTrouble(plot: PlotInput, answer: GraphAnswer, right: Said, others: readonly (Said)[] = []): string | null {
  const landing = landsOnGraph(plot, answer, right)
  const kind = 'point' in answer ? 'point' : 'curve'
  if (!landing) return `The graph draws the answer as a ${kind}, and the right answer cannot be read as one.`
  const curves = Object.values(curvesAt(plot, startValues(plot)))
  const [wide, tall] = [plot.x.max - plot.x.min, plot.y.max - plot.y.min]
  const same = (one: Landing) => 'point' in one && 'point' in landing
    ? near(one.point[0], landing.point[0], wide) && near(one.point[1], landing.point[1], tall)
    : 'curve' in one && 'curve' in landing && parts(plot, one.curve, landing.curve) === undefined
  const seen = (one: Landing) => 'point' in one ? inside(plot, one.point) : across(plot).some(x => { const y = one.curve(x); return y >= plot.y.min && y <= plot.y.max })
  if (!seen(landing)) return `The right answer lands off the graph${'point' in landing ? `, at ${pair(landing.point)}` : ''}.`
  const places = plot.points.map(({ x, y }) => [x, y] as const)
  if ('point' in landing) {
    const [x, y] = landing.point
    const corners = shapesAt(plot, startValues(plot)).flatMap(shape => shape.at)
    if (!curves.some(curve => near(curve(x), y, tall)) && ![...places, ...corners].some(([a, b]) => near(a, x, wide) && near(b, y, tall)))
      return `The right answer lands at ${pair(landing.point)}, and nothing is drawn there: no curve, no point and no corner.`
  } else if (!curves.some(curve => parts(plot, curve, landing.curve) === undefined) && !(places.length && places.every(([x, y]) => near(landing.curve(x), y, tall)))) {
    return `The right answer, ${landing.says}, is not a curve on this graph, and does not pass through its points.`
  }
  for (const other of others) {
    const lost = landsOnGraph(plot, answer, other)
    if (!lost) continue
    if (same(lost)) return `A wrong answer, ${String(other)}, is drawn just like the right one.`
    if (!seen(lost)) return `A wrong answer, ${String(other)}, lands off the graph.`
  }
  return null
}

/** Why a graph that draws what is typed cannot do so on this page, with what to do about it, or null. `right` is the right
 *  answer as it is typed, and undefined on a page where nothing is typed. */
export function typedTrouble(plot: PlotInput, right: Said | undefined): { message: string; fix: string } | null {
  if (!drawsAnswer(plot)) return null
  if (right === undefined) return {
    message: 'The graph draws "answer", what the learner types, and nothing is typed on this page.',
    fix: 'Ask it as a keypad page, or write the numbers themselves in the graph in place of "answer".',
  }
  const { plot: drawn, follows } = withAnswer(plot, right, true)
  const values = startValues(drawn)
  const inShape = plot.shapes?.some(shape => placesOf(shape).some(place => TYPED.test(place)))
  if (inShape && typeof right !== 'number') return {
    message: `A side or an angle is drawn as long or as wide as "answer", and the right answer here is ${String(right)}, not a number.`,
    fix: 'Ask for a number, or draw the formula as a line: "curves": [{ "formula": "answer" }].',
  }
  const missed = plot.curves.filter(({ formula }) => TYPED.test(formula)).length > follows.curves.length || (inShape && !follows.shapes.length)
  if (missed) return {
    message: `The graph cannot draw the right answer, ${String(right)}, where "answer" stands.`,
    fix: 'In "curves" the only letter is x, so ask for the answer in x. Every other name must be a slider or a point of the graph.',
  }
  const curves = curvesAt(drawn, values)
  for (const name of follows.curves) {
    const curve = curves[name]!
    if (!across(plot).some(x => curve(x) >= plot.y.min && curve(x) <= plot.y.max)) return { message: `The line of the right answer, ${String(right)}, is off the graph.`, fix: 'Change "x" and "y" of the graph until the right line crosses it.' }
    const off = plot.points.find(({ x, y }) => !near(curve(x), y, plot.y.max - plot.y.min))
    if (off) return { message: `The line of the right answer, ${String(right)}, misses the point ${pair([off.x, off.y])}, and a point it misses gets a cross.`, fix: 'Give only points the right line goes through.' }
  }
  const all = shapesAt(drawn, values)
  const corners = [...all.flatMap(({ at }, i) => (follows.shapes.includes(i) ? [] : at)), ...plot.points.map(({ x, y }) => [x, y] as const)]
  for (const i of follows.shapes) {
    const { shape, at } = all[i]!
    if (shape !== 'segment' && shape !== 'angle') continue
    const [from, to] = shape === 'segment' ? [at[0]!, at[1]!] : [at[1]!, at[2]!]
    const turn = ([x, y]: readonly [number, number]) => Math.atan2(y - from[1], x - from[0])
    const ends = shape === 'segment'
      ? corners.some(([x, y]) => near(x, to[0], plot.x.max - plot.x.min) && near(y, to[1], plot.y.max - plot.y.min)) || Object.values(curves).some(curve => near(curve(to[0]), to[1], plot.y.max - plot.y.min))
      : corners.some(corner => Math.hypot(corner[0] - from[0], corner[1] - from[1]) > 1e-9 && Math.abs(Math.sin((turn(corner) - turn(to)) / 2)) < 1e-6)
    if (!ends) return shape === 'segment'
      ? { message: `With the right answer, ${String(right)}, the side ends at ${pair([Math.round(to[0] * 100) / 100, Math.round(to[1] * 100) / 100])}, and there is no corner there.`, fix: 'Multiply "answer" by how far across and how far up one unit of the side goes: a side from (0, 0) to (8, 6) is 10 long, so it ends at ["0.8 * answer", "0.6 * answer"].' }
      : { message: `With the right answer, ${String(right)}, the angle opens past or short of its side.`, fix: 'Angles in formulas are in radians: 60 degrees is 60 * pi / 180, so write "answer * pi / 180".' }
  }
  return null
}
