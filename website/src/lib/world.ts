/**
 * The place the star is thrown in: where the ground is, how a throw flies and what a landing teaches. The build draws the
 * pictures from it (land.ts) and the page throws in it (throwing.ts), so what you see is what is hit.
 *
 * Lengths are art pixels. x is from the middle of the picture; heights are up from its foot.
 */
export type Shape = 'wide' | 'narrow'
export type WorldId = 'earth' | 'moon' | 'mars'

export interface Land {
  /** The picture's size. */
  w: number
  h: number
  /** Where the slingshot stands, and the flag. */
  seat: number
  flag: number
  /** How fast the near hill falls away from the slingshot; bigger is flatter. */
  knoll: number
  /** The slope up to the flag starts and ends here. */
  slope: [number, number]
}

export const LANDS: Record<Shape, Land> = {
  wide: { w: 720, h: 320, seat: -93, flag: 118, knoll: 22, slope: [-50, 92] },
  narrow: { w: 240, h: 320, seat: -23, flag: 30, knoll: 9, slope: [-16, 24] },
}

export const SEAT_UP = 50
/** The middle of a star in the slingshot, above the hill it stands on. */
export const HOLD = 15
/** From the middle of a star to the ground it lies on. */
export const REST = 5
/** The front of the picture is this high at its lowest, all along, so the next part of the page can go on from it. */
const FOOT = 9

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

export const knollUp = (land: Land, x: number) =>
  Math.max(SEAT_UP - ((x - land.seat) / land.knoll) ** 2, FOOT + Math.sin(x * 0.045) * 3 + Math.sin(x * 0.11 + 2) * 1.2)

export const hillUp = (land: Land, x: number) => 18 + 58 * smooth(land.slope[0], land.slope[1], x) + Math.sin(x * 0.06 + 1) * 3.2

export const groundUp = (land: Land, x: number) => Math.max(knollUp(land, x), hillUp(land, x))

/** What things weigh there, against the Earth. */
export const GRAVITY: Record<WorldId, number> = { earth: 1, moon: 1 / 6, mars: 0.38 }

/** A throw: which way in radians, up being positive, and how hard, 0 to 1. */
export interface Throw {
  angle: number
  power: number
}

export interface Point {
  x: number
  up: number
}

const span = (land: Land) => land.flag - land.seat
/** Seconds a good throw takes to reach the flag on the Earth. */
const airtime = (land: Land) => (span(land) > 100 ? 1.45 : 1.1)
const pull = (land: Land, world: WorldId) => ((2 * span(land)) / airtime(land) ** 2) * GRAVITY[world]
/** The hardest throw goes half as far again as the flag on the Earth. */
const hardest = (land: Land) => Math.sqrt((span(land) > 100 ? 1.6 : 1.35) * span(land) * pull(land, 'earth'))

export const start = (land: Land): Point => ({ x: land.seat, up: SEAT_UP + HOLD })

/** Where the star would be with nothing pulling it down. The gap to `at` is the whole lesson. */
export function aimed(land: Land, { angle, power }: Throw, t: number): Point {
  const speed = hardest(land) * power
  const from = start(land)
  return { x: from.x + Math.cos(angle) * speed * t, up: from.up + Math.sin(angle) * speed * t }
}

export function at(land: Land, world: WorldId, thrown: Throw, t: number): Point {
  const p = aimed(land, thrown, t)
  return { x: p.x, up: p.up - 0.5 * pull(land, world) * t * t }
}

export interface Landing extends Point {
  t: number
  /** It never came down in the picture. */
  gone?: 'side' | 'sky'
}

/** Nobody waits longer than this to see where it went. */
const LONGEST = 7

/** `edge` is how far from the middle the screen still shows. */
export function landing(land: Land, world: WorldId, thrown: Throw, edge = land.w / 2): Landing {
  for (let t = 0.04; t < LONGEST; t += 1 / 240) {
    const p = at(land, world, thrown, t)
    if (Math.abs(p.x) > edge + 8) return { ...p, t, gone: 'side' }
    if (p.up - REST <= groundUp(land, p.x)) return { x: p.x, up: groundUp(land, p.x) + REST, t }
  }
  return { ...at(land, world, thrown, LONGEST), t: LONGEST, gone: 'sky' }
}

/** Straight at the flag, as hard as it goes: what most hands do first, and what a tap on the star does. */
export function straight(land: Land): Throw {
  const from = start(land)
  return { angle: Math.atan2(groundUp(land, land.flag) + 8 - from.up, span(land)), power: 1 }
}

export interface Verdict {
  hit: boolean
  title: string
  why: string
}

const degrees = (radians: number) => (radians * 180) / Math.PI

/** What a throw teaches. Every answer is read from the throw itself, never from a list of excuses. */
export function judge(land: Land, world: WorldId, thrown: Throw, end: Landing, first: boolean): Verdict {
  const near = span(land) > 100 ? 9 : 5
  if (!end.gone && Math.abs(end.x - land.flag) <= near)
    return {
      hit: true,
      title: first ? 'First Try!' : 'Right!',
      why: 'You aimed above the flag, by as much as the star fell on its way there.',
    }
  const angle = degrees(thrown.angle)
  const direct = degrees(straight(land).angle)
  if (Math.abs(angle) >= 90) return { hit: false, title: 'Wrong Way.', why: 'The star flies away from your pull. Pull left, and it goes right.' }
  if (end.gone === 'sky' || (end.gone && angle > 68)) return { hit: false, title: 'Too High.', why: 'Nearly all of that throw went up. Aim lower, and it goes across.' }
  if (end.x > land.flag) return { hit: false, title: 'Too Far.', why: angle > direct + 6 ? 'You aimed above the flag, and that is right. Pull back less.' : 'Pull back less, and aim a little higher.' }
  if (angle < direct + 9) return { hit: false, title: 'Too Short.', why: 'You aimed at the flag, but the star falls the whole way there. Aim above it.' }
  // Would the same aim have got there with more behind it?
  const full = landing(land, world, { angle: thrown.angle, power: 1 })
  if (full.gone !== 'sky' && full.x > land.flag - near) return { hit: false, title: 'Too Soft.', why: 'You aimed above the flag, and that is right. Now pull back further.' }
  return angle > 45
    ? { hit: false, title: 'Too Steep.', why: 'Most of that throw went up. Aim lower, and it goes further across.' }
    : { hit: false, title: 'Too Low.', why: 'It fell faster than it got there. Aim higher still.' }
}
