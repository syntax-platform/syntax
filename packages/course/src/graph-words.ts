// What the words of a page name on its graph: "where the two lines meet" is their crossing, "the vertex" the point where the
// curve turns. It is worked out from the graph, so nobody writes it down, and a thing that is not there once is not named.
import type { AloudWord } from './aloud.js'
import type { PageDoc } from './doc.js'
import { curvesAt, planeNames, plotInputShape, settled, startValues } from './lesson-types/plot.js'
import { sameWriting, type Pointed } from './point.js'

type Loose = Record<string, unknown>
interface Named { says: RegExp; at: Pointed }

const STEPS = 400
/** Where a function is zero, between two ends. */
function zerosOf(f: (x: number) => number, min: number, max: number): number[] {
  const found: number[] = [], step = (max - min) / STEPS, near = step * 1e-6
  const add = (x: number) => { if (!found.some(one => Math.abs(one - x) < step)) found.push(Math.round(x * 1e6) / 1e6) }
  for (let n = 0; n < STEPS; n++) {
    let [a, b] = [min + n * step, min + (n + 1) * step], [fa, fb] = [f(a), f(b)]
    if (!Number.isFinite(fa) || !Number.isFinite(fb)) continue
    if (Math.abs(fa) < 1e-9) { add(a); continue }
    if (Math.abs(fb) < 1e-9) { add(b); continue }
    if (fa * fb > 0) continue
    const jump = Math.abs(fa) + Math.abs(fb)
    while (b - a > near) { const middle = (a + b) / 2, at = f(middle); if (fa * at <= 0) b = middle; else { a = middle; fa = at } }
    // 1/x goes from below to above without being zero.
    if (Math.abs(f((a + b) / 2)) < jump) add((a + b) / 2)
  }
  return found
}
/** The one place where a curve turns. */
function turnOf(f: (x: number) => number, min: number, max: number): number | null {
  const small = (max - min) / STEPS / 10
  const turns = zerosOf(x => f(x + small) - f(x - small), min + small, max - small)
  return turns.length === 1 ? turns[0]! : null
}

const AXIS = '(?:the )?'
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** All that stands on the graph of a page and has a name people use. */
export function namedOnGraph(page: PageDoc): Named[] {
  const input = (page.input ?? {}) as Loose
  const plot = page.kind === 'plot' ? input : (Array.isArray(page.before) ? page.before : []).flatMap(part => ('plot' in part ? [part.plot as unknown as Loose] : []))[0]
  const read = plot && plotInputShape.safeParse({ ...plot, prompt: plot.prompt || '?' })
  if (!read?.success) return []
  const graph = read.data, { x, y } = graph, curves = curvesAt(graph, settled(graph, startValues(graph)))
  const seen = graph.curves.filter(({ after }) => !after), names = planeNames(graph)
  const one = (x0: number, y0: number): Pointed | null => (x0 >= x.min && x0 <= x.max && y0 >= y.min && y0 <= y.max ? { on: 'place', x: Math.round(x0 * 1e4) / 1e4, y: Math.round(y0 * 1e4) / 1e4 } : null)
  const found: Named[] = []
  const add = (says: RegExp, at: Pointed | null | undefined) => { if (at) found.push({ says, at }) }
  const only = (all: (Pointed | null)[]) => { const there = all.filter(at => at !== null); return there.length === 1 ? there[0] : null }

  const crossings = seen.flatMap((a, n) => seen.slice(n + 1).flatMap(b => zerosOf(at => curves[a.name]!(at) - curves[b.name]!(at), x.min, x.max).map(at => one(at, curves[a.name]!(at)))))
  const roots = seen.flatMap(({ name }) => zerosOf(curves[name]!, x.min, x.max).map(at => one(at, 0)))
  const starts = seen.map(({ name }) => (x.min <= 0 && x.max >= 0 ? one(0, curves[name]!(0)) : null))
  const turns = seen.map(({ name }) => { const at = turnOf(curves[name]!, x.min, x.max); return at === null ? null : one(at, curves[name]!(at)) })
  // An axis is crossed too, and that is said with its name.
  add(new RegExp(`\\b(?:cross(?:es|ing)?|hits|meets|touches) ${AXIS}x axis|\\bx intercept\\b|\\broot\\b`, 'i'), only(roots))
  add(new RegExp(`\\b(?:cross(?:es|ing)?|hits|meets|touches|starts on) ${AXIS}y axis|\\by intercept\\b`, 'i'), only(starts))
  add(/\b(?:meet|meets|intersects?|intersection|crossing|cross|crosses)\b(?! (?:the )?[xy] axis)/i, only(crossings))
  add(/\b(?:vertex|turning point|(?:highest|lowest) point|turns around)\b/i, only(turns))
  graph.points.forEach((_, n) => { const name = names.points[n]; if (name) add(new RegExp(`\\b${name.length > 2 ? '' : 'point '}${escaped(name)}\\b`), { on: 'part', name }) })
  graph.curves.forEach(({ formula }, n) => {
    const name = names.curves[n]
    if (!name) return
    if (/ /.test(name)) add(new RegExp(`\\b${escaped(name)}\\b`, 'i'), { on: 'part', name })
    add(new RegExp(`(?:^| )${escaped(`=${sameWriting(formula)}`)}(?= |$)`, 'i'), { on: 'part', name })
  })
  // Last, so that "crosses the x-axis" is the place where that happens.
  for (const name of [names.across, names.up]) if (name) add(new RegExp(`\\b${name}\\b`, 'i'), { on: 'part', name })
  return found
}

/** A word as it is compared: a sum without its spaces and what stands before its sign, and any other without its marks. */
const plainOf = ({ seen }: AloudWord) => {
  const sum = /^[("']*\$([^$]+)\$/.exec(seen)?.[1]
  if (sum?.includes('=')) return sameWriting(sum).replace(/^.*?(?==)/, '')
  return seen.replace(/[$*_`]/g, '').replace(/^["'“(]+|["'”).,;:!?]+$/g, '').replace(/^([xy])-(?=axis|intercept)/i, '$1 ')
}
/** What the words of a sentence name on the graph, by the number of the word that names it: the last one of its name. */
export function graphWords(words: readonly AloudWord[], named: readonly Named[]): Map<number, Pointed> {
  const found = new Map<number, Pointed>()
  const ends: number[] = []
  let text = ''
  for (const word of words) { text += `${text ? ' ' : ''}${plainOf(word)}`; ends.push(text.length) }
  for (const { says, at } of named) {
    const hit = says.exec(text)
    if (!hit) continue
    const n = ends.findIndex(end => end >= hit.index + hit[0].length)
    if (n >= 0 && !found.has(n)) found.set(n, at)
  }
  return found
}
