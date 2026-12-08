import { maxNotchSizeForWidth } from '../ui/island/notchPath'

/**
 * Geometry of the Profile orbit: three tilted, slightly rolled ring ellipses
 * and the elliptical notch the two top tabs cut around them.
 *
 * Everything here is pure so the page, the canvas renderer and the tests use
 * one source of truth.
 */

export const TAU = Math.PI * 2
/** Tilt from face-on. 58 degrees gives a taller ellipse than a flat disc. */
export const ORBIT_TILT_DEG = 58
/** Flattening ratio b/a = cos(tilt). */
export const ORBIT_FLAT_K = Math.cos((ORBIT_TILT_DEG * Math.PI) / 180)
/** Small roll of the major axis so the rings sweep across the avatar. */
export const ORBIT_ROLL_DEG = -6
const ROLL_RAD = (ORBIT_ROLL_DEG * Math.PI) / 180
const COS_ROLL = Math.cos(ROLL_RAD)
const SIN_ROLL = Math.sin(ROLL_RAD)

/** Ring diameters as fractions of the outer ring diameter. */
export const RING_RATIO: readonly [number, number, number] = [224 / 360, 292 / 360, 1]
/** Ring revolution periods in seconds (36 s, 54 s reverse, 80 s). */
export const RING_PERIODS_SEC: readonly [number, number, number] = [36, -54, 80]

export interface OrbitPoint {
  x: number
  y: number
  /** -1 far back .. +1 near front. */
  zNorm: number
  behind: boolean
  depthScale: number
}

/** Projects angle theta on a ring of the given radius to screen offsets from the orbit centre. */
export function projectOrbitPoint(radius: number, theta: number): OrbitPoint {
  const ct = Math.cos(theta)
  const st = Math.sin(theta)
  const x = radius * (ct * COS_ROLL - st * SIN_ROLL * ORBIT_FLAT_K)
  const y = radius * (ct * SIN_ROLL + st * COS_ROLL * ORBIT_FLAT_K)
  const zNorm = st
  return {
    x,
    y,
    zNorm,
    behind: zNorm < 0,
    depthScale: 0.82 + 0.24 * ((zNorm + 1) / 2),
  }
}

/** Largest depth scale a planet reaches (at the very front). */
export const MAX_DEPTH_SCALE = 1.06

/**
 * Half width and half height of the rolled ring ellipse with radius R
 * (the real extents, not the unrolled a and b).
 */
export function ringExtents(radius: number): { halfW: number; halfH: number } {
  const a = radius
  const b = radius * ORBIT_FLAT_K
  return {
    halfW: Math.sqrt(a * a * COS_ROLL * COS_ROLL + b * b * SIN_ROLL * SIN_ROLL),
    halfH: Math.sqrt(a * a * SIN_ROLL * SIN_ROLL + b * b * COS_ROLL * COS_ROLL),
  }
}

/**
 * Smallest distance from any point of the outer ring (radius R) to the
 * axis-aligned ellipse with radii rx, ry, both centred on the orbit centre.
 * Only the lower half of the ring matters (the notch is below the tab edge),
 * but checking the whole ring is cheap and stricter.
 */
export function minRingToEllipseDistance(
  radius: number,
  rx: number,
  ry: number,
  ringSteps = 180,
  ellipseSteps = 360,
): number {
  const ex: number[] = new Array(ellipseSteps)
  const ey: number[] = new Array(ellipseSteps)
  for (let j = 0; j < ellipseSteps; j += 1) {
    const t = (j / ellipseSteps) * TAU
    ex[j] = rx * Math.cos(t)
    ey[j] = ry * Math.sin(t)
  }
  let best = Infinity
  for (let i = 0; i < ringSteps; i += 1) {
    const p = projectOrbitPoint(radius, (i / ringSteps) * TAU)
    for (let j = 0; j < ellipseSteps; j += 1) {
      const dx = p.x - ex[j]!
      const dy = p.y - ey[j]!
      const d2 = dx * dx + dy * dy
      if (d2 < best) best = d2
    }
  }
  return Math.sqrt(best)
}

export interface OrbitLayoutInput {
  /** Outer ring diameter in px. */
  ringsSize: number
  /** Largest planet diameter in px (before depth scaling). */
  planetMax: number
  /** Clear space between the outer ring (or the edge of a planet riding it) and the notch outline. */
  clearance: number
}

