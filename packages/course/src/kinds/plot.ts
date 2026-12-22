// A plot the learner changes: sliders and draggable points, curves drawn from them, and an optional
// goal the checker can verify ("make the line pass through (2, 3)"). Everything is plain data, so an
// AI can write it. Curves and goals are short formulas worked out by the small calculator below,
// which only knows numbers, names and a few functions: nothing in a course is ever run as code.
import { z } from 'zod'
import type { KindDeclaration } from '../kinds.js'

// ---------------------------------------------------------------------------------------------
// The calculator

type Node =
  | { t: 'num'; v: number }
  | { t: 'name'; name: string }
  | { t: 'neg'; a: Node }
  | { t: 'bin'; op: '+' | '-' | '*' | '/' | '^'; a: Node; b: Node }
  | { t: 'call'; fn: string; args: Node[] }

const FUNCTIONS: Record<string, { arity: number; run: (...args: number[]) => number }> = {
  sin: { arity: 1, run: Math.sin },
  cos: { arity: 1, run: Math.cos },
  tan: { arity: 1, run: Math.tan },
  sqrt: { arity: 1, run: Math.sqrt },
  abs: { arity: 1, run: Math.abs },
  exp: { arity: 1, run: Math.exp },
  ln: { arity: 1, run: Math.log },
  log: { arity: 1, run: Math.log10 },
  floor: { arity: 1, run: Math.floor },
  round: { arity: 1, run: Math.round },
  min: { arity: 2, run: Math.min },
  max: { arity: 2, run: Math.max },
}
const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E }

type Token = { k: 'num'; v: number } | { k: 'name'; v: string } | { k: 'op'; v: string }

function tokenize(text: string): Token[] {
  const out: Token[] = []
  let i = 0
  while (i < text.length) {
    const c = text[i]!
    if (c === ' ' || c === '\t') {
      i += 1
      continue
    }
    const number = /^(\d+\.?\d*|\.\d+)/.exec(text.slice(i))
    if (number) {
      out.push({ k: 'num', v: Number(number[1]) })
      i += number[1]!.length
      continue
    }
    const name = /^[A-Za-z][A-Za-z0-9_]*(\.[xy])?/.exec(text.slice(i))
    if (name) {
      out.push({ k: 'name', v: name[0] })
      i += name[0].length
      continue
    }
    // The minus sign people paste from documents is read as a minus.
    const op = c === '−' ? '-' : c === '×' ? '*' : c
    if ('+-*/^(),'.includes(op)) {
      out.push({ k: 'op', v: op })
      i += 1
      continue
    }
    throw new Error(`"${c}" cannot be used in a formula. Use numbers, names, + - * / ^ and brackets.`)
  }
  return out
}

/** Reads a formula. Throws a plain sentence when it cannot. `2x` and `3(x + 1)` mean times. */
export function parseFormula(text: string): Node {
  const tokens = tokenize(text)
  let at = 0
  const peek = () => tokens[at]
  const isOp = (v: string) => peek()?.k === 'op' && peek()!.v === v

  function primary(): Node {
    const token = tokens[at]
    if (!token) throw new Error('The formula ends too early.')
    at += 1
    if (token.k === 'num') return { t: 'num', v: token.v }
    if (token.k === 'name') {
      if (isOp('(')) {
        at += 1
        const args: Node[] = []
        if (!isOp(')')) {
          args.push(sum())
          while (isOp(',')) {
            at += 1
            args.push(sum())
          }
        }
        if (!isOp(')')) throw new Error(`A bracket after "${token.v}(" is not closed.`)
        at += 1
        return { t: 'call', fn: token.v, args }
      }
      return { t: 'name', name: token.v }
    }
    if (token.v === '(') {
      const inner = sum()
      if (!isOp(')')) throw new Error('A bracket is not closed.')
      at += 1
      return inner
    }
    if (token.v === '-') return { t: 'neg', a: power() }
    if (token.v === '+') return power()
    throw new Error(`"${token.v}" is in the wrong place.`)
  }

  function power(): Node {
    const base = primary()
    if (isOp('^')) {
      at += 1
      return { t: 'bin', op: '^', a: base, b: unary() }
    }
    return base
  }

  function unary(): Node {
    if (isOp('-')) {
      at += 1
      return { t: 'neg', a: unary() }
    }
    if (isOp('+')) {
      at += 1
      return unary()
    }
    return power()
  }

  function product(): Node {
    let left = unary()
    for (;;) {
      if (isOp('*') || isOp('/')) {
        const op = peek()!.v as '*' | '/'
        at += 1
        left = { t: 'bin', op, a: left, b: unary() }
        continue
      }
      // Written side by side, two things multiply: 2x, 3(x + 1), (x + 1)(x - 1).
      const next = peek()
      if (next && (next.k === 'name' || next.k === 'num' || (next.k === 'op' && next.v === '('))) {
        left = { t: 'bin', op: '*', a: left, b: power() }
        continue
      }
      return left
    }
  }

  function sum(): Node {
    let left = product()
    while (isOp('+') || isOp('-')) {
      const op = peek()!.v as '+' | '-'
      at += 1
      left = { t: 'bin', op, a: left, b: product() }
    }
    return left
  }

  if (tokens.length === 0) throw new Error('The formula is empty.')
  const node = sum()
  if (at < tokens.length) throw new Error(`"${(tokens[at] as Token).v}" is in the wrong place.`)
  return node
}

