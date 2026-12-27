// Graphs to choose from. Every one is drawn on the same axes, so only the curve tells them apart, and a wrong one is
// answered with a place where it leaves the right one.
import { sayNumber } from '../said-number.js'
import { curvesAt, type PlotInput } from '../lesson-types/plot.js'
import { GraphShown, plain } from './graph.js'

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

type Loose = Record<string, any>
/** The formula of a graph, in the ways an AI writes one: "y = x²", "x**2", { formula }, { curves: [{ formula }] }. */
function formulaIn(graph: unknown): string | null {
  const said = graph && typeof graph === 'object' ? (graph as Loose).formula ?? ((graph as Loose).curves?.length === 1 ? (graph as Loose).curves[0]?.formula : undefined) : graph
  return typeof said === 'string' && said.trim() ? plain(said).replace(/\*\*/g, '^') : null
}
const rangeIn = (range: unknown) => (Array.isArray(range) && range.length === 2 ? { min: range[0], max: range[1] } : range)

/** From small to large. The first that shows every curve, with the places where it turns, is the paper. */
const PAPERS = [[5, 5], [10, 10], [5, 20], [10, 20], [5, 50], [10, 50], [5, 100], [10, 100], [5, 200], [10, 200], [5, 500], [10, 500], [5, 1000], [10, 1000]] as const
/** A curve that turns more often than this is a wave, and no paper shows all of it. */
const MOST_TURNS = 2

function turnsOf(graph: PlotInput): (readonly [x: number, y: number])[] {
  const f = curveOf(graph)
  const { min, max } = graph.x
  const at = Array.from({ length: 401 }, (_, i) => min + ((max - min) * i) / 400).map(x => [x, f(x)] as const).filter(([, y], i, all) => !i || Math.abs(y - f(all[i - 1]![0])) > 1e-9)
  const turns = at.filter(([, y], i) => i > 0 && i < at.length - 1 && (y - at[i - 1]![1]) * (at[i + 1]![1] - y) < 0)
  return turns.length > MOST_TURNS ? [] : turns
}

/** What has to be seen of a graph: where it turns, or else where it crosses the middle. */
function landmarksOf(graph: PlotInput): (readonly [x: number, y: number])[] {
  const turns = turnsOf(graph)
  const start = [0, curveOf(graph)(0)] as const
  return turns.length || !Number.isFinite(start[1]) || graph.x.min > 0 || graph.x.max < 0 ? turns : [start]
}

function paperFor(input: GraphChoices): GraphChoices['axes'] {
  const { x: across, y: up } = input.axes ?? {}
  if (across && up) return input.axes
  const papers = PAPERS.flatMap(([wide, high]): Required<NonNullable<GraphChoices['axes']>>[] => {
    const x = across ?? { min: -wide, max: wide }
    const y = up ?? { min: -high, max: high }
    return x.min >= 0 && !up ? [{ x, y: { min: 0, max: high } }, { x, y }] : [{ x, y }]
  }).filter(axes => !graphsTrouble({ ...input, axes }))
  const landmarks = graphsOf({ ...input, axes: { ...input.axes, x: across ?? { min: -10, max: 10 } } })?.flatMap(landmarksOf) ?? []
  // Hours, or things sold: the right one is seen to the end of what is asked about.
  const right = across && across.min >= 0 ? graphsOf(input)?.[input.choices.findIndex((choice: Loose) => choice.right === true || (choice.id !== undefined && choice.id === input.answer))] : undefined
  const ends = right && across ? [across.min, across.max].map(curveOf(right)).filter(Number.isFinite) : []
  const inside = (value: number, { min, max }: Range) => value === min && !min || Math.min(value - min, max - value) >= (max - min) * 0.05
  /** A curve with only its tip on the paper is there, and still cannot be judged. */
  const wide = (paper: Required<NonNullable<GraphChoices['axes']>>) => graphsOf({ ...input, axes: paper })!.every(graph => {
    const f = curveOf(graph)
    const { x, y } = graph
    return Array.from({ length: 101 }, (_, i) => f(x.min + ((x.max - x.min) * i) / 100)).filter(up => up >= y.min && up <= y.max).length >= 15
  })
  const shown = papers.filter(wide)
  return (shown.length ? shown : papers).find(({ x, y }) => landmarks.every(([at, height]) => inside(at, x) && inside(height, y)) && ends.every(height => inside(height, y))) ?? shown[0] ?? papers[0] ?? input.axes
}

