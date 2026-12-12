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
export const IDLE_SPEED = 0.16
/** How much of a drag's speed is left after one 60th of a second. */
export const FRICTION = 0.95

/**
 * The biggest orbit that fits a stage of this size with every planet whole, including a lifted one,
 * and with room around Sema.
 */
export function fitOrbit(width: number, height: number): OrbitFit {
  const w = Math.max(0, width)
  const h = Math.max(0, height)
  const planet = Math.round(Math.min(96, Math.max(44, Math.min(w, h * 1.6) * 0.15)))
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
export function stepSpin(
  turn: number,
  speed: number,
  dtMs: number,
  idleSpeed: number,
): { turn: number; speed: number } {
  const dt = Math.min(64, Math.max(0, dtMs))
  const keep = Math.pow(FRICTION, dt / (1000 / 60))
  const nextSpeed = idleSpeed + (speed - idleSpeed) * keep
  return { turn: turn + nextSpeed * (dt / 1000), speed: nextSpeed }
}

/** A horizontal drag in pixels as a turn in radians: one orbit width is about half a turn. */
export function dragToTurn(dx: number, fit: OrbitFit): number {
  return fit.rx > 0 ? (dx / (fit.rx * 2)) * Math.PI : 0
}
