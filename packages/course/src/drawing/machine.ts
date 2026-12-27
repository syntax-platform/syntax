// A drawing at work: what every name is worth for what the learner has done, and which settings are right.
import { evaluate, missBy, namesIn, parseRule, type Formula, type Value, type Values } from '../lesson-types/formula.js'
import { sayNumber } from '../said-number.js'
import type { Said } from '../lesson-types.js'
import type { Amount, BeamThing, Picture, Place, Range, Thing } from './schema.js'

/** What the learner has done: the number of each value they move, and which pieces of each row they have tapped. */
export type Doing = Record<string, number | number[]>
export const MOST_DOINGS = 20_000
/** With more pieces than this, a goal may only ask how many. */
export const MOST_PICKED = 12

const TURNS = new Set(['sin', 'cos', 'tan'])
/** In a drawing every angle is in degrees. */
function inDegrees(node: Formula): Formula {
  if (node.t === 'call') {
    const args = node.args.map(inDegrees)
    return { ...node, args: TURNS.has(node.fn) && args[0] ? [{ t: 'bin', op: '*', a: args[0], b: { t: 'num', v: Math.PI / 180 } }] : args }
  }
  if ('b' in node) return { ...node, a: inDegrees(node.a), b: inDegrees(node.b) } as Formula
  return 'a' in node ? { ...node, a: inDegrees(node.a) } as Formula : node
}
const read = new Map<string, Formula>()
/** A formula of a drawing, read once. Throws a plain sentence when it cannot be read. */
export function ruleOf(text: string): Formula {
  let rule = read.get(text)
  if (!rule) {
    rule = inDegrees(parseRule(text))
    if (read.size > 2000) read.clear()
    read.set(text, rule)
  }
  return rule
}
export const isRange = (value: Range | Amount): value is Range => typeof value === 'object'

const inTurn = new WeakMap<object, [string, Range | Amount][]>()
/** The values, each after those it follows from. A saved course does not keep the order they were written in. */
export function valuesOf({ values }: Picture): [string, Range | Amount][] {
  const known = inTurn.get(values)
  if (known) return known
  const seen = new Set<string>()
  const sorted: [string, Range | Amount][] = []
  const add = (name: string) => {
    if (seen.has(name) || !Object.hasOwn(values, name)) return
    seen.add(name)
    const value = values[name]!
    if (typeof value === 'string') try { namesIn(ruleOf(value)).names.forEach(add) } catch { /* The check says what cannot be read. */ }
    sorted.push([name, value])
  }
  Object.keys(values).forEach(add)
  inTurn.set(values, sorted)
  return sorted
}

/** Every part of a drawing, also those inside another. */
export function* partsOf(draw: readonly Thing[]): Generator<Thing> {
  for (const thing of draw) {
    yield thing
    if (thing.type === 'turn' || thing.type === 'beside') yield* partsOf(thing.draw as Thing[])
    if (thing.type === 'balance') yield* partsOf([...thing.left, ...thing.right])
  }
}

export interface Taps { name: string; count: number; /** Tapping one lets go of the other. */ one?: true }
/** A line of maths cut at its [ ]: each part, and which piece to tap it is. */
export function pickedParts(says: string): { text: string; piece: number | null }[] {
  let piece = 0
  return says.split(/(\[[^\]]*\])/).filter(Boolean).map(text => (/^\[.*\]$/.test(text) ? { text: text.slice(1, -1), piece: piece++ } : { text, piece: null }))
}
/** What can be tapped, and how many pieces each has. */
export function tapsOf({ draw }: Picture): Taps[] {
  return [...partsOf(draw)].flatMap(thing => {
    if (!('tap' in thing) || !thing.tap) return []
    const count = thing.type === 'thing' ? 1 : thing.type === 'circle' ? thing.parts ?? 1
      : thing.type === 'table' ? thing.cells.flat().filter(cell => !cell.trim()).length
        : thing.type === 'row' ? (typeof thing.count === 'number' ? thing.count : NaN)
            : thing.type === 'sum' ? pickedParts(thing.says).filter(part => part.piece !== null).length : 0
    return [{ name: thing.tap, count, ...(thing.type === 'sum' ? { one: true as const } : {}) }]
  })
}

