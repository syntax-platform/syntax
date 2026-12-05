export type V3 = [number, number, number]
export const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, n: number) => { const t = clamp((n - a) / (b - a)); return t * t * (3 - 2 * t) }
export const norm = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const RAD = Math.PI / 180

/** Keeps every secondary motion continuous. */
export class Spring {
  v = 0
  x: number
  k: number
  d: number
  constructor(x: number, k = 170, d = 18) { this.x = x; this.k = k; this.d = d }
  step(target: number, dt: number) {
    // Two half steps stay stable at the engine's largest frame gap.
    for (let i = 0; i < 2; i++) {
      this.v += ((target - this.x) * this.k - this.v * this.d) * dt / 2
      this.x += this.v * dt / 2
    }
    // A spring that has arrived stops exactly, so nothing it drives keeps creeping by fractions of a pixel.
    if (Math.abs(target - this.x) < this.rest && Math.abs(this.v) < this.rest * 12) { this.x = target; this.v = 0 }
    return this.x
  }
  /** How close counts as arrived. Set it to well under one drawn pixel of whatever the spring moves. */
  rest = 1e-4
  at(rest: number) { this.rest = rest; return this }
}

/**
 * Backlash: follows a value, but ignores changes smaller than the slack, the way a loose gear does.
 * The engine's idle life (float, breath) is a slow drift a fraction of a pixel wide. Drawn on a pixel
 * grid with hard edges it would flip edge pixels back and forth, so slow drift inside the slack is
 * held and any real movement passes straight through, late by at most the slack.
 */
export class Steady {
  private held = NaN
  constructor(private readonly slack: number) {}
  step(target: number) {
    if (Number.isNaN(this.held)) this.held = target
    else if (target > this.held + this.slack) this.held = target - this.slack
    else if (target < this.held - this.slack) this.held = target + this.slack
    return this.held
  }
}

/**
 * Latch: for a value that sways back and forth at rest. The output sits on a level and jumps to the
 * next one only when the input has moved a full step away, so a slow sway becomes a few clean poses
 * with nothing in between. When the input really moves (a drag, a flick) the output follows it
 * exactly, so fast motion stays smooth. A guard band stops chatter at a boundary.
 */
export class Latch {
  private level = NaN
  private last = NaN
  private speed = 0
  private out = NaN
  /** step: size of one level. calm and lively: speeds in steps per second where holding starts and ends. */
  constructor(private readonly size: number, private readonly calm = 4, private readonly lively = 9) {}
  step(input: number, dt: number) {
    if (Number.isNaN(this.level)) { this.level = this.out = Math.round(input / this.size) * this.size; this.last = input; return this.out }
    const moved = Math.abs(input - this.last) / Math.max(dt, 1e-3) / this.size
    this.last = input
    // Speed rises at once and falls slowly, so a pause in the middle of a move does not latch.
    this.speed = moved > this.speed ? moved : this.speed + (moved - this.speed) * Math.min(1, dt * 6)
    if (Math.abs(input - this.level) > this.size * .75) this.level = Math.round(input / this.size) * this.size
    const live = smooth(this.calm, this.lively, this.speed)
    const goal = this.level + (input - this.level) * live
    // Ease only while handing over between held and live; a held level is exact.
    this.out = live === 0 ? this.level : this.out + (goal - this.out) * Math.min(1, dt * 30)
    this.holding = live === 0
    this.live = live
    return this.out
  }
  /** True while the output sits on a level. */
  holding = true
  /** 0 held, 1 following the input exactly. */
  live = 0
}

/**
 * Magnetic grid for a sprite that moves over pixel art. While its target moves it glides with it (no
 * snapping, so no stepping). When the target comes to rest it settles onto the nearest grid line and
 * locks there: nothing but a new real movement can move it again. The engine eases into every pose
 * with a long slow tail, and its idle life drifts by fractions of a pixel; neither may carry a
 * resting feature across a pixel, because a one pixel hop on a still face is very visible.
 */
