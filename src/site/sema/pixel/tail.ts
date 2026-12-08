import { RAD, clamp, mix, type V3 } from './math'

/**
 * A real comma: a full round dot that flows into a tapering hook.
 * Spine in bloub units (head radius 100), relative to the tail pivot.
 */
const SPINE = [
  { x: 0, y: -29, z: 0, r: 45 }, { x: 12, y: -13, z: 3, r: 40 }, { x: 22, y: 6, z: 5, r: 31 }, { x: 24, y: 26, z: 4, r: 22.5 },
  { x: 15, y: 46, z: 1, r: 15 }, { x: -3, y: 62, z: -4, r: 9 }, { x: -25, y: 72, z: -9, r: 4 },
]
export const PIVOT = 206

export interface TailPose { t: number; yaw: number; pitch: number; roll: number; rot: number; x: number; y: number; sx: number; sy: number; scale: number }
export interface Ball { x: number; y: number; z: number; r: number; s: number }
export interface TubeHit { n: V3; z: number; s: number }

const curve = (a: number, b: number, c: number, d: number, t: number) =>
  .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)

const SAMPLES = Array.from({ length: 35 }, (_, i) => {
  const s = i / 34
  const last = SPINE.length - 1
  const j = Math.min(last - 1, Math.floor(s * last))
  const k = s * last - j
  const knot = (q: number) => SPINE[Math.max(0, Math.min(last, q))]!
  const val = (key: 'x' | 'y' | 'z' | 'r') => curve(knot(j - 1)[key], knot(j)[key], knot(j + 1)[key], knot(j + 2)[key], k)
  return { s, free: Math.max(0, s - .16) / .84, x: val('x'), y: val('y') + 29, z: val('z'), r: val('r') }
})

export class Tail {
  private past: TailPose[] = []

  push(p: TailPose) {
    if (this.past.length && p.t < this.past.at(-1)!.t) this.past = []
    this.past.push(p)
    while (this.past.length > 2 && this.past[1]!.t < p.t - .4) this.past.shift()
  }

  private at(t: number): TailPose {
    for (let i = this.past.length - 1; i > 0; i--) {
      const a = this.past[i - 1]!, b = this.past[i]!
      if (a.t > t) continue
      const k = Math.min(1, (t - a.t) / (b.t - a.t || 1))
      return {
        t: b.t,
        yaw: mix(a.yaw, b.yaw, k),
        pitch: mix(a.pitch, b.pitch, k),
        roll: mix(a.roll, b.roll, k),
        rot: mix(a.rot, b.rot, k),
        x: mix(a.x, b.x, k),
        y: mix(a.y, b.y, k),
        sx: mix(a.sx, b.sx, k),
        sy: mix(a.sy, b.sy, k),
        scale: mix(a.scale, b.scale, k),
      }
    }
    return this.past[0]!
  }

  /** Each part of the hook replays the engine's motion a little later than the part above it. */
  balls(flick: number, grab: { x: number; y: number }, minRadius = 6.2): Ball[] {
    const now = this.past.at(-1)!, out: Ball[] = []
    // Keep the semicolon comma silhouette (round top + left-curving tapering tip) intact
    // at every point of a drag: cohesive elastic translation plus a gentle bounded swing.
    const gx = clamp(grab.x, -30, 30)
    const gy = clamp(grab.y, -10, 28)
    const grabMag = Math.hypot(gx, gy)
    const grabTilt = clamp(-gx * 0.25, -9, 9)
    const clampedFlick = clamp(flick, -20, 20)
    for (const { s, free, x: x0, y: y0, z: z0, r } of SAMPLES) {
      const p = this.at(now.t - free * .15)
      const wave = Math.sin(now.t * 2.15 - free * 2.4) * 4.2 * free * free
      const turn = ((p.roll + 13) * .47 + wave + clampedFlick * free + grabTilt * (0.4 + 0.6 * free) + (p.yaw - now.yaw) * .5 * free + p.rot * .72) * RAD
      const c = Math.cos(turn), n = Math.sin(turn)
      const x1 = x0 * c - y0 * n, y1 = x0 * n + y0 * c - 29
      const yaw = p.yaw * RAD * .62, pitch = p.pitch * RAD * .48
      const sinPitch = Math.sin(pitch), cosPitch = Math.cos(pitch)
      const sinYaw = Math.sin(yaw), cosYaw = Math.cos(yaw)
      const y2 = y1 * cosPitch - z0 * sinPitch, z2 = y1 * sinPitch + z0 * cosPitch
      const x3 = x1 * cosYaw + z2 * sinYaw, z3 = -x1 * sinYaw + z2 * cosYaw
      const thin = 1 - Math.min(.04, grabMag / 800) * free
      out.push({
        x: x3 * p.sx * p.scale + sinYaw * 16 + p.x + gx,
        y: (PIVOT + y2 * p.scale) * p.sy - sinPitch * 6 + p.y + gy,
        z: z3 * p.scale,
        r: Math.max(minRadius, r) * p.scale * thin,
        s,
      })
    }
    return out
  }
}

/** Smooth tube surface: blends the balls near the top so the surface never facets. */
export function tubeAt(balls: Ball[], x: number, y: number, hits: Uint32Array, depths: Float64Array, result: TubeHit): boolean {
  let top = -Infinity
  let count = 0
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i]!
    const q = b.r * b.r - (x - b.x) ** 2 - (y - b.y) ** 2
    if (q <= 0) continue
    const z = Math.sqrt(q)
    top = Math.max(top, b.z + z)
    hits[count] = i
    depths[count] = z
    count++
  }
  if (top === -Infinity) return false
  let nx = 0, ny = 0, nz = 0, s = 0, w = 0
  for (let i = 0; i < count; i++) {
    const b = balls[hits[i]!]!
    const z = depths[i]!, k = Math.exp((b.z + z - top) / 1.6)
    nx += (x - b.x) / b.r * k; ny += (y - b.y) / b.r * k; nz += z / b.r * k
    s += b.s * k; w += k
  }
  const l = Math.hypot(nx, ny, nz) || 1
  result.n[0] = nx / l
  result.n[1] = ny / l
  result.n[2] = nz / l
  result.z = top
  result.s = s / w
  return true
}
