import { TAIL_PROFILES, DEFAULT_TAIL, type SemaTailName, type TailProfile } from '../bloub/semicolon'
import { RAD, clamp, mix, type V3 } from './math'

/**
 * A real comma: a full round dot that flows into a tapering hook.
 * Spine in bloub units (head radius 100), relative to the tail pivot.
 */
type Knot = { x: number; y: number; z: number; r: number }
const SPINE: Knot[] = [
  { x: 0, y: -29, z: 0, r: 45 }, { x: 12, y: -13, z: 3, r: 40 }, { x: 22, y: 6, z: 5, r: 31 }, { x: 24, y: 26, z: 4, r: 22.5 },
  { x: 15, y: 46, z: 1, r: 15 }, { x: -3, y: 62, z: -4, r: 9 }, { x: -25, y: 72, z: -9, r: 4 },
]
export const PIVOT = 206
/** Knots every tail is resampled to, so two tails can melt into each other. */
const KNOTS = 9

/** Resamples a spine to KNOTS knots evenly along its length. */
function resample(spine: Knot[]): Knot[] {
  const len = [0]
  for (let i = 1; i < spine.length; i++) len.push(len[i - 1]! + Math.hypot(spine[i]!.x - spine[i - 1]!.x, spine[i]!.y - spine[i - 1]!.y))
  const total = len.at(-1)! || 1
  return Array.from({ length: KNOTS }, (_, k) => {
    const at = k / (KNOTS - 1) * total
    let i = 1
    while (i < spine.length - 1 && len[i]! < at) i++
    const a = spine[i - 1]!, b = spine[i]!, t = clamp((at - len[i - 1]!) / (len[i]! - len[i - 1]! || 1))
    return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t), r: mix(a.r, b.r, t) }
  })
}

/**
 * A glyph's comma as a spine of round knots: its outline is split at the top of the dot and the tip of the hook, the two
 * sides are walked together by length, and each knot sits midway between them with half their distance as its radius.
 * The stroke is then brought to the drawn tail's weight, so every typeface reads as the same Sema with a different mark.
 */
export function spineFromProfile(profile: TailProfile): Knot[] {
  const v = profile.verts, n = v.length
  let top = 0, tip = 0
  v.forEach((p, i) => { if (p.y < v[top]!.y) top = i; if (p.y > v[tip]!.y) tip = i })
  const walk = (dir: 1 | -1) => { const out = [v[top]!]; for (let i = top; i !== tip;) { i = (i + dir + n) % n; out.push(v[i]!) } return out }
  const along = (pts: { x: number; y: number; z: number }[], t: number) => {
    const len = [0]
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1]! + Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y))
    const at = t * len.at(-1)!
    let i = 1
    while (i < pts.length - 1 && len[i]! < at) i++
    const a = pts[i - 1]!, b = pts[i]!, k = clamp((at - len[i - 1]!) / (len[i]! - len[i - 1]! || 1))
    return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k) }
  }
  const one = walk(1), two = walk(-1), STEPS = 24
  const raw: Knot[] = []
  for (let s = 1; s < STEPS; s++) {
    const a = along(one, s / STEPS), b = along(two, s / STEPS)
    raw.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, r: Math.hypot(a.x - b.x, a.y - b.y) / 2 })
  }
  const weight = 45 / Math.max(...raw.map(k => k.r))
  return resample(raw).map(k => ({ ...k, r: k.r * clamp(weight, 1, 1.5) }))
}

const SPINES = new Map<SemaTailName, Knot[]>()
/** The tail's spine for a typeface. The default (Jenson) is the drawn comma the owner chose; the others come from their glyphs. */
export function spineFor(name: SemaTailName | string): Knot[] {
  const id = (name in TAIL_PROFILES ? name : DEFAULT_TAIL) as SemaTailName
  let spine = SPINES.get(id)
  if (!spine) SPINES.set(id, spine = id === DEFAULT_TAIL ? resample(SPINE) : spineFromProfile(TAIL_PROFILES[id]))
  return spine
}

export interface TailPose { t: number; yaw: number; pitch: number; roll: number; rot: number; x: number; y: number; sx: number; sy: number; scale: number }
export interface Ball { x: number; y: number; z: number; r: number; s: number }

const curve = (a: number, b: number, c: number, d: number, t: number) =>
  .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)

