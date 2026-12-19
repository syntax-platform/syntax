/**
 * Where Sema's face goes. Two steps, and nothing after them:
 *
 * 1. `composeFace` lays the whole face out once, in whole pixels, as one stencil: eyes a fixed gap apart, the mouth
 *    centred under them, a cheek under each outer corner. The spaces between the parts are part of the sum, so no pose can
 *    make two parts touch.
 * 2. `seatFace` puts that stencil on the head: at the spot it looks toward, or the nearest spot where all of it fits, or
 *    a size smaller. It moves and shrinks whole, and is never cut.
 *
 * To add an expression or an animation, change the numbers in a FacePose. There is no case to add here.
 */
import { clamp } from './math'
import { closedMouth, eyeSprite, inkEyes, inkMouth, lashSprite, openMouth, type Cell, type InkCell } from './faceSprites'

/** The controls of the face. Lengths are shares of the head's radius. */
export interface FacePose {
  /** How many art pixels wide the head is. */
  across: number
  /** Each eye: its size, how far its top tips (degrees), and how far its lid is down (0 open, 1 shut). */
  eyes: { w: number; h: number; tilt: number; shut: number }[]
  /** From the middle of the face to the middle of each eye. */
  spread: number
  /** The head's tilt in degrees: it lifts one eye above the other. */
  roll: number
  /** Shut eyes bow up, as when laughing. */
  happy: boolean
  mouth: { width: number; curve: number; open: number; skew: number }
  blush: boolean
  /** The body's squash and stretch, which the eyes take part in. */
  scaleX: number
  scaleY: number
}

export interface Face { eyes: InkCell[][]; mouth: InkCell[]; /** Pairs of cheeks, best first: the first pair the head has room for is the one it wears. */ cheeks: [InkCell[], InkCell[]][] }

const at = <T extends Cell | InkCell>(cells: readonly T[], dx: number, dy: number) => cells.map(([x, y, ...ink]) => [x + dx, y + dy, ...ink] as unknown as T)

/** Lays out the whole face around (0, 0), the middle of the eyes, at `size` (1 is full size). */
export function composeFace(p: FacePose, size = 1): Face {
  const px = p.across / 2 * size, whole = (v: number, least: number) => Math.max(least, Math.round(v * px))
  const [l, r] = p.eyes.map(eye => {
    const w = whole(eye.w * p.scaleX, 3), slope = clamp(Math.round(eye.tilt / 14), -3, 3)
    return { w, slope, shut: eye.shut, h: whole(eye.h * p.scaleY, 3) }
  }) as [EyeBox, EyeBox]
  type EyeBox = { w: number; h: number; slope: number; shut: number }

  // Across: eye, gap, eye. The middle of that run is the middle of the face.
  const gap = Math.max(2, Math.round(2 * p.spread * px - (l.w + r.w) / 2)), run = l.w + gap + r.w, left = -Math.floor(run / 2)
  const lift = Math.round(Math.sin(p.roll * Math.PI / 180) * (run - (l.w + r.w) / 2))
  const boxes = [{ ...l, x: left, y: -Math.floor(l.h / 2) - Math.floor(lift / 2) }, { ...r, x: left + l.w + gap, y: -Math.floor(r.h / 2) + Math.ceil(lift / 2) }]
  // The open eye's foot: a blink never moves the mouth or the cheeks.
  const foot = Math.max(...boxes.map(b => b.y + b.h))

  const open: Cell[][] = [], lashes: InkCell[][] = []
  // How many rows a lid is down; half shut leaves the bigger half. Eyes that are both closing close together, whatever their sizes.
  const down = (b: EyeBox) => Math.ceil(b.h * b.shut - .5), closes = (b: EyeBox) => b.shut > .5 && b.h - down(b) < 3
  const together = boxes.every(b => b.shut > .5) && boxes.some(closes)
  // Lashes come as a pair: in toward the nose when both lids frown, out when both lids are down or droop, else none.
  const frowns = boxes.map((b, i) => (i ? -b.slope : b.slope) > 0), lidded = boxes.every(b => (b.slope !== 0 || down(b) > 0))
  const lash = !lidded ? 0 : frowns[0] && frowns[1] ? (gap >= 3 ? -1 : 0) : frowns[0] || frowns[1] ? 0 : 1
  boxes.forEach((b, i) => {
    if (together || closes(b)) {
      // A lash is a little wider than its eye, stays a pixel short of the other one, and rests where the lid came down to.
      const w = Math.min(Math.max(p.across * size >= 20 ? 5 : 3, b.w + 1), b.w + gap - 2), bow = lashSprite(w, p.happy), tall = Math.max(...bow.map(c => c[1])) + 1
      const over = i ? Math.floor((b.w - w) / 2) : Math.ceil((b.w - w) / 2)
      lashes[i] = at(bow, b.x + over, b.y + (p.happy ? Math.floor((b.h - tall) / 2) : b.h - tall)).map(([x, y]): InkCell => [x, y, 'eye'])
    } else open[i] = at(eyeSprite(b.w, b.h, b.slope, Math.min(down(b), b.h - 3), i ? lash : -lash), b.x, b.y)
  })
  const inked = inkEyes(open.filter(Boolean)), eyes = boxes.map((_, i) => lashes[i] ?? inked.shift()!)

  // The mouth has the same parity as the run, so it sits exactly in the middle. One narrow enough tucks up between the eyes.
  const { width, curve, skew } = p.mouth, deep = Math.round(p.mouth.open * px * .95), smiling = curve > .03
  const mouthW = whole(width * 1.9, p.across * size < 20 ? 3 : smiling || deep < 2 ? 5 : 4), w = mouthW + (mouthW + run) % 2, rise = Math.abs(curve) < .035 ? 0 : Math.sign(curve) * (w >= 8 ? 2 : 1)
  const lips = deep >= 2 ? openMouth(w, Math.max(3, deep), smiling) : closedMouth(w, rise, Math.abs(skew) > .018)
  const mouthX = left + (run - w) / 2, mouthY = Math.max(foot + (w <= gap - 2 ? 0 : 1), Math.round(.4 * px) - Math.max(0, rise))
  const mouth = at(inkMouth(lips, smiling && deep >= 5), mouthX, mouthY)

  // A cheek hangs under each eye's outer corner and keeps a clear pixel from the mouth. Near the edge of the head the pair
  // steps in under the eyes, then gets narrower; it is always a matching pair, whole, or not there.
  const cheeks: Face['cheeks'] = []
  if (p.blush) for (const [cw, ch] of [[3, 2], [2, 2]] as const) for (const step of [0, 1, 2, 3, -1]) {
    const l0 = left + 2 - cw + step, r0 = left + run - 2 - step
    if (l0 + cw >= mouthX || r0 <= mouthX + w) continue
    const cheek = (x: number) => Array.from({ length: cw * ch }, (_, i): InkCell => [x + i % cw, foot + Math.floor(i / cw), 'blush'])
    cheeks.push([cheek(l0), cheek(r0)])
  }
  return { eyes, mouth, cheeks }
}

