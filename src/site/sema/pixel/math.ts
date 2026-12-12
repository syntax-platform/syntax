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
  /** The target of the last step: the face quantizer puts its cells on it (faceState.ts). */
  goal: number
  k: number
  d: number
  constructor(x: number, k = 170, d = 18) { this.x = x; this.goal = x; this.k = k; this.d = d }
  step(target: number, dt: number) {
    this.goal = target
    // Two half steps stay stable at the engine's largest frame gap.
    for (let i = 0; i < 2; i++) {
      this.v += ((target - this.x) * this.k - this.v * this.d) * dt / 2
      this.x += this.v * dt / 2
    }
    return this.x
  }
}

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
