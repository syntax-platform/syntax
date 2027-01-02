// A plot the learner changes: sliders and draggable points, curves drawn from them, and an optional
// goal the checker can verify ("make the line pass through (2, 3)"). Everything is plain data, so an
// AI can write it. Curves and goals are short formulas worked out by the calculator in formula.ts:
// nothing in a course is ever run as code.
import { z } from 'zod'
import type { LessonType, Question } from '../lesson-types.js'
import { CONSTANTS, evaluate as work, FUNCTIONS, namesIn, parseFormula, type Formula } from './formula.js'
import { equationInWords, equationNow, holesOf, type EquationPiece } from './equation.js'
import { drawFaults, drawQuestion } from './maths/plot/draw.js'
import { formulasOf, Ratio, ratioNow, type RatioNow } from './ratios.js'

type Curves = Record<string, (x: number) => number>

export { parseFormula }
const evaluate = (node: Formula, values: Record<string, number>, curves: Curves) => work(node, values, curves) as number

// ---------------------------------------------------------------------------------------------
// The page's input

const Name = z
  .string()
  .regex(/^[A-Za-z][A-Za-z0-9_]{0,15}$/, 'A name is a letter, then letters, digits or _ (at most 16): "m", "b", "A".')
const Short = (most: number) => z.string().trim().min(1).max(most)
export const Range = z
  .object({
    min: z.number().finite(),
    max: z.number().finite(),
    /** What the axis measures, with its unit: "Stretch in cm". Shown beside the axis. */
    label: Short(60).optional(),
  })
  .strict()
  .refine(range => range.max > range.min, '"max" must be more than "min".')

const Slider = z
  .object({
    name: Name,
    label: Short(40),
    min: z.number().finite(),
    max: z.number().finite(),
    step: z.number().positive('"step" must be more than 0.'),
    start: z.number().finite(),
  })
  .strict()

const Color = z.enum(['blue', 'teal', 'orange', 'violet', 'gray'])

const Point = z
  .object({
    name: Name,
    label: Short(40).optional(),
    x: z.number().finite(),
    y: z.number().finite(),
    /** A curve's name: the point rides that curve, so the learner moves it across and its y is worked out. */
    on: Name.optional(),
    /** Which way the learner can drag it. Left out, both ways. */
    drag: z.enum(['both', 'x', 'y', 'none']).default('both'),
    /** Dragged points snap to this grid. */
    step: z.number().positive().default(0.5),
    min: z.number().finite().optional().describe('How far the learner can drag it, across, or up for a point that only goes up and down. Left out, to the edge of the plot.'),
    max: z.number().finite().optional(),
    color: Color.optional(),
  })
  .strict()

const Curve = z
  .object({
    /** The curve's name, so a goal can use it: f(2) is the curve's height at x = 2. */
    name: Name.default('f'),
    formula: Short(120),
    label: Short(40).optional(),
    color: Color.optional(),
    after: z.boolean().optional().describe('True keeps the curve hidden until the page is over, then draws it through what the learner placed.'),
    to: z.number().finite().optional().describe('Where the line stops, across: 3 ends it at x = 3, for what has happened so far. Left out, it runs to the edge.'),
  })
  .strict()

/** A place on the plot: a point's name, or [x, y] where each is a number or a formula of the sliders and points. */
const Place = z.union([Name, z.tuple([z.union([z.number().finite(), Short(60)]), z.union([z.number().finite(), Short(60)])])])
const SHAPES = { segment: 2, line: 2, rise: 2, circle: 2, angle: 3, polygon: 3 } as const
const Shape = z
  .object({
    /** segment and line join two places. rise is the steps up and across between two. circle is [centre, a place on
     *  its edge]. angle is [arm, corner, arm]. polygon is its corners in order. */
    shape: z.enum(['segment', 'line', 'polygon', 'circle', 'angle', 'rise']),
    of: z.array(Place).min(2).max(40),
    label: Short(40).optional(),
    color: Color.optional(),
    dashed: z.boolean().optional(),
    /** Show its length, radius or degrees, kept up to date as it moves. */
    measure: z.boolean().optional(),
    then: Color.optional().describe('The colour it takes once the question over it is answered, where a colour before that would give the answer away.'),
  })
  .strict()

const Condition = z
  .object({
    /** A formula of the sliders, points and curves: "m", "A.y", "f(2)", "m * 2 + b". */
    value: Short(120),
    equals: z.number().finite(),
    /** How close counts. Left out, it must match to a millionth. */
    within: z.number().nonnegative().optional(),
  })
  .strict()

