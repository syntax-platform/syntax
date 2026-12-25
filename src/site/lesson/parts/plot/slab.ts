// A shape cut out of something thick and laid on the paper. It is lifted, carried and set down, and a mirror turns it
// right over. Places are pixels of the paper, and height goes up the screen, as the side of a button does.
import { moved, type Corner, type ShapeMove } from '@syntax-platform/course'
import type { View } from './view'

type Flat = readonly [x: number, y: number]
type Solid = readonly [x: number, y: number, z: number]

/** How thick it is, and how high it is carried. */
export const THICK = 7
const CARRIED = 16
/** How much of a height is seen. A flap as tall as the shape is wide would leave the paper. */
const SEEN = 0.62

/** Where the hand has it in a move: how far along, and how high off the paper. */
export interface Hand { along: number; high: number }
export const DOWN: Hand = { along: 1, high: 0 }

/** From rest to rest with no jolt, as a hand moves a thing: the speed itself starts and ends at nothing. */
const smooth = (t: number) => { const at = Math.min(1, Math.max(0, t)); return at ** 3 * (10 - 15 * at + 6 * at ** 2) }
const BOUNCE = 170

/** Picked up, carried, set down: it is off the paper before it goes far, and there before it is let go. Let go, it falls the
 *  last bit and bounces once. `after` is how long ago, in milliseconds. */
export function carried(part: number, after = 0): Hand {
  if (part >= 1) return { along: 1, high: after > 0 && after < BOUNCE ? 0.2 * Math.sin((after / BOUNCE) * Math.PI) : 0 }
  const up = 1 - (1 - Math.min(1, part / 0.3)) ** 3
  const down = Math.max(0, (part - 0.78) / 0.22) ** 2
  return { along: smooth((part - 0.08) / 0.84), high: up * (1 - down) }
}

export interface Slab {
  /** Its far face, its sides and its near face, in the order they are painted. */
  back: string
  sides: string
  front: string
  /** How much the near face is turned from the light: 0 lies flat, 1 stands on edge. */
  turned: number
  shadow: string
  /** How far off the paper it is, from 0 to 1. */
  high: number
}

const path = (places: readonly Flat[]) => places.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('') + 'Z'

/** What is cut out: a point is a round counter, two corners are a bar, and any other shape is itself. */
export function outlineOf(corners: readonly Flat[]): Flat[] {
  const [a, b] = corners
  if (corners.length === 1) return Array.from({ length: 28 }, (_, i) => [a![0] + 10 * Math.cos((i * Math.PI) / 14), a![1] + 10 * Math.sin((i * Math.PI) / 14)])
  if (corners.length > 2) return [...corners]
  const far = Math.hypot(b![0] - a![0], b![1] - a![1]) || 1
  const [nx, ny] = [(-(b![1] - a![1]) / far) * 4, ((b![0] - a![0]) / far) * 4]
  return [[a![0] + nx, a![1] + ny], [b![0] + nx, b![1] + ny], [b![0] - nx, b![1] - ny], [a![0] - nx, a![1] - ny]]
}

/** The piece a part of the way through a move. Its near face lies exactly on its corners, and `thick` is what is seen of its side. */
export function slabAt(view: View, corners: readonly Corner[], move: ShapeMove | null, { along: part, high }: Hand, thick = THICK): Slab {
  const place = ([x, y]: Corner): Flat => [view.sx(x), view.sy(y)]
  const folds = move && 'mirror' in move && part > 0 && part < 1 ? move.mirror : null
  const base = outlineOf((folds || !move ? corners : corners.map(corner => moved(move, corner, part))).map(place))
  let [low, top]: [Solid[], Solid[]] = [THICK - thick, THICK].map(z => base.map(([x, y]): Solid => [x, y, z + (folds ? 0 : high * CARRIED)])) as [Solid[], Solid[]]
  // Its near face looks at the eye. Turned over, the one that was below does.
  let over = false
  let turned = 0
  if (folds) {
    const [line, at] = folds
    const angle = part * Math.PI
    const axis = line === 'x' ? view.sx(at) : view.sy(at)
    const middle = base.reduce((sum, one) => sum + one[line === 'x' ? 0 : 1], 0) / base.length
    const side = middle < axis ? -1 : 1
    const swing = ([x, y, z]: Solid): Solid => {
      const [off, up] = [(line === 'x' ? x : y) - axis, z - THICK / 2]
      // Up and over the line, never through the paper: what lies on the line's other side goes the other way round.
      const [across, height] = [off * Math.cos(angle) - side * up * Math.sin(angle), side * off * Math.sin(angle) + up * Math.cos(angle)]
      const lifted = height + THICK / 2 + high * CARRIED * 0.5
      return line === 'x' ? [axis + across, y, lifted] : [x, axis + across, lifted]
    }
    ;[low, top] = [low.map(swing), top.map(swing)]
    turned = Math.sin(angle)
    // Seen a little from below the page's edge, a face that tips towards the eye shows for longer.
    const facing = Math.cos(angle) + (line === 'y' ? side * Math.sin(angle) * SEEN : 0)
    over = facing < 0
  }
  const seen = ([x, y, z]: Solid): Flat => [x, y - (z - THICK) * (folds ? SEEN + (1 - SEEN) * (1 - turned) : 1)]
  const [near, far] = (over ? [low, top] : [top, low]).map(face => face.map(seen)) as [Flat[], Flat[]]
  const sides = near.map((from, i) => {
    const next = (i + 1) % near.length
    const side = [from, near[next]!, far[next]!, far[i]!]
    // All drawn the same way round, or two that overlap would cut a hole in each other.
    const round = side.reduce((sum, [x, y], k) => { const [nx, ny] = side[(k + 1) % 4]!; return sum + x * ny - nx * y }, 0)
    return path(round < 0 ? side.reverse() : side)
  }).join('')
  const lit = (over ? low : top)
  const shadow = path(lit.map(([x, y, z]): Flat => [x + Math.max(0, z - THICK) * 0.34, y + THICK + Math.max(0, z - THICK) * 0.3]))
  return { back: path(far), sides, front: path(near), turned, shadow, high: folds ? turned : high }
}

/** Whether a place lies on a shape. */
export const lies = ([x, y]: Flat, shape: readonly Flat[]): boolean =>
  shape.reduce((is, [ax, ay], i) => { const [bx, by] = shape[(i + 1) % shape.length]!; return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !is : is }, false)
