/**
 * The Profile orbit as a free trackball (owner, 2026-12-09 19:10: "the ring
 * should be able to spin in all directions"). The whole ring system has one
 * orientation, a unit quaternion applied on top of each ring's own resting
 * tilt and slow rocking (orbitGeometry.ringBasis). A drag turns it about the
 * screen axis at right angles to the drag, so it tips, rolls and turns any
 * way, like a gyroscope toy in the hand. A quaternion has no gimbal lock and
 * never flips.
 *
 * Screen frame: x to the right, y down, z toward the viewer (the frame of
 * orbitGeometry). Everything here is pure, so the stage and the tests share it.
 */

export type Vec3 = readonly [number, number, number]
/** Unit quaternion, [w, x, y, z]. */
export type Quat = readonly [number, number, number, number]

export const QUAT_IDENTITY: Quat = [1, 0, 0, 0]

export function quatNormalize(q: Quat): Quat {
  const l = Math.hypot(q[0], q[1], q[2], q[3])
  if (!(l > 1e-12) || !Number.isFinite(l)) return QUAT_IDENTITY
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]
}

/** a then b is `quatMul(b, a)`: the product applies its right side first. */
export function quatMul(a: Quat, b: Quat): Quat {
  return [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
  ]
}

/** Rotation by `angle` radians about the unit axis `axis`. */
export function quatFromAxisAngle(axis: Vec3, angle: number): Quat {
  const l = Math.hypot(axis[0], axis[1], axis[2])
  if (!(l > 1e-12) || angle === 0 || !Number.isFinite(angle)) return QUAT_IDENTITY
  const s = Math.sin(angle / 2) / l
  return [Math.cos(angle / 2), axis[0] * s, axis[1] * s, axis[2] * s]
}

/** Rotation vector (axis times angle) to quaternion. */
export function quatExp(r: Vec3): Quat {
  const angle = Math.hypot(r[0], r[1], r[2])
  if (angle < 1e-12) return QUAT_IDENTITY
  return quatFromAxisAngle(r, angle)
}

/**
 * Quaternion to rotation vector (axis times angle), taking the short way
 * round: the angle is never more than half a turn.
 */
export function quatLog(q: Quat): Vec3 {
  let [w, x, y, z] = q
  if (w < 0) {
    w = -w
    x = -x
    y = -y
    z = -z
  }
  const s = Math.hypot(x, y, z)
  if (s < 1e-12) return [0, 0, 0]
  const angle = 2 * Math.atan2(s, w)
  return [(x / s) * angle, (y / s) * angle, (z / s) * angle]
}

/** Angle of the rotation, 0 to half a turn. */
export function quatAngle(q: Quat): number {
  const r = quatLog(q)
  return Math.hypot(r[0], r[1], r[2])
}

/** Rotates the vector v by q. */
export function quatRotate(q: Quat, v: Vec3): [number, number, number] {
  const [w, x, y, z] = q
  // t = 2 * cross(q.xyz, v); v' = v + w * t + cross(q.xyz, t)
  const tx = 2 * (y * v[2] - z * v[1])
  const ty = 2 * (z * v[0] - x * v[2])
  const tz = 2 * (x * v[1] - y * v[0])
  return [
    v[0] + w * tx + (y * tz - z * ty),
    v[1] + w * ty + (z * tx - x * tz),
    v[2] + w * tz + (x * ty - y * tx),
  ]
}

/** Spherical blend from a to b (t from 0 to 1), the short way round. */
export function quatSlerp(a: Quat, b: Quat, t: number): Quat {
  let cos = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]
  let bb: Quat = b
  if (cos < 0) {
    cos = -cos
    bb = [-b[0], -b[1], -b[2], -b[3]]
  }
  if (cos > 0.9995) {
    return quatNormalize([
      a[0] + (bb[0] - a[0]) * t,
      a[1] + (bb[1] - a[1]) * t,
      a[2] + (bb[2] - a[2]) * t,
      a[3] + (bb[3] - a[3]) * t,
    ])
  }
  const theta = Math.acos(Math.min(1, cos))
  const sin = Math.sin(theta)
  const wa = Math.sin((1 - t) * theta) / sin
  const wb = Math.sin(t * theta) / sin
  return [
    a[0] * wa + bb[0] * wb,
    a[1] * wa + bb[1] * wb,
    a[2] * wa + bb[2] * wb,
    a[3] * wa + bb[3] * wb,
  ]
}

/**
 * The turn a drag of (dx, dy) screen px gives a ball of `radiusPx`: about the
 * screen axis at right angles to the drag, by the drag's length over the
 * radius, so the near side of the ball follows the pointer. A drag to the
 * right turns the near side right; a drag down turns it down.
 */