export const plotInputShape = z
  .object({
    prompt: z.string().min(1, 'The question cannot be empty.').max(400),
    x: Range.default({ min: -5, max: 5 }),
    y: Range.default({ min: -5, max: 5 }),
    curves: z.array(Curve).max(6, 'Draw at most 6 curves.').default([]),
    sliders: z.array(Slider).max(3, 'Give at most 3 sliders.').default([]),
    points: z.array(Point).max(6, 'Give at most 6 points.').default([]),
    /** Drawn from the points and sliders, so they follow the learner's hand. */
    shapes: z.array(Shape).max(12, 'Draw at most 12 shapes.').optional(),
    /** False leaves only the axes, for a picture that is about its shape. */
    grid: z.boolean().optional(),
    square: z.literal(true).optional().describe('True makes a step across as long as a step up, where the look of a shape on named axes matters. Left out, a graph takes all its room, and keeps the same size from page to page.'),
    /** One line under the plot. A formula in braces is worked out live: "Area {B.x * C.y / 2}". */
    caption: Short(120).optional(),
    ratios: z.array(Ratio).max(3, 'Give at most 3 ratios.').optional().describe('Live maths under the graph: one length over another and what they make, following the drag.'),
    equation: Short(120).optional().describe('The equation of the curve, live under the question: "y = (x - {V.x:teal})^2 + {V.y:orange}". A formula in braces is worked out as the learner drags, with the colour of what it measures after a colon, and the sign before it turns with it.'),
    axes: z.literal(false).optional().describe('False leaves out the axes and the squares, for a drawing of something and not a graph.'),
    draw: z.array(Short(60)).min(1).max(2, 'Ask for at most 2 lines.').optional().describe('The equations of one or two lines the learner draws: ["2x + 3y = 12", "y = x - 1"]. Nothing else is needed: Syntax gives the points, checks any two that are on the line, says what is wrong, and after two lines asks where they meet.'),
    /** Left out, the page is to explore: the learner plays, then continues. */
    goal: z
      .object({
        /** The goal in words, shown when the answer is shown: "The line passes through (2, 3)." */
        say: Short(140),
        all: z.array(Condition).min(1).max(3),
      })
      .strict()
      .optional(),
    why: z.string().max(400).optional(),
    hint: z.string().max(200).optional(),
    wrong: z.string().trim().min(1).max(200).optional().describe('Said to a wrong answer, with formulas in braces: "Your side is {P.y}, and it should be 6."'),
  })
  .strict()

export type PlotInput = z.infer<typeof plotInputShape>

const RESERVED = new Set(['x', ...Object.keys(FUNCTIONS), ...Object.keys(CONSTANTS)])

/** The learner's values: each slider by name, each point as "A.x" and "A.y". */
export function startValues(input: PlotInput): Record<string, number> {
  const values: Record<string, number> = {}
  for (const slider of input.sliders) values[slider.name] = slider.start
  for (const point of input.points) {
    values[`${point.name}.x`] = point.x
    values[`${point.name}.y`] = point.y
  }
  return settled(input, values)
}

/** The same values with every point that rides a curve standing on it. */
export function settled(input: PlotInput, values: Record<string, number>): Record<string, number> {
  if (!input.points.some(point => point.on)) return values
  const next = { ...values }
  for (const point of input.points) {
    const y = point.on ? curvesAt(input, next)[point.on]?.(next[`${point.name}.x`]!) : undefined
    if (y !== undefined && Number.isFinite(y)) next[`${point.name}.y`] = Math.round(y * 1e9) / 1e9
  }
  return next
}

/** Which ways the learner can move a point. */
export const movesOf = (point: PlotInput['points'][number]) => ({
  x: point.drag === 'both' || point.drag === 'x' || (!!point.on && point.drag === 'y'),
  y: !point.on && (point.drag === 'both' || point.drag === 'y'),
})

function boundsOf(input: Pick<PlotInput, 'x' | 'y'>, point: PlotInput['points'][number], axis: 'x' | 'y'): [least: number, most: number] {
  const own = axis === (movesOf(point).x ? 'x' : 'y')
  return [Math.max(input[axis].min, (own ? point.min : undefined) ?? -Infinity), Math.min(input[axis].max, (own ? point.max : undefined) ?? Infinity)]
}

/** The least and the most a point can be dragged to, each a place on its own grid. */
export function dragEnds(input: Pick<PlotInput, 'x' | 'y'>, point: PlotInput['points'][number], axis: 'x' | 'y'): { min: number; max: number } {
  const [least, most] = boundsOf(input, point, axis)
  const clean = (value: number) => Math.round(value * 1e9) / 1e9
  return { min: clean(Math.ceil(least / point.step - 1e-6) * point.step), max: clean(Math.floor(most / point.step + 1e-6) * point.step) }
}

/** A curve is drawn again for every move of a slider, so its formula is read once. */
const read = new Map<string, Formula>()
function formulaOf(text: string): Formula {
  let node = read.get(text)
  if (!node) {
    node = parseFormula(text)
    if (read.size > 200) read.clear()
    read.set(text, node)
  }
  return node
}

/** The curves as functions of x for the given values. A curve can use the curves before it. */
export function curvesAt(input: PlotInput, values: Record<string, number>): Curves {
  const curves: Curves = {}
  for (const curve of input.curves) {
    let node: Formula
    try {
      node = formulaOf(curve.formula)
    } catch {
      continue
    }
    const before = { ...curves }
    curves[curve.name] = (x: number) => evaluate(node, { ...values, x }, before)
  }
  return curves
}

export interface PlacedShape { shape: z.infer<typeof Shape>['shape']; at: [number, number][]; label?: string; color?: z.infer<typeof Color>; dashed?: boolean; measure?: boolean }

export const valueOf = (text: string, values: Record<string, number>, curves: Curves): number => {
  try { return evaluate(formulaOf(text), values, curves) } catch { return NaN }
}

/** The shapes where they stand for these values. One with a corner that cannot be worked out is left out. */
export function shapesAt(input: PlotInput, values: Record<string, number>): PlacedShape[] {
  const curves = curvesAt(input, values)
  const number = (value: number | string) => (typeof value === 'number' ? value : valueOf(value, values, curves))
  return (input.shapes ?? []).map(shape => ({
    ...shape,
    at: shape.of.map((place): [number, number] => typeof place === 'string'
      ? [values[`${place}.x`] ?? NaN, values[`${place}.y`] ?? NaN]
      : [number(place[0]), number(place[1])]),
  })).filter(shape => shape.at.flat().every(Number.isFinite))
}

