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

/**
 * Orientation of one ring in 3D: tilt from face-on and roll of the major axis.
 * Each ring wobbles on its own, so the rings visibly turn in 3D, not only
 * their planets sliding along them.
 */
export interface RingPose {
  tiltRad: number
  rollRad: number
}

const DEG = Math.PI / 180
export const BASE_POSE: RingPose = { tiltRad: ORBIT_TILT_DEG * DEG, rollRad: ROLL_RAD }

/**
 * Wobble per ring: tilt and roll amplitudes (degrees) and period (seconds).
 * Tilt and roll run a quarter turn apart, so the ring's axis traces a slow
 * circle (a precession) instead of rocking on one line. The outer ring moves
 * least because the notch has to hold it.
 */
export const RING_WOBBLE: readonly { tilt: number; roll: number; period: number; phase: number }[] = [
  { tilt: 14, roll: 18, period: 23, phase: 0 },
  { tilt: 10, roll: 13, period: 31, phase: 2.1 },
  { tilt: 6, roll: 8, period: 41, phase: 4.2 },
]

/** Pose of ring `ringIdx` at time `elapsedSec`. */
export function ringPose(ringIdx: number, elapsedSec: number): RingPose {
  const w = RING_WOBBLE[ringIdx] ?? RING_WOBBLE[2]!
  const a = (elapsedSec / w.period) * TAU + w.phase
  return {
    tiltRad: (ORBIT_TILT_DEG + w.tilt * Math.sin(a)) * DEG,
    rollRad: ROLL_RAD + w.roll * Math.cos(a) * DEG,
  }
}

/** Poses spread over one full wobble of the given ring, for layout envelopes. */
export function ringEnvelopePoses(ringIdx: number, count = 24): RingPose[] {
  const w = RING_WOBBLE[ringIdx] ?? RING_WOBBLE[2]!
  const out: RingPose[] = []
  for (let i = 0; i < count; i += 1) out.push(ringPose(ringIdx, (i / count) * w.period - (w.phase / TAU) * w.period))
  return out
}

/** Projects angle theta on a ring of the given radius to screen offsets from the orbit centre. */
export function projectOrbitPoint(radius: number, theta: number, pose: RingPose = BASE_POSE): OrbitPoint {
  const ct = Math.cos(theta)
  const st = Math.sin(theta)
  const k = Math.cos(pose.tiltRad)
  const cr = Math.cos(pose.rollRad)
  const sr = Math.sin(pose.rollRad)
  const x = radius * (ct * cr - st * sr * k)
  const y = radius * (ct * sr + st * cr * k)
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
 * (the real extents, not the unrolled a and b), at one pose.
 */
export function ringExtentsAt(radius: number, pose: RingPose): { halfW: number; halfH: number } {
  const a = radius
  const b = radius * Math.cos(pose.tiltRad)
  const c = Math.cos(pose.rollRad)
  const sn = Math.sin(pose.rollRad)
  return {
    halfW: Math.sqrt(a * a * c * c + b * b * sn * sn),
    halfH: Math.sqrt(a * a * sn * sn + b * b * c * c),
  }
}

/**
 * Largest half width and half height the outer ring reaches over its whole
 * wobble (the inner rings are smaller and always sit inside it).
 */
export function ringExtents(radius: number): { halfW: number; halfH: number } {
  let halfW = 0
  let halfH = 0
  for (const pose of ringEnvelopePoses(2)) {
    const e = ringExtentsAt(radius, pose)
    if (e.halfW > halfW) halfW = e.halfW
    if (e.halfH > halfH) halfH = e.halfH
  }
  return { halfW, halfH }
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
  // Check the outer ring at every pose of its wobble, so it never reaches the notch.
  for (const pose of ringEnvelopePoses(2, 12)) {
    for (let i = 0; i < ringSteps; i += 1) {
      const p = projectOrbitPoint(radius, (i / ringSteps) * TAU, pose)
      for (let j = 0; j < ellipseSteps; j += 1) {
        const dx = p.x - ex[j]!
        const dy = p.y - ey[j]!
        const d2 = dx * dx + dy * dy
        if (d2 < best) best = d2
      }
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
