// Graphs to choose from. Every one is drawn on the same axes, so only the curve tells them apart, and a wrong one is
// answered with a place where it leaves the right one.
import { sayNumber } from '../said-number.js'
import { curvesAt, type PlotInput } from '../kinds/plot.js'
import { GraphShown } from './graph.js'

interface Range { min: number; max: number }
export interface GraphChoices {
  choices: { id: string; label: string; graph?: string }[]
  answer: string
  axes?: { x?: Range; y?: Range }
}
/** At `x` the graph is at `is`, and the right one is at `should`. */
export interface Parting { x: number; is: number; should: number }

const graphed = new WeakMap<object, PlotInput[] | null>()

function read({ choices, axes }: GraphChoices): PlotInput[] | null {
  if (!choices.every(choice => choice.graph)) return null
  const drawn = choices.map(({ graph }) => GraphShown.safeParse({ ...axes, curves: [{ name: 'f', formula: graph }] }))
  return drawn.every(one => one.success) ? drawn.map(one => one.data!) : null
}

/** The graph of each answer, in their order, or null where the answers are words. */
export function graphsOf(input: GraphChoices): PlotInput[] | null {
  if (!graphed.has(input)) graphed.set(input, read(input))
  return graphed.get(input)!
}

const curveOf = (plot: PlotInput) => curvesAt(plot, {}).f!
const isWhole = (value: number) => Math.abs(value - Math.round(value)) < 1e-9
/** Closer than this part of the height, two curves look like one. */
const APART = 0.08

/** Where two graphs are seen to part: at a whole place near the middle, whole heights first, both on the paper. */
function partingOf(plot: PlotInput, right: PlotInput): Parting | null {
  const { x, y } = plot
  const [mine, theirs] = [curveOf(plot), curveOf(right)]
  const whole = Array.from({ length: Math.min(400, Math.floor(x.max) - Math.ceil(x.min) + 1) }, (_, i) => Math.ceil(x.min) + i)
  const between = Array.from({ length: 41 }, (_, i) => x.min + ((x.max - x.min) * i) / 40)
  const middle = Math.min(x.max, Math.max(x.min, 0))
  const seen = (value: number) => value >= y.min && value <= y.max
  const apart = [...whole.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle) || b - a), ...between]
    .map(at => ({ x: at, is: mine(at), should: theirs(at) }))
    .filter(({ is, should }) => Number.isFinite(is) && Number.isFinite(should) && Math.abs(is - should) >= (y.max - y.min) * APART)
  const both = apart.filter(({ is, should }) => seen(is) && seen(should))
  return both.find(({ x: at, is, should }) => isWhole(at) && isWhole(is) && isWhole(should)) ?? both[0] ?? apart.find(({ is, should }) => seen(is) || seen(should)) ?? null
}

/** Where a wrong graph leaves the right one, or null for the right one and for answers in words. */
export function partingFrom(input: GraphChoices, id: string): Parting | null {
  const at = input.choices.findIndex(choice => choice.id === id)
  const right = input.choices.findIndex(choice => choice.id === input.answer)
  const graphs = at < 0 || right < 0 || at === right ? null : graphsOf(input)
  return graphs && partingOf(graphs[at]!, graphs[right]!)
}

export function partingInWords(input: GraphChoices, id: string): string | null {
  const place = partingFrom(input, id)
  return place && `At x = ${sayNumber(place.x)} this graph is at ${sayNumber(place.is)}. It should be at ${sayNumber(place.should)}.`
}

/** Why these answers cannot be drawn as graphs, or null. `at` is the choice it is about. */
export function graphsTrouble(input: GraphChoices): { at?: number; message: string } | null {
  const { choices, axes } = input
  const words = choices.filter(choice => !choice.graph)
  if (words.length === choices.length) return axes ? { message: '"axes" is for answers that are graphs. Give every answer a "graph", or leave "axes" out.' } : null
  if (words.length) return { at: choices.indexOf(words[0]!), message: `"${words[0]!.label}" has no "graph", and other answers have one. Give every answer a "graph", or none.` }
  if (choices.length !== 2 && choices.length !== 4) return { message: `Give two or four graphs to choose from, not ${choices.length}.` }
  for (const [at, { graph }] of choices.entries()) {
    const drawn = GraphShown.safeParse({ ...axes, curves: [{ name: 'f', formula: graph }] })
    if (!drawn.success) return { at, message: `The graph "${graph}" cannot be drawn. Write only what stands after "y =", with x as its letter, such as "2x^2 - 4". ${drawn.error.issues[0]!.message}` }
  }
  const graphs = graphsOf(input)!
  for (const [at, graph] of graphs.entries()) {
    const { x, y } = graph
    const f = curveOf(graph)
    const seen = Array.from({ length: 81 }, (_, i) => f(x.min + ((x.max - x.min) * i) / 80)).filter(value => value >= y.min && value <= y.max).length
    if (seen < 6) return { at, message: `Almost nothing of "${choices[at]!.graph}" is on the paper, which goes from ${x.min} to ${x.max} across and ${y.min} to ${y.max} up. Set "axes" so that it is seen.` }
    const twin = graphs.findIndex((other, i) => i < at && !partingOf(graph, other))
    if (twin >= 0) return { at, message: `"${choices[twin]!.graph}" and "${choices[at]!.graph}" look the same on this paper, so nobody can tell them apart.` }
  }
  return null
}
