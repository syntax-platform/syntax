/**
 * A drag on one planet turns that planet's ring around Sema.
 * Screen axes: x to the right, y down, z toward the viewer. A pose is a
 * quaternion applied after that ring's own tilt. Identity leaves the ring
 * as designed. A flick keeps the speed of the swing, then friction brings
 * it to rest.
 */

export type Quat = readonly [number, number, number, number]
export type Vec3 = readonly [number, number, number]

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

/**
 * How a released drag keeps turning. The coast matches the swing, up to a
 * firm turn, then it winds down (SPIN_WIND_SEC). A gentle drag stays gentle.
 */
export const SPIN_COAST_GAIN = 1
/** Radians a second. A firm flick, about a turn every two and a half seconds. */
export const SPIN_COAST_MAX = 2.6
/** Seconds for the coast to fall to about a third. It is at rest a few seconds later. */
export const SPIN_WIND_SEC = 2.4

/**
 * A pointer move of (dx, dy) px, with `radius` the orbit's size.
 * Right follows to the right. Down follows down. This tips only; it does
 * not roll. The live gesture uses arcballDelta, which can turn on any axis.
 */
export function trackballDelta(dx: number, dy: number, radius: number): Quat {
  const r = radius > 1 ? radius : 1
  const ax = -dy / r
  const ay = dx / r
  const angle = Math.hypot(ax, ay)
  if (angle < 1e-6) return QUAT_ID
  const half = angle / 2
  const s = Math.sin(half) / angle
  return quatNormalize([ax * s, ay * s, 0, Math.cos(half)])
}

/**
 * The pointer, in stage px from Sema, dropped onto a sphere of `radius`.
 * Inside the silhouette it sits on the sphere (a drag there tips). On and
 * past the rim it sits on the silhouette (a drag there rolls, so the orbit
 * can turn, not only tip).
 */
function projectToBall(x: number, y: number, radius: number): Vec3 {
  const r = radius > 1 ? radius : 1
  const nx = x / r
  const ny = y / r
  const d2 = nx * nx + ny * ny
  if (d2 <= 1) return [nx, ny, Math.sqrt(1 - d2)]
  const d = Math.sqrt(d2)
  return [nx / d, ny / d, 0]
}

