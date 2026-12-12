/**
 * How the orbit turns under a hand. The whole orbit is one globe around Sema:
 * a drag turns it on whatever axis the hand moves, letting go keeps that exact
 * turn, friction winds it down, and then it drifts back to its resting tilt.
 * There are no prepared moves and no limits on how far it can turn (owner,
 * 2026-12-12: "no matter how you spin it, actually moving with momentum").
 *
 * The rings trail the one in the hand a little. Thrown, each goes its own way:
 * where the hand was and how fast it went decide how far their spins fan out
 * (`fanOut`), so no two throws look the same.
 *
 * Screen axes: x to the right, y down, z toward the viewer. A pose is a
 * quaternion applied after a ring's own tilt; identity leaves it as designed.
 */

export type Quat = readonly [number, number, number, number]
export type Vec3 = readonly [number, number, number]
export type RingIndex = 0 | 1 | 2

export const QUAT_ID: Quat = [0, 0, 0, 1]

export function quatMul(a: Quat, b: Quat): Quat {
  const [ax, ay, az, aw] = a
  const [bx, by, bz, bw] = b
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ]
}

export function quatNormalize(q: Quat): Quat {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]
}

/** Rotate v by q (q applied on the left: screen turns stay screen turns). */
export function rotateVec(v: Vec3, q: Quat): Vec3 {
  const [qx, qy, qz, qw] = q
  const [vx, vy, vz] = v
  const tx = 2 * (qy * vz - qz * vy)
  const ty = 2 * (qz * vx - qx * vz)
  const tz = 2 * (qx * vy - qy * vx)
  return [
    vx + qw * tx + (qy * tz - qz * ty),
    vy + qw * ty + (qz * tx - qx * tz),
    vz + qw * tz + (qx * ty - qy * tx),
  ]
}

/** The turn of `w` radians (axis times angle). */
export function quatFromTurn(w: Vec3): Quat {
  const angle = Math.hypot(w[0], w[1], w[2])
  if (angle < 1e-9) return QUAT_ID
  const s = Math.sin(angle / 2) / angle
  return [w[0] * s, w[1] * s, w[2] * s, Math.cos(angle / 2)]
}

/** The shortest turn (axis times angle) that a pose stands for. */
export function turnOf(q: Quat): Vec3 {
  const sign = q[3] < 0 ? -1 : 1
  const s = Math.hypot(q[0], q[1], q[2])
  if (s < 1e-9) return [0, 0, 0]
  const k = (sign * 2 * Math.atan2(s, Math.abs(q[3]))) / s
  return [q[0] * k, q[1] * k, q[2] * k]
}

function turned(pose: Quat, w: Vec3): Quat {
  return quatNormalize(quatMul(quatFromTurn(w), pose))
}

function inverse(q: Quat): Quat {
  return [-q[0], -q[1], -q[2], q[3]]
}

function unit(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

const DISC_EDGE = 0.5

/**
 * The turn that moves the point under the hand by (dx, dy) px. Across the
 * middle the orbit tips, along the rim it rolls, and anywhere between it does
 * both. The hand is treated as never quite reaching the rim, so the turn stays
 * smooth there, and past the rim the orbit keeps rolling on.
 * `side` is 1 for the near half of the orbit, -1 for the far half.
 */
export function dragTurn(x: number, y: number, dx: number, dy: number, radius: number, side: 1 | -1): Vec3 {
  const r = Math.max(1, radius)
  let nx = x / r
  let ny = y / r
  const d = Math.hypot(nx, ny)
  if (d > 1) {
    nx /= d
    ny /= d
  }
  const nz = side * Math.max(DISC_EDGE, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)))
  // The axis says which way; how far is the same for every px the hand moves,
  // wherever it is, so a pull never goes dead near the rim.
  const axis: Vec3 = [-nz * dy, nz * dx, nx * dy - ny * dx]
  const k = Math.hypot(dx, dy) / r / (Math.hypot(axis[0], axis[1], axis[2]) || 1)
  return [axis[0] * k, axis[1] * k, axis[2] * k]
}

/** Shortest turn taking the direction of `a` onto the direction of `b`. */
function turnBetween(a: Vec3, b: Vec3): Vec3 {
  const p = unit(a)
  const q = unit(b)
  const c: Vec3 = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]
  const s = Math.hypot(c[0], c[1], c[2])
  if (s < 1e-7) return [0, 0, 0]
  const k = Math.atan2(s, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / s
  return [c[0] * k, c[1] * k, c[2] * k]
}

