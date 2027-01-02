// How our robot moves. It is told what it does, what it looks at and how loud its voice is, and gives a pose for every
// picture. Nothing is ever put in place: each part is pulled there by a spring of its own that goes a little too far, it
// falls with one weight, and what is loose on it (its lamp, the top of its soft body) comes after the rest.
import { ACTS, FALLS_IN, HANGS, IDLE, IS_HELD, TELLS, TELLS_YOU, THINKS, WAITS, type Act, type Hand, type Once, type Wanted } from './acts'

export type { Hand, Once }
export interface Pose extends Omit<Wanted, 'left' | 'right'> {
  /** How high it is over the ground. */ y: number
  /** All the way round, in the air, and about its own middle, as seen from above. */ flip: number; spin: number
  /** How far the top of its body is behind, to the right, and how much it hangs down into its feet. */ bend: number; sag: number
  wag: number; say: number; broad: number
  /** How far its hands are behind, up, while it is carried. */ trail: number
  /** What is shown on its face over its eyes, from 0 to 1, and whether that says go on. */ sign: number; goesOn: boolean
  /** Seconds since it came down hard: that long its dust flies. */ dust: number
  /** How far each foot is from the ground it stands on, up. */ feet: readonly [number, number]
  /** Each hand, and how far it is drawn out by going fast, and which way. */ left: Hand & Smear; right: Hand & Smear
}
interface Smear { fast: number; way: number }
/** What it goes on with until it is told something else. */
export type Does = 'rest' | 'listen' | 'talk' | 'wait' | 'think' | 'sleep' | 'fall' | 'held'
/** Where something is from the middle of its face, in its own heights: to the right and down. */
export interface Aim { x: number; y: number }
/** What a press on it would do, shown on its face. */
export type Sign = 'pause' | 'play' | null
/** What a hand goes to: a place from the middle of its body, in the units it is drawn in, with a finger for something small
 *  and the open hand for something large. */
export interface Reach { x: number; y: number; finger: boolean; /** As far as it may go from the body. */ most?: number }

/** From the middle of a hand to the end of its finger, and how far a hand can leave the body. */
export const [FINGER, ARM] = [21, 112] as const
/** A hand goes round a little flatter than a circle. */
export const FLAT = 0.94
/** The hand that points from where it can get to straight at the thing, though that may be further away. `short` is how far it stays from it. */
export function reaching({ x, y, finger, most = ARM }: Reach, short = 0): Hand {
  const across = Math.abs(x), angle = Math.atan2(y / FLAT, across)
  const far = between(50, most, Math.hypot(across, y / FLAT) - (finger ? FINGER : 12) - short)
  return { angle, far, turned: Math.atan2(y - Math.sin(angle) * far * FLAT, across - Math.cos(angle) * far), points: finger ? 1 : 0 }
}

const between = (least: number, most: number, of: number) => Math.min(most, Math.max(least, of))
const SIDES = ['left', 'right'] as const
const HAND = ['angle', 'far', 'turned', 'points'] as const satisfies readonly (keyof Hand)[]
/** How quickly each part gets there, how much it swings (1 is not at all), and how long it is ahead of a key. */
const PARTS = {
  eyeX: [30, 0.9, 0.05], eyeY: [30, 0.9, 0.05], open: [40, 0.55, 0], smile: [27, 0.62, 0.02], sorry: [18, 1, 0], near: [8, 0.72, 0], glad: [13, 1, 0], curve: [20, 0.7, 0.02], grin: [22, 0.75, 0],
  yaw: [14, 0.66, 0.02], pitch: [15, 0.58, 0.02], tall: [20, 0.42, 0], roll: [11, 0.5, 0], x: [11, 0.7, 0], lamp: [20, 1, 0], sunk: [13, 0.75, 0], hole: [15, 1, 0], air: [16, 1, 0],
} as const satisfies Record<Exclude<keyof Wanted, 'left' | 'right'>, readonly [number, number, number]>
type Part = keyof typeof PARTS
const NAMES = Object.keys(PARTS) as Part[]
const [HANDS, GOES, LATE, FALLS] = [[18, 0.55], [17, 0.68], -0.03, 900] as const
/** With nothing said and nothing done for so many seconds it stops breathing, and only blinks and plays now and then. */
const STILL = 120
/** How long its dust flies. */
export const DUST_S = 0.55
/** It draws its hand back, puts it out, and knocks twice. */
const [BACK, KNOCKS, KNOCK] = [0.14, 0.5, 0.3] as const

