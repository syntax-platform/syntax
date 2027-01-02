// Where everything in a drawing stands. What has a place is on one scale, the largest on which all of it fits whatever
// the learner does; what has a size of its own (a number, a lamp) keeps it on every screen. No page is measured here.
import { amountOf, beginDoing, hangsOn, isTrue, partsOf, placeOf, rangesOf, stopsOf, worthOf, type Doing, type Picture, type Place, type Placed, type Thing } from '@syntax-platform/course'
import type { Point } from '../core/useHold'
import { clamp, type Numbers } from '../core/stepping'

type Worth = ReturnType<typeof worthOf>
/** Where the places inside a thing that turns are counted from, and how far it is turned. */
export interface Ground { x: number; y: number; turn: number }
export const FLAT: Ground = { x: 0, y: 0, turn: 0 }
export interface Laid { thing: Exclude<Placed, { type: 'turn' }>; ground: Ground; key: string }

const RAD = Math.PI / 180
export function onGround(place: Place, worth: Worth, { x, y, turn }: Ground): [number, number] {
  const [a, b] = placeOf(place, worth)
  if (!turn) return [x + a, y + b]
  const [cos, sin] = [Math.cos(turn * RAD), Math.sin(turn * RAD)]
  return [x + a * cos - b * sin, y + a * sin + b * cos]
}

export const isPlaced = (thing: Thing): thing is Placed => !['row', 'card', 'bars', 'balance', 'beam', 'sum', 'table', 'beside'].includes(thing.type)

/** Everything with a place, one after the other, with what turns taken apart. */
export function lay(things: readonly Placed[], worth: Worth, ground = FLAT, key = ''): Laid[] {
  return things.flatMap((thing, i): Laid[] => {
    if (thing.type !== 'turn') return [{ thing, ground, key: `${key}${i}` }]
    const [x, y] = onGround(thing.at, worth, ground)
    return lay(thing.draw as Placed[], worth, { x, y, turn: ground.turn + amountOf(thing.angle, worth) }, `${key}${i}.`)
  })
}

export interface Look { wide: number; phone: boolean; number: number; object: number; /** A key stands on a ruler, and its numbers stand lower for it. */ low: boolean; /** A figure with its sizes written on it: its numbers are what is read, so they are large and it stays small. */ most?: number }
export const lookOf = (w: number, low: boolean): Look => { const phone = w < 560; return { wide: w, phone, number: phone ? 18 : 22, object: phone ? 56 : 80, low } }

