// How the rover drives through what the program does. Its way comes from path.ts; here it gets its pace, and its body,
// its mast and its nose hang on springs that the pace pulls at. All of it is worked out before it drives, so any moment
// can be shown.
import type { RoverRun } from '@syntax-platform/course'
import { AXLE, direct, legsOf, SIZE, TRACK, type Drive } from './path'

/** Roads a second at full speed and in a corner, and how fast it gathers speed and brakes. Its way back is quicker. */
interface Pace { fast: number; slow: number; gathers: number; brakes: number }
const ON: Pace = { fast: 2.3, slow: 0.95, gathers: 7.5, brakes: 8.5 }
const HOME: Pace = { fast: 4, slow: 1.5, gathers: 13, brakes: 13 }
/** Milliseconds. */
const START = 160
const TURN = 620
/** A question that is asked while it stands. */
const ASK = 260
/** Over the edge or against a barrier it catches itself, rolls back, and shakes its head. */
const CATCH = 190
const RETREAT = 400
const SHAKE = 620
const REST = 160
/** This short of its end, in roads, a drive is seen to be over: the rest of it is a creep of a few pixels. */
const NEAR = 0.032
/** At its last goal it is told at once whether all is right. It swings on for a while: `at` knows that too. */
const TOLD = 130
const SETTLES = 780
/** A puff of dust is gone by then, and a print in the road has settled. */
export const PUFF = 400
export const FRESH = 900
/** One picture of the ride every so many milliseconds. */
export const TICK = 1000 / 120
const SECOND = 1000 / TICK

export interface Pose {
  x: number
  y: number
  /** Which way it faces: 0 is north, and a quarter turn to the right is one. */
  turn: number
  /** How far its body leans back and to its right, and how far its nose hangs over an edge, in radians. */
  lean: number
  roll: number
  tip: number
  /** How far the body is pressed down on its wheels, in its own size. */
  low: number
  /** How far the mast swings, forwards and to the right. */
  whip: number
  sway: number
  /** How the front and the back wheels are turned to the right, and how far all of them stand along the circle of a turn on the spot. */
  front: number
  rear: number
  wheels: number
  /** How far the left and the right wheels have rolled, in roads. */
  left: number
  right: number
  /** Which way its head looks. It looks there first. */
  looks: number
  line: number
  /** How many steps of the run have begun. What they asked is known, and what comes later is not. */
  begun: number
}
/** One bar of a tyre print: where it lies, which way the wheel went, and when it was left there. */
export interface Print { x: number; y: number; way: number; side: number; ms: number }
/** Dust from a wheel: where and when it is thrown up, which way it drifts, and how much of it. */
export interface Puff { x: number; y: number; dx: number; dy: number; ms: number; size: number }
export interface Way { long: number; at(ms: number): Pose }
export interface Ride extends Way {
  poses: Pose[]
  prints: Print[]
  puffs: Puff[]
  /** When it is known whether it came to every goal. */
  tells: { ms: number; home: boolean }
  /** The way back to where it started, without what it did in vain. */
  back: Way
  /** When it comes to a place, or never. */
  reaches(x: number, y: number): number
}
/** Where it is at one tick, before anything on it swings. */
interface Frame { x: number; y: number; turn: number; front: number; rear: number; step: number; wheels: number; over: number; shakes: number; kick: number }

export const stillAt = (x: number, y: number, turn: number): Pose =>
  ({ x, y, turn, looks: turn, lean: 0, roll: 0, tip: 0, low: 0, whip: 0, sway: 0, front: 0, rear: 0, wheels: 0, left: 0, right: 0, line: 0, begun: 0 })

/** The same, turned on the spot by so many quarters to the right, with its wheels rolling as that takes. */
export const turnedBy = (pose: Pose, by: number): Pose => {
  const rolls = by * (Math.PI / 2) * TRACK * SIZE
  return { ...pose, turn: pose.turn + by, looks: pose.looks + by, left: pose.left + rolls, right: pose.right - rolls }
}