const REST: Wanted = { x: 0, tall: 1, roll: 0, sunk: 0, hole: 0, yaw: 0, pitch: 0, eyeX: 0, eyeY: 0, open: 1, smile: 0, sorry: 0, glad: 0, curve: 0.9, grin: 0, lamp: 0.15, near: 0, air: 0, left: HANGS, right: HANGS }

/** A spring, worked out exactly, so that a slow phone and a fast one do the same. */
function pulled(at: number, v: number, to: number, quick: number, swing: number, dt: number): [number, number] {
  const far = at - to
  if (swing >= 1) {
    const fade = Math.exp(-quick * dt), push = (v + quick * far) * dt
    return [to + (far + push) * fade, (v - quick * push) * fade]
  }
  const own = quick * Math.sqrt(1 - swing * swing), drag = swing * quick, fade = Math.exp(-drag * dt)
  const [cos, sin, b] = [Math.cos(own * dt), Math.sin(own * dt), (v + drag * far) / own]
  return [to + fade * (far * cos + b * sin), fade * ((b * own - drag * far) * cos - (far * own + drag * b) * sin)]
}
/** Something loose: it stays behind what it hangs on, and swings until it is over it again. */
function loose(quick: number, swing: number, pull: number, most: number) {
  let [at, v, before] = [0, 0, NaN]
  return {
    after(on: number, dt: number) {
      if (!Number.isNaN(before)) v -= (on - before) * pull
      before = on
      ;[at, v] = pulled(at, v, 0, quick, swing, dt)
      at = between(-most, most, at)
      return at
    },
    get moves() { return Math.abs(at) + Math.abs(v) / quick },
  }
}

