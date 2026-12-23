/**
 * The place the page happens in. The build draws it from this (land.ts, World.astro) and the page plays in it (play.ts).
 * Lengths are art pixels: x from the middle of the picture, heights up from its foot. Times are seconds.
 */
export type Shape = 'wide' | 'narrow'

export interface Scene {
  /** The picture's size. */
  w: number
  h: number
  /** Where the hill the letters stand on is flat, and how high. */
  crest: number
  /** Where the slingshot stands, on the ground in front. */
  seat: number
  /** How large the letters are, against their drawing (letters.ts). */
  letters: number
  /** Where R, E, A and D come down, clear of the slingshot. */
  falls: readonly number[]
}

export const SCENES: Record<Shape, Scene> = {
  wide: { w: 760, h: 340, crest: 66, seat: -146, letters: 1.45, falls: [-92, -36, 26, 94] },
  narrow: { w: 240, h: 340, crest: 70, seat: -36, letters: 0.78, falls: [-8, 14, 34, 52] },
}

/** The middle of a star in the slingshot, above the ground it stands on. */
export const HOLD = 15

/** The ground in front, where everything that falls comes to lie. */
export const frontUp = (scene: Scene, x: number) => 14 + 10 * Math.exp(-(((x - scene.seat) / (scene.w / 9)) ** 2)) + Math.sin(x * 0.05) * 1.6

export const hillUp = (scene: Scene, x: number) => {
  const flat = scene.w * 0.186
  const past = Math.max(0, Math.abs(x) - flat)
  return scene.crest - (past / 11) ** 2 + (past ? Math.sin(past * 0.09) * 2 : 0)
}

export interface Point {
  x: number
  up: number
}

/** How hard the world pulls, and the fastest a star leaves the slingshot. */
export const PULL = 430
export const FASTEST = 430

/** A throw: which way in radians, up being positive, and how fast. */
export interface Throw {
  angle: number
  speed: number
}

export const start = (scene: Scene): Point => ({ x: scene.seat, up: frontUp(scene, scene.seat) + HOLD })

/** Where a star would be with nothing pulling it down. */
export const aimed = (from: Point, { angle, speed }: Throw, t: number): Point => ({ x: from.x + Math.cos(angle) * speed * t, up: from.up + Math.sin(angle) * speed * t })

/** Where it is. The gap between the two is what a miss teaches. */
export const at = (from: Point, thrown: Throw, t: number): Point => {
  const p = aimed(from, thrown, t)
  return { x: p.x, up: p.up - (PULL * t * t) / 2 }
}

/** The flatter of the two ways to hit `to` at this speed. */
export function aimAt(from: Point, to: Point, speed: number): Throw {
  const [dx, dy] = [to.x - from.x, to.up - from.up]
  const under = speed ** 4 - PULL * (PULL * dx * dx + 2 * dy * speed ** 2)
  return { angle: Math.atan2(speed ** 2 - Math.sqrt(Math.max(0, under)), PULL * dx), speed }
}