const held = (at: number) => Math.min(1, Math.max(0, at))
/** From rest to rest with no jolt. */
const smooth = (t: number) => { const at = held(t); return at ** 3 * (10 - 15 * at + 6 * at ** 2) }
/** Up and down again once. */
const hump = (t: number) => Math.sin(Math.PI * held(t)) ** 2
/** A turn on the spot: it winds up a little, goes round, and settles from a little too far. */
const spun = (t: number) => smooth((t - 0.16) / 0.66) - 0.055 * hump(t / 0.34) + 0.04 * hump((t - 0.68) / 0.32)
/** The mean of so many neighbours, which takes the jolt out of what starts and stops at once. */
const soften = (all: readonly number[], count: number) => {
  let sum = 0
  return Array.from({ length: all.length + count - 1 }, (_, i) => { sum += (all[i] ?? 0) - (all[i - count] ?? 0); return sum / count })
}
/** How far it is at each tick of one drive: as fast as the next corner and the end let it. */
function paced({ long, curves }: Pick<Drive, 'long' | 'curves'>, { fast, slow, gathers, brakes } = ON): number[] {
  const speeds: number[] = []
  let [gone, speed] = [0, 0]
  while (long - gone > 1e-4 && speeds.length < 60000) {
    let most = Math.min(fast ** 2, 2 * brakes * (long - gone))
    for (const { from, to } of curves) if (gone < to) most = Math.min(most, slow ** 2 + 2 * brakes * Math.max(0, from - gone))
    speed = Math.min(speed + gathers / SECOND, Math.sqrt(most))
    gone += speed / SECOND
    speeds.push(speed)
  }
  const eased = soften(soften(speeds, 13), 9)
  const by = long / eased.reduce((sum, one) => sum + one, 0)
  let at = 0
  return eased.map(one => (at += one * by))
}

export function rideOf(run: RoverRun, start: { x: number; y: number; faces: number }): Ride {
  const { steps } = run
  const first: Frame = { x: start.x, y: start.y, turn: start.faces, front: 0, rear: 0, step: -1, wheels: 0, over: 0, shakes: 0, kick: 0 }
  const frames: Frame[] = []
  const last = () => frames.at(-1) ?? first
  const stay = (ms: number, more: (part: number) => Partial<Frame> = () => ({})) => {
    const from = last()
    const count = Math.round(ms / TICK)
    for (let i = 1; i <= count; i++) frames.push({ ...from, kick: 0, ...more(i / count) })
  }
  const prints: Print[] = []
  const throws: { at: number; sides: number[]; way: 'back' | 'out' | 'on' }[] = []
  const comes: { x: number; y: number; ms: number }[] = []
  let failed: number | null = null

  stay(START)
  for (const leg of legsOf(steps, run.end, start)) {
    if (leg.does === 'ask') { stay(ASK, () => ({ step: leg.step })); continue }
    if (leg.does === 'spin') {
      stay(TURN, part => ({ step: leg.step, turn: leg.faces + leg.by * spun(part), wheels: Math.min(smooth(part / 0.16), smooth((1 - part) / 0.16)) }))
      continue
    }
    const from = frames.length
    const { stops } = leg
    const under = (gone: number) => leg.lit.reduce((is, one) => (gone >= one.at ? one.step : is), leg.lit[0]!.step)
    const put = (gone: number, step: number) => frames.push({ ...leg.at(gone), step, wheels: 0, over: stops?.by === 'none' ? smooth((gone - stops.edge) / 0.036) : 0, shakes: 0, kick: 0 })
    const way = paced(leg)
    way.forEach(gone => put(gone, under(gone)))
    const when = (gone: number) => from + Math.max(0, way.findIndex(one => one >= gone - 1e-9))
    // From where it stands into a road that is closed or missing it gets nowhere, and what it left would be a few stray bars.
    if (!stops || leg.places.length) prints.push(...printsOf(leg, way, from))
    throws.push({ at: from + 5, sides: [-1, 1], way: 'back' }, { at: from + 14, sides: [1, -1], way: 'back' })
    for (const { from: into, to, by } of leg.curves) for (const part of [0.3, 0.55, 0.8]) throws.push({ at: when(into + (to - into) * part), sides: [-by], way: 'out' })
    for (const short of [0.13, 0.05]) throws.push({ at: when(leg.long - short), sides: [-1, 1], way: 'on' })
    // The last bit of the way is not seen, and what it sets off must not wait for it.
    for (const { at, x, y } of leg.places) comes.push({ x, y, ms: when(Math.min(at, leg.long - NEAR)) * TICK })
    if (!stops) continue
    failed = when(leg.long - NEAR) * TICK
    const step = last().step
    stay(CATCH)
    const count = Math.round(RETREAT / TICK)
    for (let i = 1; i <= count; i++) put(leg.long + (stops.back - leg.long) * smooth(i / count), step)
  }
  const home = run.end === 'home'
  const reaches = (x: number, y: number) => comes.find(one => one.x === x && one.y === y)?.ms ?? Infinity
  const tells = { home, ms: home ? comes.at(-1)!.ms : failed ?? frames.length * TICK }
  if (home) {
    // It comes down on its springs as it stops on the ring.
    frames[Math.round(tells.ms / TICK)]!.kick = 1
    stay(tells.ms + SETTLES - frames.length * TICK)
  } else {
    // Left, right, and back to the middle.
    stay(SHAKE, part => ({ shakes: -0.58 * Math.sin(2 * Math.PI * part) * Math.sin(Math.PI * part) }))
    stay(REST)
  }

  // Both wheels leave theirs at the same time.
  prints.sort((a, b) => a.ms - b.ms)
  const poses = sprung(frames, first)
  for (const [i, pose] of poses.entries()) { const step = frames[i]!.step; pose.line = steps[Math.max(0, step)]?.line ?? 0; pose.begun = step + 1 }
  return {
    ...shownBy(poses), ...(home && { long: tells.ms + TOLD }), poses, tells, reaches, prints,
    puffs: throws.flatMap(({ at, sides, way }) => sides.flatMap((side): Puff[] => {
      const pose = poses[Math.min(at, poses.length - 1)]!
      const { x, y } = wheelAt(pose, side)
      const [ax, ay] = [Math.sin(pose.turn * (Math.PI / 2)), Math.cos(pose.turn * (Math.PI / 2))]
      const [on, out] = way === 'back' ? [-0.1, 0.02] : way === 'on' ? [0.07, 0.05] : [-0.03, 0.09]
      // Three small ones, each its own way, or it would be a ball.
      return [[0, 1, 0], [0.045, 0.7, 25], [-0.05, 0.55, 45]].map(([aside, size, late]) => {
        const [far, off] = [on * size! + aside! * 0.6, out + aside!]
        return { x, y, dx: ax * far + ay * side * off, dy: ay * far - ax * side * off, ms: at * TICK + late!, size: size! }
      })
    })),
    back: shownBy(sprung(backwards(run, start, last()), last())),
  }
}