/** The names a formula uses, and the functions it calls. */
function namesIn(node: Node, names = new Set<string>(), calls = new Set<string>()): { names: Set<string>; calls: Set<string> } {
  if (node.t === 'name') names.add(node.name)
  else if (node.t === 'neg') namesIn(node.a, names, calls)
  else if (node.t === 'bin') {
    namesIn(node.a, names, calls)
    namesIn(node.b, names, calls)
  } else if (node.t === 'call') {
    calls.add(node.fn)
    for (const arg of node.args) namesIn(arg, names, calls)
  }
  return { names, calls }
}

type Curves = Record<string, (x: number) => number>

function evaluate(node: Node, values: Record<string, number>, curves: Curves): number {
  switch (node.t) {
    case 'num':
      return node.v
    case 'name':
      return node.name in values ? values[node.name]! : (CONSTANTS[node.name] ?? NaN)
    case 'neg':
      return -evaluate(node.a, values, curves)
    case 'bin': {
      const a = evaluate(node.a, values, curves)
      const b = evaluate(node.b, values, curves)
      if (node.op === '+') return a + b
      if (node.op === '-') return a - b
      if (node.op === '*') return a * b
      if (node.op === '/') return a / b
      return a ** b
    }
    case 'call': {
      const args = node.args.map(arg => evaluate(arg, values, curves))
      const curve = curves[node.fn]
      if (curve) return curve(args[0] ?? NaN)
      return FUNCTIONS[node.fn]?.run(...args) ?? NaN
    }
  }
}

// ---------------------------------------------------------------------------------------------
// The page's input

const Name = z
  .string()
  .regex(/^[A-Za-z][A-Za-z0-9_]{0,15}$/, 'A name is a letter, then letters, digits or _ (at most 16): "m", "b", "A".')
const Short = (most: number) => z.string().trim().min(1).max(most)
const Range = z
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
  })
  .strict()