export interface OrbitLayout {
  /** Horizontal radius of the elliptical notch. */
  rx: number
  /** Vertical radius of the elliptical notch. */
  ry: number
  /** ry / rx, handed to the notch path as notchSquash. */
  squash: number
  /** Minimum gap from every point of the outer ring to the notch (planet half plus clearance). */
  gap: number
  /** Stage box: wide enough for the rings plus planets, tall enough for the tilted ellipse plus planets. */
  stageW: number
  stageH: number
}

/**
 * Notch radii that keep the outline at least `gap` (half the biggest planet
 * at the front plus the clearance) away from every point of the outer ring,
 * so a planet riding the bottom or the sides of the ring never touches it.
 */
export function orbitLayout({ ringsSize, planetMax, clearance }: OrbitLayoutInput): OrbitLayout {
  const radius = ringsSize / 2
  const { halfW, halfH } = ringExtents(radius)
  const planetHalf = (planetMax / 2) * MAX_DEPTH_SCALE
  const gap = Math.ceil(planetHalf + clearance)
  let rx = Math.ceil(halfW + gap)
  let ry = Math.ceil(halfH + gap)
  // The rolled ellipse touches its bounding box off-axis, so the simple sum
  // can come up a pixel or two short. Grow until the sampled distance holds,
  // with one pixel of slack for sampling error.
  for (let i = 0; i < 40 && minRingToEllipseDistance(radius, rx, ry, 120, 240) < gap + 1; i += 1) {
    rx += 1
    ry += 1
  }
  const stageHalfW = Math.ceil(halfW + planetHalf + 2)
  const stageHalfH = Math.ceil(halfH + planetHalf + 2)
  return {
    rx,
    ry,
    squash: ry / rx,
    gap,
    stageW: stageHalfW * 2,
    stageH: stageHalfH * 2,
  }
}

/**
 * The largest outer ring diameter, at most `max`, whose notch horizontal
 * radius stays within `maxNotchRadius` (the widest notch a tab can carry).
 */
export function fitRingsSize(
  max: number,
  min: number,
  maxNotchRadius: number,
  planetMax: number,
  clearance: number,
): number {
  if (orbitLayout({ ringsSize: max, planetMax, clearance }).rx <= maxNotchRadius) return max
  let lo = min
  let hi = max
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2)
    if (orbitLayout({ ringsSize: mid, planetMax, clearance }).rx <= maxNotchRadius) lo = mid
    else hi = mid
  }
  return lo
}

/**
 * How far an elliptical corner notch reaches into a split tab, measured in
 * from the tab's inner edge, at depth y below the tab's top edge.
 */
export function cornerNotchReach(rx: number, ry: number, offset: number, y: number): number {
  if (y >= ry) return 0
  const t = y <= 0 ? 0 : y / ry
  return Math.max(0, rx * Math.sqrt(1 - t * t) - offset)
}

/**
 * Smallest depth below the top edge at which a split tab has at least
 * `minWidth` of content width clear of the corner notch (plus `clear`).
 */
export function splitContentTop(
  tabWidth: number,
  padding: number,
  rx: number,
  ry: number,
  offset: number,
  minWidth: number,
  clear: number,
): number {
  const allowedReach = tabWidth - 2 * padding - clear - minWidth
  if (allowedReach <= 0) return Math.ceil(ry + clear)
  const t = (allowedReach + offset) / rx
  if (t >= 1) return padding
  return Math.max(padding, Math.ceil(ry * Math.sqrt(1 - t * t)))
}

export interface ProfileRingsInput {
  /** Measured hero width in px (0 before the first measure). */
  heroWidth: number
  isPhone: boolean
  /** Desk layout with the two split tabs side by side (>= 1024px). */
  twoCol: boolean
  avatarSize: number
  planetMax: number
  clearance: number
}

/**
 * Outer ring diameter for the Profile hero. Split desk: 460px on a wide desk,
 * a little smaller near 1024px so the tabs keep room beside the notch.
 * Stacked: as large as the centred notch allows within the tab width, so the
 * whole ellipse plus planets stays inside the cutout and the page gutter.
 */
export function profileRingsSize({
  heroWidth,
  isPhone,
  twoCol,
  avatarSize,
  planetMax,
  clearance,
}: ProfileRingsInput): number {
  if (twoCol) {
    return heroWidth > 0 ? Math.max(380, Math.min(460, Math.round(heroWidth * 0.42))) : 460
  }
  const ringsMax = isPhone ? 300 : 440
  const maxNotchRadius = heroWidth > 0 ? maxNotchSizeForWidth(heroWidth, 0) / 2 : Infinity
  return fitRingsSize(ringsMax, avatarSize + 40, maxNotchRadius, planetMax, clearance)
}
