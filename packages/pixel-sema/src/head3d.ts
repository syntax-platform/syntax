import type { RenderedEye } from '@syntax/sema'
import { bbox, flattenPath, parseMatrix } from './svg-path.ts'

/**
 * Geometry read back from a bloub frame. Bloub does not expose these numbers
 * directly, so they are computed here from what it does expose, without
 * touching the engine.
 */

const deg = (d: number) => (d * Math.PI) / 180
type Vec3 = [number, number, number]

function spin(u: Vec3, v: Vec3, angle: number): [Vec3, Vec3] {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return [
    [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s],
    [v[0] * c - u[0] * s, v[1] * c - u[1] * s, v[2] * c - u[2] * s],
  ]
}

/**
 * The head's facing direction for a bloub gaze, using bloub's own rotation
 * order (yaw, then pitch, then roll). x is right and y is down on screen;
 * z points at the viewer.
 */
export function frontNormal(yaw: number, pitch: number, roll: number): Vec3 {
  let f: Vec3 = [0, 0, 1]
  let right: Vec3 = [1, 0, 0]
  let down: Vec3 = [0, 1, 0]
  ;[f, right] = spin(f, right, deg(yaw))
  ;[down, f] = spin(down, f, deg(pitch))
  ;[right, down] = spin(right, down, deg(roll))
  return f
}

export interface EyeReading {
  /** Eye center in engine pixels, relative to the head origin. */
  x: number
  y: number
  /** Capsule size before any squash, in engine pixels. */
  w: number
  h: number
  /** Vertical openness: 1 open, about 0.06 shut. Includes the blink and the expression. */
  open: number
  /** Horizontal foreshortening from the head turn, 0..1. */
  across: number
  /** Lean of the eye's long axis, radians, positive leans the top to the right. */
  tilt: number
  /** Screen direction of the eye's "down" axis (unit length). */
  downX: number
  downY: number
  alpha: number
}

/**
 * Reads one rendered eye. Bloub writes `matrix(a, b, c, d, e, f)` where the
 * 2x2 part is the eye's tangent frame on the head sphere with the blink
 * folded into the y outputs (b and d). The tangent frame comes from a
 * rotation, so its rows are unit vectors and its determinant is the eye's
 * depth; that is enough to separate the blink from the turn.
 */
export function readEye(eye: RenderedEye): EyeReading | null {
  const m = parseMatrix(eye.matrix)
  if (!m) return null
  const [a, b, c, d, e, f] = m
  const outline = flattenPath(eye.d)[0]
  if (!outline) return null
  const box = bbox(outline.pts)
  const w = box.maxX - box.minX
  const h = box.maxY - box.minY
  const P = a * a + c * c // 1 - ex^2
  const S = b * b + d * d // k^2 (1 - ey^2)
  const D = a * d - b * c // k * ez
  const ex2 = 1 - P
  let k = ex2 > 0.02 ? Math.sqrt(Math.max(0, (S - D * D) / ex2)) : Math.sqrt(S)
  if (!Number.isFinite(k)) k = 1
  k = Math.max(0.06, Math.min(1, k))
  const ay = b / k
  const dy = d / k
  const across = Math.min(1, Math.hypot(a, ay))
  const tilt = Math.atan2(c, dy)
  const dl = Math.hypot(c, dy) || 1
  return { x: e, y: f, w, h, open: k, across, tilt, downX: c / dl, downY: dy / dl, alpha: eye.alpha }
}

/**
 * Pixel Sema's head profile for bloub: a soft rounded square, a little wider
 * than tall, like the original pixel banner face. 64 radii, as bloub expects.
 */
export function headRadii(n = 2.7, sx = 1.08, sy = 0.94, samples = 64): number[] {
  const out: number[] = []
  for (let i = 0; i < samples; i++) {
    const t = (i / samples) * Math.PI * 2
    const cx = Math.abs(Math.cos(t)) / sx
    const cy = Math.abs(Math.sin(t)) / sy
    out.push(1 / Math.pow(Math.pow(cx, n) + Math.pow(cy, n), 1 / n))
  }
  return out
}
