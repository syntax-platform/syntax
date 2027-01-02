// The part of a drawing whose things have a place. It is drawn from the numbers as they move; what is written comes from
// the numbers as they are.
import { signOf, type Picking } from '../choose-many/pick'
import type { InPicture } from '../choose-many/inPicture'
import { useId, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { amountOf, bracesIn, fillWords, isTrue, partsOf, rangesOf, sayNumber, worthOf, type Doing, type Picture, type Placed, type Said } from '@syntax-platform/course'
import type { AnswerLook, PageContext } from '../../../course/pageTypes'
import { around, placeLabels, type Blot, type Label, type Spot } from '../plot/labels'
import type { Point } from '../core/useHold'
import { Hold } from './Hold'
import type { Numbers, Stops } from '../core/stepping'
import { dependsOn, endOf, faceOf, frameOf, lay, lookFor, MIDDLE, onGround, reach, sampleCurve, STANDS, wayOf, type Laid } from './laid'
import { partQuiet, type Spoken } from './light'
import { DialFace } from './DialFace'
import { SYMBOLS } from './symbols'

export interface Handling {
  values: Numbers
  locked: boolean
  onDraw(numbers: Numbers): void
  onChange(numbers: Numbers): void
  onRelease(): void
  cue?: PageContext['cue']
}
export interface PartProps {
  picture: Picture
  /** What the learner has done, as it is drawn and as it is. */
  drawn: Doing
  doing: Doing
  look: AnswerLook
  said: Said
  handling: Handling
  onTap(name: string, piece: number, on?: boolean): void
  /** What the sentence being read beside it speaks of. */
  lights?: Spoken
  /** Something is to be moved first, before a part can be tapped. */
  waits?: boolean
  /** Shapes that are the answers under the drawing. */
  picks?: (Picking & { placed: Extract<InPicture, { of: 'shapes' }> }) | null
}

const RAD = Math.PI / 180
const SIGN = 22, BETWEEN = 7
interface Inside { at: Point; by: Point; ground: { x: number; y: number; width: number; height: number } }
const stands = ({ at }: Inside, spot: Point) => spot.x === at.x && spot.y === at.y

/** The name of a shape and its sign, in the middle of it as a pair: beside each other in a wide shape, under each other in a
 *  tall one. `ground` is what they stand on, where no line runs. */
function pairOf(middle: Point, wide: number, high: number, signed: boolean, beside: boolean): Omit<Inside, 'at'> & { sign: Point } {
  const more = signed ? SIGN + (wide ? BETWEEN : 0) : 0
  const by = beside ? { x: -more / 2, y: 0 } : { x: 0, y: -more / 2 }
  const off = beside ? { x: (wide + more - SIGN) / 2, y: 0 } : { x: 0, y: (high + more - SIGN) / 2 }
  const [width, height] = beside ? [wide + more + 14, Math.max(high, signed ? SIGN : 0) + 12] : [Math.max(wide, signed ? SIGN : 0) + 14, high + more + 12]
  return { by: wide ? by : { x: 0, y: 0 }, sign: wide ? { x: middle.x + off.x, y: middle.y + off.y } : middle, ground: { x: middle.x - width / 2, y: middle.y - height / 2, width, height } }
}
const COLORS = { blue: 'c-one', pink: 'c-two', ink: '', gray: 'c-pale' } as const

const NO_AMOUNT = new Set(['type', 'when', 'on', 'draw', 'name', 'says', 'title', 'lines', 'color', 'looks', 'of', 'what', 'hold', 'tap', 'unit', 'more', 'worth'])
/** What a thing is drawn from that the learner changes: then it is blue, and a check is said on it. */
export function movesWith(thing: object, picture: Picture, names: readonly string[]): boolean {
  const written = 'type' in thing && thing.type === 'words' && 'says' in thing ? bracesIn(String(thing.says)) : []
  return written.some(one => names.some(name => dependsOn(one, name, picture))) || Object.entries(thing).some(([key, value]) => !NO_AMOUNT.has(key) && parts(value).some(one => names.some(name => dependsOn(one, name, picture))))
}
const parts = (value: unknown): unknown[] => (Array.isArray(value) ? value.flatMap(parts) : value && typeof value === 'object' ? Object.values(value).flatMap(parts) : [value])

export function colorOf(thing: { color?: keyof typeof COLORS; hold?: unknown; tap?: unknown }, moved: boolean): string {
  const color = thing.color ? COLORS[thing.color] : thing.hold || thing.tap || moved ? 'c-one' : ''
  return color === 'c-one' && (thing.hold || thing.tap || moved) ? 'c-one c-answer' : color
}

/** The dull side of a mirror: short strokes under it. */
function backOf(a: Point, b: Point): string {
  const long = Math.hypot(b.x - a.x, b.y - a.y) || 1
  const [ux, uy] = [(b.x - a.x) / long, (b.y - a.y) / long]
  const side = ux < 0 ? -1 : 1
  return Array.from({ length: Math.floor(long / 15) }, (_, i) => { const at = 12 + i * 15; return `M${ux * at} ${uy * at}l${-ux * 8 - uy * 11 * side} ${-uy * 8 + ux * 11 * side}` }).join('')
}

export function Scene({ picks, things, w, h, picture, drawn, doing, look, said, handling, onTap, lights }: PartProps & { things: readonly Placed[]; w: number; h: number }) {
  const checked = look !== 'asking'
  const held = useMemo(() => [...partsOf(things)].flatMap(thing => ('hold' in thing && thing.hold ? [[thing.hold].flat()] : [])), [things])
  const names = useMemo(() => [...rangesOf(picture).map(([name]) => name), 'answer'], [picture])
  const [inHand, setInHand] = useState<string | null>(null)
  const style = useMemo(() => lookFor(things, w), [w, things])
  const frame = useMemo(() => frameOf(things, picture, w, h, style), [things, picture, w, h, style])
  const kept = useRef(new Map<string, number>())
  const { X, Y, scale } = frame
  const at = ([x, y]: [number, number]): Point => ({ x: X(x), y: Y(y) })
  const worth = worthOf(picture, drawn, { checked, said })
  const real = worthOf(picture, doing, { checked, said })
  const laid = lay(things, worth).filter(({ thing }) => !('when' in thing) || isTrue(thing.when, real))
  const truly = new Map(lay(things, real).map(one => [one.key, one]))

  const grids: ReactNode[] = [], fills: ReactNode[] = [], lines: ReactNode[] = [], objects: ReactNode[] = [], labels: { label: Label; color: string; look?: string; part: object; inside?: Inside }[] = [], grips: ReactNode[] = [], late: ReactNode[] = [], presses: ReactNode[] = [], signs: ReactNode[] = []
  const blots: Blot[] = []
  const alongLine = (a: Point, b: Point, r = 3, weight = 3) => {
    const count = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 14))
    for (let i = 0; i <= count; i += 1) blots.push({ x: a.x + ((b.x - a.x) * i) / count, y: a.y + ((b.y - a.y) * i) / count, r, weight })
  }
  let now: object = things
  const say = (id: string, text: string, spots: Spot[], color: string, looks?: string, size = looks?.startsWith('d-value') ? style.number * 1.45 : style.number, inside?: Inside) => labels.push({ label: { id, text, size, spots }, color, look: looks, part: now, inside })
  /** Close to a side of a figure, whichever way that side lies: its words clear the line by the same little room. */
  const alongside = (a: Point, b: Point, text: string): Spot[] => {
    const long = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const [nx, ny] = [(b.y - a.y) / long, -(b.x - a.x) / long]
    const far = Math.abs(nx) * text.length * style.number * 0.28 + Math.abs(ny) * style.number * 0.42 + style.number * 0.38
    return [0.5, 0.42, 0.58, 0.32, 0.68].flatMap((part, i) => [1, -1].map(side => ({ x: a.x + (b.x - a.x) * part + nx * far * side, y: a.y + (b.y - a.y) * part + ny * far * side, anchor: 'middle' as const, cost: i * 1.5 })))
  }
  const beside = (a: Point, b: Point, far = style.number * 0.95): Spot[] => {
    const long = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const [nx, ny] = [(b.y - a.y) / long, -(b.x - a.x) / long]
    return [0.5, 0.36, 0.64, 0.22, 0.78].flatMap((part, i) => [1, -1].map(side => {
      const dx = nx * far * side
      return { x: a.x + (b.x - a.x) * part + dx, y: a.y + (b.y - a.y) * part + ny * far * side, anchor: Math.abs(dx) < far * 0.4 ? 'middle' as const : dx > 0 ? 'start' as const : 'end' as const, cost: i * 1.5 + (side === 1 ? 0 : 0.7) }
    }))
  }

  // ---- What can be held, where it stands, and the ruler it stands on
  const rulers = laid.filter((one): one is Laid & { thing: Extract<Placed, { type: 'ruler' }> } => one.thing.type === 'ruler')
    .map(one => ({ ...one, a: at(onGround(one.thing.from, worth, one.ground)), b: at(onGround(one.thing.to, worth, one.ground)) }))
  const standing = new Map<string, { value: number; says: number; color: string }[]>()
  /** The number it truly stands at: what is drawn may still be on its way there. */
  const trueOn = (held: string, ruler: string) => {
    const [one, line] = [truly.get(held), truly.get(ruler)]
    if (!one || line?.thing.type !== 'ruler') return NaN
    const [x, y] = endOf(one, picture, real), [ax, ay] = onGround(line.thing.from, real, line.ground), [bx, by] = onGround(line.thing.to, real, line.ground)
    return Number((line.thing.low + (line.thing.high - line.thing.low) * ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)).toFixed(3))
  }
  const downOf = (a: Point, b: Point) => {
    const long = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const [nx, ny] = [-(b.y - a.y) / long, (b.x - a.x) / long]
    const across = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y)
    const turn = (across ? ny < 0 : nx > 0) ? -1 : 1
    return { x: nx * turn, y: ny * turn, across }
  }
  /** The ruler under a place, and the number there. */
  const rulerAt = (place: Point) => {
    for (const { key, thing, a, b } of rulers) {
      const long = Math.hypot(b.x - a.x, b.y - a.y) || 1
      const along = ((place.x - a.x) * (b.x - a.x) + (place.y - a.y) * (b.y - a.y)) / long
      const off = Math.abs((place.x - a.x) * (b.y - a.y) - (place.y - a.y) * (b.x - a.x)) / long
      if (off < 3 && along > -3 && along < long + 3) return { key, value: thing.low + ((thing.high - thing.low) * along) / long, down: downOf(a, b) }
    }
    return null
  }
  laid.forEach(one => {
    const { thing, key } = one
    if (!('hold' in thing) || !thing.hold) return
    const hold = [thing.hold].flat() as string[]
    const ends = (numbers: Numbers) => {
      const here = worthOf(picture, { ...doing, ...numbers }, { checked: false })
      const mine = lay(things, here).find(other => other.key === key)
      return mine ? at(endOf(mine, picture, here)) : { x: 0, y: 0 }
    }
    const end = at(endOf(one, picture, worth))
    const ruler = rulerAt(end)
    if (ruler) standing.set(ruler.key, [...(standing.get(ruler.key) ?? []), { value: ruler.value, says: trueOn(key, ruler.key), color: checked ? 'c-one c-answer' : 'c-one' }])
    // A thing is held itself. A key stands only where there is nothing to hold, as at the end of a line.
    const moves = (amounts: unknown[]) => amounts.some(amount => hold.some(name => dependsOn(amount, name, picture)))
    const tall = thing.type === 'thing' ? (thing.size !== undefined ? thing.size * scale : style.object) : 0
    const self = tall ? { w: tall * 1.1, h: tall * 1.1 }
      : thing.type === 'box' && !moves([thing.wide, thing.high]) ? { w: amountOf(thing.wide, worth) * scale, h: amountOf(thing.high, worth) * scale }
        : thing.type === 'circle' && !moves([thing.r]) ? { w: amountOf(thing.r, worth) * scale * 2, h: amountOf(thing.r, worth) * scale * 2 } : null
    const place = thing.type === 'thing' && STANDS.has(thing.what) ? { x: end.x + Math.sin(-one.ground.turn * RAD) * tall * 0.4, y: end.y - Math.cos(one.ground.turn * RAD) * tall * 0.4 } : end
    if (!self) blots.push({ x: place.x, y: place.y, r: 27, weight: 9 })
    const ranges = Object.fromEntries(rangesOf(picture))
    const said = hold.map(name => `${ranges[name]!.name ? `${ranges[name]!.name}: ` : hold.length > 1 ? `${name}: ` : ''}${sayNumber(handling.values[name]!)}${ranges[name]!.unit ? ` ${ranges[name]!.unit}` : ''}`).join(', ')
    now = thing
    grips.push(<div key={key} {...partQuiet(lights, thing)}><Hold {...handling} at={place} way={wayOf(hold, picture, ends)} stops={Object.fromEntries(hold.map(name => [name, { min: ranges[name]!.from, max: ranges[name]!.to, step: ranges[name]!.step } satisfies Stops]))}
      label={hold.map(name => ranges[name]!.name).filter(Boolean).join(', ') || ('name' in thing && thing.name && !thing.name.includes('{') ? thing.name : 'What you move')} says={said} keys={hold as [string, string?]}
      {...(self ? { self: { w: Math.max(64, self.w), h: Math.max(64, self.h) }, onHeld: (now: boolean) => setInHand(now ? key : null) } : {})}
      read={finger => reach({ x: finger.x - place.x + end.x, y: finger.y - place.y + end.y }, hold, picture, handling.values, ends)} /></div>)
    // Pulled over a grid, it shows how far across and how far up it is.
    const grid = laid.find((other): other is Laid & { thing: Extract<Placed, { type: 'grid' }> } => other.thing.type === 'grid')?.thing
    // What stands inside a square is counted in squares, not from the edge.
    const onCrossing = (place: number, from: number, step: number) => Math.abs((place - from) / step - Math.round((place - from) / step)) < 1e-6
    const [stopX, stopY] = endOf(truly.get(key) ?? one, picture, real)
    if (hold.length === 2 && grid && thing.type !== 'box' && (thing.type !== 'thing' || (onCrossing(stopX, grid.from[0], grid.step) && onCrossing(stopY, grid.from[1], grid.step)))) {
      const from = 'from' in thing && Array.isArray(thing.from) ? at(onGround(thing.from as [number, number], worth, one.ground)) : { x: X(0), y: Y(0) }
      const [fx, fy] = [frame.toX(from.x), frame.toY(from.y)]
      const goal = truly.get(key)
      const [ex, ey] = goal ? endOf(goal, picture, real) : [0, 0]
      const color = colorOf(thing, true)
      lines.push(<g key={`${key}steps`} className={color}><path className="d-frame d-dash" style={{ opacity: 0.55 }} d={`M${from.x} ${from.y}H${end.x}V${end.y}`} /></g>)
      const [right, up] = [end.x >= from.x, end.y <= from.y]
      alongLine(from, { x: end.x, y: from.y }, 2)
      alongLine({ x: end.x, y: from.y }, end, 2)
      // Outside the corner that the two steps make, and along the step or inside where something else is drawn there.
      const places = [{ part: 0.5, out: 1, cost: 0 }, { part: 0.78, out: 1, cost: 2 }, { part: 0.22, out: 1, cost: 2 }, { part: 0.5, out: -1, cost: 5 }, { part: 0.78, out: -1, cost: 6 }]
      if (ex !== fx) say(`${key}x`, sayNumber(Math.round((ex - fx) * 100) / 100), places.map(({ part, out, cost }) => ({ x: from.x + (end.x - from.x) * part, y: from.y + style.number * (up ? 0.95 : -0.95) * out, anchor: 'middle', cost })), color, 'd-now')
      if (ey !== fy) say(`${key}y`, sayNumber(Math.round((ey - fy) * 100) / 100), places.map(({ part, out, cost }) => { const side = right === out > 0; return { x: end.x + (side ? 10 : -10), y: from.y + (end.y - from.y) * part, anchor: side ? 'start' : 'end', cost } }), color, 'd-now')
    }
  })

  for (const one of laid) {
    const { thing, ground, key } = one
    now = thing
    const quiet = partQuiet(lights, thing)
    const mine = truly.get(key)?.thing
    const moved = movesWith(thing, picture, names)
    const answer = picks?.placed.answers.get(thing), pick = answer === undefined ? null : { look: picks!.look(answer) }
    const color = pick ? `c-pick is-${pick.look ?? 'free'}` : colorOf(thing as { color?: keyof typeof COLORS }, moved)
    const fresh = 'when' in thing && !!thing.when && /\bchecked\b/.test(thing.when)
    const push = (list: ReactNode[], node: ReactNode) => (fresh ? late : list).push(lights === undefined ? node : <g key={`${key}part`} {...quiet}>{node}</g>)
    const put = (place: Parameters<typeof onGround>[0]) => at(onGround(place, worth, ground))
    const name = 'name' in thing && thing.name && mine ? fillWords(thing.name, real) : ''
    switch (thing.type) {
      case 'grid': {
        const [a, b] = [put(thing.from), put(thing.to)]
        const [nx, ny] = [Math.round(Math.abs(thing.to[0] - thing.from[0]) / thing.step), Math.round(Math.abs(thing.to[1] - thing.from[1]) / thing.step)]
        grids.push(<path key={key} {...quiet} className="d-grid" d={Array.from({ length: nx + 1 }, (_, i) => `M${a.x + ((b.x - a.x) * i) / nx} ${a.y}V${b.y}`).join('') + Array.from({ length: ny + 1 }, (_, i) => `M${a.x} ${a.y + ((b.y - a.y) * i) / ny}H${b.x}`).join('')} />)
        break
      }
      case 'point': {
        const p = put(thing.at)
        blots.push({ ...p, r: 9, weight: 6 })
        push(objects, <g key={key} className={color}><circle className="d-point" cx={p.x} cy={p.y} r={style.phone ? 8 : 9} /></g>)
        if (name) say(key, name, around(p.x, p.y, thing.hold ? style.number * 0.6 + 26 : style.number * 1.15), color)
        break
      }
      case 'line': case 'arrow': {
        const [a, b] = [put(thing.from), put(thing.to)]
        const long = Math.hypot(b.x - a.x, b.y - a.y)
        const dash = thing.dashed ? ' d-dash' : ''
        const quiet = thing.color === 'gray' ? 'd-frame' : 'd-line'
        if (thing.type === 'line') {
          alongLine(a, b)
          push(lines, <g key={key} className={color} transform={`translate(${a.x} ${a.y})`}><g className={fresh ? 'd-go' : undefined}>{thing.looks === 'light' ? <path className="d-light" d={`M0 0L${b.x - a.x} ${b.y - a.y}`} /> : null}{thing.looks === 'mirror' ? <path className="d-frame d-back" d={backOf(a, b)} /> : null}<path className={`${quiet}${dash}`} d={`M0 0L${b.x - a.x} ${b.y - a.y}`} /></g></g>)
        } else if (long > 1) {
          const size = Math.min(style.phone ? 14 : 18, long * 0.6)
          const [ex, ey] = [(b.x - a.x) / long, (b.y - a.y) / long]
          const [bx, by] = [b.x - a.x - ex * size, b.y - a.y - ey * size]
          alongLine(a, b)
          push(lines, <g key={key} className={color} transform={`translate(${a.x} ${a.y})`}><g className={fresh ? 'd-go' : undefined}><path className={`${quiet}${dash}`} d={`M0 0L${bx} ${by}`} /><path className="d-full d-line" d={`M${b.x - a.x} ${b.y - a.y}L${bx - ey * size * 0.5} ${by + ex * size * 0.5}L${bx + ey * size * 0.5} ${by - ex * size * 0.5}Z`} /></g></g>)
        }
        // The name of a side stands outside the figure, close to the middle of its side.
        const middle = style.most ? { x: (frame.left + frame.right) / 2, y: (frame.top + frame.bottom) / 2 } : null
        const out = (spot: Spot) => (middle && (spot.x - (a.x + b.x) / 2) * (middle.x - (a.x + b.x) / 2) + (spot.y - (a.y + b.y) / 2) * (middle.y - (a.y + b.y) / 2) > 0 ? { ...spot, cost: (spot.cost ?? 0) + 6 } : spot)
        if (name) say(key, name, (middle ? alongside(a, b, name) : beside(a, b)).map(out), color)
        break
      }
      case 'angle': {
        const p = put(thing.at)
        const [from, to] = [amountOf(thing.from, worth), amountOf(thing.to, worth)].map(turn => turn + ground.turn).sort((a, b) => a - b) as [number, number]
        const wide = to - from
        // As far out as the shortest line that starts here lets it.
        // An angle in the corner of a shape leaves room on both its sides for the angles next to it.
        const sides = laid.flatMap(({ thing: other, ground: under }) => (other.type === 'shape' ? [other.places.map(place => at(onGround(place, worth, under)))] : []))
          .flatMap(corners => corners.flatMap((corner, i) => (Math.hypot(corner.x - p.x, corner.y - p.y) < 3 ? [corners.at(i - 1)!, corners[(i + 1) % corners.length]!].map(next => Math.hypot(next.x - p.x, next.y - p.y)) : [])))
        const drawn = laid.flatMap(({ thing: other, ground: under }) => (other.type === 'line' || other.type === 'arrow' ? [[at(onGround(other.from, worth, under)), at(onGround(other.to, worth, under))] as const] : []))
        const apart = (one: { x: number; y: number }, two: { x: number; y: number }) => Math.hypot(one.x - two.x, one.y - two.y)
        const ends = drawn.flatMap(([a, b]) => (apart(a, p) < 3 ? [b] : apart(b, p) < 3 ? [a] : []))
        const near = ends.map(end => apart(end, p))
        // Three lines that close are a triangle, so its angles leave each other room too.
        if (drawn.some(([a, b]) => ends.some(end => apart(end, a) < 3) && ends.some(end => apart(end, b) < 3))) sides.push(...near)
        const full = near.length ? Math.min(...near) : Math.min(w, h) * 0.3
        const r = thing.far !== undefined ? amountOf(thing.far, worth) * scale : sides.length ? Math.max(17, Math.min(...sides) * 0.3 - 14) : Math.max(30, Math.min(full * 0.72, Math.min(w, h) * 0.6))
        const spot = (turn: number, far: number) => ({ x: p.x + far * Math.cos(turn * RAD), y: p.y - far * Math.sin(turn * RAD) })
        const [a, b] = [spot(from, r), spot(to, r)]
        const square = Math.abs(wide - 90) < 0.01 && checked
        const c = color || 'c-pale'
        // A right angle that is given wears its own sign, and needs no number.
        const given = Math.abs(wide - 90) < 0.01 && typeof thing.from === 'number' && typeof thing.to === 'number' && !thing.quiet && !name
        if (given) {
          const far = Math.min(18, full * 0.2)
          push(fills, <path key={key} className={`${c} d-line`} d={`M${spot(from, far).x} ${spot(from, far).y}L${spot((from + to) / 2, far * Math.SQRT2).x} ${spot((from + to) / 2, far * Math.SQRT2).y}L${spot(to, far).x} ${spot(to, far).y}`} />)
          break
        }
        if (wide > 0.2 && wide < 359.9) {
          const arc = `A${r} ${r} 0 ${wide > 180 ? 1 : 0} 0 ${b.x} ${b.y}`
          push(fills, <g key={key} className={c}><path className="d-soft" d={`M${p.x} ${p.y}L${a.x} ${a.y}${arc}Z`} /><path className="d-line" d={`M${a.x} ${a.y}${arc}`} />{square ? <path className="d-frame d-come" d={`M${spot(from, 24).x} ${spot(from, 24).y}L${spot((from + to) / 2, 24 * Math.SQRT2).x} ${spot((from + to) / 2, 24 * Math.SQRT2).y}L${spot(to, 24).x} ${spot(to, 24).y}`} /> : null}</g>)
        }
        const text = name || (thing.quiet ? '' : `${sayNumber(Math.round(Math.abs(amountOf(thing.to, real) - amountOf(thing.from, real)) * 10) / 10)}°`)
        if (text) {
          // In the middle of it where that has room, else just outside.
          const need = text.length * style.number * 0.42 + 8
          const inside = Math.max(0.6, need / (r * Math.sin(Math.min(90, wide / 2) * RAD)))
          const spots: Spot[] = inside <= 0.86 ? [{ ...spot((from + to) / 2, r * inside), anchor: 'middle', cost: -400 }] : []
          const big = r > 90 && !style.most
          // Past the arc by half of itself and a little, whichever way it lies.
          const past = (turn: number) => ({ ...spot(turn, r + Math.abs(Math.cos(turn * RAD)) * text.length * style.number * 0.27 + Math.abs(Math.sin(turn * RAD)) * style.number * 0.5 + 2), anchor: 'middle' as const })
          say(key, text, [...spots, past((from + to) / 2), { ...past(from + wide * 0.2), cost: 2 }, { ...past(from + wide * 0.8), cost: 2 }], color, big ? 'd-value' : undefined)
        }
        break
      }
      case 'circle': {
        const p = put(thing.at), r = Math.abs(amountOf(thing.r, worth)) * scale
        const cut = thing.parts ?? 1
        const on = thing.tap ? (Array.isArray(doing[thing.tap]) ? doing[thing.tap] as number[] : []) : null
        const filled = thing.filled === undefined ? 0 : Math.min(cut, Math.max(0, amountOf(thing.filled, worth)))
        const slice = (from: number, to: number) => {
          const spot = (part: number) => `${p.x + r * Math.sin(part * 2 * Math.PI / cut)} ${p.y - r * Math.cos(part * 2 * Math.PI / cut)}`
          return to - from >= cut - 1e-6 ? `M${p.x} ${p.y - r}A${r} ${r} 0 1 1 ${p.x - 0.01} ${p.y - r}Z` : `M${p.x} ${p.y}L${spot(from)}A${r} ${r} 0 ${to - from > cut / 2 ? 1 : 0} 1 ${spot(to)}Z`
        }
        for (let i = 0; i < 24; i += 1) blots.push({ x: p.x + r * Math.cos(i * Math.PI / 12), y: p.y + r * Math.sin(i * Math.PI / 12), r: 3 })
        push(fills, <g key={key} className={color || (filled || on ? 'c-one c-answer' : '')}>
          {on ? Array.from({ length: cut }, (_, i) => <path key={i} className="d-slice" role="checkbox" aria-checked={on.includes(i)} aria-label={`Part ${i + 1} of ${cut}`} tabIndex={handling.locked ? -1 : 0} data-leaves-enter="" d={slice(i, i + 1)} onPointerDown={() => onTap(thing.tap!, i)} onKeyDown={event => { if (event.key === ' ') { event.preventDefault(); onTap(thing.tap!, i) } }} />)
            : filled > 0 ? <path className="d-slice" data-on="" d={slice(0, filled)} /> : cut === 1 ? <path className="d-soft" d={slice(0, 1)} /> : null}
          <g style={{ '--c': 'var(--draw-ink)', pointerEvents: 'none' } as CSSProperties}><circle className="d-line" cx={p.x} cy={p.y} r={r} />{cut > 1 ? <path className="d-frame" d={Array.from({ length: cut }, (_, i) => `M${p.x} ${p.y}L${p.x + r * Math.sin(i * 2 * Math.PI / cut)} ${p.y - r * Math.cos(i * 2 * Math.PI / cut)}`).join('')} /> : null}</g>
        </g>)
        if (name) say(key, name, [{ x: p.x, y: p.y + r + style.number, anchor: 'middle' }, { x: p.x, y: p.y - r - style.number, anchor: 'middle' }, { ...p, anchor: 'middle', cost: cut > 1 ? 30 : 0 }], color)
        break
      }
      case 'dial': {
        const p = put(thing.at ?? MIDDLE), r = faceOf(thing, worth) * scale
        for (let i = 0; i < 24; i += 1) blots.push({ x: p.x + r * Math.cos(i * Math.PI / 12), y: p.y + r * Math.sin(i * Math.PI / 12), r: 3 })
        push(fills, <DialFace key={key} dial={thing} at={p} r={r} turn={-ground.turn} hand={amountOf(thing.hand, worth)} was={thing.was === undefined ? undefined : amountOf(thing.was, worth)} color={color} />)
        if (name) say(key, name, [{ x: p.x, y: p.y + r + style.number, anchor: 'middle' }], '')
        break
      }
      case 'box': case 'shape': {
        const corners = thing.type === 'shape' ? thing.places.map(put) : (() => {
          const [x, y] = [amountOf(Array.isArray(thing.at) ? thing.at[0] : 0, worth), amountOf(Array.isArray(thing.at) ? thing.at[1] : 0, worth)]
          const [wide, high] = [amountOf(thing.wide, worth), amountOf(thing.high, worth)]
          return ([[x, y], [x + wide, y], [x + wide, y + high], [x, y + high]] as [number, number][]).map(place => put(place))
        })()
        corners.forEach((corner, i) => alongLine(corner, corners[(i + 1) % corners.length]!))
        const outline = `M${corners.map(({ x, y }) => `${x} ${y}`).join('L')}Z`
        push(fills, <g key={key} className={color}><path className="d-soft" d={outline} /></g>)
        push(lines, <g key={`${key}line`} className={color}><path className="d-line" d={outline} /></g>)
        const xs = corners.map(p => p.x), ys = corners.map(p => p.y)
        const [left, right, top, foot] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
        const middle = { x: xs.reduce((sum, x) => sum + x, 0) / xs.length, y: ys.reduce((sum, y) => sum + y, 0) / ys.length }
        const [wide, high] = [right - left, foot - top]
        const fits = !!name && name.length * style.number * 0.6 + 12 < wide && style.number * 1.3 < high
        const large = fits && Math.min(wide, high) > (pick ? style.number * 1.9 : 60) && name.length < 4
        const letter = large ? style.number * 1.45 : style.number
        const sign = pick && signOf(pick.look)
        const pair = pairOf(middle, fits ? name.length * letter * 0.68 : 0, letter * 0.72, !!sign, wide > high)
        if (pick) {
          if (sign) signs.push(<g key={`${key}sign`} className={`d-sign ${color}`} transform={`translate(${pair.sign.x} ${pair.sign.y})`}><rect x={-SIGN / 2} y={-SIGN / 2} width={SIGN} height={SIGN} rx={6} /><path d={sign} transform="translate(-8 -8)" /></g>)
          const { onKeyDown, ...part } = picks!.part(answer!)
          presses.push(<g key={`${key}press`} {...part} className={`${part.className} d-press`} onKeyDown={onKeyDown}><path d={outline} /><circle cx={middle.x} cy={middle.y} r={22} /></g>)
        }
        if (name) say(key, name, [...(fits ? [{ ...middle, anchor: 'middle' as const, cost: pick ? -400 : -4 }] : []), { x: middle.x, y: top - style.number * 0.9, anchor: 'middle' }, { x: middle.x, y: foot + style.number * 0.95, anchor: 'middle', cost: 1 }, { x: right + 12, y: middle.y, anchor: 'start', cost: 2 }], color, fits ? (large ? 'd-value d-in' : 'd-in') : undefined, letter, fits ? { ...pair, at: middle } : undefined)
        break
      }
      case 'curve': {
        const points = sampleCurve(thing, worth, 180).map(([x, y]) => at(onGround([x, y], worth, ground)))
        if (points.length < 2) break
        points.forEach((p, i) => { if (i % 5 === 0) blots.push({ ...p, r: 3 }) })
        const d = `M${points.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`
        const [first, last] = [points[0]!, points.at(-1)!]
        const floor = at(onGround([0, 0], worth, ground)).y
        push(lines, <g key={key} className={color}>{thing.filled ? <path className="d-soft" d={`${d}L${last.x} ${floor}L${first.x} ${floor}Z`} /> : null}<path className={`d-line${thing.dashed ? ' d-dash' : ''}`} d={d} /></g>)
        // Its name stands at its end, where the eye arrives.
        if (name) say(key, name, [{ x: last.x + 10, y: last.y, anchor: 'start' }, { x: last.x + 10, y: last.y - style.number, anchor: 'start', cost: 0.5 }, { x: last.x + 10, y: last.y + style.number, anchor: 'start', cost: 0.6 }, ...[0.85, 0.7, 0.55, 0.3].flatMap((part, i) => { const p = points[Math.floor(part * (points.length - 1))]!; return [{ x: p.x, y: p.y - style.number, anchor: 'middle' as const, cost: 4 + i }, { x: p.x, y: p.y + style.number, anchor: 'middle' as const, cost: 4.5 + i }] })], color)
        break
      }
      case 'ruler': {
        const { a, b } = rulers.find(other => other.key === key)!
        const down = downOf(a, b)
        const long = Math.hypot(b.x - a.x, b.y - a.y)
        const count = Math.round((thing.high - thing.low) / thing.step)
        const spot = (part: number, off: number) => ({ x: a.x + (b.x - a.x) * part + down.x * off, y: a.y + (b.y - a.y) * part + down.y * off })
        const every = [1, 2, 5, 10, 20, 50].find(some => (long / count) * some >= (down.across ? `${sayNumber(thing.high)}`.length * style.number * 0.6 + 14 : style.number * 1.5)) ?? count
        const zero = thing.low <= 0 && thing.high >= 0 ? Math.round(-thing.low / thing.step) : 0
        const now = standing.get(key) ?? []
        const off = down.across ? style.number * (style.low ? 2.1 : 1.4) : style.number * 0.9
        const part = (value: number) => (value - thing.low) / (thing.high - thing.low)
        const ticks = count <= 60 ? Array.from({ length: count + 1 }, (_, i) => i) : Array.from({ length: Math.floor(count / every) + 1 }, (_, i) => i * every)
        lines.push(<g key={key} {...quiet}><path className="d-frame" d={`M${a.x} ${a.y}L${b.x} ${b.y}${ticks.map(i => { const [p, q] = [spot(i / count, -7), spot(i / count, 7)]; return `M${p.x} ${p.y}L${q.x} ${q.y}` }).join('')}`} />
          {ticks.filter(i => (i - zero) % every === 0).map(i => ({ value: Number((thing.low + i * thing.step).toPrecision(12)), p: spot(i / count, off) }))
            .filter(({ value }) => now.every(one => Math.abs(part(value) - part(one.value)) * long > style.number * (down.across ? 1.5 : 1.2)))
            .map(({ value, p }) => <text key={value} x={p.x} y={p.y} textAnchor={down.across ? 'middle' : 'end'} style={down.across ? undefined : { textAnchor: 'end' }}>{sayNumber(value)}</text>)}
          {now.map((one, i) => { const p = spot(part(one.value), off); return <g key={`now${i}`} className={one.color}><text x={p.x} y={p.y} className="d-now" style={down.across ? undefined : { textAnchor: 'end' }}>{sayNumber(one.says)}{thing.unit ? ` ${thing.unit}` : ''}</text></g> })}</g>)
        alongLine(a, b, 4)
        ticks.filter(i => (i - zero) % every === 0).forEach(i => blots.push({ ...spot(i / count, off), r: style.number * 0.6, weight: 8 }))
        break
      }
      case 'words': {
        const p = put(thing.at)
        say(key, fillWords(thing.says, real), [{ ...p, anchor: 'middle', cost: -300 }], color)
        break
      }
      case 'thing': {
        const p = put(thing.at)
        const size = (thing.size !== undefined ? thing.size * scale : style.object) / 64
        const on = thing.tap ? Array.isArray(doing[thing.tap]) && (doing[thing.tap] as number[]).length > 0 : thing.on !== undefined ? isTrue(thing.on, real) : thing.what === 'lamp'
        const stands = STANDS.has(thing.what)
        const middle = { x: p.x, y: p.y - (stands ? 30 * size : 0) }
        blots.push({ ...middle, r: 30 * size, weight: 8 })
        const tap = thing.tap ? { role: 'switch', 'aria-checked': on, 'aria-label': name || (thing.says ? `${thing.what} ${thing.says}` : thing.what), tabIndex: handling.locked ? -1 : 0, 'data-leaves-enter': '', className: 'd-tap', onPointerDown: () => onTap(thing.tap!, 0), onKeyDown: (event: React.KeyboardEvent) => { if (event.key === ' ') { event.preventDefault(); onTap(thing.tap!, 0) } } } : {}
        push(objects, <g key={key} {...tap} data-held={inHand === key || undefined}><g className={color} transform={`translate(${p.x} ${p.y}) rotate(${-ground.turn}) scale(${thing.left ? -size : size} ${size})`}>{thing.tap ? <rect x={-36} y={stands ? -66 : -36} width={72} height={72} style={{ fill: 'transparent' }} /> : null}<g className="d-lift">{SYMBOLS[thing.what](on, thing.says)}</g></g></g>)
        // Only these two have a face to write on.
        const written = thing.says && thing.what !== 'weight' && thing.what !== 'coin' ? thing.says : ''
        const under = [name, written].filter(Boolean).join(': ')
        if (under) say(key, under, [{ x: middle.x, y: middle.y + 32 * size + style.number * 0.9, anchor: 'middle' }, { x: middle.x, y: middle.y - 34 * size - style.number * 0.7, anchor: 'middle', cost: 0.5 }, { x: middle.x + 34 * size + 6, y: middle.y, anchor: 'start', cost: 1 }, { x: middle.x - 34 * size - 6, y: middle.y, anchor: 'end', cost: 1.5 }], color === 'c-one c-answer' && !thing.color ? '' : color, 'd-name')
        break
      }
    }
  }

  const spots = placeLabels(labels.map(one => one.label), blots, { x1: 2, y1: 2, x2: w - 2, y2: h - 2 }, kept.current)
  const inside = labels.filter(one => one.inside && stands(one.inside, spots[one.label.id]!))
  const clip = useId()
  return (
    <div className="d-scene" data-figure={style.most ? '' : undefined} style={{ width: w, height: h, ...(style.most ? { '--draw-number': `${style.number}px` } : {}) } as CSSProperties}>
      <svg width={w} height={h} role="presentation">
        <defs><clipPath id={clip}><rect x={0} y={0} width={w} height={h} /></clipPath></defs>
        {fills}{grids}{grids.length ? inside.map(({ label, color, part, inside: one }) => <g key={label.id} className={color} {...partQuiet(lights, part)}><rect className="d-soft" {...one!.ground} rx={7} /></g>) : null}{lines}
        {late.length ? <g key={look} clipPath={`url(#${clip})`}>{late}</g> : null}
        {objects}
        <g aria-hidden="true">{labels.map(({ label, color, look: looks, part, inside: one }) => { const spot = spots[label.id]!; return <g key={label.id} className={color} {...partQuiet(lights, part)}><text className={looks} x={spot.x} y={spot.y} style={{ textAnchor: spot.anchor, transform: one && stands(one, spot) ? `translate(${one.by.x}px, ${one.by.y}px)` : undefined }}>{label.text}</text></g> })}</g>
        {signs}{presses}
      </svg>
      {grips}
    </div>
  )
}