const cleanly = (value: number) => Math.round(value * 1e9) / 1e9
export function stopsOf({ from, to, step }: Range): number[] {
  return Array.from({ length: Math.max(0, Math.min(1000, Math.floor((to - from) / step + 1e-6))) + 1 }, (_, i) => cleanly(from + i * step))
}
export const rangesOf = ({ values, draw }: Picture): [string, Range][] => {
  const tapped = new Set([...partsOf(draw)].map(thing => ('tap' in thing ? thing.tap : undefined)))
  return Object.entries(values).flatMap(([name, value]) => (isRange(value) && !tapped.has(name) ? [[name, value] as [string, Range]] : []))
}

export function beginDoing(picture: Picture): Doing {
  return Object.fromEntries([...rangesOf(picture).map(([name, range]) => [name, range.start ?? range.from]), ...tapsOf(picture).map(({ name }) => [name, []])]) as Doing
}

export interface Check { checked: boolean; solved?: boolean; said?: Said }
/** Every name with its value. `said` is what an answer under the picture says, once it has been checked. */
export function worthOf(picture: Picture, doing: Doing, { checked, solved = false, said }: Check): Values {
  const worth: Values = { checked, solved }
  if (typeof said === 'number' || typeof said === 'string') worth.answer = said
  else if (said && !Array.isArray(said)) Object.assign(worth, said)
  for (const { name, count } of tapsOf(picture)) {
    const on = Array.isArray(doing[name]) ? doing[name] : []
    worth[name] = on.length
    for (let i = 0; i < count; i += 1) worth[`${name}_${i + 1}`] = on.includes(i) ? 1 : 0
  }
  for (const [name, value] of valuesOf(picture)) {
    if (isRange(value)) worth[name] ??= doing[name] as number ?? value.start ?? value.from
    else worth[name] = amountOf(value, worth, true)
  }
  for (const thing of partsOf(picture.draw)) {
    if (thing.type !== 'beam' && thing.type !== 'balance') continue
    const [left, right] = thing.type === 'beam' ? pullsOf(thing, worth) : [thing.left, thing.right].map(rows => rows.reduce((sum, row) => sum + (amountOf(row.count, worth) - (row.tap ? Number(worth[row.tap]) : 0)) * (row.worth === undefined ? 1 : amountOf(row.worth, worth)), 0))
    worth.level = Math.abs(left! - right!) < 1e-6
  }
  return worth
}
/** What pulls on each side of the thread: how heavy, times how many marks away. */
export function pullsOf({ hung, weights }: BeamThing, worth: Values): [left: number, right: number] {
  const from = amountOf(hung, worth)
  const sides: [number, number] = [0, 0]
  for (const { at, weighs } of weights) { const far = amountOf(at, worth) - from; sides[far < 0 ? 0 : 1] += Math.abs(far) * weighs }
  return sides
}
export function amountOf(amount: Amount, worth: Values, raw: true): Value
export function amountOf(amount: Amount, worth: Values): number
export function amountOf(amount: Amount, worth: Values, raw?: true): Value {
  const value = typeof amount === 'number' ? amount : evaluate(ruleOf(amount), worth)
  return raw ? value : Number(value)
}
export const isTrue = (rule: string | undefined, worth: Values): boolean => rule === undefined || evaluate(ruleOf(rule), worth) === true || evaluate(ruleOf(rule), worth) === 1

const RAD = Math.PI / 180
export function placeOf(place: Place, worth: Values): [number, number] {
  if (Array.isArray(place)) return [amountOf(place[0], worth), amountOf(place[1], worth)]
  const [x, y] = place.from ? [amountOf(place.from[0], worth), amountOf(place.from[1], worth)] : [0, 0]
  const [angle, far] = [amountOf(place.angle, worth) * RAD, amountOf(place.far, worth)]
  return [x + far * Math.cos(angle), y + far * Math.sin(angle)]
}