export class Tail {
  private past: TailPose[] = []
  private spine: Knot[] = SPINE

  /** Which comma to draw: a typeface's, melting from the last one by `t` (0 to 1) while the setting changes. */
  shape(from: string, to: string, t: number) {
    if (from === to || t >= 1) { this.spine = to === DEFAULT_TAIL ? SPINE : spineFor(to); return }
    const a = spineFor(from), b = spineFor(to), k = clamp(t)
    this.spine = a.map((p, i) => { const q = b[i]!; return { x: mix(p.x, q.x, k), y: mix(p.y, q.y, k), z: mix(p.z, q.z, k), r: mix(p.r, q.r, k) } })
  }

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
    const SPINE = this.spine
    const now = this.past.at(-1)!, out: Ball[] = [], count = 34, last = SPINE.length - 1
    // Keep the semicolon comma silhouette (round top + left-curving tapering tip) intact
    // at every point of a drag: cohesive elastic translation plus a gentle bounded swing.
    const gx = clamp(grab.x, -30, 30)
    const gy = clamp(grab.y, -10, 28)
    const grabMag = Math.hypot(gx, gy)
    const grabTilt = clamp(-gx * 0.25, -9, 9)
    const clampedFlick = clamp(flick, -20, 20)
    for (let i = 0; i <= count; i++) {
      const s = i / count, j = Math.min(last - 1, Math.floor(s * last)), k = s * last - j
      const knot = (q: number) => SPINE[Math.max(0, Math.min(last, q))]!
      const val = (key: 'x' | 'y' | 'z' | 'r') => curve(knot(j - 1)[key], knot(j)[key], knot(j + 1)[key], knot(j + 2)[key], k)
      const free = Math.max(0, s - .16) / .84
      const p = this.at(now.t - free * .15)
      const wave = Math.sin(now.t * 2.15 - free * 2.4) * 4.2 * free * free
      const turn = ((p.roll + 13) * .47 + wave + clampedFlick * free + grabTilt * (0.4 + 0.6 * free) + (p.yaw - now.yaw) * .5 * free + p.rot * .72) * RAD
      const c = Math.cos(turn), n = Math.sin(turn), x0 = val('x'), y0 = val('y') + 29, z0 = val('z')
      const x1 = x0 * c - y0 * n, y1 = x0 * n + y0 * c - 29
      const yaw = p.yaw * RAD * .62, pitch = p.pitch * RAD * .48
      const y2 = y1 * Math.cos(pitch) - z0 * Math.sin(pitch), z2 = y1 * Math.sin(pitch) + z0 * Math.cos(pitch)
      const x3 = x1 * Math.cos(yaw) + z2 * Math.sin(yaw), z3 = -x1 * Math.sin(yaw) + z2 * Math.cos(yaw)
      const thin = 1 - Math.min(.04, grabMag / 800) * free
      out.push({
        x: x3 * p.sx * p.scale + Math.sin(yaw) * 16 + p.x + gx,
        y: (PIVOT + y2 * p.scale) * p.sy - Math.sin(pitch) * 6 + p.y + gy,
        z: z3 * p.scale,
        r: Math.max(6.2, val('r')) * p.scale * thin,
        s,
      })
    }
    return out
  }
}

/** Smooth tube surface: blends the balls near the top so the surface never facets. */
const tubeQ: number[] = []
export function tubeAt(balls: Ball[], x: number, y: number): { n: V3; z: number; s: number } | null {
  let top = -Infinity
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i]!
    const q = b.r * b.r - (x - b.x) ** 2 - (y - b.y) ** 2
    tubeQ[i] = q
    if (q > 0) top = Math.max(top, b.z + Math.sqrt(q))
  }
  if (top === -Infinity) return null
  let nx = 0, ny = 0, nz = 0, s = 0, w = 0
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i]!, q = tubeQ[i]!
    if (q <= 0) continue
    const z = Math.sqrt(q), k = Math.exp((b.z + z - top) / 1.6)
    nx += (x - b.x) / b.r * k; ny += (y - b.y) / b.r * k; nz += z / b.r * k
    s += b.s * k; w += k
  }
  const l = Math.hypot(nx, ny, nz) || 1
  return { n: [nx / l, ny / l, nz / l], z: top, s: s / w }
}