/** The head's own pixels, and how far inside its edge each one is. */
export class Room {
  private depths: Uint8Array | null = null
  constructor(readonly w: number, readonly h: number, readonly body: Uint8Array) {}
  /** 0 off the body, 1 on its edge, 2 one pixel in, 3 two or more in (corners count as touching). */
  depth(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0
    if (!this.depths) {
      const { w, h, body } = this, inner = (from: Uint8Array, level: number) => {
        const next = from.slice()
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
          const i = y * w + x
          if (from[i] === level && from[i - 1]! >= level && from[i + 1]! >= level && from[i - w]! >= level && from[i + w]! >= level
            && from[i - w - 1]! >= level && from[i - w + 1]! >= level && from[i + w - 1]! >= level && from[i + w + 1]! >= level) next[i] = level + 1
        }
        return next
      }
      this.depths = inner(inner(body, 1), 2)
    }
    return this.depths[y * this.w + x]!
  }
  holds(cells: readonly InkCell[], dx: number, dy: number, depth: number) {
    return cells.every(([x, y]) => this.depth(x + dx, y + dy) >= depth)
  }
}

/** Every whole-pixel move, nearest first. */
const MOVES: readonly Cell[] = (() => {
  const reach = 20, all: Cell[] = []
  for (let y = -reach; y <= reach; y++) for (let x = -reach; x <= reach; x++) all.push([x, y])
  return all.sort((p, q) => p[0] ** 2 + p[1] ** 2 - q[0] ** 2 - q[1] ** 2)
})()
const LIDS = [0, .25, .5, .75, 1]
const SIZES = [1, .92, .84, .76, .68, .6, .52, .44, .36]

export interface SeatedFace { eyes: InkCell[][]; mouth: InkCell[]; cheeks: InkCell[][]; size: number; depth: number }

/**
 * Puts the face on the head with its middle at `want`, or as near as all of it fits: a clear pixel from the edge, or two
 * where that costs no more than a step. The size is the largest that also leaves room to look a pixel to each side, so eyes
 * move on every head. Neither the size nor the spot depends on the lids, and the size does not depend on where Sema looks:
 * a blink never moves the face and a glance never shrinks it. Null when the head is too small for any face.
 */
export function seatFace(pose: FacePose, want: { x: number; y: number }, room: Room): SeatedFace | null {
  // Each eye's lid can be anywhere from open to shut, on its own: a blink, a wink, a mood that droops one lid.
  const lids = LIDS.flatMap(a => LIDS.map((b): FacePose => ({ ...pose, eyes: pose.eyes.map((eye, i) => ({ ...eye, shut: i ? b : a })) })))
  let tight: SeatedFace | null = null
  for (const size of SIZES) {
    // All the pixels the face can use, whatever its lids do.
    const open = composeFace(lids[0]!, size), must = [...open.mouth, ...lids.flatMap(p => composeFace(p, size).eyes.flat())]
    const xs = open.eyes.flat().map(c => c[0]), odd = (Math.max(...xs) - Math.min(...xs)) % 2 === 0
    const x0 = odd ? Math.floor(want.x) : Math.round(want.x), y0 = Math.floor(want.y)
    const fits = (x: number, y: number, depth = 2) => room.holds(must, x0 + x, y0 + y, depth)
    const close = MOVES.find(([x, y]) => fits(x, y))
    if (!close) continue
    const roams = MOVES.some(([x, y]) => fits(x, y) && fits(x - 1, y) && fits(x + 1, y))
    if (!roams && tight) continue
    const roomy = MOVES.find(([x, y]) => Math.hypot(x, y) <= Math.hypot(...close) + 1.5 && fits(x, y, 3)), [dx, dy] = (roomy ?? close).map((v, i) => v + (i ? y0 : x0)) as [number, number]
    const face = composeFace(pose, size), cheeks = face.cheeks.find(pair => pair.every(cheek => room.holds(cheek, dx, dy, 2))) ?? []
    const seat = { size, depth: roomy ? 3 : 2, eyes: face.eyes.map(cells => at(cells, dx, dy)), mouth: at(face.mouth, dx, dy), cheeks: cheeks.map(cells => at(cells, dx, dy)) }
    if (roams) return seat
    tight = seat
  }
  return tight
}