const Curve = z
  .object({
    /** The curve's name, so a goal can use it: f(2) is the curve's height at x = 2. */
    name: Name.default('f'),
    formula: Short(120),
    label: Short(40).optional(),
    color: Color.optional(),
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
    of: z.array(Place).min(2).max(8),
    label: Short(40).optional(),
    color: Color.optional(),
    dashed: z.boolean().optional(),
    /** Show its length, radius or degrees, kept up to date as it moves. */
    measure: z.boolean().optional(),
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
    curves: z.array(Curve).max(3, 'Draw at most 3 curves.').default([]),
    sliders: z.array(Slider).max(3, 'Give at most 3 sliders.').default([]),
    points: z.array(Point).max(6, 'Give at most 6 points.').default([]),
    /** Drawn from the points and sliders, so they follow the learner's hand. */
    shapes: z.array(Shape).max(8, 'Draw at most 8 shapes.').optional(),
    /** False leaves only the axes, for a picture that is about its shape. */
    grid: z.boolean().optional(),
    /** One line under the plot. A formula in braces is worked out live: "Area {B.x * C.y / 2}". */
    caption: Short(120).optional(),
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

/** A curve is drawn again for every move of a slider, so its formula is read once. */
const read = new Map<string, Node>()
function formulaOf(text: string): Node {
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
    let node: Node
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

const workOut = (text: string, values: Record<string, number>, curves: Curves): number => {
  try { return evaluate(formulaOf(text), values, curves) } catch { return NaN }
}

/** The shapes where they stand for these values. One with a corner that cannot be worked out is left out. */
export function shapesAt(input: PlotInput, values: Record<string, number>): PlacedShape[] {
  const curves = curvesAt(input, values)
  const number = (value: number | string) => (typeof value === 'number' ? value : workOut(value, values, curves))
  return (input.shapes ?? []).map(shape => ({
    ...shape,
    at: shape.of.map((place): [number, number] => typeof place === 'string'
      ? [values[`${place}.x`] ?? NaN, values[`${place}.y`] ?? NaN]
      : [number(place[0]), number(place[1])]),
  })).filter(shape => shape.at.flat().every(Number.isFinite))
}

const BRACES = /\{([^{}]+)\}/g

/** The caption with its formulas worked out. */
export function captionAt(input: PlotInput, values: Record<string, number>): string {
  const curves = curvesAt(input, values)
  return (input.caption ?? '').replace(BRACES, (_, formula: string) => {
    const value = workOut(formula, values, curves)
    return Number.isFinite(value) ? String(Math.round(value * 100) / 100).replace('-', '\u2212') : '?'
  })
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
    if (moves.x) out.push({ key: `${point.name}.x`, options: grid(Math.ceil(input.x.min / point.step) * point.step, input.x.max, point.step) })
    if (moves.y) out.push({ key: `${point.name}.y`, options: grid(Math.ceil(input.y.min / point.step) * point.step, input.y.max, point.step) })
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

export const plotInput = plotInputShape.superRefine((input, ctx) => {
  const say = (code: keyof typeof plotFixes, path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message, params: { code, fix: plotFixes[code] } })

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

  const known = new Set<string>([...input.sliders.map(s => s.name), ...input.points.flatMap(p => [`${p.name}.x`, `${p.name}.y`])])
  const curveNames: string[] = []
  const checkFormula = (text: string, path: (string | number)[], usesX: boolean): boolean => {
    let node: Node
    try {
      node = parseFormula(text)
    } catch (error) {
      say('plot-formula', path, `This formula cannot be read: ${(error as Error).message}`)
      return false
    }
    const used = namesIn(node)
    for (const name of used.names) {
      if (name === 'x' && usesX) continue
      if (known.has(name) || name in CONSTANTS) continue
      const hint = name === 'x' ? 'A goal cannot use x: use a curve at a number instead, like f(2).' : `Use a slider name, a point like A.x or A.y, or x.`
      say('plot-unknown-name', path, `"${name}" is not a slider, a point or a constant. ${hint}`)
      return false
    }
    for (const call of used.calls) {
      if (call in FUNCTIONS || curveNames.includes(call)) continue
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
})

export const plotKind: KindDeclaration<PlotInput, Record<string, number>> = {
  kind: 'plot',
  purpose:
    'The learner moves sliders or drags points and watches curves change. With a goal, they change it until the goal is met; without one, they explore.',
  task: 'Move it until it fits',
  warnWithoutWhy: true,
  input: plotInput as unknown as z.ZodType<PlotInput>,
  question: {
    answer: z.record(z.string(), z.number()),
    begin: startValues,
    graded: q => !!q.goal,
    valid(q, a) {
      const start = startValues(q)
      return Object.keys(start).length === Object.keys(a).length && Object.keys(start).every(key => Object.hasOwn(a, key)) &&
        q.sliders.every(s => a[s.name]! >= s.min && a[s.name]! <= s.max) &&
        q.points.every(p => (['x', 'y'] as const).every(axis => {
          const value = a[`${p.name}.${axis}`]!
          if (p.on && axis === 'y') return true
          return movesOf(p)[axis] ? value >= q[axis].min && value <= q[axis].max : value === p[axis]
        }))
    },
    canCheck: (q, a) => Object.entries(startValues(q)).some(([key, value]) => a[key] !== value),
    judge(q, a) {
      const result = judgePlot(q, a)
      const count = result.of > 1 ? `${result.met} of ${result.of} parts of the goal are met.` : ''
      return result.right ? { outcome: 'right' } : { outcome: 'wrong', note: [count, q.hint].filter(Boolean).join(' ') }
    },
    reveal: (q, a) => solvePlot(q).values ?? a,
    rightWords: q => q.goal?.say ?? '',
    why: q => q.why ?? '',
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
    'Use a plot when moving something teaches more than reading about it: slopes, shifts, stretches, where curves meet.',
    'A formula uses x, the slider names and points as A.x and A.y: "m*x + b", "a*(x - h)^2 + k", "sin(x)". Write 2x or 2*x.',
    'Each part of a goal is a formula that must equal a number: "f(2)" equals 3 means the curve f passes through (2, 3).',
    'When the axes measure something, name it on the axis with its unit, "x": {"min": 0, "max": 7, "label": "Stretch in cm"}, and keep the prompt to what to do.',
    'A slider also puts a handle on the curve, so the learner can pull the curve itself. Ask for what the curve should do, not for which slider to move.',
    'Draw shapes from points and they follow the learner: {"shape": "polygon", "of": ["A", "B", "C"]}, {"shape": "segment", "of": [[0, 0], "A"]}, {"shape": "circle", "of": ["O", "A"]}, {"shape": "angle", "of": ["A", "B", "C"], "measure": true} at corner B, and {"shape": "rise", "of": ["A", "B"]} for rise and run.',
    'A point with "on": "f" rides the curve f. A caption works out formulas as things move: "Area {B.x * C.y / 2}".',
    'Start the sliders away from the goal. The checker refuses a goal already met at the start, or one no setting can reach.',
    'Without a goal the page is for exploring: say in the prompt what to notice.',
  ],
}