/**
 * The turn that puts a held point back under the hand, 0 once the hand is
 * outside the orbit (there `dragTurn` alone carries it on). `at` is where the
 * point is now, in px on a globe of `radius`, and (sx, sy) where it is drawn.
 */
export function holdTurn(at: Vec3, sx: number, sy: number, x: number, y: number, radius: number, side: 1 | -1): Vec3 {
  if (at[2] * side < 0) return [0, 0, 0]
  const r = Math.max(1, radius)
  const reach = Math.hypot(x, y) / r
  const weight = Math.max(0, Math.min(1, (0.98 - reach) / 0.12))
  if (weight === 0) return [0, 0, 0]
  const onGlobe = (px: number, py: number): Vec3 => {
    const d = Math.min(0.999, Math.hypot(px, py) / r)
    const h = Math.hypot(px, py) || 1
    return [(px / h) * d, (py / h) * d, side * Math.sqrt(1 - d * d)]
  }
  const w = turnBetween(onGlobe(sx, sy), onGlobe(x, y))
  return [w[0] * weight, w[1] * weight, w[2] * weight]
}

/** Seconds for a spin to fall to about a third. */
export const SPIN_WIND_SEC = 1.6
/** Fastest spin a hand can leave, radians a second (about a turn and a half). */
export const SPIN_TOP = 9.5
/** The hand's speed is read over its last moments, so one late event cannot change it. */
const THROW_WINDOW_MS = 90
/** A hand that rested this long before letting go throws nothing. */
const THROW_REST_MS = 70
/** Under about this speed (radians a second) the orbit starts to drift home. */
const HOME_BELOW = 1
const HOME_PULL = 1.5
/** Seconds the next ring and the one after trail the ring in the hand. */
const TRAIL_SEC = [0, 0.07, 0.13] as const
const STEP_SEC = 1 / 120

/**
 * Each ring's own spin after a throw `w` from the point `at` (a direction from
 * Sema toward the hand). The ring in the hand keeps the throw as it was. The
 * others lean away from it, round the hand's own point, the more so the harder
 * the throw and the further from the middle it was made, and turn a little
 * slower or faster, so the orbit opens up like a gyroscope.
 */
export function fanOut(w: Vec3, at: Vec3, lead: RingIndex): [Vec3, Vec3, Vec3] {
  const speed = Math.hypot(w[0], w[1], w[2])
  const hard = Math.min(1, speed / 5)
  const p = unit(at)
  const off = Math.min(1, Math.hypot(p[0], p[1]))
  const way = p[0] * w[1] - p[1] * w[0] < 0 ? -1 : 1
  const of = (ring: RingIndex): Vec3 => {
    const away = ring - lead
    if (away === 0) return w
    const lean = way * away * hard * (0.35 + 0.5 * off)
    const rate = 1 - 0.16 * away
    const spun = rotateVec(w, quatFromTurn([p[0] * lean, p[1] * lean, p[2] * lean]))
    return [spun[0] * rate, spun[1] * rate, spun[2] * rate]
  }
  return [of(0), of(1), of(2)]
}

const STILL: Vec3 = [0, 0, 0]

/** The moving orbit: what the hand does to it, and what it does on its own. */
export class OrbitSpin {
  private lead: RingIndex = 2
  private held = false
  private moves: { t: number; w: Vec3 }[] = []
  readonly rings: [Quat, Quat, Quat] = [QUAT_ID, QUAT_ID, QUAT_ID]
  /** Radians a second each ring is turning on its own. */
  readonly speeds: [Vec3, Vec3, Vec3] = [STILL, STILL, STILL]

  get isHeld(): boolean {
    return this.held
  }

  /** The hand takes hold of `ring`. Whatever was spinning stops in the hand. */
  grab(ring: RingIndex): void {
    this.held = true
    this.lead = ring
    this.moves = []
    for (const i of [0, 1, 2] as const) this.speeds[i] = STILL
  }

