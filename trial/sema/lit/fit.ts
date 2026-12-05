import { clamp } from './math'

/**
 * Fits the face to whatever head it is on. Nothing here knows the names of the shapes: it measures
 * the room the live outline leaves and places each feature inside it, so every shape, every morph
 * and every stretch is handled the same way.
 *
 * All positions are in head units (bloub units, relative to the head centre), before the pull's
 * stretch. `radius(x, y)` is the outline's distance from the centre in the direction of (x, y).
 */
export type Radius = (x: number, y: number) => number
export interface Spot { x: number; y: number }

/** Room around a point: how far a box of the given half size can sit from the outline. Negative means it pokes out. */
export function room(radius: Radius, p: Spot, halfW: number, halfH: number) {
  let least = Infinity
  // The four corners and the four edge mid points: enough for capsule shaped features.
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
    // Corners are rounded, so they sit a little inside the box.
    const k = dx && dy ? .82 : 1
    const x = p.x + dx * halfW * k, y = p.y + dy * halfH * k
    least = Math.min(least, radius(x, y) - Math.hypot(x, y))
  }
  return least
}

export interface EyeFit {
  /** Where each eye goes, in head units. */
  at: Spot[]
  /** Scale applied to both eyes, 1 when they fit as they are. */
  scale: number
  /** How far the whole face moved from bloub's place. The mouth follows this. */
  shift: Spot
}

/**
 * The widest row of the head near a height: its left and right edges, in head units.
 * Used to keep a sideways look from pushing the face against one side of a narrow or lopsided head.
 */
export function span(radius: Radius, y: number) {
  const edge = (dir: number) => {
    let x = 0
    for (let step = 2; step < 400; step += 2) {
      if (radius(dir * step, y) < Math.hypot(step, y)) break
      x = dir * step
    }
    return x
  }
  return { left: edge(-1), right: edge(1) }
}

/**
 * Places a pair of eyes.
 *  1. The pair as a whole is kept away from the sides: it may sit off centre (that is the look), but
 *     only within the middle part of the row it is on.
 *  2. If an eye still lacks room, the pair slides toward more room (kept mirrored, so the face stays
 *     symmetric), then moves together, and only then gets smaller.
 * `eyes` are bloub's centres with the half sizes of the widest thing each eye is drawn as, and `core`,
 * the half width of the eye itself;
 * `margin` is the gap to keep from the outline, `apart` the gap to keep between the two eyes.
 */
export function fitEyes(radius: Radius, eyes: { x: number; y: number; hw: number; hh: number; core?: number }[], margin: number, apart = 0): EyeFit {
  if (!eyes.length) return { at: [], scale: 1, shift: { x: 0, y: 0 } }
  const mid = { x: eyes.reduce((s, e) => s + e.x, 0) / eyes.length, y: eyes.reduce((s, e) => s + e.y, 0) / eyes.length }
  // 1. Keep the pair inside the middle of its row. `reachX` is the pair's half width.
  const reachX = Math.max(...eyes.map(e => Math.abs(e.x - mid.x) + e.hw))
  const row = span(radius, mid.y)
  const free = Math.max(0, (row.right - row.left) / 2 - reachX - margin)
  const centre = (row.left + row.right) / 2
  // A look may use up to 70% of the free room on each side.
  const lean = clamp(mid.x - centre, -free * .7, free * .7)
  const start = { x: centre + lean - mid.x, y: 0 }

  const score = (dx: number, dy: number, squeeze: number, scale: number) => {
    let least = Infinity
    for (const e of eyes) {
      const p = { x: mid.x + (e.x - mid.x) * squeeze + dx, y: e.y + dy }
      least = Math.min(least, room(radius, p, e.hw * scale, e.hh * scale))
    }
    // Two eyes are two shapes: they never close up into one.
    if (eyes.length === 2 && Math.abs(eyes[1]!.x - eyes[0]!.x) * squeeze - ((eyes[0]!.core ?? eyes[0]!.hw) + (eyes[1]!.core ?? eyes[1]!.hw)) * scale < apart) return -Infinity
    return least
  }
  // 2. Try the least change first: no move, then small moves, then bringing the eyes together, then smaller eyes.
  const reach = Math.max(...eyes.map(e => e.hh)) * 1.5
  for (const scale of [1, .9, .8, .7, .62]) {
    let best: { dx: number; dy: number; squeeze: number; cost: number } | null = null
    // Bringing the eyes together, or moving them a little apart when they sit too close to each other.
    for (const squeeze of [1, .92, .84, .76, 1.12, 1.25, 1.4]) for (let iy = -4; iy <= 6; iy++) for (let ix = -4; ix <= 4; ix++) {
      const dx = start.x + ix * reach / 6, dy = start.y + iy * reach / 6
      if (score(dx, dy, squeeze, scale) < margin) continue
      // Prefer staying put; moving sideways costs more than moving down, squeezing costs a little.
      const cost = Math.abs(ix) * reach / 6 * 1.6 + Math.abs(iy) * reach / 6 + Math.abs(1 - squeeze) * reach * 1.2
      if (!best || cost < best.cost) best = { dx, dy, squeeze, cost }
    }
    if (best) return { at: eyes.map(e => ({ x: mid.x + (e.x - mid.x) * best!.squeeze + best!.dx, y: e.y + best!.dy })), scale, shift: { x: best.dx, y: best.dy } }
  }
  // Nothing fits (a very small or thin head): keep them centred and as small as allowed.
  return { at: eyes.map(e => ({ x: centre + (e.x - mid.x) * .76, y: e.y })), scale: .62, shift: { x: centre - mid.x, y: 0 } }
}

/**
 * How wide the mouth may be at a given place: the room to the outline on both sides, less a margin.
 * Returns a factor 0..1 to apply to the mouth's width, and how far to lift it if the chin is close.
 */
export function fitMouth(radius: Radius, at: Spot, halfW: number, halfH: number, margin: number) {
  let lift = 0
  // Lift until the bottom of the mouth clears the chin.
  for (let i = 0; i < 12 && radius(at.x, at.y + lift + halfH) - Math.hypot(at.x, at.y + lift + halfH) < margin; i++) lift -= halfH * .25
  const y = at.y + lift
  const side = (dir: number) => {
    // Largest half width that stays inside on this side, found by stepping outward.
    let w = 0
    for (let step = halfW / 10; w + step <= halfW + 1e-6; w += step) {
      const x = at.x + dir * (w + step)
      if (radius(x, y) - Math.hypot(x, y) < margin) break
    }
    return w
  }
  const fits = Math.min(side(-1), side(1))
  return { scale: clamp(fits / (halfW || 1), .45, 1), lift }
}