/** How a graph looks, for whoever has it read aloud: places it goes through, whole ones where there are any, and where
 *  it turns. */
function lookOf(graph: PlotInput, most = 4): string {
  const f = curveOf(graph)
  const { x, y } = graph
  const seen = Array.from({ length: Math.min(400, Math.floor(x.max) - Math.ceil(x.min) + 1) }, (_, i) => Math.ceil(x.min) + i)
    .map(at => [at, f(at)] as const).filter(([, up]) => up >= y.min && up <= y.max)
  const whole = seen.filter(([, up]) => isWhole(up))
  const places = whole.length > 1 ? whole : seen
  const turns = turnsOf(graph).filter(([, up]) => up >= y.min && up <= y.max)
  const spread = turns.length ? [0, 1] : Array.from({ length: most }, (_, n) => n / (most - 1))
  const told = [...new Set(spread.map(part => places[Math.round(part * (places.length - 1))]!))].filter(Boolean)
  const said = (value: number) => sayNumber(Math.round(value * 10) / 10 || 0)
  const all = [...new Map([...told, ...turns].map(([at, up]) => [said(at), [at, up] as const])).values()].sort((a, b) => a[0] - b[0])
  return `Goes through ${all.map(([at, up]) => `(${said(at)}, ${said(up)})`).join(', ')}`
}

/** "Graph B", or words of Syntax's own, which go stale when the graph is changed. */
const SAYS_NOTHING = /^(?:(?:graph|option|answer|choice)\s+\w|Goes through \(.*\))$/i

/** A page of graphs to choose from as an AI sends it, put as the page keeps it. What it leaves out is filled in: the
 *  paper, and the words that say how each graph looks. A label that is only a letter or the formula would tell whoever
 *  hears it nothing, or the answer. */
export function graphsWritten(sent: Loose): Loose {
  if (!Array.isArray(sent.choices) || !sent.choices.some((one: Loose) => one?.graph !== undefined || one?.formula !== undefined)) return sent
  const { x, y, axes: given, ...input } = sent
  const first = sent.choices.find((one: Loose) => one?.graph && typeof one.graph === 'object')?.graph
  const axes = { ...given, x: rangeIn(given?.x ?? x ?? first?.x), y: rangeIn(given?.y ?? y ?? first?.y) }
  // With a label of some kind on each, a refusal is about the graph that cannot be read.
  const choices = sent.choices.map((one: Loose, i: number) => {
    if (!one || typeof one !== 'object') return one
    const { formula, graph = formula, label = `Graph ${i + 1}`, ...rest } = one
    return { ...rest, label, ...(graph === undefined ? {} : { graph: formulaIn(graph) ?? graph }) }
  })
  const kept = Object.fromEntries(Object.entries(axes).filter(([, range]) => range !== undefined))
  let page = { ...input, choices, ...(Object.keys(kept).length ? { axes: kept } : {}) } as Loose & GraphChoices
  if (!choices.every((one: Loose) => typeof one?.graph === 'string')) return page
  const paper = paperFor(page)
  if (paper) page = { ...page, axes: paper }
  const graphs = graphsOf(page)
  if (!graphs) return page
  const empty = ({ label, graph }: Loose) => typeof label !== 'string' || label.trim().length < 3 || SAYS_NOTHING.test(label.trim()) || plain(label).replace(/\s/g, '') === graph.replace(/\s/g, '')
  const looks = graphs.map(graph => lookOf(graph))
  return { ...page, choices: choices.map((one: Loose, i: number) => (empty(one) ? { ...one, label: looks.indexOf(looks[i]!) === looks.lastIndexOf(looks[i]!) ? looks[i] : lookOf(graphs[i]!, 20) } : one)) }
}