/** Where its left (-1) or right (1) back wheel stands. */
function wheelAt({ x, y, turn }: Pick<Pose, 'x' | 'y' | 'turn'>, side: number) {
  const [sin, cos] = [Math.sin(turn * (Math.PI / 2)), Math.cos(turn * (Math.PI / 2))]
  const [on, out] = [-AXLE * SIZE, side * TRACK * SIZE]
  return { x: x + sin * on + cos * out, y: y + cos * on - sin * out }
}
/** How far apart prints are: near enough that the wheel on the inside of a corner still draws a curve. */
export const APART = 0.02
/** How far it rolls before a print is seen, so that none lies on the white edge of the corner it starts from. */
const CLEAR = 0.1
/** What its two back wheels press into the road on one drive, which begins at a tick. */
function printsOf(drive: Drive, way: readonly number[], from: number): Print[] {
  // In a corner its body stands across the way. Set square to neither, but between the two, a print has no wobble in it
  // and still lies under its wheel.
  const pressed = (gone: number, side: number) => {
    const { x, y, turn, rear } = drive.at(gone)
    const [body, way] = [turn * (Math.PI / 2), turn * (Math.PI / 2) + rear * 0.55]
    const [on, out] = [-AXLE * SIZE, side * TRACK * SIZE]
    return { x: x + Math.sin(body) * on + Math.cos(way) * out, y: y + Math.cos(body) * on - Math.sin(way) * out }
  }
  return [-1, 1].flatMap(side => {
    const out: Print[] = []
    let was = pressed(0, side)
    let left = CLEAR
    way.forEach((gone, i) => {
      const now = pressed(gone, side)
      const [dx, dy] = [now.x - was.x, now.y - was.y]
      const long = Math.hypot(dx, dy)
      for (; left <= long; left += APART) out.push({ x: was.x + (dx * left) / long, y: was.y + (dy * left) / long, way: Math.atan2(dx, dy), side, ms: (from + i) * TICK })
      left -= long
      was = now
    })
    return out
  })
}

/** Back to where it started, each drive in one go, wherever it ended. */
function backwards(run: RoverRun, start: { x: number; y: number; faces: number }, end: Frame): Frame[] {
  const out: Frame[] = []
  const put = (more: Partial<Frame>) => out.push({ ...end, front: 0, rear: 0, wheels: 0, over: 0, shakes: 0, kick: 0, ...more })
  for (const leg of legsOf(direct(run), run.end, start).reverse()) {
    if (leg.does === 'drive') {
      const long = leg.stops?.back ?? leg.long
      const curves = leg.curves.map(({ from, to, by }) => ({ from: long - to, to: long - from, by }))
      if (long > 0) for (const gone of paced({ long, curves }, HOME)) if (gone > 0.0006 && gone < long - 0.0006) put(leg.at(long - gone))
    } else if (leg.does === 'spin') {
      const count = Math.round(320 / TICK)
      for (let i = 1; i <= count; i++) put({ x: leg.x, y: leg.y, turn: leg.faces + leg.by * (1 - smooth(i / count)), wheels: hump(i / count) })
    }
  }
  const home = { ...end, x: start.x, y: start.y, turn: start.faces, front: 0, rear: 0, wheels: 0, over: 0, shakes: 0, kick: 0 }
  for (let i = 0; i < 420 / TICK; i++) out.push(home)
  // The same place may have been reached with whole turns more or fewer than the short way has.
  const whole = Math.round((out[0]!.turn - end.turn) / 4) * 4
  return out.map(one => ({ ...one, turn: one.turn - whole }))
}