const BRACES = /\{([^{}]+)\}/g

/** A sentence with its formulas worked out. */
function wordsAt(input: PlotInput, text: string, values: Record<string, number>): string {
  const curves = curvesAt(input, values)
  return text.replace(BRACES, (_, formula: string) => {
    const value = valueOf(formula, values, curves)
    return Number.isFinite(value) ? String(Math.round(value * 100) / 100).replace('-', '\u2212') : '?'
  })
}

/** The caption with its formulas worked out. */
export const captionAt = (input: PlotInput, values: Record<string, number>): string => wordsAt(input, input.caption ?? '', values)

/** The equation for these values, or null where the graph has none. */
export function equationAt(input: PlotInput, free: Record<string, number>): EquationPiece[] | null {
  if (!input.equation) return null
  const values = settled(input, free)
  const curves = curvesAt(input, values)
  return equationNow(input.equation, formula => valueOf(formula, values, curves))
}

/** The equation at every place one thing can be moved to while the rest stay, so a number's longest form is known. */
export const everyEquation = (input: PlotInput): EquationPiece[][] => {
  const start = startValues(input)
  return choicesOf(input).flatMap(({ key, options }) => options.map(value => equationAt(input, { ...start, [key]: value }) ?? []))
}

/** What each ratio says for these values. */
export function ratiosAt(input: PlotInput, free: Record<string, number>): RatioNow[] {
  const values = settled(input, free)
  const curves = curvesAt(input, values)
  return (input.ratios ?? []).map(ratio => ratioNow(ratio.label ? { ...ratio, label: wordsAt(input, ratio.label, values) } : ratio, formula => valueOf(formula, values, curves)))
}

/** The ratios at every place one thing can be moved to while the rest stay, so a number's longest form is known. */
export const everyRatio = (input: PlotInput): RatioNow[][] => {
  const start = startValues(input)
  return choicesOf(input).flatMap(({ key, options }) => options.map(value => ratiosAt(input, { ...start, [key]: value })))
}

function conditionMet(condition: z.infer<typeof Condition>, values: Record<string, number>, curves: Curves): boolean {
  const value = evaluate(parseFormula(condition.value), values, curves)
  return Number.isFinite(value) && Math.abs(value - condition.equals) <= (condition.within ?? 1e-6)
}

/** Whether the learner's values meet the goal, and how many of its parts they meet. */
export function judgePlot(input: PlotInput, values: Record<string, number>): { right: boolean; met: number; of: number; rightAnswer: string } {
  const all = input.goal?.all ?? []
  values = settled(input, values)
  const curves = curvesAt(input, values)
  let met = 0
  for (const condition of all) {
    try {
      if (conditionMet(condition, values, curves)) met += 1
    } catch {
      // A formula that cannot be read never counts. The checker refuses such a page.
    }
  }
  return { right: all.length > 0 && met === all.length, met, of: all.length, rightAnswer: input.goal?.say ?? '' }
}

/** Every hand a formula hangs on, also through the curves it asks and the curve a point rides on. */
function handsOf(input: PlotInput, formula: string, met = new Set<string>()): Set<string> {
  if (met.has(formula)) return new Set()
  met.add(formula)
  const { names, calls } = namesIn(formulaOf(formula))
  const ridden = input.points.filter(({ name, on }) => on && names.has(`${name}.y`)).map(({ on }) => on)
  return new Set([
    ...input.points.filter(({ name, drag }) => drag !== 'none' && (names.has(`${name}.x`) || names.has(`${name}.y`))).map(({ name }) => name),
    ...input.sliders.filter(({ name }) => names.has(name)).map(({ name }) => name),
    ...input.curves.filter(({ name }) => calls.has(name) || ridden.includes(name)).flatMap(curve => [...handsOf(input, curve.formula, met)]),
  ])
}

/** The points that stand where the goal wants them, whatever becomes of the rest. They need not be placed again. */
export function pointsMet(input: PlotInput, values: Record<string, number>): string[] {
  const at = settled(input, values)
  const curves = curvesAt(input, at)
  const moved = input.points.filter(point => point.drag !== 'none')
  const parts = (input.goal?.all ?? []).flatMap(condition => {
    try { return [{ condition, hands: handsOf(input, condition.value) }] } catch { return [] }
  })
  return moved.map(({ name }) => name).filter(name => {
    const mine = parts.filter(({ hands }) => hands.has(name))
    return mine.length > 0 && mine.every(({ condition, hands }) => hands.size === 1 && conditionMet(condition, at, curves))
  })
}

const placed = (value: number) => String(Math.round(value * 100) / 100).replace('-', '\u2212')

/** A rule with a number put in for x and nothing worked out: "2x - 1" at 2 is "2 × 2 − 1". Null for one that is no plain sum. */
export function putIn(formula: string, x: number): string | null {
  const parts: string[] = formula.replace(/\s+/g, '').match(/\d+(?:\.\d+)?|[x+\-*/^()]/g) ?? []
  if (parts.join('') !== formula.replace(/\s+/g, '') || !parts.includes('x') || !parts.some(part => /[+\-*/^\d]/.test(part))) return null
  let out = ''
  for (const [i, part] of parts.entries()) {
    const before = parts[i - 1]
    const ends = before !== undefined && (/^[\dx)]/.test(before))
    if (before === '^') { if (!/^[23]$/.test(part)) return null; out += part === '2' ? '²' : '³'; continue }
    if (ends && /^[\dx(]/.test(part)) out += ' × '
    if (part === '^') { if (before === 'x' && x < 0) out = out.replace(/(\u2212[\d.]+)$/, '($1)'); continue }
    out += part === 'x' ? (x < 0 && before !== undefined && before !== '(' ? `(${placed(x)})` : placed(x)) : /^[+*/-]$/.test(part) ? (ends ? ` ${{ '+': '+', '-': '\u2212', '*': '×', '/': '÷' }[part]} ` : '\u2212') : part
  }
  return out
}

