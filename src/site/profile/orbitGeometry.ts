import { maxNotchRadiusForWidth } from '../ui/island/notchPath'

/**
 * Geometry of the Profile orbit: three rings, each in its own tilted plane,
 * and each plane turning about its own axis, so the rings tumble in
 * different directions like the rings around Sema (src/site/sema/bloub/decor.ts
 * spreads its rings over many tilts the same way). Planets ride the rings.
 *
 * Because every ring turns through every orientation, the space the orbit
 * needs is a circle of the outer ring's radius. The tab above and the tabs
 * below cut one round hole around that circle.
 *
 * Everything here is pure so the page, the canvas renderer and the tests use
 * one source of truth.
 */

export const TAU = Math.PI * 2

type Vec3 = readonly [number, number, number]

function norm(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

/** Rotates w about the unit axis a by angle (Rodrigues). */
function rotate(w: Vec3, a: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const dot = a[0] * w[0] + a[1] * w[1] + a[2] * w[2]
  const cx = a[1] * w[2] - a[2] * w[1]
  const cy = a[2] * w[0] - a[0] * w[2]
  const cz = a[0] * w[1] - a[1] * w[0]
  return [
    w[0] * c + cx * s + a[0] * dot * (1 - c),
    w[1] * c + cy * s + a[1] * dot * (1 - c),
    w[2] * c + cz * s + a[2] * dot * (1 - c),
  ]
}

interface RingPlane {
  /** Screen angle of the ring's long axis at rest, degrees. */
  angleDeg: number
  /** Flattening b/a at rest (cos of the tilt from face-on). */
  k: number
  /** Axis the ring's plane turns about (screen x right, y down, z toward the viewer). */
  axis: Vec3
  /** Seconds for the plane to turn once; negative turns the other way. */
  turnSec: number
}

/**
 * Ring radii in the ratio 1 : 1.45 : 1.95 (owner, 2026-12-08: "not far
 * enough apart"), as fractions of the outer ring, so there is a clear gap
 * between rings at every angle and the inner ring stays well clear of the
 * avatar.
 */
export const RING_RATIO: readonly [number, number, number] = [1 / 1.95, 1.45 / 1.95, 1]
/** Seconds for a planet to travel once round its ring (36 s, 54 s reverse, 80 s). */
export const RING_PERIODS_SEC: readonly [number, number, number] = [36, -54, 80]

/**
 * Camera distance from the orbit centre, in outer ring radii. A finite
 * camera gives real perspective: the near side of a ring is larger and
 * further from the centre than the far side.
 */
export const CAMERA_DISTANCE = 3

/**
 * Three planes spread over the screen angles like an atom, each turning
 * about a different axis: the inner ring spins round the view axis, the
 * middle one rolls over sideways, the outer one wobbles on a slant.
 */
const RING_PLANES: readonly [RingPlane, RingPlane, RingPlane] = [
  { angleDeg: -24, k: 0.36, axis: norm([0.15, 0.2, 1]), turnSec: 30 },
  { angleDeg: 38, k: 0.28, axis: norm([0.25, 1, 0.1]), turnSec: -42 },
  { angleDeg: -8, k: 0.42, axis: norm([1, 0.35, 0.45]), turnSec: 64 },
]

export interface RingBasis {
  u: Vec3
  v: Vec3
}

/** The ring's two in-plane unit vectors at time t (seconds). */
export function ringBasis(ringIndex: 0 | 1 | 2, t: number): RingBasis {
  const plane = RING_PLANES[ringIndex]
  const phi = (plane.angleDeg * Math.PI) / 180
  const kz = Math.sqrt(Math.max(0, 1 - plane.k * plane.k))
  const u0: Vec3 = [Math.cos(phi), Math.sin(phi), 0]
  const v0: Vec3 = [-Math.sin(phi) * plane.k, Math.cos(phi) * plane.k, kz]
  const angle = (t / plane.turnSec) * TAU
  return { u: rotate(u0, plane.axis, angle), v: rotate(v0, plane.axis, angle) }
}

export interface OrbitPoint {
  x: number
  y: number
  /** -1 far back .. +1 near front, as a fraction of this ring's radius. */
  zNorm: number
  /** 0 at the far side of the outer ring .. 1 at its near side (the whole scene's depth). */
  depth: number
  behind: boolean
  /** Perspective scale at this point (camera distance over distance to the camera). */
  depthScale: number
}

/** Perspective scale for a point `z` px toward the viewer, with the camera `cameraPx` from the centre. */
export function perspectiveScale(z: number, cameraPx: number): number {
  return cameraPx / (cameraPx - z)
}

/**
 * Projects angle theta on a ring of the given radius and basis to screen
 * offsets from the orbit centre, through a camera CAMERA_DISTANCE outer
 * radii away. `outerRadius` sets the camera distance (the scene's size), so
 * all three rings share one camera.
 */
export function projectRingPoint(
  basis: RingBasis,
  radius: number,
  theta: number,
  outerRadius: number = radius,
): OrbitPoint {
  const ct = Math.cos(theta)
  const st = Math.sin(theta)
  const zNorm = ct * basis.u[2] + st * basis.v[2]
  const z = radius * zNorm
  const s = perspectiveScale(z, CAMERA_DISTANCE * outerRadius)
  return {
    x: radius * (ct * basis.u[0] + st * basis.v[0]) * s,
    y: radius * (ct * basis.u[1] + st * basis.v[1]) * s,
    zNorm,
    depth: outerRadius > 0 ? Math.max(0, Math.min(1, (z / outerRadius + 1) / 2)) : 0.5,
    behind: zNorm < 0,
    depthScale: s,
  }
}

/**
 * Furthest a point of a ring of radius r (with the camera for outer radius R)
 * can land from the centre on screen, at any orientation, and the
 * perspective scale there. A tilted point with depth z sits at
 * sqrt(r^2 - z^2) * D / (D - z); the maximum is a little past r.
 */
export function ringScreenReach(r: number, outerRadius: number, planetHalf = 0): { reach: number; scale: number } {
  const cam = CAMERA_DISTANCE * outerRadius
  let reach = 0
  let scale = 1
  for (let i = 0; i <= 600; i += 1) {
    const zn = i / 600
    const s = perspectiveScale(r * zn, cam)
    const d = r * Math.sqrt(1 - zn * zn) * s + planetHalf * s
    if (d > reach) {
      reach = d
      scale = s
    }
  }
  // Sampling can miss the true peak by a hair; round up by a tenth of a pixel.
  return { reach: reach + 0.1, scale }
}

/** Largest perspective scale a planet on the outer ring reaches (its nearest point). */
export const MAX_DEPTH_SCALE = perspectiveScale(1, CAMERA_DISTANCE)

export interface OrbitLayoutInput {
  /** Outer ring diameter in px. */
  ringsSize: number
  /** Largest planet diameter in px (before depth scaling). */
  planetMax: number
  /** Clear space between the edge of a planet riding the outer ring and the hole's outline. */
  clearance: number
}

export interface OrbitLayout {
  /** Radius of the round hole (outer ring radius plus gap). */
  notchRadius: number
  /** Gap from the outer ring to the outline: half the largest planet at the front plus the clearance. */
  gap: number
  /** Square stage box: the outer ring plus planets riding it. */
  stageSize: number
}

export function orbitLayout({ ringsSize, planetMax, clearance }: OrbitLayoutInput): OrbitLayout {
  const radius = ringsSize / 2
  const planetHalf = planetMax / 2
  // Where the outer ring plus a planet riding it reaches on screen, over
  // every orientation (perspective pushes the near side a little out).
  const { reach } = ringScreenReach(radius, radius, planetHalf)
  const gap = Math.ceil(reach - radius + clearance)
  return {
    notchRadius: radius + gap,
    gap,
    stageSize: 2 * Math.ceil(reach + 2),
  }
}

export interface ProfileRingsInput {
  /** Measured page width in px (0 before the first measure). */
  heroWidth: number
  isPhone: boolean
  /** Desk layout with the two split tabs side by side (>= 1024px). */
  twoCol: boolean
  avatarSize: number
  planetMax: number
  clearance: number
  /** Half the gap between the tab above and the tabs below (the hole's centre sits in it). */
  seamHalf: number
  /** Window height in px (0 when unknown). Split desk only: a short window gets a smaller orbit. */
  viewportHeight?: number
}

/** Smallest outer ring on a split desk (short windows). The inner rings move out around the avatar. */
export const SPLIT_RINGS_MIN = 340
export const SPLIT_RINGS_MAX = 470
/**
 * Room a split desk keeps outside the orbit, top to bottom: the bar and the
 * page's top space (about 104px), the strip of the top tab above the hole
 * (32px), the two half seams, the gap between the outer ring and the hole on
 * both sides, and at least 64px of the tabs below still in view.
 */
export const SPLIT_HEIGHT_RESERVE = 266

/**
 * Outer ring diameter for the split desk: 470px when the window is tall
 * enough, smaller on a short window so the hero and the hole fit with the top
 * of the tabs below still in view (1440x640, 1280x600, 1024x600), and smaller
 * near 1024px wide so the split tabs keep room beside the hole.
 */
export function splitRingsSize(heroWidth: number, viewportHeight = 0): number {
  const byWidth = heroWidth > 0 ? Math.max(420, Math.round(heroWidth * 0.4)) : SPLIT_RINGS_MAX
  const byHeight = viewportHeight > 0 ? viewportHeight - SPLIT_HEIGHT_RESERVE : SPLIT_RINGS_MAX
  return Math.max(SPLIT_RINGS_MIN, Math.min(SPLIT_RINGS_MAX, byWidth, byHeight))
}

/**
 * Outer ring diameter. Split desk: see splitRingsSize. Stacked: as large as
 * the centred hole allows within the tab width, so the rings and planets
 * stay inside the hole and the page gutter.
 */
export function profileRingsSize({
  heroWidth,
  isPhone,
  twoCol,
  avatarSize,
  planetMax,
  clearance,
  seamHalf,
  viewportHeight = 0,
}: ProfileRingsInput): number {
  // The inner ring (radius RING_RATIO[0] of the outer) must stay clear of the avatar
  // even on its far side, where perspective pulls it in.
  const min = Math.ceil((avatarSize + 24) / RING_RATIO[0] / 0.85)
  if (twoCol) {
    return splitRingsSize(heroWidth, viewportHeight)
  }
  const max = isPhone ? 320 : 440
  if (heroWidth <= 0) return max
  const gap = orbitLayout({ ringsSize: max, planetMax, clearance }).gap
  const fit = Math.floor(2 * (maxNotchRadiusForWidth(heroWidth, seamHalf) - gap))
  // The hole must fit the tab (or the tabs lose their cutout), so on a narrow
  // phone the fit wins and the avatar shrinks to stay clear of the inner ring.
  return Math.max(Math.min(min, fit, max), Math.min(max, fit), 180)
}

/**
 * Ring radii, as fractions of the outer ring, that keep the inner ring's far
 * side (pulled in by perspective) at least `clear` px outside the avatar.
 * The avatar never shrinks (owner, 2026-12-08; UI-FINAL section 5: 144px
 * desk, 120px phone). On a phone the hole cannot grow past the tab's width,
 * so when the usual 1 : 1.45 : 1.95 spacing would put the inner ring inside
 * the avatar, the inner ring moves out just far enough and the middle ring
 * sits halfway between it and the outer ring.
 */
export function ringRatioForAvatar(
  ringsSize: number,
  avatarSize: number,
  clear = 14,
): readonly [number, number, number] {
  const outer = ringsSize / 2
  if (outer <= 0) return RING_RATIO
  const cam = CAMERA_DISTANCE * outer
  const want = avatarSize / 2 + clear
  // Far side on screen: r * cam / (cam + r) >= want, so r >= want * cam / (cam - want).
  const needed = want >= cam ? outer : (want * cam) / (cam - want)
  const inner = Math.min(0.9, Math.max(RING_RATIO[0], needed / outer))
  if (inner === RING_RATIO[0]) return RING_RATIO
  const middle = Math.max(RING_RATIO[1], (inner + 1) / 2)
  return [inner, middle, 1]
}

/**
 * How far a round hole whose centre sits offX past a tab's inner side edge
 * and offY above its top edge reaches into the tab, measured in from that
 * inner edge, at depth y below the top edge.
 */
export function cornerNotchReach(radius: number, offX: number, offY: number, y: number): number {
  const dy = Math.max(0, y) + offY
  if (dy >= radius) return 0
  return Math.max(0, Math.sqrt(radius * radius - dy * dy) - offX)
}

/**
 * Smallest depth below the top edge at which a split tab has at least
 * `minWidth` of content width clear of the hole (plus `clear`).
 */
export function splitContentTop(
  tabWidth: number,
  padding: number,
  radius: number,
  offX: number,
  offY: number,
  minWidth: number,
  clear: number,
): number {
  const allowedReach = tabWidth - 2 * padding - clear - minWidth
  if (allowedReach < 0) return Math.ceil(radius - offY + clear)
  const reachX = allowedReach + offX
  if (reachX >= radius) return padding
  return Math.max(padding, Math.ceil(Math.sqrt(radius * radius - reachX * reachX) - offY))
}

/** Half width of the round hole at a height dy above or below its centre. */
export function holeHalfWidth(radius: number, dy: number): number {
  const d = Math.abs(dy)
  return d >= radius ? 0 : Math.sqrt(radius * radius - d * d)
}
