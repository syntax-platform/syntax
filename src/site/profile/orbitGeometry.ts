/**
 * Geometry of the Profile orbit: three rings, each in its own tilted plane,
 * and each plane turning about its own axis, so the rings tumble in
 * different directions like the rings around Sema (src/site/sema/bloub/decor.ts
 * spreads its rings over many tilts the same way). Planets ride the rings.
 *
 * Because every ring turns through every orientation, the space the orbit
 * needs is a circle of the outer ring's radius (a square stage on the page).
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
  /** How far the ring is tipped toward the viewer on average, degrees (we see it from a little above). */
  tiltDeg: number
  /** How far the ring rocks around that average as it precesses, degrees. */
  coneDeg: number
  /** Screen angle of the ring's long axis, degrees. */
  rollDeg: number
  /** Seconds for the rocking to come round once; negative turns the other way. */
  precessSec: number
  /** Where in its rocking the ring starts, degrees. */
  phaseDeg: number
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
 * The three ring planes (owner, 2026-12-09: "real depth", "more centred").
 * Each ring is seen from a little above, like an orrery, so its near half
 * passes in front of the centre and its far half behind it, and the whole
 * orbit stays a wide band instead of a ball: the hero needs about half the
 * height the old tumbling rings did. Every ring keeps moving all the time
 * (N45): its tilt precesses round a cone, so it rocks between more and less
 * tipped and leans a little left and right, each ring at its own pace.
 */
const RING_PLANES: readonly [RingPlane, RingPlane, RingPlane] = [
  { tiltDeg: 26, coneDeg: 13, rollDeg: -15, precessSec: 23, phaseDeg: 0 },
  { tiltDeg: 19, coneDeg: 11, rollDeg: 11, precessSec: -31, phaseDeg: 130 },
  { tiltDeg: 21, coneDeg: 9, rollDeg: -5, precessSec: 43, phaseDeg: 250 },
]

const DEG = Math.PI / 180
const X_AXIS: Vec3 = [1, 0, 0]
const Z_AXIS: Vec3 = [0, 0, 1]

export interface RingBasis {
  u: Vec3
  v: Vec3
}

/**
 * The ring's two in-plane unit vectors at time t (seconds): a flat ring
 * (u across the screen, v toward the viewer), rocked round its precession
 * cone, tipped toward the viewer, then leaned on screen.
 */
export function ringBasis(ringIndex: 0 | 1 | 2, t: number): RingBasis {
  const plane = RING_PLANES[ringIndex]
  const psi = plane.phaseDeg * DEG + (t / plane.precessSec) * TAU
  const h: Vec3 = [Math.cos(psi), 0, Math.sin(psi)]
  const cone = plane.coneDeg * DEG
  const tilt = -plane.tiltDeg * DEG
  const roll = plane.rollDeg * DEG
  let u: Vec3 = rotate(X_AXIS, h, cone)
  let v: Vec3 = rotate(Z_AXIS, h, cone)
  u = rotate(u, X_AXIS, tilt)
  v = rotate(v, X_AXIS, tilt)
  return { u: rotate(u, Z_AXIS, roll), v: rotate(v, Z_AXIS, roll) }
}

/** Seconds for ring `ringIndex` to rock once round its cone (for sampling its whole motion). */
export function ringPrecessSec(ringIndex: 0 | 1 | 2): number {
  return Math.abs(RING_PLANES[ringIndex].precessSec)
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
  /** Clear space kept round the furthest a planet reaches. */
  clearance: number
  /** Ring radii as fractions of the outer ring (default RING_RATIO). */
  ringRatio?: readonly [number, number, number]
}

export interface OrbitLayout {
  /** Stage width: every ring plus a planet riding it, at every moment, plus clearance. */
  stageW: number
  /** Stage height, the same over the vertical. */
  stageH: number
  /** The larger of the two (the old square stage). */
  stageSize: number
  /** Furthest any ring point lands from the centre, horizontally and vertically (no planets). */
  ringReachX: number
  ringReachY: number
}

const reachCache = new Map<string, { x: number; y: number; ringX: number; ringY: number }>()

/**
 * Furthest the scene reaches on screen from the centre, over the whole
 * motion of every ring: rings alone, and with a planet of half-width
 * `planetHalf` riding each (scaled by perspective). Sampled, then rounded
 * up by a pixel. Pure; cached by its inputs.
 */