export function runsStraight({ x: { min, max }, y }: PlotInput, f: (x: number) => number): boolean {
  return [0.5, 0.3].every(part => Math.abs(f(min) + (f(max) - f(min)) * part - f(min + (max - min) * part)) < (y.max - y.min) * 1e-6)
}

/** The colours of curves whose author gave them none, in their order. */
export const CURVE_COLORS = ['blue', 'orange', 'teal', 'violet', 'gray', 'blue'] as const

/** What each curve is called where its author gave it no name: "the line", or "the blue line" among several. */
export function curveNames(input: PlotInput, values: Record<string, number>): string[] {
  const curves = curvesAt(input, values)
  return input.curves.map(({ name, label, color }, i) => {
    if (label) return label
    const word = runsStraight(input, curves[name]!) ? 'line' : 'curve'
    if (input.curves.filter(curve => !curve.after).length < 2) return `the ${word}`
    return input.curves.some(curve => curve.color) ? `the ${color ?? 'other'} ${word}` : `the ${(input.curves.length > 3 ? CURVE_COLORS : ['blue', 'orange', 'dark'])[i]} ${word}`
  })
}

export interface PlaneNames { curves: (string | null)[]; points: (string | null)[]; sliders: (string | null)[]; shapes: (string | null)[]; across: string | null; up: string | null }
const KINDS = { curves: 'line', points: 'point', sliders: 'slider', shapes: 'shape' } as const
/** What every part of a graph is called, each list in the order of the input, for whoever points at one or has one pressed.
 *  A part without a name cannot be meant. Two with the same name are told apart by what they are: "line A" and "point A". */
export function planeNames(input: PlotInput): PlaneNames {
  const plain = (label: string | undefined) => (label && !label.includes('{') ? label : undefined)
  const called = curveNames({ ...input, curves: input.curves.map(curve => ({ ...curve, label: plain(curve.label) })) }, startValues(input))
  const names = {
    curves: called.map((name, i) => (input.curves[i]!.after ? null : name.replace(/^the /, ''))),
    points: input.points.map(point => plain(letterOf(point)) ?? null),
    sliders: input.sliders.map(({ label }) => plain(label) ?? null),
    shapes: (input.shapes ?? []).map(({ label }) => plain(label) ?? null),
  }
  const same = (name: string) => name.toLowerCase().replace(/\s/g, '')
  const count = (name: string) => Object.values(names).flat().filter(one => one !== null && same(one) === same(name)).length
  const apart = (kind: keyof typeof KINDS) => {
    const twice = names[kind].map(name => name !== null && count(name) > 1)
    return names[kind].map((name, i) => {
      if (name === null || !twice[i]) return name
      const mine = names[kind].flatMap((one, n) => (one !== null && same(one) === same(name) ? [n] : []))
      return `${KINDS[kind]} ${name}${mine.length > 1 ? ` ${mine.indexOf(i) + 1}` : ''}`
    })
  }
  const axes = input.axes !== false
  return { curves: apart('curves'), points: apart('points'), sliders: apart('sliders'), shapes: apart('shapes'), across: axes ? 'x axis' : null, up: axes ? 'y axis' : null }
}

const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const listed = (all: string[]) => (all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0] ?? '')
const letterOf = ({ label, name }: PlotInput['points'][number]) => label || name

/** How a line that two points hold runs between them, where that is what is still wrong. */
function climbInWords(input: PlotInput, at: Record<string, number>, right: Record<string, number>): string | null {
  const curves = curvesAt(input, at)
  const moved = input.points.filter(({ drag }) => drag !== 'none')
  if (moved.length !== 2) return null
  const [a, b] = [...moved].sort((one, two) => at[`${one.name}.x`]! - at[`${two.name}.x`]!) as [typeof moved[0], typeof moved[0]]
  const line = input.curves.find(curve => !curve.after && runsStraight(input, curves[curve.name]!) && moved.every(({ name }) =>
    handsOf(input, curve.formula).has(name) && Math.abs(curves[curve.name]!(at[`${name}.x`]!) - at[`${name}.y`]!) < (input.y.max - input.y.min) * 1e-6))
  const run = (values: Record<string, number>) => [values[`${b.name}.x`]! - values[`${a.name}.x`]!, values[`${b.name}.y`]! - values[`${a.name}.y`]!] as const
  const [across, up] = run(at)
  const [there, rise] = run(right)
  if (!line || across <= 0 || Math.abs(up * there - rise * across) < 1e-6) return null
  const steps = `${COUNT[across] ?? placed(across)} step${across === 1 ? '' : 's'}`
  return `From ${letterOf(a)} to ${letterOf(b)} your line ${up === 0 ? 'stays level' : `${up > 0 ? 'climbs' : 'falls'} ${placed(Math.abs(up))} in ${steps}`}.`
}

/** The points that are right, which stay: "A is right." */
export function rightInWords(input: PlotInput, values: Record<string, number>): string {
  const met = pointsMet(input, values)
  return met.length ? `${listed(input.points.filter(({ name }) => met.includes(name)).map(letterOf))} ${met.length > 1 ? 'are' : 'is'} right.` : ''
}

/** What the graph shows of a point that stands wrong: which lines it is on, or where it is and what the rule asks. It
 *  leads to the right place and does not say it. Null where the goal is about something else. */