/** A point of the drawing with the room in pixels that is needed round it. */
interface Mark { x: number; y: number; l: number; r: number; t: number; b: number }
const mark = ([x, y]: [number, number], l = 6, t = l, r = l, b = t): Mark => ({ x, y, l, r, t, b })
const wideOf = (text: string, size: number) => [...text].reduce((sum, letter) => sum + (/[ijlI.,'():;|! ]/.test(letter) ? 0.32 : /[mwMW]/.test(letter) ? 0.9 : 0.6), 0) * size
export const STANDS = new Set(['person', 'weight', 'car', 'cup', 'house', 'tree'])

export type Dial = Extract<Placed, { type: 'dial' }>
export const MIDDLE: [number, number] = [0, 0]
/** How much of the face its hand reaches over: less with a handle at its end, which must not cover the numbers. */
export const handOf = ({ hold }: Pick<Dial, 'hold'>) => (hold ? 0.42 : 0.56)
export const faceOf = (thing: Dial, worth: Worth) => Math.abs(amountOf(thing.r ?? 5, worth))
/** How far round a number stands, in degrees from the top, with the clock. */
export const turnedTo = ({ numbers }: Pick<Dial, 'numbers'>, number: number) => (number * 360) / numbers

/** The places a thing reaches, with the room it needs there. */
function marksOf({ thing, ground }: Laid, worth: Worth, look: Look): Mark[] {
  const at = (place: Place) => onGround(place, worth, ground)
  const number = look.number
  const grip = 'hold' in thing && thing.hold ? 25 : 6
  switch (thing.type) {
    case 'point': return [mark(at(thing.at), Math.max(grip, thing.name ? 26 : 10))]
    case 'line': case 'arrow': {
      // Pulled both ways, it has the number of each step outside its corner.
      const steps = Array.isArray(thing.hold)
      if (look.most && thing.name) {
        // Its name stands outside it, half way.
        const [[ax, ay], [bx, by]] = [at(thing.from), at(thing.to)]
        return [mark([ax, ay], 10), mark([bx, by], 10), mark([(ax + bx) / 2, (ay + by) / 2], wideOf(thing.name, number) + number * 0.7, number * 1.5)]
      }
      return [steps ? mark(at(thing.from), 10, number * 1.6) : mark(at(thing.from), 10), steps ? mark(at(thing.to), Math.max(grip, number * 1.9), grip) : mark(at(thing.to), Math.max(grip, 10))]
    }
    case 'angle': {
      const [from, to] = [amountOf(thing.from, worth), amountOf(thing.to, worth)]
      const far = thing.far === undefined ? 0 : amountOf(thing.far, worth)
      const [x, y] = at(thing.at)
      return Array.from({ length: 9 }, (_, i) => (from + ((to - from) * i) / 8 + ground.turn) * RAD).map(turn => mark([x + far * Math.cos(turn), y + far * Math.sin(turn)], 4))
    }
    case 'circle': { const [x, y] = at(thing.at), r = Math.abs(amountOf(thing.r, worth)); return [mark([x - r, y]), mark([x + r, y], grip), mark([x, y - r], thing.name ? 44 : undefined), mark([x, y + r])] }
    case 'dial': { const [x, y] = at(thing.at ?? MIDDLE), r = faceOf(thing, worth); return [mark([x - r, y]), mark([x + r, y]), mark([x, y - r], thing.name ? 44 : undefined), mark([x, y + r])] }
    case 'box': { const [x, y] = placeOf(thing.at, worth), [w, h] = [amountOf(thing.wide, worth), amountOf(thing.high, worth)]; return ([[x, y], [x + w, y], [x, y + h], [x + w, y + h]] as [number, number][]).map(corner => mark(at(corner), grip)) }
    case 'shape': return thing.places.map(place => mark(at(place)))
    case 'curve': {
      const name = thing.name ? wideOf(thing.name.replace(/\{[^}]*\}/g, '00'), number) + 16 : 6
      return sampleCurve(thing, worth, 24).map(([x, y], i, all) => mark(at([x, y]), 6, i === all.length - 1 && thing.name ? number * 1.6 : 6, i === all.length - 1 ? name : 6))
    }
    case 'grid': return [mark(at(thing.from)), mark(at(thing.to))]
    case 'ruler': {
      const [a, b] = [at(thing.from), at(thing.to)]
      const wide = Math.max(wideOf(String(thing.low), number), wideOf(`${thing.high}`, number))
      return Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? [a, b].map(end => mark(end, wide / 2 + 6, 10, wide / 2 + 6, number * (look.low ? 2.9 : 2.1))) : [a, b].map(end => mark(end, wide + 24, number * 0.7, 10, number * 0.7))
    }
    case 'words': { const wide = wideOf(thing.says.replace(/\{[^}]*\}/g, '000'), number) / 2 + 4; return [mark(at(thing.at), wide, number * 0.8)] }
    case 'thing': {
      const room = look.object / 2 + ('hold' in thing && thing.hold ? 16 : 4)
      const [x, y] = at(thing.at)
      if (thing.size !== undefined) return STANDS.has(thing.what) ? [mark([x - thing.size / 2, y]), mark([x + thing.size / 2, y + thing.size])] : [mark([x - thing.size / 2, y - thing.size / 2]), mark([x + thing.size / 2, y + thing.size / 2])]
      return [STANDS.has(thing.what) ? mark([x, y], room, room * 2, room, 6) : mark([x, y], room)]
    }
  }
}

type Curve = Extract<Placed, { type: 'curve' }>
export function sampleCurve(thing: Curve, worth: Worth, count: number): [number, number][] {
  const [from, to] = [amountOf(thing.from, worth), amountOf(thing.to, worth)]
  const here = { ...worth }
  return Array.from({ length: count + 1 }, (_, i) => {
    const x = from + ((to - from) * i) / count
    here.x = x
    return [x, amountOf(thing.y, here)] as [number, number]
  }).filter(([, y]) => Number.isFinite(y))
}

/** Some of what the learner can do: every end, and enough between to find what sticks out in the middle. */
export function someDoings(picture: Picture): Doing[] {
  const start = beginDoing(picture)
  const ranges = rangesOf(picture)
  const each = ranges.length > 1 ? 5 : 13
  return ranges.reduce<Doing[]>((all, [name, range]) => {
    const stops = stopsOf(range)
    const some = stops.length <= each ? stops : Array.from({ length: each }, (_, i) => stops[Math.round((i * (stops.length - 1)) / (each - 1))]!)
    return all.length * some.length > 400 ? all : all.flatMap(one => some.map(value => ({ ...one, [name]: value })))
  }, [start])
}

export interface Frame { scale: number; X(x: number): number; Y(y: number): number; toX(px: number): number; toY(py: number): number; left: number; right: number; top: number; bottom: number }

/** The largest scale on which all of it fits the room, and where it then stands. */
export function frameOf(things: readonly Placed[], picture: Picture, w: number, h: number, look: Look): Frame {
  const asking: Mark[] = [], later: Mark[] = []
  for (const doing of someDoings(picture)) {
    for (const checked of [false, true]) {
      const worth = worthOf(picture, doing, { checked, said: checked ? 0 : undefined })
      for (const laid of lay(things, worth)) {
        const when = 'when' in laid.thing ? laid.thing.when : undefined
        // What a check brings may lead anywhere: it is cut at the edge and never makes the rest small.
        const late = when !== undefined && /\bchecked\b/.test(when)
        if (late !== checked || !isTrue(when, worth)) continue
        const marks = marksOf(laid, worth, look).filter(({ x, y }) => Number.isFinite(x) && Number.isFinite(y))
        ;(late ? later : asking).push(...marks)
      }
    }
  }
  let marks = asking.length ? asking : later
  if (!marks.length) marks = [mark([0, 0], 40), mark([1, 1], 40)]
  const outer = hull(marks)
  const [wide, tall] = [w, h]
  let scale = Infinity
  for (const a of outer) for (const b of outer) {
    if (b.x - a.x > 1e-9) scale = Math.min(scale, (wide - a.l - b.r) / (b.x - a.x))
    if (b.y - a.y > 1e-9) scale = Math.min(scale, (tall - a.b - b.t) / (b.y - a.y))
  }
  if (!Number.isFinite(scale)) scale = 1
  if (look.most) scale = Math.min(scale, look.most / Math.max(1e-9, ...outer.flatMap(a => outer.map(b => Math.max(b.x - a.x, b.y - a.y)))))
  scale = Math.max(scale, 1e-4)
  const left = Math.min(...marks.map(one => one.x * scale - one.l)), right = Math.max(...marks.map(one => one.x * scale + one.r))
  const low = Math.min(...marks.map(one => one.y * scale - one.b)), high = Math.max(...marks.map(one => one.y * scale + one.t))
  const dx = (w - left - right) / 2, dy = (tall + low + high) / 2
  return { scale, X: x => x * scale + dx, Y: y => dy - y * scale, toX: px => (px - dx) / scale, toY: py => (dy - py) / scale, left: left + dx, right: right + dx, top: dy - high, bottom: dy - low }
}
/** How a scene of these things is drawn at a width. */
export function lookFor(things: readonly Placed[], w: number): Look {
  const all = [...partsOf(things)]
  const look = lookOf(w, all.some(thing => thing.type === 'ruler') && all.some(thing => thing.type !== 'thing' && 'hold' in thing && thing.hold))
  if (!isFigure(all)) return look
  const number = look.phone ? 23 : 30
  return { ...look, number, most: number * (look.phone ? 12 : 15) }
}
/** Lines and angles with their sizes, and nothing to pull, tap or measure by. */
const isFigure = (all: readonly { type: string; hold?: unknown }[]) => all.filter(({ type }) => type === 'line').length >= 3 && all.some(({ type }) => type === 'angle')
  && all.every(thing => ['line', 'angle', 'words', 'point', 'shape'].includes(thing.type) && !('hold' in thing && thing.hold))

/** The height a scene can use at a width. More would stand empty over and under it. */
export function tallestOf(things: readonly Placed[], picture: Picture, w: number): number {
  const { top, bottom } = frameOf(things, picture, w, 1e5, lookFor(things, w))
  return Math.ceil(bottom - top)
}
/** Only the marks that can decide the scale: the outermost of each amount of room. */
function hull(marks: Mark[]): Mark[] {
  const ends = new Set<Mark>()
  const kinds = new Map<string, Mark[]>()
  for (const one of marks) { const key = `${one.l} ${one.r} ${one.t} ${one.b}`; (kinds.get(key) ?? kinds.set(key, []).get(key)!).push(one) }
  for (const group of kinds.values()) for (const axis of ['x', 'y'] as const) {
    ends.add(group.reduce((a, b) => (b[axis] < a[axis] ? b : a)))
    ends.add(group.reduce((a, b) => (b[axis] > a[axis] ? b : a)))
  }
  return [...ends]
}

const uses = hangsOn
export const dependsOn = hangsOn

/** The far end of a thing, which the learner takes hold of. */
export function endOf({ thing, ground }: Laid, picture: Picture, worth: Worth): [number, number] {
  const hold = 'hold' in thing && thing.hold ? [thing.hold].flat() : []
  const moved = (amount: unknown) => hold.some(name => uses(amount, name, picture))
  switch (thing.type) {
    case 'line': case 'arrow': return onGround(hold.length && !placeMoves(thing.to, moved) && placeMoves(thing.from, moved) ? thing.from : thing.to, worth, ground)
    case 'circle': { const [x, y] = placeOf(thing.at, worth); return onGround(moved(thing.r) ? [x + amountOf(thing.r, worth), y] : [x, y], worth, ground) }
    case 'dial': { const [x, y] = placeOf(thing.at ?? MIDDLE, worth), turn = turnedTo(thing, amountOf(thing.hand, worth)) * RAD, far = faceOf(thing, worth) * handOf(thing); return onGround([x + far * Math.sin(turn), y + far * Math.cos(turn)], worth, ground) }
    case 'box': {
      const [x, y] = placeOf(thing.at, worth), [w, h] = [amountOf(thing.wide, worth), amountOf(thing.high, worth)]
      const [across, up] = [moved(thing.wide), moved(thing.high)]
      return onGround([x + (across ? w : w / 2), y + (up ? h : h / 2)], worth, ground)
    }
    case 'point': case 'words': case 'thing': return onGround(thing.at, worth, ground)
    default: return [0, 0]
  }
}
const placeMoves = (place: Place, moved: (amount: unknown) => boolean) => (Array.isArray(place) ? place.some(moved) : moved(place.angle) || moved(place.far) || !!place.from?.some(moved))

/** The numbers that bring something as near to the finger as it can come. `where` says where it stands for them. */
export function reach(finger: Point, names: readonly string[], picture: Picture, now: Numbers, where: (numbers: Numbers) => Point): Numbers {
  const ranges = Object.fromEntries(rangesOf(picture))
  const far = (numbers: Numbers) => { const at = where({ ...now, ...numbers }); return Math.hypot(at.x - finger.x, at.y - finger.y) }
  if (names.length === 1) {
    const [name] = names as [string]
    const { from, to } = ranges[name]!
    const count = 60
    let best = 0, least = Infinity
    for (let i = 0; i <= count; i += 1) { const gap = far({ [name]: from + ((to - from) * i) / count }); if (gap < least) [least, best] = [gap, i] }
    let [low, high] = [Math.max(0, best - 1), Math.min(count, best + 1)].map(i => from + ((to - from) * i) / count) as [number, number]
    for (let i = 0; i < 14; i += 1) {
      const third = (high - low) / 3
      if (far({ [name]: low + third }) < far({ [name]: high - third })) high -= third
      else low += third
    }
    return { [name]: (low + high) / 2 }
  }
  // Two numbers: walk towards the finger along the slope of each.
  const [a, b] = names as [string, string]
  const at = { [a]: now[a]!, [b]: now[b]! }
  for (let i = 0; i < 6; i += 1) {
    const here = where({ ...now, ...at })
    const [da, db] = [(ranges[a]!.to - ranges[a]!.from) * 1e-3 || 1e-3, (ranges[b]!.to - ranges[b]!.from) * 1e-3 || 1e-3]
    const [pa, pb] = [where({ ...now, ...at, [a]: at[a]! + da }), where({ ...now, ...at, [b]: at[b]! + db })]
    const [ax, ay, bx, by] = [(pa.x - here.x) / da, (pa.y - here.y) / da, (pb.x - here.x) / db, (pb.y - here.y) / db]
    const det = ax * by - bx * ay
    if (Math.abs(det) < 1e-9) break
    const [ex, ey] = [finger.x - here.x, finger.y - here.y]
    at[a] = clamp(at[a]! + (ex * by - bx * ey) / det, ranges[a]!.from, ranges[a]!.to)
    at[b] = clamp(at[b]! + (ax * ey - ex * ay) / det, ranges[b]!.from, ranges[b]!.to)
  }
  return at
}

/** Which way something goes when its numbers change. */
export function wayOf(names: readonly string[], picture: Picture, where: (numbers: Numbers) => Point): 'x' | 'y' | 'both' {
  if (names.length > 1) return 'both'
  const range = Object.fromEntries(rangesOf(picture))[names[0]!]!
  const places = Array.from({ length: 9 }, (_, i) => where({ [names[0]!]: range.from + ((range.to - range.from) * i) / 8 }))
  const reachOf = (axis: 'x' | 'y') => Math.max(...places.map(p => p[axis])) - Math.min(...places.map(p => p[axis]))
  return reachOf('y') > reachOf('x') * 1.2 ? 'y' : 'x'
}

export const holdsOf = (picture: Picture): string[][] => [...partsOf(picture.draw)].flatMap(thing => [
  ...('hold' in thing && thing.hold ? [[thing.hold].flat() as string[]] : []),
  ...(thing.type === 'bars' ? thing.bars.flatMap(bar => (bar.hold ? [[bar.hold].flat() as string[]] : [])) : []),
])
