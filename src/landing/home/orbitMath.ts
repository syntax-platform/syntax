// Where each planet sits in the hero's orbit around Sema. Pure numbers, so it can be tested.
//
// The owner's asks for planets (UI-FINAL, 2026-12-12 notes): never cut off, more room around Sema,
// a planet behind Sema comes forward when pointed at, and a drag keeps its momentum.

export interface OrbitFit {
  /** Half the orbit's width and height in CSS pixels. */
  rx: number
  ry: number
  /** Sema's size in CSS pixels. */
  sema: number
  /** The drawn planet size at the front of the orbit. */
  planet: number
}

export interface PlanetPose {
  x: number
  y: number
  scale: number
  opacity: number
  /** 0 is the far side of the orbit, 1 the near side. */
  depth: number
  /** Above Sema (near side, or pointed at) or behind it. */
  layer: 'front' | 'back' | 'lifted'
}

export const ORBIT_TILT = 0.34
export const MIN_SCALE = 0.6
export const LIFT_SCALE = 1.18
/** Turns a second when nobody is touching it: slow enough to read, never a spin. */
export const IDLE_SPEED = 0.2
/** The idle turn when the computer asks for less motion: still turning, so the page is not frozen. */
export const CALM_SPEED = 0.08
/** How much of a flick's speed is left after one 60th of a second: a throw coasts for about a second. */
export const FRICTION = 0.965
/** The fastest a flick can send the orbit, in radians a second, so a wild flick cannot blur it. */
export const MAX_FLICK = 9

/**
 * The biggest orbit that fits a stage of this size with every planet whole, including a lifted one,
 * and with room around Sema.
 */
export function fitOrbit(width: number, height: number): OrbitFit {
  const w = Math.max(0, width)
  const h = Math.max(0, height)
  // Phones get bigger planets for the size of the screen, so each is an easy thing to tap.
  const share = w < 520 ? 0.2 : 0.17
  const planet = Math.round(Math.min(96, Math.max(52, Math.min(w, h * 1.6) * share)))
  const half = (planet * LIFT_SCALE) / 2
  const pad = 8
  const rx = Math.max(0, w / 2 - half - pad)
  // The orbit is flattened by the tilt; its vertical reach also has to clear a lifted planet.
  const ry = Math.max(0, Math.min(rx * ORBIT_TILT * 2.4, h / 2 - half - pad))
  const sema = Math.round(Math.max(72, Math.min(rx * 0.78, ry * 2.2, h * 0.62, 240)))
  return { rx, ry, sema, planet }
}

/** The pose of the planet at this angle. Angle 90 degrees is nearest the viewer, below Sema. */
export function poseAt(angle: number, fit: OrbitFit, lifted = false): PlanetPose {
  const near = Math.sin(angle)
  const depth = (near + 1) / 2
  const scale = MIN_SCALE + (1 - MIN_SCALE) * depth
  return {
    x: Math.cos(angle) * fit.rx,
    y: near * fit.ry,
    scale: lifted ? Math.max(scale, 1) * LIFT_SCALE : scale,
    opacity: lifted ? 1 : 0.5 + 0.5 * depth,
    depth,
    layer: lifted ? 'lifted' : near >= 0 ? 'front' : 'back',
  }
}

export function planetAngle(index: number, count: number, turn: number): number {
  return turn + (index / Math.max(1, count)) * Math.PI * 2
}

/** One step of the turn: a drag's speed fades toward the idle speed, frame rate independent. */
export function stepSpin(turn: number, speed: number, dtMs: number, idleSpeed: number): { turn: number; speed: number } {
  const dt = Math.min(64, Math.max(0, dtMs))
  const keep = Math.pow(FRICTION, dt / (1000 / 60))
  const nextSpeed = idleSpeed + (speed - idleSpeed) * keep
  return { turn: turn + nextSpeed * (dt / 1000), speed: nextSpeed }
}