export function missInWords(input: PlotInput, values: Record<string, number>): string | null {
  const at = settled(input, values)
  const met = pointsMet(input, values)
  const point = input.points.find(({ name, drag }) => drag !== 'none' && !met.includes(name))
  const right = point && solvePlot(input).values
  if (!point || !right || point.on) return null
  const climb = climbInWords(input, at, right)
  if (climb) return climb
  const curves = curvesAt(input, at)
  const conditions = (input.goal?.all ?? []).map(({ value }) => value.replace(/\s/g, ''))
  const [x, y] = [at[`${point.name}.x`]!, at[`${point.name}.y`]!]
  const moves = movesOf(point)
  const pinned = (['x', 'y'] as const).every(axis => !moves[axis] || conditions.includes(`${point.name}.${axis}`))
  const near = (a: number, b: number) => Math.abs(a - b) < (input.y.max - input.y.min) * 1e-6
  const still = input.curves.filter(curve => handsOf(input, curve.formula).size === 0)
  const asked = still.filter(curve => near(curves[curve.name]!(right[`${point.name}.x`]!), right[`${point.name}.y`]!) &&
    (pinned || conditions.some(value => value.includes(`${curve.name}(`) && value.includes(`${point.name}.`))))
  const seen = asked.filter(curve => !curve.after)
  const several = input.points.filter(({ drag }) => drag !== 'none').length > 1
  const who = point.label ?? (several ? point.name : 'Your point')
  if (!moves.x) {
    const curve = seen[0] ?? asked[0]
    if (!curve) return null
    const height = curves[curve.name]!(x)
    if (near(height, y)) return null
    if (!curve.after) return `At ${placed(x)}, ${who === 'Your point' ? 'your point' : who} is ${y > height ? 'above' : 'below'} ${curveNames(input, at)[input.curves.indexOf(curve)]!}.`
    const sum = putIn(curve.formula, x)
    return sum && `${who} is at height ${placed(y)}. When ${input.x.label ?? 'x'} is ${placed(x)}, the rule gives ${sum}.`
  }
  if (!seen.length) return null
  const names = curveNames(input, at)
  const name = (curve: PlotInput['curves'][number]) => names[input.curves.indexOf(curve)]!
  const [on, off] = [seen.filter(curve => near(curves[curve.name]!(x), y)), seen.filter(curve => !near(curves[curve.name]!(x), y))]
  if (!off.length) return null
  if (!on.length && off.length === 2 && !off.some(curve => curve.label)) return `${who} is on neither line.`
  return on.length ? `${who} is on ${on.map(name).join(' and ')}, and not on ${off.map(name).join(' or ')}.` : `${who} is not on ${off.map(name).join(' or ')}.`
}

function snap(value: number, step: number, min: number): number {
  return Math.round((Math.round((value - min) / step) * step + min) * 1e9) / 1e9
}

/** Every value each slider and draggable point can take, on its own grid. */
function choicesOf(input: PlotInput): { key: string; options: number[] }[] {
  const out: { key: string; options: number[] }[] = []
  const grid = (min: number, max: number, step: number) => {
    const options: number[] = []
    for (let v = min; v <= max + step * 1e-6 && options.length <= 400; v += step) options.push(snap(v, step, min))
    return options
  }
  for (const slider of input.sliders) out.push({ key: slider.name, options: grid(slider.min, slider.max, slider.step) })
  for (const point of input.points) {
    const moves = movesOf(point)
    for (const axis of ['x', 'y'] as const) {
      const { min, max } = dragEnds(input, point, axis)
      if (moves[axis]) out.push({ key: `${point.name}.${axis}`, options: grid(min, max, point.step) })
    }
  }
  return out
}

const SEARCH_LIMIT = 200_000

/**
 * Values that meet the goal, found by trying every setting the learner can reach, or null. `complete`
 * says whether every setting was tried: a goal is only called unreachable when it was.
 */
export function solvePlot(input: PlotInput): { values: Record<string, number> | null; complete: boolean } {
  if (!input.goal) return { values: null, complete: true }
  const choices = choicesOf(input)
  const total = choices.reduce((product, choice) => product * Math.max(1, choice.options.length), 1)
  const base = startValues(input)
  const tryValues = (values: Record<string, number>) => judgePlot(input, values).right
  if (total <= SEARCH_LIMIT) {
    const index = choices.map(() => 0)
    for (let n = 0; n < total; n += 1) {
      const values = { ...base }
      choices.forEach((choice, i) => (values[choice.key] = choice.options[index[i]!]!))
      if (tryValues(values)) return { values: settled(input, values), complete: true }
      for (let i = 0; i < index.length; i += 1) {
        index[i]! += 1
        if (index[i]! < choices[i]!.options.length) break
        index[i] = 0
      }
    }
    return { values: null, complete: true }
  }
  let seed = 12345
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
  for (let n = 0; n < SEARCH_LIMIT; n += 1) {
    const values = { ...base }
    for (const choice of choices) values[choice.key] = choice.options[Math.floor(random() * choice.options.length)]!
    if (tryValues(values)) return { values: settled(input, values), complete: false }
  }
  return { values: null, complete: false }
}