export function sceneReach(
  outerRadius: number,
  planetHalf: number,
  ringRatio: readonly [number, number, number] = RING_RATIO,
): { x: number; y: number; ringX: number; ringY: number } {
  const key = `${outerRadius.toFixed(2)}|${planetHalf.toFixed(2)}|${ringRatio.map(n => n.toFixed(4)).join(',')}`
  const hit = reachCache.get(key)
  if (hit) return hit
  let x = 0
  let y = 0
  let ringX = 0
  let ringY = 0
  for (const ring of [0, 1, 2] as const) {
    const r = outerRadius * ringRatio[ring]
    const period = ringPrecessSec(ring)
    for (let k = 0; k < 48; k += 1) {
      const basis = ringBasis(ring, (k / 48) * period)
      for (let i = 0; i < 96; i += 1) {
        const p = projectRingPoint(basis, r, (i / 96) * TAU, outerRadius)
        const half = planetHalf * p.depthScale
        if (Math.abs(p.x) > ringX) ringX = Math.abs(p.x)
        if (Math.abs(p.y) > ringY) ringY = Math.abs(p.y)
        if (Math.abs(p.x) + half > x) x = Math.abs(p.x) + half
        if (Math.abs(p.y) + half > y) y = Math.abs(p.y) + half
      }
    }
  }
  const out = { x: x + 1, y: y + 1, ringX: ringX + 1, ringY: ringY + 1 }
  if (reachCache.size > 64) reachCache.clear()
  reachCache.set(key, out)
  return out
}

export function orbitLayout({ ringsSize, planetMax, clearance, ringRatio = RING_RATIO }: OrbitLayoutInput): OrbitLayout {
  const reach = sceneReach(ringsSize / 2, planetMax / 2, ringRatio)
  // Even sizes, so the centre lands on a whole pixel and the art stays crisp.
  const stageW = 2 * Math.ceil(reach.x + clearance)
  // Vertically the stage holds the rings and the middle of a planet riding
  // their top or bottom edge; the rest of a planet there may pass over the
  // space round the stage (it is drawn, never clipped). This keeps the hero
  // tight: no empty band above the orbit or between it and the name.
  const stageH = 2 * Math.ceil(Math.max(reach.ringY + planetMax * 0.3, reach.y - planetMax * 0.35) + clearance)
  return {
    stageW,
    stageH,
    stageSize: Math.max(stageW, stageH),
    ringReachX: reach.ringX,
    ringReachY: reach.ringY,
  }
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

export interface HeroRingsInput {
  /** Width the hero may use, in px (0 before the first measure). */
  width: number
  /** Window height in px (0 when unknown). */
  viewportHeight: number
  /** Height kept for everything else in the first screen: the bar, the name block and a peek of what follows. */
  heightReserve: number
  planetMax: number
  clearance: number
  /** Smallest and largest outer ring diameters. */
  min: number
  max: number
}

/**
 * Outer ring diameter for the open hero (owner, 2026-12-09: "a clean, huge
 * ring with the huge planet at the top"). As large as `max`, smaller when the
 * stage (rings plus planets riding them) would not fit the hero's width or
 * the window's height left after `heightReserve`, never below `min`. A large
 * but short window (1440x700) gets a smaller ring, so the name under it still
 * shows in the first screen.
 */
export function heroRingsSize({
  width,
  viewportHeight,
  heightReserve,
  planetMax,
  clearance,
  min,
  max,
}: HeroRingsInput): number {
  const roomW = width > 0 ? width : Number.POSITIVE_INFINITY
  const roomH = viewportHeight > 0 ? viewportHeight - heightReserve : Number.POSITIVE_INFINITY
  if (!Number.isFinite(roomW) && !Number.isFinite(roomH)) return max
  const fits = (size: number) => {
    const layout = orbitLayout({ ringsSize: size, planetMax, clearance })
    return layout.stageW <= roomW && layout.stageH <= roomH
  }
  if (fits(max)) return max
  // The stage grows with the ring, so the largest ring that fits is found by halving.
  let lo = min
  let hi = max
  while (hi - lo > 2) {
    const mid = Math.round((lo + hi) / 4) * 2
    if (fits(mid)) lo = mid
    else hi = mid
  }
  return lo
}