export function dragRotation(dx: number, dy: number, radiusPx: number): Quat {
  const len = Math.hypot(dx, dy)
  if (len < 1e-9 || !(radiusPx > 0)) return QUAT_IDENTITY
  return quatFromAxisAngle([-dy / len, dx / len, 0], len / radiusPx)
}

/** Angular velocity (rad/s, as a rotation vector) of a drag moving (vx, vy) px a second. */
export function dragOmega(vx: number, vy: number, radiusPx: number): Vec3 {
  if (!(radiusPx > 0)) return [0, 0, 0]
  return [-vy / radiusPx, vx / radiusPx, 0]
}

/**
 * A flick keeps spinning and slows smoothly: its angular velocity fades with
 * this time constant (after one second about a third is left).
 */
export const FREE_SPIN_FRICTION_SEC = 1.1
/** Fastest a flick may spin the whole system, rad/s (a little over two turns a second). */
export const FREE_SPIN_MAX_OMEGA = 14
/** Turn speed one arrow key press gives, rad/s. */
export const FREE_SPIN_KEY_IMPULSE = 1.6
/**
 * Left alone, the system settles back to its resting tilt (owner: "slowly and
 * smoothly"). The pull starts this long after the last touch, eases in over
 * SETTLE_RAMP_SEC, and is critically damped, so it never overshoots or wobbles.
 */
export const SETTLE_DELAY_SEC = 1.2
export const SETTLE_RAMP_SEC = 1.4
/** Natural frequency of the settling pull, rad/s: about three seconds to settle. */
export const SETTLE_OMEGA = 1.6

/** Below these the system is at rest exactly (no endless tiny drift). */
const REST_ANGLE = 1e-4
const REST_OMEGA = 1e-4

export interface TrackballState {
  q: Quat
  /** Angular velocity in the screen frame, rad/s, as a rotation vector. */
  omega: Vec3
  /** Seconds since the last drag, key press or flick ended. */
  idle: number
}

export function createTrackball(q: Quat = QUAT_IDENTITY): TrackballState {
  return { q, omega: [0, 0, 0], idle: SETTLE_DELAY_SEC + SETTLE_RAMP_SEC }
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/** Clamps a rotation vector's length to `max`. */
export function clampOmega(w: Vec3, max = FREE_SPIN_MAX_OMEGA): Vec3 {
  const l = Math.hypot(w[0], w[1], w[2])
  if (!Number.isFinite(l)) return [0, 0, 0]
  if (l <= max) return w
  return [(w[0] / l) * max, (w[1] / l) * max, (w[2] / l) * max]
}

/**
 * One step of the free spin: friction on the flick, then, once left alone,
 * a critically damped pull back to rest. Pure: returns the next state.
 * Steps longer than 50 ms are split, so a slow frame never jumps.
 */
export function stepTrackball(state: TrackballState, dtSec: number): TrackballState {
  if (!(dtSec > 0) || !Number.isFinite(dtSec)) return state
  let { q, omega, idle } = state
  let remaining = Math.min(dtSec, 1)
  while (remaining > 1e-9) {
    const dt = Math.min(remaining, 0.05)
    remaining -= dt
    idle += dt
    const pull = smoothstep(SETTLE_DELAY_SEC, SETTLE_DELAY_SEC + SETTLE_RAMP_SEC, idle)
    const r = quatLog(q)
    const k = SETTLE_OMEGA * SETTLE_OMEGA
    const c = 2 * SETTLE_OMEGA
    // Free: friction only. Settling: spring toward rest, damped critically.
    const ax = (1 - pull) * (-omega[0] / FREE_SPIN_FRICTION_SEC) + pull * (-k * r[0] - c * omega[0])
    const ay = (1 - pull) * (-omega[1] / FREE_SPIN_FRICTION_SEC) + pull * (-k * r[1] - c * omega[1])
    const az = (1 - pull) * (-omega[2] / FREE_SPIN_FRICTION_SEC) + pull * (-k * r[2] - c * omega[2])
    // Semi-implicit Euler: new velocity, then turn by it.
    omega = [omega[0] + ax * dt, omega[1] + ay * dt, omega[2] + az * dt]
    q = quatNormalize(quatMul(quatExp([omega[0] * dt, omega[1] * dt, omega[2] * dt]), q))
  }
  if (Math.hypot(omega[0], omega[1], omega[2]) < REST_OMEGA && quatAngle(q) < REST_ANGLE && idle > SETTLE_DELAY_SEC) {
    return { q: QUAT_IDENTITY, omega: [0, 0, 0], idle }
  }
  return { q, omega, idle }
}

/** True when the system is at rest and needs no more steps. */
export function trackballAtRest(state: TrackballState): boolean {
  return state.q === QUAT_IDENTITY && state.omega[0] === 0 && state.omega[1] === 0 && state.omega[2] === 0
}

/**
 * Release angular velocity from the last moments of a drag (pointer samples
 * in px and ms): samples older than 90 ms before the last are ignored, and a
 * drag held still before release throws nothing.
 */
export function releaseOmega(
  samples: readonly { t: number; x: number; y: number }[],
  now: number,
  radiusPx: number,
): Vec3 {
  if (samples.length < 2) return [0, 0, 0]
  const last = samples[samples.length - 1]!
  if (now - last.t > 90) return [0, 0, 0]
  let first = last
  for (let i = samples.length - 2; i >= 0; i -= 1) {
    const s = samples[i]!
    if (last.t - s.t > 90) break
    first = s
  }
  const dt = (last.t - first.t) / 1000
  if (dt <= 0.008) return [0, 0, 0]
  return clampOmega(dragOmega((last.x - first.x) / dt, (last.y - first.y) / dt, radiusPx))
}

/** Ring basis turned by the system's orientation. */
export function orientBasis<B extends { u: Vec3; v: Vec3 }>(q: Quat, basis: B): { u: Vec3; v: Vec3 } {
  if (q === QUAT_IDENTITY) return basis
  return { u: quatRotate(q, basis.u), v: quatRotate(q, basis.v) }
}

/**
 * The first look (owner: "a cool initial animation"): the rings sweep in
 * from a steep tilt and the planets settle onto them, in one short move.
 */
export const INTRO_MS = 1100
/** Where the rings start: tipped nearly edge-on, swung and leaned, so the sweep reads as one big move. */
export const INTRO_START: Quat = quatNormalize(
  quatMul(
    quatFromAxisAngle([0, 0, 1], -0.6),
    quatMul(quatFromAxisAngle([0, 1, 0], 0.85), quatFromAxisAngle([1, 0, 0], 1.3)),
  ),
)
/** How far back along its ring a planet starts, radians. */
export const INTRO_PLANET_LEAD = 1.1
/** Delay between one planet and the next, ms. */
export const INTRO_STAGGER_MS = 45
/** One planet's own settle, ms. */
export const INTRO_PLANET_MS = 700

/** Quick start, long soft landing: the rings' sweep. */
export function easeOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t))
  return 1 - Math.pow(1 - x, 3)
}