/**
 * How far the orbit turns when the pointer moves from one point to another, both measured from the
 * centre of the stage. The orbit is grabbed where you hold it: the angle the pointer makes around the
 * tilted ellipse is the angle a planet there would have, so whatever is under the pointer stays under
 * it, at the front of the orbit and at the back. Close to Sema that angle jumps about, so there the
 * turn follows the sideways move instead, in the direction the near side would go.
 */
export function dragTurn(from: { x: number; y: number }, to: { x: number; y: number }, fit: OrbitFit): number {
  if (fit.rx <= 0 || fit.ry <= 0) return 0
  const u0 = from.x / fit.rx
  const v0 = from.y / fit.ry
  const u1 = to.x / fit.rx
  const v1 = to.y / fit.ry
  const reach = Math.min(Math.hypot(u0, v0), Math.hypot(u1, v1))
  // 0 near Sema, 1 out on the orbit.
  const grip = Math.min(1, Math.max(0, (reach - 0.18) / 0.32))
  const around = grip > 0 ? between(Math.atan2(v0, u0), Math.atan2(v1, u1)) : 0
  // Sideways: on the near side a planet moves right when the turn goes down (x = cos(angle) * rx).
  const side = v1 < -0.05 ? 1 : -1
  const sideways = (side * (to.x - from.x)) / fit.rx
  return grip * around + (1 - grip) * sideways
}

/** The angle nearest the viewer, where a planet sits in front of Sema. */
export const FRONT_ANGLE = Math.PI / 2
/** Below this speed (radians a second) a flick stops coasting and settles a planet at the front. */
export const SETTLE_BELOW = 0.7
/** How long a settled planet stays at the front before the slow turn starts again. */
export const HOLD_MS = 2200
/** How firm the settle is: higher lands sooner. A critically damped spring never overshoots. */
export const SETTLE_STIFFNESS = 9

const TAU = Math.PI * 2
const wrap = (a: number) => ((a % TAU) + TAU) % TAU
/** The signed angle from a to b, between minus half a turn and half a turn. */
const between = (a: number, b: number) => {
  const d = wrap(b - a)
  return d > Math.PI ? d - TAU : d
}

/** Which planet is nearest the front at this turn. */
export function frontIndex(count: number, turn: number): number {
  let best = 0
  let bestGap = Infinity
  for (let i = 0; i < count; i += 1) {
    const gap = Math.abs(between(planetAngle(i, count, turn), FRONT_ANGLE))
    if (gap < bestGap) {
      bestGap = gap
      best = i
    }
  }
  return best
}

/** The turn that puts this planet at the front, by the shortest way from the current turn. */
export function turnToFront(index: number, count: number, turn: number): number {
  return turn + between(planetAngle(index, count, turn), FRONT_ANGLE)
}

/**
 * Where a coasting orbit should come to rest: the next planet at the front in the direction it is
 * already moving, so it never turns back on itself, or the nearest one when it has all but stopped.
 */
export function settleTarget(count: number, turn: number, speed: number): number {
  const step = TAU / Math.max(1, count)
  const nearest = turnToFront(frontIndex(count, turn), count, turn)
  if (Math.abs(speed) < 0.05) return nearest
  const ahead = (nearest - turn) * Math.sign(speed)
  return ahead >= 0 ? nearest : nearest + Math.sign(speed) * step
}

/** One step of a critically damped spring toward a target turn, frame rate independent. */
export function springStep(
  turn: number,
  speed: number,
  target: number,
  dtMs: number,
  stiffness = SETTLE_STIFFNESS,
): { turn: number; speed: number } {
  const dt = Math.min(64, Math.max(0, dtMs)) / 1000
  const w = stiffness
  const x0 = turn - target
  const e = Math.exp(-w * dt)
  const c = speed + w * x0
  const x = (x0 + c * dt) * e
  const v = (c - w * (x0 + c * dt)) * e
  return { turn: target + x, speed: v }
}

/** A drag's speed, smoothed over its last moves so one jittery sample cannot fling the orbit. */
export function smoothSpeed(previous: number, sample: number, dtMs: number, windowMs = 45): number {
  const a = 1 - Math.exp(-Math.max(0, dtMs) / windowMs)
  return previous + (sample - previous) * a
}
