// Where the plane sits in the drawing, and how it is ruled.
export interface Range { min: number; max: number }

export interface View {
  width: number
  height: number
  /** The size of its numbers and names, in the page's own pixels. */
  text: number
  /** Few numbers, and a line of the grid only at each of them, where the shape is what is looked at. */
  sparse?: boolean
  /** Quiet, but an amount is read off it or a point put down on it, so there is enough to count by. */
  counted?: boolean
  /** From an axis to its numbers: down to where they stand, and out to where they end. */
  under: number
  beside: number
  /** Where the ruled paper ends, a little past the last number on each side that goes on. */
  left: number
  right: number
  top: number
  bottom: number
  /** Something is measured on it, so both axes count alike and every square is one. */
  figure?: boolean
  /** One of several to choose from: fewer numbers, the same along both axes. */
  small?: boolean
  /** On a very low screen a figure is drawn a step closer: smaller numbers, nearer to their sides. */
  low?: boolean
  /** Drawing units for one step across and one up. The same, unless the two axes measure very different things. */
  scale: [number, number]
  x: Range
  y: Range
  sx(x: number): number
  sy(y: number): number
  toX(px: number): number
  toY(py: number): number
}

/** The room there is, in the page's own pixels, so that a line is as thick and a number as large on every screen. */
export interface Sheet { width: number; height: number; text?: number }
const UNMEASURED: Sheet = { width: 400, height: 340 }
const letters = (range: Range) => Math.max(...[range.min, range.max, (range.min + range.max) / 2].map(value => format(round(value, 0.1)).length))

/** What is held on a graph reaches this far from its middle. */
const REACH = 21
/** How far the paper goes on past its last number, and the same on a small sheet. */
const ON = 14
const ON_SMALL = 8
const SMALL = 300
/** One of several graphs to choose from on a phone: numbers that lie over its curve would hide it. */
export const isLow = ({ small, height }: Pick<View, 'small' | 'height'>) => !!small && height < 200
/** Under one of several graphs there is only the room its numbers need, where they stand below the paper. */
export const smallFoot = (y: Range, sheet?: Sheet) => (y.min >= 0 ? (sheet?.text ?? 16) + 14 : 2)
export const isSmall = ({ height }: { height: number }) => height < SMALL

/** This much stays free at each side of a plane that fills its sheet. */
const EDGE = 20

const PRESSED = 150
/** A graph this low only shows what is asked about. Nothing is dragged on it, so its numbers stand close. */
export const isPressed = (sheet?: Sheet) => !!sheet && sheet.height < PRESSED

/** Steeper than this, the two axes count such different things that no shape is kept. */
const STEEPEST = 4

/** Equal steps along both axes. An angle or a length is only right with them, so there they hold however flat or steep it is (`always`). Where all that is drawn is `straight`, a very low sheet gives them up. */
export type Even = boolean | 'always' | 'straight'

/** Flatter than this, a plane that is not `always` square lets its units go. */
const FLATTEST = 0.28
/** Whether a plane keeps square units: `even` asks for them, and a very flat or steep one has them only `always`. */
export const isSquare = (x: Range, y: Range, even: Even) => {
  if (even === 'always') return true
  const shape = (y.max - y.min) / (x.max - x.min)
  return even && shape >= FLATTEST && shape <= 1.5
}

/** `even` asks for square units, which keep a circle round and a right angle right. `clear` names the axes that a handle
 *  may stand on, whose numbers stand clear of it. `tall` is a graph with the height of a page, where a step across is never
 *  more than two steps up, so a climb looks like the climb it is. `foot` is what a figure on a low screen needs under it,
 *  in place of the room for the numbers of its axes, and a drawing without axes is the `whole` picture. */