/** The formulas that stand in words between { }. */
export const bracesIn = (text: string): string[] => [...text.matchAll(/\{([^{}]*)\}/g)].map(found => found[1]!)
export const fillWords = (text: string, worth: Values): string => text.replace(/\{([^{}]*)\}/g, (_, rule: string) => {
  const value = evaluate(ruleOf(rule), worth)
  return typeof value === 'number' ? (Number.isFinite(value) ? sayNumber(Math.round(value * 100) / 100) : '?') : typeof value === 'boolean' ? (value ? 'yes' : 'no') : value
})

/** Which names each formula of a goal picks out one by one: name_3. */
const picks = (goal: Formula, name: string) => [...namesIn(goal).names].some(one => new RegExp(`^${name}_\\d+$`).test(one))
const chosen = (bits: number, count: number) => Array.from({ length: count }, (_, i) => i).filter(i => bits & (1 << i))

function optionsOf(picture: Picture, goal: Formula): [string, (number | number[])[]][] {
  return [
    ...rangesOf(picture).map(([name, range]) => [name, stopsOf(range)] as [string, number[]]),
    ...tapsOf(picture).map(({ name, count, one }) => [name, one ? Array.from({ length: count + 1 }, (_, i) => (i ? [i - 1] : [])) : picks(goal, name) && count <= MOST_PICKED
      ? Array.from({ length: 1 << count }, (_, bits) => chosen(bits, count))
      : Array.from({ length: count + 1 }, (_, n) => Array.from({ length: n }, (_, i) => i))] as [string, number[][]]),
  ]
}
/** How many different things the learner can do, as far as the goal can tell them apart. */
export const doingsIn = (picture: Picture, goal: Formula): number => optionsOf(picture, goal).reduce((all, [, options]) => all * options.length, 1)
export function* doingsOf(picture: Picture, goal: Formula): Generator<Doing> {
  const all = optionsOf(picture, goal)
  const at = all.map(() => 0)
  for (;;) {
    yield Object.fromEntries(all.map(([name, options], i) => [name, options[at[i]!]!]))
    let i = 0
    for (; i < at.length; i += 1) {
      at[i]! += 1
      if (at[i]! < all[i]![1].length) break
      at[i] = 0
    }
    if (i === at.length) return
  }
}

export const meetsGoal = (picture: Picture, goal: string, doing: Doing): boolean => evaluate(ruleOf(goal), worthOf(picture, doing, { checked: false })) === true

const size = (one: number | number[]) => (Array.isArray(one) ? one.length : one)
/** How far one thing done is from another, each value on its own range. */
function farFrom(picture: Picture, a: Doing, b: Doing): number {
  const ranges = Object.fromEntries(rangesOf(picture))
  return Object.keys(a).reduce((sum, name) => sum + Math.abs(size(a[name]!) - size(b[name]!)) / (ranges[name] ? ranges[name].to - ranges[name].from || 1 : 1), 0)
}
export interface Found { right: Doing | null; rights: number; nearest: Doing; all: number }
/** What is right, found by trying everything: of several, the one nearest to where the learner starts. */
export function solve(picture: Picture, goalText: string): Found {
  const goal = ruleOf(goalText)
  const start = beginDoing(picture)
  const found: Found = { right: null, rights: 0, nearest: start, all: 0 }
  let near = Infinity, miss = Infinity
  for (const doing of doingsOf(picture, goal)) {
    found.all += 1
    const worth = worthOf(picture, doing, { checked: false })
    if (evaluate(goal, worth) === true) {
      found.rights += 1
      const far = farFrom(picture, doing, start)
      if (far < near) [near, found.right] = [far, doing]
    } else if (!found.right) {
      const far = missBy(goal, worth)
      if (far < miss) [miss, found.nearest] = [far, doing]
    }
  }
  return found
}