function unit(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

/**
 * Where the pointer is aiming on the sphere the planet rides.
 * The camera sits on +z. A hit uses the intersection nearer the planet, so
 * the planet stays under the finger. A pointer outside the silhouette aims
 * at the rim in that direction, so the swing can keep going around.
 */
export function spherePointUnderPointer(
  x: number,
  y: number,
  radius: number,
  cameraPx: number,
  near: Vec3,
): Vec3 {
  const R = radius > 1 ? radius : 1
  const cam = cameraPx > 1 ? cameraPx : 1
  const A = x * x + y * y + cam * cam
  const B = -2 * cam * cam
  const C = cam * cam - R * R
  const disc = B * B - 4 * A * C
  if (disc < 0 || A < 1e-8) {
    const h = Math.hypot(x, y) || 1
    return [(x / h) * R, (y / h) * R, 0]
  }
  const root = Math.sqrt(disc)
  const t0 = (-B - root) / (2 * A)
  const t1 = (-B + root) / (2 * A)
  const p0: Vec3 = [t0 * x, t0 * y, cam * (1 - t0)]
  const p1: Vec3 = [t1 * x, t1 * y, cam * (1 - t1)]
  const d0 = (p0[0] - near[0]) ** 2 + (p0[1] - near[1]) ** 2 + (p0[2] - near[2]) ** 2
  const d1 = (p1[0] - near[0]) ** 2 + (p1[1] - near[1]) ** 2 + (p1[2] - near[2]) ** 2
  return d0 <= d1 ? p0 : p1
}

/** The turn that carries `planet` onto the pointer, around Sema. */
export function grabDelta(planet: Vec3, x: number, y: number, cameraPx: number): Quat {
  const radius = Math.hypot(planet[0], planet[1], planet[2])
  const target = spherePointUnderPointer(x, y, radius, cameraPx, planet)
  return quatFromTo(unit(planet), unit(target))
}

/** Angular velocity of a turn `q` applied over `dt` seconds. */
export function omegaFromQuat(q: Quat, dt: number): Vec3 {
  if (dt <= 1e-4) return [0, 0, 0]
  const w = Math.max(-1, Math.min(1, q[3]))
  const angle = 2 * Math.acos(w)
  const s = Math.sqrt(Math.max(0, 1 - w * w))
  if (angle < 1e-4 || s < 1e-6) return [0, 0, 0]
  const speed = (angle / dt) * SPIN_COAST_GAIN
  return [(q[0] / s) * speed, (q[1] / s) * speed, (q[2] / s) * speed]
}

/**
 * The swing to keep when the grab lets go: the recent turns, matching the
 * finger, and no faster than SPIN_COAST_MAX. A finger that has already
 * stopped leaves nothing.
 */
export function coastOmega(samples: readonly { t: number; w: Vec3 }[], now: number): Vec3 {
  if (samples.length === 0) return [0, 0, 0]
  const last = samples[samples.length - 1]!
  if (now - last.t > COAST_WINDOW_MS) return [0, 0, 0]
  let ox = 0
  let oy = 0
  let oz = 0
  let n = 0
  for (let i = samples.length - 1; i >= 0; i -= 1) {
    const sample = samples[i]!
    if (last.t - sample.t > COAST_WINDOW_MS) break
    ox += sample.w[0]
    oy += sample.w[1]
    oz += sample.w[2]
    n += 1
  }
  if (n === 0) return [0, 0, 0]
  ox /= n
  oy /= n
  oz /= n
  const mag = Math.hypot(ox, oy, oz)
  if (mag > SPIN_COAST_MAX) {
    const k = SPIN_COAST_MAX / mag
    ox *= k
    oy *= k
    oz *= k
  }
  return mag < 1e-3 ? [0, 0, 0] : [ox, oy, oz]
}

/** Shortest rotation taking the sphere point `a` onto `b`. */
function quatFromTo(a: Vec3, b: Vec3): Quat {
  const cx = a[1] * b[2] - a[2] * b[1]
  const cy = a[2] * b[0] - a[0] * b[2]
  const cz = a[0] * b[1] - a[1] * b[0]
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  if (dot < -0.999999) {
    const ax = Math.abs(a[0]) < 0.9 ? 1 : 0
    const ay = ax === 0 ? 1 : 0
    const ox = ay * a[2] - 0 * a[1]
    const oy = 0 * a[0] - ax * a[2]
    const oz = ax * a[1] - ay * a[0]
    return quatNormalize([ox, oy, oz, 0])
  }
  return quatNormalize([cx, cy, cz, 1 + dot])
}

/**
 * The orbit turn for a pointer stroke from (x0, y0) to (x1, y1), both in
 * stage px from Sema. The axis is whatever the stroke did: across the
 * middle it tips, along the rim it rolls, and a diagonal does both.
 */
export function arcballDelta(x0: number, y0: number, x1: number, y1: number, radius: number): Quat {
  return quatFromTo(projectToBall(x0, y0, radius), projectToBall(x1, y1, radius))
}

export function poseBasis<T extends { u: Vec3; v: Vec3 }>(basis: T, pose: Quat): T {
  if (pose[0] === 0 && pose[1] === 0 && pose[2] === 0) return basis
  return { ...basis, u: rotateVec(basis.u, pose), v: rotateVec(basis.v, pose) }
}

export function decayOmega(omega: Vec3, dt: number, friction = 1.1): Vec3 {
  const k = Math.exp(-dt / friction)
  const next: Vec3 = [omega[0] * k, omega[1] * k, omega[2] * k]
  return Math.hypot(next[0], next[1], next[2]) < 1e-3 ? [0, 0, 0] : next
}

/** Step the pose by an angular velocity in the same axes as trackballDelta. */
export function integratePose(pose: Quat, omega: Vec3, dt: number): Quat {
  const speed = Math.hypot(omega[0], omega[1], omega[2])
  const angle = speed * dt
  if (angle < 1e-8) return pose
  const half = angle / 2
  const s = Math.sin(half) / speed
  const dq: Quat = [omega[0] * s, omega[1] * s, omega[2] * s, Math.cos(half)]
  return quatNormalize(quatMul(dq, pose))
}

const TUMBLE_CAP = 4

/** Radians a second left by a flick, from the last 90 ms of pointer positions. */
export function releaseTrackball(
  samples: readonly { t: number; x: number; y: number }[],
  now: number,
  radius: number,
): Vec3 {
  if (samples.length < 2) return [0, 0, 0]
  const last = samples[samples.length - 1]!
  if (now - last.t > 90) return [0, 0, 0]
  let first = last
  for (let i = samples.length - 2; i >= 0; i -= 1) {
    const sample = samples[i]!
    if (last.t - sample.t > 90) break
    first = sample
  }
  const dt = (last.t - first.t) / 1000
  if (dt <= 0.008) return [0, 0, 0]
  const r = radius > 1 ? radius : 1
  let ax = -((last.y - first.y) / dt) / r
  let ay = (last.x - first.x) / dt / r
  const mag = Math.hypot(ax, ay)
  if (mag > TUMBLE_CAP) {
    ax = (ax / mag) * TUMBLE_CAP
    ay = (ay / mag) * TUMBLE_CAP
  }
  return [ax, ay, 0]
}

const COAST_WINDOW_MS = 140

/**
 * Angular velocity left when the pointer lets go, in the same axes as
 * arcballDelta. Taken from the last 140 ms of the stroke, then slowed and
 * capped so the orbit coasts gently and can wind down. A finger that has
 * already stopped leaves nothing.
 */
export function releaseArcball(
  samples: readonly { t: number; x: number; y: number }[],
  now: number,
  radius: number,
): Vec3 {
  if (samples.length < 2) return [0, 0, 0]
  const last = samples[samples.length - 1]!
  if (now - last.t > COAST_WINDOW_MS) return [0, 0, 0]
  let first = last
  for (let i = samples.length - 2; i >= 0; i -= 1) {
    const sample = samples[i]!
    if (last.t - sample.t > COAST_WINDOW_MS) break
    first = sample
  }
  const dt = (last.t - first.t) / 1000
  if (dt <= 0.016) return [0, 0, 0]
  const q = arcballDelta(first.x, first.y, last.x, last.y, radius)
  const w = Math.max(-1, Math.min(1, q[3]))
  const angle = 2 * Math.acos(w)
  const s = Math.sqrt(Math.max(0, 1 - w * w))
  if (angle < 1e-4 || s < 1e-6) return [0, 0, 0]
  let ox = (q[0] / s) * (angle / dt) * SPIN_COAST_GAIN
  let oy = (q[1] / s) * (angle / dt) * SPIN_COAST_GAIN
  let oz = (q[2] / s) * (angle / dt) * SPIN_COAST_GAIN
  const mag = Math.hypot(ox, oy, oz)
  if (mag > SPIN_COAST_MAX) {
    const k = SPIN_COAST_MAX / mag
    ox *= k
    oy *= k
    oz *= k
  }
  return [ox, oy, oz]
}

/** How far a pose has turned, in radians. Identity is 0. */
export function poseAngle(pose: Quat): number {
  const w = Math.max(-1, Math.min(1, pose[3]))
  return 2 * Math.acos(w)
}

/**
 * Keep an extra turn small, so a ring stays in the orbit instead of
 * tipping off the screen. `maxAngle` is radians.
 */
export function capPose(pose: Quat, maxAngle = 0.2): Quat {
  const angle = poseAngle(pose)
  if (angle <= maxAngle || angle < 1e-4) return pose
  const scale = Math.sin(maxAngle / 2) / Math.sin(angle / 2)
  const sign = pose[3] < 0 ? -1 : 1
  return quatNormalize([pose[0] * scale, pose[1] * scale, pose[2] * scale, Math.cos(maxAngle / 2) * sign])
}

/** Ease a pose back toward the ring's own tilt. */
export function easePoseHome(pose: Quat, dt: number, sec = 2.2): Quat {
  if (dt <= 0) return pose
  const k = 1 - Math.exp(-dt / sec)
  return quatNormalize([
    pose[0] * (1 - k),
    pose[1] * (1 - k),
    pose[2] * (1 - k),
    pose[3] * (1 - k) + k,
  ])
}

export type PreparedKind = 'glide' | 'orbit' | 'globe'

export interface PreparedSpin {
  kind: PreparedKind
  /** Radians a second along the ring. The planet stays on the ring. */
  theta: number
  /** A small turn around Sema. Capped so the ring cannot leave the orbit. */
  omega: Vec3
  /** Seconds for the spin to fall to about a third. */
  wind: number
}

/**
 * A flick becomes one of three prepared spins. The planet always travels
 * on its ring. A slow flick glides. A middle one orbits. A fast one turns
 * like a globe. None of them is a free tumble.
 */
export function preparedSpin(speed: number): PreparedSpin {
  const sign = speed < 0 ? -1 : 1
  const mag = Math.abs(speed)
  if (mag < 0.15) return { kind: 'glide', theta: 0, omega: [0, 0, 0], wind: 2.2 }
  // A hand is quicker than the orbit should look. The three recipes stay
  // in a range that reads as a spin and still winds down, and a faster
  // hand gets a faster recipe.
  if (mag < 0.9) {
    return { kind: 'glide', theta: sign * mag * 0.8, omega: [0, 0, sign * 0.035], wind: 2.6 }
  }
  if (mag < 2.8) {
    return {
      kind: 'orbit',
      theta: sign * Math.min(0.75 + (mag - 0.9) * 0.35, 1.45),
      omega: [sign * 0.045, 0, sign * 0.06],
      wind: 3.2,
    }
  }
  return {
    kind: 'globe',
    theta: sign * Math.min(1.55 + (mag - 2.8) * 0.12, 2.15),
    omega: [sign * 0.11, sign * 0.13, sign * 0.09],
    wind: 4.2,
  }
}

/**
 * The speed to keep when a grab lets go. A finger that has run off the
 * screen and stopped still keeps the flick that got it there.
 */
export function strokeSpeed(samples: readonly { t: number; v: number }[], now: number): number {
  if (samples.length === 0) return 0
  const last = samples[samples.length - 1]!
  if (now - last.t > 320) return 0
  let peak = 0
  let recentSum = 0
  let recentN = 0
  for (let i = samples.length - 1; i >= 0; i -= 1) {
    const sample = samples[i]!
    if (last.t - sample.t > 320) break
    if (Math.abs(sample.v) > Math.abs(peak)) peak = sample.v
    if (last.t - sample.t <= 140) {
      recentSum += sample.v
      recentN += 1
    }
  }
  const recent = recentN > 0 ? recentSum / recentN : 0
  return Math.abs(recent) > 0.2 ? recent : peak
}
