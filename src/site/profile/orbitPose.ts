/**
 * A drag can turn the whole Profile orbit, not only slide one ring.
 * Screen axes: x to the right, y down, z toward the viewer. A pose is a
 * quaternion applied after each ring's own tilt. Identity leaves the orbit
 * as designed. A flick keeps turning, then friction brings it to rest.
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
 * A pointer move of (dx, dy) px, with `radius` the orbit's size.
 * Right follows to the right. Down follows down.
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