export const plotFixes = {
  'plot-draw': 'Give "draw" one or two equations of straight lines that go through corners of the graph.',
  'plot-to': 'End the line inside the graph, or leave "to" out.',
  'plot-reserved-name': 'Choose a name other than a built-in constant or function.',
  'plot-duplicate-name': 'Give each slider and point a different name.',
  'plot-slider-bounds': 'Set max above min.',
  'plot-slider-start': 'Choose a starting value within the slider range.',
  'plot-slider-step': 'Increase step to give at most 400 stops.',
  'plot-point-x': 'Move the point inside the horizontal range.',
  'plot-point-y': 'Move the point inside the vertical range.',
  'plot-empty': 'Add a curve or a point.',
  'plot-on': 'Name a curve on this plot that does not use the point.',
  'plot-place': 'Use the name of a point on this plot, or [x, y].',
  'plot-corners': 'Give the shape as many places as it needs.',
  'plot-equation-colour': 'Name one of the five colours, or leave it out.',
  'plot-fixed-goal': 'Add a slider or a draggable point.',
  'plot-formula': 'Write a formula such as x + 1 with matching brackets.',
  'plot-unknown-name': 'Use a declared slider, point coordinate or constant.',
  'plot-missing-product': 'Write * before the opening bracket to multiply.',
  'plot-unknown-function': 'Call a built-in function or a curve already defined.',
  'plot-duplicate-curve': 'Give each curve a different name.',
  'plot-curve-name': 'Use a free name for the curve.',
  'plot-goal-met': 'Change the starting values so the learner must make a move.',
  'plot-unreachable-goal': 'Adjust the ranges, steps or target to make the goal reachable.',
}

export const refinePlot = (input: PlotInput, ctx: z.RefinementCtx, more: readonly string[] = []): void => {
  const say = (code: keyof typeof plotFixes, path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message, params: { code, fix: plotFixes[code] } })

  if (input.draw) {
    for (const { at, say: words } of drawFaults(input)) say('plot-draw', at, words)
    return
  }
  const names = new Map<string, string>()
  const claim = (name: string, what: string, path: (string | number)[]) => {
    if (RESERVED.has(name)) say('plot-reserved-name', path, `"${name}" is a word the formulas already use. Choose another name.`)
    else if (names.has(name)) say('plot-duplicate-name', path, `"${name}" is already the name of ${names.get(name)}. Give each its own name.`)
    else names.set(name, what)
  }
  input.sliders.forEach((slider, i) => {
    claim(slider.name, 'a slider', ['sliders', i, 'name'])
    if (slider.max <= slider.min) say('plot-slider-bounds', ['sliders', i, 'max'], '"max" must be more than "min".')
    if (slider.start < slider.min || slider.start > slider.max) say('plot-slider-start', ['sliders', i, 'start'], `"start" must be between ${slider.min} and ${slider.max}.`)
    if ((slider.max - slider.min) / slider.step > 400) say('plot-slider-step', ['sliders', i, 'step'], 'A slider has at most 400 stops. Make "step" bigger.')
  })
  input.points.forEach((point, i) => {
    claim(point.name, 'a point', ['points', i, 'name'])
    if (point.x < input.x.min || point.x > input.x.max) say('plot-point-x', ['points', i, 'x'], `"x" must be inside the plot, from ${input.x.min} to ${input.x.max}.`)
    if (!point.on && (point.y < input.y.min || point.y > input.y.max)) say('plot-point-y', ['points', i, 'y'], `"y" must be inside the plot, from ${input.y.min} to ${input.y.max}.`)
  })
  if (input.curves.length === 0 && input.points.length === 0 && !input.shapes?.length) say('plot-empty', ['curves'], 'Give at least one curve or one point, so there is something on the plot.')
  if (input.goal && input.sliders.length === 0 && input.points.every(point => point.drag === 'none')) {
    say('plot-fixed-goal', ['goal'], 'A goal needs something the learner can change: add a slider or a point they can drag.')
  }

  const known = new Set<string>([...more, ...input.sliders.map(s => s.name), ...input.points.flatMap(p => [`${p.name}.x`, `${p.name}.y`])])
  const curveNames: string[] = []
  const checkFormula = (text: string, path: (string | number)[], usesX: boolean): boolean => {
    let node: Formula
    try {
      node = parseFormula(text)
    } catch (error) {
      say('plot-formula', path, `This formula cannot be read: ${(error as Error).message}`)
      return false
    }
    const used = namesIn(node)
    for (const name of used.names) {
      if (name === 'x' && usesX) continue
      if (known.has(name) || Object.hasOwn(CONSTANTS, name)) continue
      const hint = name === 'x' ? 'A goal cannot use x: use a curve at a number instead, like f(2).' : `Use a slider name, a point like A.x or A.y, or x.`
      say('plot-unknown-name', path, `"${name}" is not a slider, a point or a constant. ${hint}`)
      return false
    }
    for (const call of used.calls) {
      if (Object.hasOwn(FUNCTIONS, call) || curveNames.includes(call)) continue
      if (known.has(call)) {
        say('plot-missing-product', path, `Write ${call}*( ) to multiply by ${call}: ${call}( ) reads as a function.`)
        return false
      }
      say('plot-unknown-function', path, `"${call}" is not a function or an earlier curve. Functions are: ${Object.keys(FUNCTIONS).join(', ')}.`)
      return false
    }
    return true
  }
  input.curves.forEach((curve, i) => {
    if (curveNames.includes(curve.name)) say('plot-duplicate-curve', ['curves', i, 'name'], `Two curves are called "${curve.name}". Give each its own name.`)
    else if (names.has(curve.name) || RESERVED.has(curve.name)) say('plot-curve-name', ['curves', i, 'name'], `"${curve.name}" is already used. Give the curve another name.`)
    if (curve.to !== undefined && (curve.to <= input.x.min || curve.to > input.x.max)) say('plot-to', ['curves', i, 'to'], `The line has to stop between ${input.x.min} and ${input.x.max}, where the graph is.`)
    checkFormula(curve.formula, ['curves', i, 'formula'], true)
    curveNames.push(curve.name)
  })
  input.points.forEach((point, i) => {
    if (!point.on) return
    const curve = input.curves.find(item => item.name === point.on)
    if (!curve) say('plot-on', ['points', i, 'on'], `"${point.on}" is not a curve on this plot.`)
    else if (curve.formula.includes(`${point.name}.`)) say('plot-on', ['points', i, 'on'], `The curve "${point.on}" uses ${point.name}, so ${point.name} cannot ride it.`)
  })
  input.shapes?.forEach((shape, i) => {
    const need = SHAPES[shape.shape]
    if (shape.shape === 'polygon' ? shape.of.length < need : shape.of.length !== need) {
      say('plot-corners', ['shapes', i, 'of'], `A ${shape.shape} needs ${shape.shape === 'polygon' ? 'at least ' : ''}${need} places, and this one has ${shape.of.length}.`)
    }
    shape.of.forEach((place, j) => {
      if (typeof place === 'string') {
        if (!input.points.some(point => point.name === place)) say('plot-place', ['shapes', i, 'of', j], `"${place}" is not a point on this plot.`)
      } else place.forEach((value, k) => { if (typeof value === 'string') checkFormula(value, ['shapes', i, 'of', j, k], false) })
    })
  })
  for (const [, formula] of input.caption?.matchAll(BRACES) ?? []) checkFormula(formula!, ['caption'], false)
  for (const [, formula] of input.wrong?.matchAll(BRACES) ?? []) checkFormula(formula!, ['wrong'], false)
  for (const { formula, wrongColor } of holesOf(input.equation ?? '')) {
    checkFormula(formula, ['equation'], false)
    if (wrongColor) say('plot-equation-colour', ['equation'], `"${wrongColor}" is not a colour here. Use blue, teal, orange, violet or gray.`)
  }
  input.ratios?.forEach((ratio, i) => { for (const [, formula] of ratio.label?.matchAll(BRACES) ?? []) checkFormula(formula!, ['ratios', i, 'label'], false) })
  input.ratios?.forEach((ratio, i) => formulasOf(ratio).forEach(([formula, at]) => checkFormula(formula, ['ratios', i, at, 'value'], false)))
  if (!input.goal) return
  const readable = input.goal.all.every((condition, i) => checkFormula(condition.value, ['goal', 'all', i, 'value'], false))
  if (!readable) return
  if (judgePlot(input, startValues(input)).right) {
    say('plot-goal-met', ['goal'], 'The goal is already met at the start, so the learner has nothing to do. Start the sliders or points somewhere else.')
    return
  }
  const solved = solvePlot(input)
  if (!solved.values && solved.complete) {
    say('plot-unreachable-goal', ['goal'], 'No setting of the sliders and points meets the goal. Check the numbers, the ranges and the steps.')
  }
}