/** `faces` is how far it is turned to the page, and `chance` gives numbers from 0 to 1. */
export function moverOf({ faces = 0.3, chance = Math.random, hidden = false }: { faces?: number; chance?: () => number; hidden?: boolean } = {}) {
  let gone = hidden
  let does: Does = 'rest', aim: Aim | null = null, reach: Reach | null = null, you = false, calm = false
  let doing: { act: Act; what: Once | null; at: number; next: number; side: 1 | -1 } | null = null
  let [time, quiet, nextIdle, lastIdle] = [0, 0, 2.5, -1]
  let sign: Sign = null, [shown, shownV, goesOn, dust] = [0, 0, false, 9]
  let [blink, nextBlink] = [9, 1.4]
  let [loud, broad, say, sayV, sinceBeat, tell, sinceTell, silent, sincePoint, pleased, rode] = [0, 0.5, 0, 0, 0, 1, 0, 0, 9, 0, 0]
  let [y, falls, flip, flips, spin, spinV, spinTo] = [0, 0, 0, 0, 0, 0, 0]
  const now = { ...REST, yaw: faces, ...(hidden && { sunk: 122 }) }, speed = { ...REST }
  for (const name of NAMES) speed[name] = 0
  const hands = { left: { ...HANGS }, right: { ...HANGS } }
  const none = () => ({ angle: 0, far: 0, turned: 0, points: 0 })
  const handSpeed = { left: none(), right: none() }
  const feet = { left: 1, right: 1 }
  const [lamp, top, weight, hang, trail] = [loose(17, 0.2, 13, 0.9), loose(19, 0.28, 7, 0.34), loose(21, 0.3, 0.42, 0.3), loose(16, 0.3, 0.9, 7), loose(11, 0.5, 0.5, 16)]

  const begins = (act: Act, what: Once | null, side: 1 | -1 = 1) => { doing = { act, what, at: 0, next: 0, side }; quiet = 0 }
  const blinks = () => { blink = 0; nextBlink = chance() < 0.2 ? 0.24 : 2 + chance() * 3.6 }
  const keyAt = (at: number) => doing?.act.keys.reduce<Partial<Wanted>>((found, key) => key.at <= at && key.to ? key.to : found, {}) ?? {}
  const both = (part: Part, of: number | undefined) => of !== undefined && doing!.side < 0 && (part === 'x' || part === 'roll' || part === 'yaw' || part === 'eyeX') ? -of : of

  let last: Pose | null = null
  const going = (): Wanted => {
    const p: Wanted = { ...REST, yaw: faces, curve: 0.9 + pleased * 0.35, glad: pleased * 0.45, sunk: gone ? 122 : 0 }
    if (does === 'talk') Object.assign(p, (you ? TELLS_YOU : TELLS)[tell % (you ? TELLS_YOU : TELLS).length], { curve: 0.75 + pleased * 0.4, lamp: 0.2 + loud * 0.8 })
    else if (does === 'listen') Object.assign(p, { roll: 0.075, pitch: 0.1, curve: 0.8, yaw: faces + 0.1, open: 1.06 })
    else if (does === 'wait') Object.assign(p, WAITS)
    else if (does === 'think') Object.assign(p, THINKS, { eyeX: Math.sin(time * 1.7) > 0 ? 0.6 : -0.25, lamp: calm ? 0.6 : Math.sin(time * 5.5) > 0 ? 1 : 0.2 })
    else if (does === 'sleep') Object.assign(p, { open: 0, tall: 0.95, pitch: 0.3, roll: 0.03, lamp: 0, curve: 0.6 })
    else if (does === 'fall' || does === 'held') {
      // Its arms go up with the air, and round a little, never both the same.
      const [quick, wide] = does === 'held' ? [13, 0.34] : [6.5, 0.22], arm = (by: number): Hand => ({ angle: -0.62 + Math.sin(time * quick + by) * wide, far: 63, turned: -1.15 + Math.sin(time * quick + by + 0.9) * 0.4, points: 0 })
      Object.assign(p, does === 'held' ? IS_HELD : FALLS_IN, { left: arm(1.9), right: arm(0), eyeX: does === 'held' ? Math.sin(time * 9) * 0.35 : Math.sin(time * 1.9) * 0.3 })
    }
    if (aim && does !== 'think' && does !== 'sleep') {
      const far = Math.hypot(aim.x, aim.y, 1.1), [yaw, pitch] = [between(-1, 1, aim.x / far * 1.3), between(-1, 1, aim.y / far * 1.15)]
      p.yaw = yaw
      p.pitch += pitch * 0.85
      // The eyes are there first, and come back as the face follows.
      p.eyeX = between(-1, 1, yaw * 0.35 + (yaw - now.yaw) * 0.9)
      p.eyeY = between(-1, 1, pitch * 0.35 + (pitch - now.pitch) * 0.9)
      if (reach) {
        const side = reach.x < 0 ? 'left' : 'right', back = !calm && sincePoint < BACK
        const knocks = calm || sincePoint < KNOCKS || sincePoint > KNOCKS + KNOCK * 2 ? 0 : Math.max(0, Math.sin((sincePoint - KNOCKS) / KNOCK * Math.PI * 2)) * 9
        p.left = p.right = HANGS
        p[side] = back ? { ...reaching(reach), far: 42, points: 0.2 } : reaching(reach, knocks)
        p.roll = (back ? -0.05 : 0.075) * Math.sign(reach.x)
        p.x = (back ? -2 : 3.5) * Math.sign(reach.x)
        p.near = 0
      }
    }
    return p
  }

  const steps = (side: -1 | 1) => { feet[side < 0 ? 'left' : 'right'] = 0 }
  const passes = (key: Act['keys'][number], side: 1 | -1) => {
    if (key.blink) blinks()
    if (calm) return
    if (key.up) falls = key.up
    if (key.flip) { flips = 2 * key.up! / FALLS; flip = 0 }
    if (key.turn) spinTo += key.turn * Math.PI * 2
    if (key.step) steps(key.step * side as 1 | -1)
  }

  return {
    does(next: Does) {
      if (next === does) return
      does = next; quiet = 0; sinceTell = 0
      if (doing && !doing.what) doing = null
      if (next === 'talk') tell = 1
      blinks()
    },
    /** It looks there, and `hand` goes to what it speaks of. */
    looksAt(next: Aim | null, hand: Reach | null = null) {
      const other = !next !== !aim || next && aim && Math.hypot(next.x - aim.x, next.y - aim.y) > 0.5
      if (other && blink > 0.5) blinks()
      if (hand && (!reach || Math.hypot(hand.x - reach.x, hand.y - reach.y) > 26)) sincePoint = reach && hand.x * reach.x > 0 ? BACK : 0
      if (next) quiet = 0
      if (next && doing && !doing.what) doing = null
      aim = next; reach = next && hand
    },
    /** What it says now is for you, and is not on the page: it turns to you and comes nearer. */
    toYou(next: boolean) { if (next !== you) { you = next; tell = 0; sinceTell = 0; if (next) blinks() } },
    /** It is carried up and down, and this is how high it is now. What is loose on it stays behind. */
    rides(high: number) { rode = high },
    plays(what: Once) { begins(ACTS[what], what); gone = what === 'leave'; if (what === 'wrong') pleased = 0; else if (what !== 'hello' && what !== 'leave') pleased = 1 },
    hears(next: number, wide = 0.5) {
      // A beat of the voice is where it gets loud: its head goes with it.
      if (does === 'talk' && !calm && next > 0.5 && next > loud + 0.05 && sinceBeat > 0.3) {
        sinceBeat = 0
        speed.pitch += 3.4 * next; speed.tall -= 0.9 * next
        if (sinceTell > 1.5) { tell += 1; sinceTell = 0; const { x = 0 } = (you ? TELLS_YOU : TELLS)[tell % (you ? TELLS_YOU : TELLS).length]!; if (x) steps(x < 0 ? -1 : 1) }
      }
      loud = next; broad = wide
    },
    calmly(next: boolean) { calm = next },
    shows(next: Sign) { sign = next; if (next) goesOn = next === 'play' },
    /** It comes down on the ground, and that gives way. */
    lands(hard: number) { this.hits(hard); if (!calm) dust = 0 },
    /** It meets the ground or a wall, as hard as this from 0 to 1. */
    hits(hard: number) { speed.tall -= 7 * hard; speed.pitch += 3 * hard; if (hard > 0.3) blinks() },
    /** As it was in the last picture. */
    get pose() { return last },
    get playing() { return doing?.what ?? null },
    /** Goes on by `dt` seconds. `more` says that the next picture will be another one, and `wakes` in how many seconds it is otherwise. */
    step(dt: number): { pose: Pose; more: boolean; wakes: number } {
      time += dt; sinceBeat += dt; sinceTell += dt; sincePoint += dt; dust += dt
      // Between two sentences it blinks.
      const pause = does === 'talk' && loud < 0.08
      if (pause && silent < 0.18 && silent + dt >= 0.18) blinks()
      silent = pause ? silent + dt : 0
      pleased = Math.max(0, pleased - dt / 7)
      const free = does === 'rest' && !aim && !calm
      quiet = free && !doing ? quiet + dt : 0

      if (doing) {
        for (const key of doing.act.keys.slice(doing.next)) { if (key.at > doing.at) break; passes(key, doing.side); doing.next += 1 }
        doing.at += dt
        if (doing.at > doing.act.lasts) doing = null
      } else if (free && (nextIdle -= dt) < 0) {
        const pick = Math.floor(chance() * (IDLE.length - 0.001)), which = pick === lastIdle ? (pick + 1) % IDLE.length : pick
        lastIdle = which
        // The longer nothing happens, the less it does, but it is never quite still.
        nextIdle = 2.5 + chance() * 3.5 + Math.min(6, quiet / 20)
        begins(IDLE[which]!, null, chance() < 0.5 ? -1 : 1)
      }
      blink += dt
      if (does !== 'sleep' && (nextBlink -= dt) < 0) blinks()

      const to = going(), at = doing?.at ?? 0
      let moves = 0
      for (const name of NAMES) {
        const [quick, swing, ahead] = PARTS[name]
        let goal = both(name, keyAt(at + ahead)[name]) ?? (doing?.what && name in THINKS && does === 'think' ? REST[name] : to[name])
        // Eyes that smile are closed already.
        if (name === 'open' && blink < 0.07 && now.smile < 0.3) goal = 0
        if (name === 'tall' && y > 0) goal += Math.abs(falls) * 0.0004
        ;[now[name], speed[name]] = pulled(now[name], speed[name], goal, quick, calm ? 1 : swing, dt)
        moves = Math.max(moves, Math.abs(goal - now[name]), Math.abs(speed[name]) / quick)
      }
      const late = keyAt(at + LATE)
      for (const side of SIDES) {
        const own = doing && doing.side < 0 ? (side === 'left' ? 'right' : 'left') : side
        const goal = late[own] ?? (doing?.what ? HANGS : to[side]), is = hands[side], v = handSpeed[side], [quick, swing] = reach ? GOES : HANDS
        for (const name of HAND) {
          const plain = name === 'points'
          ;[is[name], v[name]] = pulled(is[name], v[name], goal[name], plain ? 24 : quick, plain || calm ? 1 : swing, dt)
          moves = Math.max(moves, Math.abs(goal[name] - is[name]) / (name === 'far' ? 40 : 1))
        }
      }
      ;[say, sayV] = pulled(say, sayV, does === 'talk' ? loud : 0, 44, 0.85, dt)
      ;[shown, shownV] = pulled(shown, shownV, sign ? 1 : 0, 30, 1, dt)

      // It falls, and its landing is pressed into its body.
      if (falls || y > 0) {
        y += falls * dt - FALLS * dt * dt / 2
        falls -= FALLS * dt
        if (y <= 0 && falls < 0) { speed.tall += falls * 0.019; speed.pitch -= falls * 0.012; y = 0; falls = 0 }
      }
      if (flips) { flip += dt / flips; if (flip >= 1 || y <= 0) { flip = 0; flips = 0 } }
      ;[spin, spinV] = pulled(spin, spinV, spinTo, 11, 0.72, dt)
      if (Math.abs(spin - spinTo) < 0.001 && spinTo) { spin = spinTo = 0 }

      // It breathes, never twice the same, and stops when nothing has happened for a while.
      const breath = calm ? 0 : Math.sin(time * 2.1 + Math.sin(time * 0.43) * 1.4) * (0.75 + 0.25 * Math.sin(time * 0.71)) * between(0, 1, (STILL - quiet) / 4)
      const tall = now.tall * (1 + breath * 0.013 + (calm ? 0 : (say - 0.3 * Number(does === 'talk')) * 0.035))
      const pitch = now.pitch - breath * 0.03
      const roll = now.roll + (does === 'talk' && !calm ? Math.sin(time * 2.3) * 0.018 : 0)

      const lean = roll * 3.2 + now.x * 0.05 + now.yaw * 0.35 + Math.sin(spin) * 0.5
      const [wag, bend, sag, down, behind] = [lamp.after(-lean - 0.15 * Math.sin(flip * 6.28), dt), top.after(lean * 0.45, dt), weight.after(y * 0.1 + tall * 9 + rode * 0.05, dt), hang.after(y * 0.6, dt), trail.after(rode, dt)]
      for (const side of SIDES) feet[side] = Math.min(1, feet[side] + dt / 0.24)
      const foot = (side: 'left' | 'right') => 7 * 4 * feet[side] * (1 - feet[side]) + (y > 0.5 ? between(-5, 5, down) : 0) + now.air * (calm ? 0 : 2 + Math.sin(time * 11 + (side === 'left' ? 0 : Math.PI)) * 4.5)
      const held = (side: 'left' | 'right'): Hand & Smear => {
        const [is, v] = [hands[side], handSpeed[side]], [cos, sin] = [Math.cos(is.angle), Math.sin(is.angle)]
        const [vx, vy] = [v.far * cos - is.far * sin * v.angle, v.far * sin + is.far * cos * v.angle]
        return { ...is, far: is.far + breath * 0.8 + (calm ? 0 : say * 2.5), fast: calm ? 0 : Math.min(0.3, Math.hypot(vx, vy) / 2400), way: Math.atan2(vy, vx) }
      }
      const pose: Pose = {
        ...now, y, tall, roll, pitch, trail: calm ? 0 : behind, flip: flip * flip * (3 - 2 * flip) * Math.PI * 2, spin, say: Math.max(0, say), broad,
        sign: shown, goesOn, dust, wag: calm ? 0 : wag, bend: calm ? 0 : bend, sag: calm ? 0 : sag, feet: [foot('left'), foot('right')], left: held('left'), right: held('right'),
      }
      const swings = calm ? 0 : Math.max(lamp.moves, top.moves, weight.moves, trail.moves / 20)
      const still = !doing && does !== 'talk' && does !== 'fall' && does !== 'held' && (calm || does !== 'think') && moves < 0.004 && blink > 0.5 && y === 0 && !spinTo && swings < 0.006 && Math.abs(shown - (sign ? 1 : 0)) < 0.01 && dust > DUST_S && feet.left === 1 && feet.right === 1
      const wakes = does === 'sleep' ? 99 : Math.min(nextBlink, free ? nextIdle : 99)
      last = pose
      return { pose, more: !(still && (calm || quiet > STILL || does === 'sleep')), wakes: Math.max(0.05, wakes) }
    },
  }
}
export type Mover = ReturnType<typeof moverOf>