export class Magnet {
  private shown = NaN
  private last = NaN
  private speed = 0
  private awake = 0
  private line = NaN
  private locked = false
  private settling = false
  /** grid: spacing in the same units as the value. */
  step(target: number, grid: number, dt: number) {
    if (Number.isNaN(this.shown)) { this.shown = this.line = Math.round(target / grid) * grid; this.last = target; this.locked = true; return this.shown }
    const velocity = (target - this.last) / Math.max(dt, 1e-3) / grid // grid cells per second
    const moved = Math.abs(velocity)
    this.last = target
    this.speed += (moved - this.speed) * Math.min(1, dt * 14)
    // Recent peak speed: rises at once, gone a quarter of a second after the movement stops.
    this.awake = Math.max(moved, this.awake * Math.exp(-dt * 16))
    const off = Math.abs(target - this.line) / grid
    if (this.locked) {
      // Only a real movement, or a target that has ended up far away, unlocks it.
      if (this.awake > WAKE || off > 1.6) this.locked = false
      else return this.shown
    }
    if (this.awake < WAKE) {
      // Coming to rest: choose the line once, a little ahead in the direction the target is still
      // creeping, so the slow end of the ease does not leave it on the wrong side of a pixel. Then
      // close the last gap at a fixed pace and lock. The pace is in cells per second, not per frame,
      // so the settle takes the same short time on any screen: it never trails on as a slow slide.
      if (!this.settling) { this.line = Math.round((target + velocity * grid * .5) / grid) * grid; this.settling = true }
      const gap = this.line - this.shown, step = grid * SETTLE_PACE * dt
      if (Math.abs(gap) <= step) { this.shown = this.line; this.locked = true; this.settling = false }
      else this.shown += Math.sign(gap) * step
      return this.shown
    }
    this.settling = false
    // Moving: glide with the target, leaning toward the grid as it slows.
    const pull = 1 - smooth(.6, 3.2, this.speed)
    const near = Math.round(target / grid) * grid
    this.shown += (target + (near - target) * pull - this.shown) * Math.min(1, dt * (18 + 30 * (1 - pull)))
    return this.shown
  }
  get resting() { return this.locked }
}
/** Grid cells per second above which a feature counts as really moving. Idle drift is under a tenth of this. */
const WAKE = .35
/** Cells per second a feature moves while settling onto its line: at most a pixel in an eighth of a second. */
const SETTLE_PACE = 8

/** bloub's own rotation order: yaw, pitch, roll. */
export function headBasis(yaw: number, pitch: number, roll: number) {
  const spin = (u: V3, v: V3, a: number): [V3, V3] => {
    const c = Math.cos(a), s = Math.sin(a)
    return [
      [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s],
      [v[0] * c - u[0] * s, v[1] * c - u[1] * s, v[2] * c - u[2] * s],
    ]
  }
  let f: V3 = [0, 0, 1], right: V3 = [1, 0, 0], down: V3 = [0, 1, 0]
  ;[f, right] = spin(f, right, yaw * RAD)
  ;[down, f] = spin(down, f, pitch * RAD)
  ;[right, down] = spin(right, down, roll * RAD)
  return { f, right, down }
}

/** 2x2 matrix plus the depth scale that keeps the volume constant. */
export interface Deform { a: number; b: number; c: number; d: number; z: number }

/** The original rig's transform: poke scale, then stretch along the pull. */
export function deform(angle: number, stretch: number, pokeX: number, pokeY: number): Deform {
  const thin = 1 / Math.sqrt(stretch), c = Math.cos(angle), s = Math.sin(angle)
  const xx = c * c * stretch + s * s * thin, xy = c * s * (stretch - thin), yy = s * s * stretch + c * c * thin
  return { a: pokeX * xx, b: pokeY * xy, c: pokeX * xy, d: pokeY * yy, z: thin * pokeX }
}
export const apply = (m: Deform, x: number, y: number) => ({ x: m.a * x + m.c * y, y: m.b * x + m.d * y })
export function invert(m: Deform): Deform {
  const k = 1 / (m.a * m.d - m.b * m.c)
  return { a: m.d * k, b: -m.b * k, c: -m.c * k, d: m.a * k, z: 1 / m.z }
}
/** Normals take the inverse transpose, so light wraps a stretched body correctly. */
export const bendNormal = (inv: Deform, n: V3): V3 => norm([inv.a * n[0] + inv.b * n[1], inv.c * n[0] + inv.d * n[1], inv.z * n[2]])