/** Fast start, soft landing. */
export function easeOutQuart(t: number): number {
  const x = Math.max(0, Math.min(1, t))
  return 1 - Math.pow(1 - x, 4)
}

/** A touch past the mark and back, for the planets landing on their rings. */
export function easeOutBack(t: number, overshoot = 1.4): number {
  const x = Math.max(0, Math.min(1, t))
  const c3 = overshoot + 1
  return 1 + c3 * Math.pow(x - 1, 3) + overshoot * Math.pow(x - 1, 2)
}

export interface IntroFrame {
  /** Orientation of the rings. */
  q: Quat
  /** Ring line strength, 0 to 1. */
  ringFade: number
  /** Done: the intro has handed over to the free spin. */
  done: boolean
}

/** The rings at `ms` into the intro. */
export function introFrame(ms: number): IntroFrame {
  const p = Math.max(0, Math.min(1, ms / INTRO_MS))
  const e = easeOutCubic(p)
  return {
    q: p >= 1 ? QUAT_IDENTITY : quatSlerp(INTRO_START, QUAT_IDENTITY, e),
    ringFade: Math.min(1, p / 0.28),
    done: p >= 1,
  }
}

export interface IntroPlanet {
  /** Radians the planet still sits behind its place on the ring. */
  lead: number
  /** Drawn size, 0 to a touch over 1. */
  scale: number
  opacity: number
}

/** Planets start landing this long into the intro, ms. */
const INTRO_PLANET_START_MS = 160
/** Everything has landed by then, however many planets there are (owner: well under a second and a half). */
export const INTRO_MAX_MS = 1300

/** Delay between one planet and the next, ms: shorter when there are many. */
export function introStaggerMs(count: number): number {
  if (count <= 1) return 0
  return Math.min(INTRO_STAGGER_MS, (INTRO_MAX_MS - INTRO_PLANET_START_MS - INTRO_PLANET_MS) / (count - 1))
}

/** Planet `index` of `count` at `ms` into the intro. */
export function introPlanet(ms: number, index: number, count: number): IntroPlanet {
  const local = (ms - INTRO_PLANET_START_MS - index * introStaggerMs(count)) / INTRO_PLANET_MS
  const p = Math.max(0, Math.min(1, local))
  return {
    lead: -INTRO_PLANET_LEAD * (1 - easeOutQuart(p)),
    scale: p >= 1 ? 1 : Math.max(0, easeOutBack(p)),
    opacity: Math.min(1, p / 0.35),
  }
}

/** Last moment any part of the intro moves, for `count` planets. */
export function introTotalMs(count: number): number {
  return Math.max(INTRO_MS, INTRO_PLANET_START_MS + Math.max(0, count - 1) * introStaggerMs(count) + INTRO_PLANET_MS)
}
