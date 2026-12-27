// What a sentence beside a drawing can speak of: words copied from it, or the name of a value and all that hangs on it.
import type { PartsOf } from '../figures/parts.js'
import { namesIn } from '../lesson-types/formula.js'
import { bracesIn, isRange, partsOf, ruleOf } from './machine.js'
import type { Picture, Thing } from './schema.js'

/** What is lit of one part: all of it, some of its lines, pieces or columns, or the letters from one place to another. */
export type Lit = true | { lines: number[] } | { letters: [from: number, to: number][] }
/** Each part that is lit, by the object that stands in the drawing. */
export type Lights = ReadonlyMap<object, Lit>
type Spot = { part: object; line?: number; letters?: [number, number] }

const DRAWN = new Set(['type', 'when', 'draw', 'left', 'right', 'bars', 'weights', 'name', 'says', 'title', 'lines', 'color', 'looks', 'of', 'what', 'hold', 'tap', 'unit', 'more', 'names', 'cells', 'down'])
const amountsOf = (value: unknown): unknown[] => (Array.isArray(value) ? value.flatMap(amountsOf) : value && typeof value === 'object' ? Object.values(value).flatMap(amountsOf) : [value])

/** Whether an amount follows from a value, by itself or by way of others. */
export function hangsOn(amount: unknown, name: string, picture: Picture): boolean {
  if (typeof amount !== 'string') return false
  const { names } = namesIn(ruleOf(amount))
  return names.has(name) || [...names].some(one => { const value = picture.values[one]; return value !== undefined && !isRange(value) && hangsOn(value, name, picture) })
}

/** Where words stand in a text, never in the middle of a longer word or number. No look behind: Safari before 16.4 cannot read it. */
function foundIn(text: string, on: string): [number, number][] {
  const found: [number, number][] = []
  for (let at = text.indexOf(on); on && at >= 0; at = text.indexOf(on, at + on.length)) {
    const [before, after] = [text.slice(0, at), text.slice(at + on.length)]
    const cut = (/^\p{L}/u.test(on) && /\p{L}$/u.test(before)) || (/^\d/.test(on) && /[\d.]$/.test(before)) || (/\p{L}$/u.test(on) && /^\p{L}/u.test(after)) || (/\d$/.test(on) && /^\.?\d/.test(after))
    if (!cut) found.push([at, at + on.length])
  }
  return found
}

interface Told { part: object; text: string; line?: number; /** A line of maths is lit letter by letter. */ letters?: true }
/** Every text of a drawing, from its first part to its last. */
function* textsOf(picture: Picture): Generator<Told> {
  const pieces = (part: object, texts: readonly string[], from = 0) => texts.map((text, i) => ({ part, text, line: from + i }))
  for (const thing of partsOf(picture.draw)) {
    if ('name' in thing && thing.name) yield { part: thing, text: thing.name }
    if (thing.type === 'card') yield* [...(thing.title ? pieces(thing, [thing.title], -1) : []), ...pieces(thing, thing.lines)]
    else if (thing.type === 'sum') yield { part: thing, text: thing.says, letters: true }
    else if (thing.type === 'table') yield* [...pieces(thing, thing.across), ...pieces(thing, thing.down, 100), ...pieces(thing, thing.cells.flat(), 1000)]
    else if (thing.type === 'row' && Array.isArray(thing.says)) yield* pieces(thing, thing.says)
    else if ('says' in thing && typeof thing.says === 'string') yield { part: thing, text: thing.says }
    if (thing.type === 'bars') for (const bar of thing.bars) yield { part: bar, text: bar.name }
    if (thing.type === 'beam') for (const weight of thing.weights) yield { part: weight, text: String(weight.weighs) }
  }
}

function* spotsOf(picture: Picture, on: string): Generator<Spot> {
  if (!Object.hasOwn(picture.values, on)) {
    for (const { part, text, line, letters } of textsOf(picture)) for (const found of foundIn(text, on)) { yield { part, line, ...(letters ? { letters: found } : {}) }; if (!letters) break }
    return
  }
  const hangs = (value: unknown) => amountsOf(value).some(one => hangsOn(one, on, picture))
  const written = (text: string) => bracesIn(text).some(rule => hangsOn(rule, on, picture))
  const parts = [...partsOf(picture.draw)].flatMap(thing => [thing, ...(thing.type === 'bars' ? thing.bars : thing.type === 'beam' ? thing.weights : [])] as Thing[])
  for (const part of parts) {
    if (part.type === 'sum') for (const { index, 0: brace } of part.says.matchAll(/\{[^{}]*\}/g)) { if (written(brace)) yield { part, letters: [index, index + brace.length] } }
    else if (part.type === 'card') for (const [line, text] of part.lines.entries()) { if (written(text)) yield { part, line } }
    else if (part.type !== 'table' && Object.entries(part).some(([key, value]) => !DRAWN.has(key) && hangs(value)) || ('says' in part && typeof part.says === 'string' && written(part.says))) yield { part }
  }
}

/** What `on` lights: everything it finds, or only the one that `nth` counts to. */
export function lightsOn(picture: Picture, on: string, nth?: number): Lights {
  const all = [...spotsOf(picture, on.trim())]
  const lit = new Map<object, Lit>()
  for (const { part, line, letters } of nth === undefined ? all : all.slice(nth - 1, nth)) {
    const now = lit.get(part)
    if (letters) lit.set(part, { letters: [...(now && now !== true && 'letters' in now ? now.letters : []), letters] })
    else if (line !== undefined && now !== true) lit.set(part, { lines: [...(now && 'lines' in now ? now.lines : []), line] })
    else if (line === undefined) lit.set(part, true)
  }
  return lit
}

/** All that can be spoken of, as it is written in `on`. */
export const canLight = (picture: Picture): string[] => [...new Set([...Object.keys(picture.values).filter(name => lightsOn(picture, name).size), ...[...textsOf(picture)].map(({ text }) => text.trim())])].filter(Boolean)

/** A part as a listener is told of it. */
function heardAs(part: Thing): string {
  const name = 'name' in part && part.name ? part.name : 'title' in part && part.title ? part.title : 'says' in part && typeof part.says === 'string' ? part.says : ''
  const plain = name.replace(/\{[^{}]*\}/g, '').replace(/\s+/g, ' ').trim()
  return plain || (part.type === 'row' ? `${part.of}s` : part.type === 'thing' ? part.what : part.type ?? 'part')
}

export const drawingParts: PartsOf<Picture> = {
  names: canLight,
  times: (picture, on) => [...spotsOf(picture, on.trim())].length,
  inWords: (picture, { on, nth }) => (Object.hasOwn(picture.values, on) ? [...new Set([...lightsOn(picture, on, nth).keys()].map(part => heardAs(part as Thing)))].slice(0, 3).join(', ') : on),
}
