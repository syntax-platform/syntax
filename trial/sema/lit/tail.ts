import { Latch, RAD, clamp, mix, type V3 } from './math'

/**
 * A real comma: a round dot that flows into a long tapering hook with a pointed tip.
 * Spine in bloub units (head radius 100), relative to the tail pivot. The dot's top sits just under
 * the head with a clear gap, so the two read as the two marks of a semicolon.
 */
const SPINE = [
  { x: 2, y: -30, z: 0, r: 41 },
  { x: 7, y: -19, z: 3, r: 40 },
  { x: 15, y: -3, z: 5, r: 35.5 },
  { x: 21, y: 15, z: 5, r: 29.5 },
  { x: 21, y: 35, z: 3, r: 23 },
  { x: 14, y: 54, z: 0, r: 17 },
  { x: 1, y: 69, z: -4, r: 11.5 },
  { x: -16, y: 79, z: -8, r: 7 },
  { x: -34, y: 84, z: -11, r: 3 },
]
export const PIVOT = 189
/** How far down the spine the dot ends and the hook starts moving on its own. */
const NECK = .14

export interface TailPose { t: number; yaw: number; pitch: number; roll: number; rot: number; x: number; y: number; sx: number; sy: number; scale: number }
export interface Ball { x: number; y: number; z: number; r: number; s: number }

const curve = (a: number, b: number, c: number, d: number, t: number) =>
  .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)

export class Tail {
  private past: TailPose[] = []
  /**
   * The slow idle swing is held in clean poses: each input has to travel a full step before the comma
   * is redrawn, and then the whole hook changes together. Real moves (a drag, a flick, a turn of the
   * head) pass straight through. Steps are sized to about one art pixel of travel at the tip:
   * degrees for the angles, bloub units for the offsets.
   */
  private hold = { roll: new Latch(4.5), yaw: new Latch(9), pitch: new Latch(9), wave: new Latch(3.2, 6, 14), x: new Latch(6), y: new Latch(6),
    // Squash, stretch and breath: a step is about a third of an art pixel over the comma's length.
    sx: new Latch(.014), sy: new Latch(.014), scale: new Latch(.014), rot: new Latch(2) }
  /** True while every input is held: then the history is read in whole steps, never blended. */
  private calm = true
  /** 0 at rest, 1 in real motion. Scales how far the tip trails behind the dot. */
  private lively = 0
  private dt = 1 / 60

  /** The live pose of the latest frame, for the float. */
  private live: TailPose | null = null

  push(p: TailPose) {
    if (this.past.length && p.t < this.past.at(-1)!.t) this.past = []
    this.dt = this.live ? Math.max(1e-3, Math.min(.05, p.t - this.live.t)) : 1 / 60
    this.live = p
    // History stores the HELD pose, so the follow through below is the lag of clean poses and is
    // exactly zero when nothing really moves.
    const dt = this.dt
    p = { ...p, roll: this.hold.roll.step(p.roll, dt), yaw: this.hold.yaw.step(p.yaw, dt), pitch: this.hold.pitch.step(p.pitch, dt),
      x: this.hold.x.step(p.x, dt), y: this.hold.y.step(p.y, dt),
      sx: this.hold.sx.step(p.sx, dt), sy: this.hold.sy.step(p.sy, dt), scale: this.hold.scale.step(p.scale, dt), rot: this.hold.rot.step(p.rot, dt) }
    const h = this.hold, all = [h.roll, h.yaw, h.pitch, h.x, h.y, h.sx, h.sy, h.scale, h.rot]
    this.calm = all.every(l => l.holding)
    // Rises at once when anything really moves, falls over a third of a second so the tip can settle.
    const live = Math.max(...all.map(l => l.live))
    this.lively = live > this.lively ? live : Math.max(0, this.lively - dt * 3)
    this.past.push(p)
    while (this.past.length > 2 && this.past[1]!.t < p.t - .5) this.past.shift()
  }

  private at(t: number): TailPose {
    for (let i = this.past.length - 1; i > 0; i--) {
      const a = this.past[i - 1]!, b = this.past[i]!
      if (a.t > t) continue
      // While everything is held, the pose changes in whole steps: take the earlier entry as it is.
      // Blending across a step would smear it over several frames, one edge pixel at a time.
      if (this.calm && this.lively === 0) return a
      const k = Math.min(1, (t - a.t) / (b.t - a.t || 1)), out = { ...b }
      for (const key of ['yaw', 'pitch', 'roll', 'rot', 'x', 'y', 'sx', 'sy', 'scale'] as const) out[key] = mix(a[key], b[key], k)
      return out
    }
    return this.past[0]!
  }

  /** Where the whole comma floats to this frame, in bloub units. Drawn by moving the sprite, never by redrawing it. */
  float() {
    const now = this.live ?? this.past.at(-1)!
    return { x: now.x + Math.sin(now.yaw * RAD * .62) * 16, y: now.y - Math.sin(now.pitch * RAD * .48) * 6 }
  }