/** What hangs on a spring: how stiff it is, in swings a second, and how soon it comes to rest. */
const spring = (swings: number, damping: number) => {
  const w = swings * 2 * Math.PI
  let [at, speed] = [0, 0]
  return (to: number, kick = 0) => {
    speed += (w * w * (to - at) - 2 * damping * w * speed) / SECOND + kick
    return (at += speed / SECOND)
  }
}
/** It gives less and less the harder it is pulled. */
const bent = (by: number, most: number) => most * Math.tanh(by / most)
/** The rover at each tick, with all that swings on it. */
function sprung(frames: readonly Frame[], start: Frame): Pose[] {
  const [lean, roll, tip, low, whip, sway] = [spring(2.3, 0.36), spring(2.2, 0.38), spring(2.7, 0.42), spring(3.1, 0.3), spring(2.9, 0.17), spring(2.7, 0.17)]
  /** The mean from so many milliseconds ahead to so many: what comes is looked at, and steered for, before it is there. */
  const ahead = (of: 'turn' | 'front', from: number, to: number) => {
    const sums = [0]
    for (const one of frames) sums.push(sums.at(-1)! + one[of])
    const end = frames.at(-1)?.[of] ?? 0
    const upTo = (i: number) => (i <= frames.length ? sums[i]! : sums[frames.length]! + (i - frames.length) * end)
    const [near, far] = [Math.round(from / TICK), Math.round(to / TICK)]
    return (i: number) => (upTo(i + far) - upTo(i + near)) / (far - near)
  }
  const [looks, fronts] = [ahead('turn', 40, 260), ahead('front', 0, 120)]
  let [was, speed, left, right] = [start, 0, 0, 0]
  return frames.map((frame, i) => {
    const way = ((frame.turn + was.turn) / 2) * (Math.PI / 2)
    const rolls = (frame.x - was.x) * Math.sin(way) + (frame.y - was.y) * Math.cos(way)
    const turned = (frame.turn - was.turn) * (Math.PI / 2)
    const now = rolls * SECOND
    const [pull, side] = [(now - speed) * SECOND, now * turned * SECOND]
    left += rolls + turned * TRACK * SIZE
    right += rolls - turned * TRACK * SIZE
    speed = now
    was = frame
    // As it looks ahead less at the very start, its head never turns before the rover has woken.
    const wakes = smooth(i / 26)
    return {
      x: frame.x, y: frame.y, turn: frame.turn, wheels: frame.wheels, left, right, line: 0, begun: 0,
      looks: looks(i) * wakes + frame.turn * (1 - wakes) + frame.shakes, front: fronts(i), rear: frame.rear,
      lean: bent(lean(pull * 0.021), 0.2), roll: bent(roll(-side * 0.034), 0.2), tip: tip(frame.over * 0.27), low: low(0, frame.kick * 1.9),
      whip: bent(whip(-pull * 0.036), 0.42), sway: bent(sway(-side * 0.05), 0.42),
    }
  })
}
function shownBy(poses: readonly Pose[]): Way {
  return {
    long: (poses.length - 1) * TICK,
    at(ms) {
      const place = Math.min(poses.length - 1, Math.max(0, ms / TICK))
      const [a, b] = [poses[Math.floor(place)]!, poses[Math.ceil(place)]!]
      const mix = { ...a }
      for (const key of BETWEEN) mix[key] = a[key] + (b[key] - a[key]) * (place % 1)
      return mix
    },
  }
}
const BETWEEN = ['x', 'y', 'turn', 'lean', 'roll', 'tip', 'low', 'whip', 'sway', 'front', 'rear', 'wheels', 'left', 'right', 'looks'] as const

/** A drive longer than this is shown faster in its middle: a loop that never ends is seen to go round, and soon stops. */
const PATIENT = 10000
const [BEGINS, ENDS] = [4500, 900]
/** How long a drive is shown for, and which moment of it is seen then. */
export function shownIn(long: number): { long: number; at(ms: number): number } {
  if (long <= PATIENT) return { long, at: ms => ms }
  const all = PATIENT + (long - PATIENT) * 0.15
  const middle = all - BEGINS - ENDS
  return {
    long: all,
    at: ms => {
      const part = Math.min(1, Math.max(0, (ms - BEGINS) / middle))
      return ms + (long - all) * (part - Math.sin(2 * Math.PI * part) / (2 * Math.PI))
    },
  }
}
