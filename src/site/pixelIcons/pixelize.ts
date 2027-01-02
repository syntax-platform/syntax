import { readPath, type Point } from './path'

/** What a part is made of. */
export type Stuff = 'white' | 'gold' | 'red' | 'green' | 'blue' | 'brown' | 'dark'

/** One small movement, there and back: how far, and in which part of the loop, 0 to 1. */
export type Move = { when?: readonly [number, number] } & (
  | { slide: readonly [number, number] }
  | { turn: number; round: Point }
  | { grow: number; round: Point }
  | { draw: true }
  | { blink: true }
)

/** One line or shape of an icon, on a field of 24 by 24. */
export interface Part {
  d: string
  /** Its line. Left out, white. Null for a shape without one. */
  ink?: Stuff | null
  /** What a closed shape is filled with. */
  fill?: Stuff
  wide?: number
  move?: Move
}
export type Icon = readonly Part[]

/** The side of a drawn icon at its smallest: the field of 24 with room round it for an outline and a small movement. */
export const SIDE = 28
/** One pixel: nothing, or what it is made of and how it is lit. */
export const CLEAR = 0, OUTLINE = 1, SHADOW = 2
const STUFFS: readonly Stuff[] = ['white', 'gold', 'red', 'green', 'blue', 'brown', 'dark']
/** 3 to each stuff: in shade, plain, lit. */
const codeOf = (stuff: Stuff, light: 0 | 1 | 2) => 3 + STUFFS.indexOf(stuff) * 3 + light

type RGB = readonly [number, number, number]
const RAMPS: Record<Stuff, readonly [RGB, RGB, RGB]> = {
  white: [[190, 200, 224], [240, 243, 250], [255, 255, 255]],
  gold: [[226, 134, 20], [255, 190, 46], [255, 226, 120]],
  red: [[176, 32, 60], [236, 70, 84], [255, 138, 134]],
  green: [[24, 122, 78], [70, 186, 98], [156, 230, 124]],
  blue: [[36, 84, 196], [82, 148, 246], [158, 208, 255]],
  brown: [[118, 62, 40], [180, 108, 64], [228, 168, 110]],
  dark: [[22, 24, 40], [44, 48, 72], [84, 90, 122]],
}

/** There and back once, resting at both ends. */
const sway = (t: number) => (1 - Math.cos(2 * Math.PI * t)) / 2

function posed(lines: Point[][], move: Move | undefined, at: number): Point[][] | null {
  if (!move) return lines
  const [from, to] = move.when ?? [0, 1]
  const t = Math.min(1, Math.max(0, (at - from) / (to - from)))
  if (t === 0 || t === 1) return lines
  const far = sway(t)
  const each = (change: (p: Point) => Point) => lines.map(line => line.map(change))
  if ('slide' in move) return each(([x, y]) => [x + move.slide[0] * far, y + move.slide[1] * far])
  if ('turn' in move) {
    // A whole turn goes round; anything less goes there and back.
    const angle = (Math.abs(move.turn) >= 360 ? move.turn * (t * t * (3 - 2 * t)) : move.turn * Math.sin(2 * Math.PI * t)) * Math.PI / 180
    const [cx, cy] = move.round, cos = Math.cos(angle), sin = Math.sin(angle)
    return each(([x, y]) => [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos])
  }
  if ('grow' in move) {
    const size = 1 + (move.grow - 1) * far, [cx, cy] = move.round
    return each(([x, y]) => [cx + (x - cx) * size, cy + (y - cy) * size])
  }
  if ('blink' in move) return t > 0.25 && t < 0.75 ? null : lines
  return lines.map(line => upTo(line, t))
}

/** The first part of a line, by its length. */
function upTo(line: Point[], part: number): Point[] {
  const far = (i: number) => Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1])
  let left = line.slice(1).reduce((sum, _, i) => sum + far(i + 1), 0) * part
  const out = [line[0]!]
  for (let i = 1; i < line.length; i++) {
    const long = far(i), [ax, ay] = line[i - 1]!, [bx, by] = line[i]!
    if (long >= left) return [...out, [ax + (bx - ax) * left / long, ay + (by - ay) * left / long]]
    left -= long
    out.push(line[i]!)
  }
  return out
}

function near(lines: Point[][], x: number, y: number, reach: number): boolean {
  const most = reach * reach
  for (const line of lines)
    for (let i = line.length === 1 ? 0 : 1; i < line.length; i++) {
      const [ax, ay] = line[Math.max(0, i - 1)]!, [bx, by] = line[i]!
      const dx = bx - ax, dy = by - ay, long = dx * dx + dy * dy
      const t = long ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / long)) : 0
      const ex = ax + dx * t - x, ey = ay + dy * t - y
      if (ex * ex + ey * ey < most) return true
    }
  return false
}

function inside(lines: Point[][], x: number, y: number): boolean {
  let within = false
  for (const line of lines)
    for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
      const [ax, ay] = line[i]!, [bx, by] = line[j]!
      if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) within = !within
    }
  return within
}

/**
 * Turns an icon made of lines into pixels, at one moment of its loop: 0 is how it stands still. `side` is how many pixels
 * it is wide, SIDE in a list and more where it is large. It gives a code for each pixel, which `paint` colours.
 */
export function pixelize(icon: Icon, at = 0, side = SIDE): Uint8Array {
  const size = side / SIDE
  const made = new Uint8Array(side * side), part = new Uint8Array(side * side)
  let n = 0
  for (const { d, ink = 'white', fill, wide = 2, move } of icon) {
    n += 2
    const lines = posed(readPath(d), move, at)
    if (!lines) continue
    for (let y = 0; y < side; y++)
      for (let x = 0; x < side; x++) {
        const px = (x + 0.5) / size - 2, py = (y + 0.5) / size - 2
        if (ink && near(lines, px, py, wide / 2 + 0.04)) {
          made[y * side + x] = codeOf(ink, 1)
          part[y * side + x] = n
        } else if (fill && inside(lines, px, py)) {
          made[y * side + x] = codeOf(fill, 1)
          part[y * side + x] = fill === ink ? n : n + 1
        }
      }
  }
  const out = made.slice()
  const of = (x: number, y: number) => (x < 0 || y < 0 || x >= side || y >= side ? 0 : part[y * side + x]!)
  const edge = Math.max(1, Math.round(size))
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const i = y * side + x, mine = part[i]!
      if (mine) {
        // Lit from above: the top of every part shines and its foot is in shade.
        if (of(x, y - edge) !== mine) out[i]! += 1
        else if (of(x, y + edge) !== mine) out[i]! -= 1
        continue
      }
      let round = false
      for (let r = 1; r <= edge && !round; r++) round = !!(of(x - r, y) || of(x + r, y) || of(x, y - r) || of(x, y + r))
      out[i] = round ? OUTLINE : of(x, y - 2 * edge) || of(x - edge, y - 2 * edge) ? SHADOW : CLEAR
    }
  return out
}

/** The pixels in colour, see-through where the icon is not. `dark` is the darkest of its course's colours. */
export function paint(pixels: Uint8Array, dark: RGB): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(pixels.length * 4)
  pixels.forEach((code, i) => {
    if (code === CLEAR) return
    const [r, g, b] = code < 3 ? dark : RAMPS[STUFFS[Math.floor((code - 3) / 3)]!][(code - 3) % 3]!
    out.set([r, g, b, code === SHADOW ? 110 : 255], i * 4)
  })
  return out
}