  /**
   * The comma's shape as a chain of spheres, with the float taken out (see `float`). Each part of the
   * hook replays the engine's motion a little later than the part above it, so the tip trails and
   * overshoots. `life` is the idle curl (0 turns it off), `flick` a springy kick in degrees, `grab` a
   * pull on the tip in bloub units.
   */
  balls(flick: number, grab: { x: number; y: number }, life = 1): Ball[] {
    const now = this.past.at(-1)!, out: Ball[] = [], count = 44, last = SPINE.length - 1
    const grabbed = Math.hypot(grab.x, grab.y)
    // `now` is the held pose. Its own float is taken out, so only bends and trailing are left.
    const home = { x: now.x + Math.sin(now.yaw * RAD * .62) * 16, y: now.y - Math.sin(now.pitch * RAD * .48) * 6 }
    const beat = this.hold.wave.step((Math.sin(now.t * 1.9) * 2.6 + Math.sin(now.t * .83 + 1.3) * 1.6) * life, this.dt)
    for (let i = 0; i <= count; i++) {
      const s = i / count, j = Math.min(last - 1, Math.floor(s * last)), k = s * last - j
      const knot = (q: number) => SPINE[Math.max(0, Math.min(last, q))]!
      const val = (key: 'x' | 'y' | 'z' | 'r') => curve(knot(j - 1)[key], knot(j)[key], knot(j + 1)[key], knot(j + 2)[key], k)
      const free = Math.max(0, s - NECK) / (1 - NECK)
      // The tip trails the dot only in real motion. At rest every part reads the same pose, so a
      // change of pose lands on the whole comma in one frame instead of rippling down it.
      const p = this.lively > 0 ? this.at(now.t - free * .17 * this.lively) : now
      // Idle life: a slow curl, widest at the tip. Two waves so it never looks mechanical.
      const wave = beat * free * free
      // The hook swings against a turn of the body and settles: follow through.
      const lag = (p.yaw - now.yaw) * .55 * free + (p.x - now.x) * .22 * free
      const turn = ((p.roll + 13) * .42 + wave + flick * free * (.4 + .6 * free) + lag + p.rot * .72) * RAD
      const c = Math.cos(turn), n = Math.sin(turn), x0 = val('x') - 2, y0 = val('y') + 30, z0 = val('z')
      const x1 = x0 * c - y0 * n + 2, y1 = x0 * n + y0 * c - 30
      const yaw = p.yaw * RAD * .62, pitch = p.pitch * RAD * .48
      const y2 = y1 * Math.cos(pitch) - z0 * Math.sin(pitch), z2 = y1 * Math.sin(pitch) + z0 * Math.cos(pitch)
      const x3 = x1 * Math.cos(yaw) + z2 * Math.sin(yaw), z3 = -x1 * Math.sin(yaw) + z2 * Math.cos(yaw)
      // A grab bends the hook toward the pointer like something soft: the pull grows smoothly from
      // the dot to the tip, so the hook curves instead of going straight, and it keeps most of its
      // thickness so it never becomes a needle.
      const pull = free * free * (3 - 2 * free) * .78, thin = 1 - Math.min(.16, grabbed / 520) * Math.sin(Math.PI * clamp(free))
      out.push({
        // Relative to the float: only the part of the motion that bends or trails the comma is left.
        x: x3 * p.sx * p.scale + Math.sin(yaw) * 16 + p.x + grab.x * pull - home.x,
        y: (PIVOT + y2 * p.scale) * p.sy - Math.sin(pitch) * 6 + p.y + grab.y * pull - home.y,
        z: z3 * p.scale,
        // The tip stays a soft point: never thinner than about half an art pixel.
        r: Math.max(2.4, val('r') * thin) * p.scale,
        s,
      })
    }
    return out
  }
}

/** Smooth tube surface: blends the spheres near the top so the surface never facets. */
export function tubeAt(balls: Ball[], x: number, y: number): { n: V3; z: number; s: number; r: number } | null {
  let top = -Infinity
  for (const b of balls) {
    const q = b.r * b.r - (x - b.x) ** 2 - (y - b.y) ** 2
    if (q > 0) top = Math.max(top, b.z + Math.sqrt(q))
  }
  if (top === -Infinity) return null
  let nx = 0, ny = 0, nz = 0, s = 0, r = 0, w = 0
  for (const b of balls) {
    const q = b.r * b.r - (x - b.x) ** 2 - (y - b.y) ** 2
    if (q <= 0) continue
    const z = Math.sqrt(q), k = Math.exp((b.z + z - top) / 2.2)
    nx += (x - b.x) / b.r * k; ny += (y - b.y) / b.r * k; nz += z / b.r * k
    s += b.s * k; r += b.r * k; w += k
  }
  const l = Math.hypot(nx, ny, nz) || 1
  return { n: [nx / l, ny / l, nz / l], z: top, s: s / w, r: r / w }
}