export function viewOf(x: Range, y: Range, { width, height, text = width >= 560 ? 18 : 16 }: Sheet = UNMEASURED, even: Even = true, clear: { x?: boolean; y?: boolean } = {}, tall = false, foot?: number, whole = false): View {
  const below = clear.x ? REACH + text * 0.8 : text + 8
  const beside = clear.y ? REACH : 10
  // Numbers stand outside a plane that starts at its axis, so nothing drawn from the corner runs through them.
  const before = x.min >= 0 ? Math.max(30, letters(y) * text * 0.56 + beside + 7) : 20
  const past = height < SMALL ? ON_SMALL : ON
  // An axis that starts at the edge has nothing before it to go on to.
  const on = { left: x.min < 0 ? past : 0, bottom: y.min < 0 ? past : 0 }
  const after = 16
  const over = foot !== undefined ? 8 : height < SMALL ? 16 : 20
  const under = foot ?? (y.min >= 0 ? below + 8 : 6)
  const wide = Math.max(80, whole ? width : width - before - after - on.left - past)
  const high = Math.max(40, height - over - under - on.bottom - past)
  const [reach, rise] = [x.max - x.min, y.max - y.min]
  const unit = Math.min(wide / reach, high / rise)
  const pressed = even === 'straight' && height < PRESSED
  const square = isSquare(x, y, even) && !pressed
  const up = square ? unit : high / rise
  const across = square ? unit : tall && even && !pressed && rise > reach && rise <= reach * STEEPEST ? Math.min(wide / reach, up * 2) : wide / reach
  const left = (whole ? 0 : before + on.left) + (wide - across * reach) / 2
  const bottom = over + past + (high + up * rise) / 2
  return {
    width, height, text, under: below, beside, x, y,
    left: left - on.left,
    right: left + across * reach + past,
    top: bottom - up * rise - past,
    bottom: bottom + on.bottom,
    scale: [across, up],
    sx: value => left + (value - x.min) * across,
    sy: value => bottom - (value - y.min) * up,
    toX: px => x.min + (px - left) / across,
    toY: py => y.min + (bottom - py) / up,
  }
}

/** The paper of a square plane is as wide as its room, so the graph never stands as a stamp in the middle of it. The steps stay as long as they were. An axis that starts at its corner goes on at its other end only. */
export function filledAcross(view: View, again: (x: Range) => View): View {
  const { x, y, scale: [across, up], width, left, right } = view
  if (Math.abs(across - up) > 0.01) return view
  const ruled = rulesOf(view).across.step
  const step = ruled === 2 || ruled === 5 ? 1 : ruled
  const sides = x.min < 0 && x.max > 0 ? 2 : 1
  const room = Math.min((width - (right - left) - 2 * EDGE) / across, (y.max - y.min) / FLATTEST - (x.max - x.min))
  const more = Math.floor(room / (step * sides)) * step
  if (more <= 0) return view
  const wider = again({ min: x.min < 0 ? x.min - more : x.min, max: x.max > 0 ? x.max + more : x.max })
  return Math.abs(wider.scale[0] - across) < 0.01 && Math.abs(wider.scale[1] - up) < 0.01 ? wider : view
}

/** The paper of a figure goes on to the right and up as far as there is room, with its steps as long as they were. */
export function filledOut(view: View, again: (x: Range, y: Range) => View): View {
  const { x, y, scale: [across, up], width, height, left, right, top, bottom } = view
  if (Math.abs(across - up) > 0.01) return view
  const spare = (free: number, unit: number) => Math.max(0, Math.floor(free / unit))
  const more = [spare(width - 40 - (right - left) - 18, across), spare(height - 26 - (bottom - top) - 18, up)] as const
  if (!more[0] && !more[1]) return view
  const wider = again({ ...x, max: x.max + more[0] }, { ...y, max: y.max + more[1] })
  return Math.abs(wider.scale[0] - across) < 0.01 && Math.abs(wider.scale[1] - up) < 0.01 ? wider : view
}

export const round = (value: number, step: number) => Math.round(Math.round(value / step) * step * 1e9) / 1e9
export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function format(value: number): string {
  const short = Math.round(value * 100) / 100
  return String(short === 0 ? 0 : short).replace('-', '\u2212')
}

export const stepsBetween = (min: number, max: number, step: number): number[] => {
  const out: number[] = []
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-6; v += step) out.push(round(v, step))
  return out
}

/** The lines of the grid, and which of them carry a number: as many as can be read without crowding. `room` is how far
 *  apart two numbers this much from each other stand, for the longest of them, and `close` how near a line without a number may come to one. */
export function ruling(range: Range, scale: number, room: (letters: number, size: number) => number = () => 44, close = 24, least = 0): { named: number; step: number; lines: number[]; numbered: number[] } {
  const reach = range.max - range.min
  const power = 10 ** Math.floor(Math.log10(reach / 5))
  const steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].map(part => Number((part * power).toPrecision(3)))
    // Where there are whole numbers to count by, nobody counts by fifths.
    .filter(size => size >= 1 || reach < 3)
  const long = (size: number) => Math.max(...stepsBetween(range.min, range.max, size).map(line => format(line).length))
  const named = steps.find(size => size >= least && size * scale >= room(long(size), size)) ?? steps.at(-1)!
  // Between 0 and 5 there are four lines or none.
  const half = Number((named / (/^5/.test(String(named).replace(/[0.]/g, '')) ? 5 : 2)).toPrecision(3))
  // Lines between two numbers, only where they fall on amounts that can be counted.
  const step = half * scale >= close && (half >= 1 || reach < 3) && /^[125]$/.test(String(half).replace(/[0.]/g, '')) ? half : named
  const lines = stepsBetween(range.min, range.max, step)
  return { named, step, lines, numbered: lines.filter(line => line !== 0 && Math.abs(line / named - Math.round(line / named)) < 1e-6) }
}