  /** The hand turned the orbit by `w` at time `now` (ms). */
  turn(w: Vec3, now: number): void {
    this.correct(w)
    this.moves.push({ t: now, w })
    while (this.moves.length > 2 && now - this.moves[0]!.t > THROW_WINDOW_MS * 2) this.moves.shift()
  }

  /** A turn that only keeps the held planet under the hand: not part of the throw. */
  correct(w: Vec3): void {
    this.rings[this.lead] = turned(this.rings[this.lead], w)
  }

  /** The hand lets go at `at`: the orbit keeps the turn it had. */
  release(now: number, at: Vec3, coast = true): void {
    if (!this.held) return
    this.held = false
    const thrown = fanOut(coast ? throwSpeed(this.moves, now) : STILL, at, this.lead)
    for (const i of [0, 1, 2] as const) this.speeds[i] = thrown[i]
    this.moves = []
  }

  /** Time passes. */
  step(dt: number): void {
    let left = Math.min(dt, 0.1)
    while (left > 1e-6) {
      const h = Math.min(left, STEP_SEC)
      left -= h
      for (const ring of [0, 1, 2] as const) {
        if (this.held) this.trail(ring, h)
        else this.coast(ring, h)
      }
    }
  }

  private trail(ring: RingIndex, h: number): void {
    const sec = TRAIL_SEC[Math.abs(ring - this.lead)]!
    if (sec === 0) return
    const gap = turnOf(quatMul(this.rings[this.lead], inverse(this.rings[ring])))
    const k = 1 - Math.exp(-h / sec)
    this.rings[ring] = turned(this.rings[ring], [gap[0] * k, gap[1] * k, gap[2] * k])
  }

  /** Friction while it spins; a soft pull home once it has nearly stopped. */
  private coast(ring: RingIndex, h: number): void {
    const [wx, wy, wz] = this.speeds[ring]
    const settle = 1 / (1 + (Math.hypot(wx, wy, wz) / HOME_BELOW) ** 4)
    const drag = (1 - settle) / SPIN_WIND_SEC + settle * 2 * HOME_PULL
    const pull = settle * HOME_PULL * HOME_PULL
    const home = turnOf(this.rings[ring])
    const k = Math.exp(-drag * h)
    const w: Vec3 = [wx * k - home[0] * pull * h, wy * k - home[1] * pull * h, wz * k - home[2] * pull * h]
    this.speeds[ring] = w
    this.rings[ring] = turned(this.rings[ring], [w[0] * h, w[1] * h, w[2] * h])
  }
}

/** The speed a hand leaves: its own turn over the last moments, capped. */
export function throwSpeed(moves: readonly { t: number; w: Vec3 }[], now: number): Vec3 {
  const last = moves[moves.length - 1]
  if (!last || now - last.t > THROW_REST_MS) return [0, 0, 0]
  let first = moves.length - 1
  while (first > 0 && last.t - moves[first - 1]!.t <= THROW_WINDOW_MS) first -= 1
  // A move's turn happened since the move before it, so the first one only marks the start.
  const sum: [number, number, number] = [0, 0, 0]
  const from = first === moves.length - 1 ? Math.max(0, first - 1) : first
  for (let i = from + 1; i < moves.length; i += 1) {
    for (const axis of [0, 1, 2] as const) sum[axis] += moves[i]!.w[axis]
  }
  const sec = Math.max(0.016, (last.t - moves[from]!.t) / 1000)
  const speed = Math.hypot(sum[0], sum[1], sum[2]) / sec
  const k = (speed > SPIN_TOP ? SPIN_TOP / speed : 1) / sec
  return [sum[0] * k, sum[1] * k, sum[2] * k]
}

/**
 * How much of its size a ring keeps so that it always fits the stage. At rest
 * it is whole. Turned to face the viewer it would be twice as tall as the
 * stage, so it draws back smoothly, as if the camera stepped away, and the
 * rings stay one inside the other.
 */
export function fitScale(reach: number, room: number): number {
  return (1 + (reach / Math.max(1, room)) ** 10) ** -0.1
}

/** Hold the shown size during a drag, then return to the live fit in clock time. */
export function ringScale(reach: number, room: number, previous: number | undefined, dt: number): number {
  const fit = fitScale(reach, room)
  const scale = previous === undefined ? fit : previous + (fit - previous) * (1 - Math.exp(-dt / 0.1))
  return Math.min(scale, 1 / reach)
}