export const plotInput = plotInputShape.superRefine(refinePlot)

/** What is right so far, and what the graph shows of the rest. */
function whatIsLeft(q: PlotInput, values: Record<string, number>): string {
  if (q.wrong) return wordsAt(q, q.wrong, settled(q, values))
  const { met, of } = judgePlot(q, values)
  const movers = q.sliders.length + q.points.filter(point => point.drag !== 'none').length
  const count = rightInWords(q, values) || (met > 0 && movers > 1 ? `${met} of ${of} ${met === 1 ? 'is' : 'are'} right so far.` : '')
  return [count, missInWords(q, values) ?? q.hint].filter(Boolean).join(' ')
}

/** Answers with the longest replies: nothing moved yet, all but one of the things to move where they belong, and a free
 *  point on one line and not on the others. */
function nearlyRight(q: PlotInput): Record<string, number>[] {
  const start = startValues(q)
  const right = solvePlot(q).values
  if (!right) return [start]
  const movers = [...q.sliders.map(({ name }) => [name]), ...q.points.filter(point => point.drag !== 'none').map(({ name }) => [`${name}.x`, `${name}.y`])]
  const curves = curvesAt(q, right)
  const onOne = q.points.filter(point => point.drag !== 'none' && movesOf(point).x && movesOf(point).y).flatMap(({ name, step }) => q.curves.filter(curve => !curve.after).map(curve => {
    const x = right[`${name}.x`]! + (right[`${name}.x`]! + step > q.x.max ? -step : step)
    return { ...right, [`${name}.x`]: x, [`${name}.y`]: curves[curve.name]!(x) }
  }))
  return [start, ...onOne, ...movers.map(keys => settled(q, { ...right, ...Object.fromEntries(keys.map(key => [key, start[key]!])) }))].filter(values => !judgePlot(q, values).right)
}

const moved = {
  begin: startValues,
  graded: (q: PlotInput) => !!q.goal,
  valid(q, a) {
    const start = startValues(q)
    return Object.keys(start).length === Object.keys(a).length && Object.keys(start).every(key => Object.hasOwn(a, key)) &&
      q.sliders.every(s => a[s.name]! >= s.min && a[s.name]! <= s.max) &&
      q.points.every(p => (['x', 'y'] as const).every(axis => {
        const value = a[`${p.name}.${axis}`]!
        if (p.on && axis === 'y') return true
        const [least, most] = boundsOf(q, p, axis)
        return value === p[axis] || (movesOf(p)[axis] && value >= least - 1e-6 && value <= most + 1e-6)
      }))
  },
  canCheck: (q, a) => Object.entries(startValues(q)).some(([key, value]) => a[key] !== value),
  judge(q, a) {
    const result = judgePlot(q, a)
    return result.right ? { outcome: 'right' } : { outcome: 'wrong', note: whatIsLeft(q, a) }
  },
  reveal: (q, a) => solvePlot(q).values ?? a,
  rightWords: q => q.goal?.say ?? '',
  why: q => q.why ?? '',
  everyNote: q => (q.goal ? [...new Set([startValues(q), ...nearlyRight(q)].map(values => whatIsLeft(q, values)))] : []),
} satisfies Partial<Question<PlotInput, Record<string, number>>>

