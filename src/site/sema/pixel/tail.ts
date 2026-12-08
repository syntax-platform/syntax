import { RAD, clamp, mix, type V3 } from './math'

/**
 * A real comma: a full round dot that flows into a tapering hook.
 * Spine in bloub units (head radius 100), relative to the tail pivot.
 */
const SPINE = [
  { x: 0, y: -29, z: 0, r: 45 }, { x: 12, y: -13, z: 3, r: 40 }, { x: 22, y: 6, z: 5, r: 31 }, { x: 24, y: 26, z: 4, r: 22.5 },
  { x: 15, y: 46, z: 1, r: 15 }, { x: -3, y: 62, z: -4, r: 9 }, { x: -25, y: 72, z: -9, r: 4 },
]
export const PIVOT = 190

export interface TailPose { t: number; yaw: number; pitch: number; roll: number; rot: number; x: number; y: number; sx: number; sy: number; scale: number }
export interface Ball { x: number; y: number; z: number; r: number; s: number }

const curve = (a: number, b: number, c: number, d: number, t: number) =>
  .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)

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
      const k = Math.min(1, (t - a.t) / (b.t - a.t || 1)), out = { ...b }
      for (const key of ['yaw', 'pitch', 'roll', 'rot', 'x', 'y', 'sx', 'sy', 'scale'] as const) out[key] = mix(a[key], b[key], k)
      return out
    }
    return this.past[0]!
  }

  /** Each part of the hook replays the engine's motion a little later than the part above it. */
  balls(flick: number, grab: { x: number; y: number }): Ball[] {
    const now = this.past.at(-1)!, out: Ball[] = [], count = 34, last = SPINE.length - 1
    // Cohesive semicolon comma under drag: bounded elastic shift plus a gentle swing,
    // never stretching the tip into a straight line or inverting upward into the dot.
    const gx = clamp(grab.x, -34, 34)
    const gy = clamp(grab.y, -12, 32)
    const grabMag = Math.hypot(gx, gy)
    const grabTilt = clamp(-gx * 0.52, -20, 20)
    const clampedFlick = clamp(flick, -26, 26)
    const baseMoveX = gx * 0.78
    const baseMoveY = gy * 0.78
    const tipFlexX = gx * 0.22
    const tipFlexY = Math.max(-4, gy * 0.22)
    for (let i = 0; i <= count; i++) {
      const s = i / count, j = Math.min(last - 1, Math.floor(s * last)), k = s * last - j
      const knot = (q: number) => SPINE[Math.max(0, Math.min(last, q))]!
      const val = (key: 'x' | 'y' | 'z' | 'r') => curve(knot(j - 1)[key], knot(j)[key], knot(j + 1)[key], knot(j + 2)[key], k)
      const free = Math.max(0, s - .16) / .84
      const p = this.at(now.t - free * .15)
      const wave = Math.sin(now.t * 2.15 - free * 2.4) * 4.2 * free * free
      const turn = ((p.roll + 13) * .47 + wave + clampedFlick * free + grabTilt * (0.35 + 0.65 * free) + (p.yaw - now.yaw) * .5 * free + p.rot * .72) * RAD
      const c = Math.cos(turn), n = Math.sin(turn), x0 = val('x'), y0 = val('y') + 29, z0 = val('z')
      const x1 = x0 * c - y0 * n, y1 = x0 * n + y0 * c - 29
      const yaw = p.yaw * RAD * .62, pitch = p.pitch * RAD * .48
      const y2 = y1 * Math.cos(pitch) - z0 * Math.sin(pitch), z2 = y1 * Math.sin(pitch) + z0 * Math.cos(pitch)
      const x3 = x1 * Math.cos(yaw) + z2 * Math.sin(yaw), z3 = -x1 * Math.sin(yaw) + z2 * Math.cos(yaw)
      const thin = 1 - Math.min(.06, grabMag / 600) * free
      out.push({
        x: x3 * p.sx * p.scale + Math.sin(yaw) * 16 + p.x + baseMoveX + tipFlexX * free,
        y: (PIVOT + y2 * p.scale) * p.sy - Math.sin(pitch) * 6 + p.y + baseMoveY + tipFlexY * free,
        z: z3 * p.scale,
        r: Math.max(1.5, val('r')) * p.scale * thin,
        s,
      })
    }
    return out
  }
}

/** Smooth tube surface: blends the balls near the top so the surface never facets. */
export function tubeAt(balls: Ball[], x: number, y: number): { n: V3; z: number; s: number } | null {
  let top = -Infinity
  for (const b of balls) {
    const q = b.r * b.r - (x - b.x) ** 2 - (y - b.y) ** 2
    if (q > 0) top = Math.max(top, b.z + Math.sqrt(q))
  }
  if (top === -Infinity) return null
  let nx = 0, ny = 0, nz = 0, s = 0, w = 0
  for (const b of balls) {
    const q = b.r * b.r - (x - b.x) ** 2 - (y - b.y) ** 2
    if (q <= 0) continue
    const z = Math.sqrt(q), k = Math.exp((b.z + z - top) / 1.6)
    nx += (x - b.x) / b.r * k; ny += (y - b.y) / b.r * k; nz += z / b.r * k
    s += b.s * k; w += k
  }
  const l = Math.hypot(nx, ny, nz) || 1
  return { n: [nx / l, ny / l, nz / l], z: top, s: s / w }
}