/** Whole steps this few are all written, so nobody counts marks to find a place. */
const FEW = 12
const isFew = ({ min, max }: Range) => max - min >= 3 && max - min <= FEW

/** The size of the numbers on the axes. Beside lengths, which are the point of a figure, they are quiet. */
export const countSize = ({ figure, small, text }: View) => (figure ? text - 2 : small ? text : Math.round(text * 0.86))

/** How far apart the numbers of a quiet graph stand at least. */
const APART = 40

/** How each axis of a plane is ruled. */
export function rulesOf(view: View) {
  const { x, y, scale, text, figure, small, sparse, counted } = view
  const close = counted ? 12 : sparse ? Infinity : 24
  if ((figure || small) && Math.abs(scale[0] - scale[1]) < 0.01) {
    const reach = Math.max(x.max - x.min, y.max - y.min)
    const named = (small ? [1, 2, 4, 10, 20] : [1, 2, 5, 10, 20]).find(size => size >= (reach > 9 ? 2 : 1) && size * scale[0] >= Math.max(letters(x), letters(y)) * countSize(view) * 0.58 + 8) ?? 50
    // A far-reaching paper of a small graph is ruled by halves of its numbers, or its marks stand as close as on a ruler.
    const counts = scale[0] >= 10 && (!small || y.max - y.min <= FEW)
    const step = counts ? 1 : !small ? 2 : (named / 2) * scale[0] >= 12 ? named / 2 : named
    const ruled = (range: Range) => ({ step, lines: stepsBetween(range.min, range.max, step), numbered: stepsBetween(range.min, range.max, named).filter(line => line !== 0) })
    return { across: ruled(x), up: ruled(y) }
  }
  if (counted && !isPressed(view)) {
    // Every number in turn stands only where there is air round it, and both axes of a square plane count alike.
    const room = (letters: number, size: number) => (size === 1 ? 38 : Math.max(28, letters * text * 0.5 + 6))
    const [one, other] = [ruling(x, scale[0], room, close), ruling(y, scale[1], room, close)]
    if (Math.abs(scale[0] - scale[1]) > 0.01 || one.named === other.named) return { across: one, up: other }
    const named = Math.max(one.named, other.named)
    return { across: ruling(x, scale[0], room, close, named), up: ruling(y, scale[1], room, close, named) }
  }
  return {
    across: ruling(x, scale[0], letters => (sparse ? APART : isFew(x) ? letters * text * 0.58 + 6 : Math.max(44, letters * text * 0.6 + 20)), close),
    up: ruling(y, scale[1], () => counted ? 18 : sparse ? APART : text * (isFew(y) ? 1.15 : 1.9), close),
  }
}

/** How far, in the plane's own units, a drawn line may pass from a point it leaves out: less than an eye can see. */
const UNSEEN = 0.03

/**
 * One stretch of a curve, sampled from left to right, as a path with only the points it needs: two for a straight line.
 * Each kept point starts a wedge of directions that pass every point after it closely enough; when the next one falls
 * outside the wedge, the last one inside is kept.
 */
export function pathOf(run: readonly (readonly [x: number, y: number])[]): string {
  const say = (i: number) => `${i ? 'L' : 'M'}${run[i]![0].toFixed(2)} ${run[i]![1].toFixed(2)}`
  if (run.length < 3) return run.map((_, i) => say(i)).join('')
  let path = say(0)
  let from = 0, low = -Infinity, high = Infinity
  for (let i = 1; i < run.length; i += 1) {
    const across = run[i]![0] - run[from]![0], up = run[i]![1] - run[from]![1]
    if (across > 0 && up / across >= low && up / across <= high) {
      low = Math.max(low, (up - UNSEEN) / across)
      high = Math.min(high, (up + UNSEEN) / across)
      continue
    }
    // The point before starts a new wedge, and this one is tried again. Straight above that point, it is kept itself.
    from = from === i - 1 ? i : i - 1
    path += say(from)
    low = -Infinity
    high = Infinity
    if (from === i - 1) i -= 1
  }
  return from === run.length - 1 ? path : path + say(run.length - 1)
}