/** What is moved until it fits, or lines that are drawn from their equations. */
const asked = (q: PlotInput) => (q.draw ? drawQuestion : moved)

export const plotType: LessonType<PlotInput, Record<string, number>> = {
  kind: 'plot',
  name: 'Draw the Graph',
  does: 'Move a Graph',
  purpose:
    'The learner moves sliders or drags points and watches curves change. With a goal, they change it until the goal is met; without one, they explore.',
  task: 'Move it until it fits',
  warnWithoutWhy: true,
  input: plotInput as unknown as z.ZodType<PlotInput>,
  question: {
    first: 'Move It First',
    answer: z.record(z.string(), z.number()),
    begin: q => asked(q).begin(q),
    graded: q => asked(q).graded(q),
    valid: (q, a) => asked(q).valid(q, a),
    canCheck: (q, a) => asked(q).canCheck(q, a),
    judge: (q, a) => asked(q).judge(q, a),
    reveal: (q, a) => asked(q).reveal(q, a),
    onward: (q, a, how) => (q.draw ? drawQuestion.onward(q, a, how) : null),
    slipped: drawQuestion.slipped,
    rightWords: (q, a) => asked(q).rightWords(q, a),
    why: (q, a) => asked(q).why(q, a),
    everyNote: q => asked(q).everyNote(q),
  },
  example: {
    prompt: 'Make the line pass through the point (2, 3).',
    x: { min: -5, max: 5, label: 'x' },
    y: { min: -5, max: 5, label: 'y' },
    curves: [{ name: 'f', formula: 'm*x + b', label: 'y = mx + b' }],
    sliders: [
      { name: 'm', label: 'Slope m', min: -3, max: 3, step: 0.5, start: 0 },
      { name: 'b', label: 'Start b', min: -4, max: 4, step: 1, start: 0 },
    ],
    points: [{ name: 'P', label: '(2, 3)', x: 2, y: 3, drag: 'none', step: 0.5 }],
    goal: { say: 'The line passes through (2, 3), for example with m = 1 and b = 1.', all: [{ value: 'f(2)', equals: 3 }] },
    why: 'At x = 2 the line is at 2m + b. Any m and b with 2m + b = 3 put it through the point.',
    hint: 'Find the height of the line at x = 2. Which slider lifts the whole line?',
  },
  advice: [
    'To have a line drawn, give only its equation: {"prompt": "Graph both lines.", "x": {"min": -3, "max": 7}, "y": {"min": -4, "max": 6}, "draw": ["2x + 3y = 12", "y = x - 1"]}. The equations stand under the question, so the prompt leaves them out. Leave out points, curves and goal too. Any two right points count, and after two lines the page asks where they meet.',
    'Use a plot when moving something teaches more than reading about it: slopes, shifts, stretches, where curves meet.',
    'A formula uses x, the slider names and points as A.x and A.y: "m*x + b", "a*(x - h)^2 + k", "sin(x)". Write 2x or 2*x.',
    'Each part of a goal is a formula that must equal a number: "f(2)" equals 3 means the curve f passes through (2, 3).',
    'When the axes measure something, name it on the axis with its unit, "x": {"min": 0, "max": 7, "label": "Stretch in cm"}, and keep the prompt to what to do.',
    'A slider also puts a handle on the curve, so the learner can pull the curve itself. Ask for what the curve should do, not for which slider to move.',
    'Draw shapes from points and they follow the learner: {"shape": "polygon", "of": ["A", "B", "C"]}, {"shape": "segment", "of": [[0, 0], "A"]}, {"shape": "circle", "of": ["O", "A"]}, {"shape": "angle", "of": ["A", "B", "C"], "measure": true} at corner B, and {"shape": "rise", "of": ["A", "B"]} for rise and run.',
    'A point with "on": "f" rides the curve f. A caption works out formulas as things move: "Area {B.x * C.y / 2}".',
    'Show what stays the same as live maths under the graph, each number in the colour of the line it measures. The result works itself out: {"ratios": [{"label": "sin 30°", "color": "violet", "over": {"value": "P.y", "name": "opposite", "color": "orange", "equals": 6}, "under": {"value": "2 * P.y", "name": "hypotenuse", "color": "blue"}}]}. "equals" is the number you ask for, which turns green.',
    'Where the learner moves a curve, write its equation live beside it: {"equation": "y = (x - {V.x:teal})^2 + {V.y:orange}"} with the curve "(x - V.x)^2 + V.y". The sign before a number turns with it.',
    'Say in "wrong" what their answer is and what it should be, with formulas in braces: "Opposite is {P.y}, and it should be 6."',
    'Start the sliders away from the goal. The checker refuses a goal already met at the start, or one no setting can reach.',
    'Let the learner place the points of a rule, each going only up and down: points with "drag": "y" at the values you ask for, one part of the goal for each, and the curve with "after": true, which is drawn through them at the end.',
    'Without a goal the page is for exploring: say in the prompt what to notice.',
  ],
}
