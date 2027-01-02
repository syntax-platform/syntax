// The robot away from its place: on its way into a lesson, held by a hand, thrown. It is drawn over everything, by one
// canvas of its own, and gives itself back to its place when it lands there. There is only ever one of it: how it moves
// goes with it (stage.ts).
import type { Mover } from './moves'
import { GROUND, SEEN, standRobot } from './stage'
import { MIDDLE } from './draw'
import './flight.css'

/** Where its soles are, in the window, and how high its picture is. */
interface At { x: number; y: number; high: number }
type Way =
  | { is: 'falls'; from: At; since: number }
  | { is: 'held'; x: number; y: number }
  | { is: 'thrown'; still: number }
  | { is: 'there'; since: number }
  | { is: 'home'; from: At; turned: number; since: number; flips: number; /** How high it goes before it comes down. */ rises: number }

/** To come out of what was pressed, and to get from anywhere to its place. */
const [OUT_S, HOME_S] = [0.5, 0.68]
/** Falling this fast it is drawn out the most, and by so much. */
const [RUSHES, DRAWN] = [2400, 0.17]
/** What is thrown falls, and gives back a part of its speed each time it meets an edge. In the window's own units and seconds. */
const [WEIGHT, FLOOR, WALL, FASTEST] = [2900, 0.5, 0.66, 3200]
/** It is in two places for this long when it lands. And nothing large is done to the page until it is on its feet. */
const [BOTH_S, STANDS_MS] = [0.15, 400]
/** From its soles to the top of its head, as a part of its picture. */
const HEAD = 88 / SEEN

const between = (least: number, most: number, of: number) => Math.min(most, Math.max(least, of))
const soft = (part: number) => 1 - (1 - part) ** 3
const ROUND = Math.PI * 2

/** Where it stands in a canvas that is on the page. */
function placeIn(on: HTMLCanvasElement): At {
  const box = on.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.bottom, high: box.height }
}

type Flight = ReturnType<typeof flightOf>

function flightOf(moves: Mover | undefined, sharp: number, begins: (at: At) => Way, hits: (hard: number) => void) {
  const on = document.createElement('canvas')
  on.className = 'sx-robot-flies'
  on.setAttribute('aria-hidden', 'true')
  const at: At = { x: 0, y: 0, high: sharp }
  let way = begins(at)
  // A press on the door is the door's.
  if (way.is === 'falls') on.style.pointerEvents = 'none'
  /** It floats in the sky by itself, so that it still moves while the lesson is being built. */
  let floats: Animation | undefined
  let [vx, vy, turned, turns, time, drawn] = [0, 0, 0, 0, 0, 0]
  let home: { on: HTMLCanvasElement; there: () => void } | null = null
  /** It may go to its place as soon as that is there. */
  let mayGo = false

  const puts = () => {
    const size = at.high / sharp, middle = (GROUND + MIDDLE) / SEEN * sharp
    on.style.transform = `translate(${(at.x - on.clientWidth / 2).toFixed(2)}px, ${(at.y - sharp).toFixed(2)}px) scale(${(size * (1 - drawn * 0.5)).toFixed(4)}, ${(size * (1 + drawn)).toFixed(4)}) translateY(${-middle}px) rotate(${turned.toFixed(4)}rad) translateY(${middle}px)`
  }
  const goesHome = () => {
    if (floats) {
      const [x = 0, y = 0] = getComputedStyle(on).translate.split(' ').map(parseFloat).filter(Number.isFinite)
      at.x += x; at.y += y
      floats.cancel()
      floats = undefined
    }
    const far = home ? Math.hypot(placeIn(home.on).x - at.x, placeIn(home.on).y - at.y) : 0
    // What it has turned already goes on in the same way, to upright.
    const upright = Math.round(turned / ROUND) * ROUND
    // Out of the sky it comes straight down on its feet: that has the most weight.
    const fell = way.is === 'falls'
    way = { is: 'home', from: { ...at }, turned: turned - upright, since: 0, rises: fell ? window.innerHeight * 0.075 : 40 + Math.min(110, far * 0.2), flips: !fell && far > 260 ? Math.sign(vx || (home ? placeIn(home.on).x - at.x : 1)) || 1 : 0 }
    on.style.pointerEvents = ''
    stand.moves.does('fall')
  }

  const step = (dt: number): boolean => {
    time += dt
    if (way.is === 'falls') {
      way.since += dt
      const part = soft(Math.min(1, way.since / OUT_S)), { innerWidth: wide, innerHeight: high } = window
      const to = { x: wide / 2, y: high * 0.5, high: sharp }
      for (const key of ['x', 'y', 'high'] as const) at[key] = way.from[key] + (to[key] - way.from[key]) * part
      at.y -= Math.sin(part * Math.PI) * high * 0.1
      turned = Math.sin(time * 1.9) * 0.1 * part - (1 - part) * 0.5
      if (home && mayGo && part === 1) goesHome()
    } else if (way.is === 'held') {
      // It hangs under the hand, and swings with it.
      const pull = 1 - Math.exp(-dt * 26), to = { x: way.x, y: way.y + HEAD * at.high * 0.86 }
      const was = at.x
      at.x += (to.x - at.x) * pull
      at.y += (to.y - at.y) * pull
      turns += (-(at.x - was) * 0.55 - turned * 90) * dt + (at.x - was) * 0.045
      turns *= Math.exp(-dt * 4.5)
      turned = between(-1.1, 1.1, turned + turns * dt)
    } else if (way.is === 'thrown') {
      const half = at.high * 0.28, [left, right, top, floor] = [half, window.innerWidth - half, at.high * HEAD, window.innerHeight + at.high * GROUND / SEEN - 4]
      vy += WEIGHT * dt
      at.x += vx * dt
      at.y += vy * dt
      turned += turns * dt
      if (at.x < left || at.x > right) { hits(between(0, 1, Math.abs(vx) / 1400)); stand.moves.hits(between(0, 1, Math.abs(vx) / 1600)); at.x = between(left, right, at.x); vx *= -WALL; turns *= -0.7 }
      if (at.y < top && vy < 0) { at.y = top; vy *= -WALL }
      if (at.y > floor) {
        const hard = vy
        at.y = floor
        if (hard > 90) { hits(between(0, 1, hard / 1400)); stand.moves.hits(between(0, 1, hard / 1300)) }
        vy = hard > 240 ? -hard * FLOOR : 0
        vx *= vy ? 0.8 : Math.exp(-dt * 7)
        // On the ground it rolls on to its feet.
        const upright = Math.round(turned / ROUND) * ROUND
        turns = vy ? vx / (at.high * 0.35) : (upright - turned) * 9
      }
      way.still = !vy && Math.abs(vx) < 40 && Math.abs(Math.sin(turned / 2)) < 0.06 ? way.still + dt : 0
      if (way.still > 0.32) goesHome()
    } else if (way.is === 'there') {
      way.since += dt
      if (way.since > BOTH_S || !home?.on.isConnected) { end(); return false }
      Object.assign(at, placeIn(home.on))
    } else {
      way.since += dt
      const part = Math.min(1, way.since / HOME_S), to = home && home.on.isConnected ? placeIn(home.on) : null
      if (!to?.high) { at.y += 1400 * dt; if (way.since > 0.5) { arrives(); end(); return false } } else {
        // A leap with one weight: up, slower and slower, and then down, fastest where it lands.
        const down = to.y - way.from.y, rises = Math.max(way.rises, 40 - down), [up, falls] = [Math.sqrt(2 * rises), Math.sqrt(2 * (rises + down))]
        const weight = ((up + falls) / HOME_S) ** 2, leaps = up * Math.sqrt(weight), t = part * HOME_S
        at.x = way.from.x + (to.x - way.from.x) * part
        at.y = way.from.y - leaps * t + weight * t * t / 2
        at.high = way.from.high + (to.high - way.from.high) * soft(Math.min(1, part / 0.62))
        drawn = way.flips ? 0 : between(0, 1, (weight * t - leaps) / RUSHES) * DRAWN
        turned = way.turned * (1 - soft(Math.min(1, part / 0.6))) + way.flips * ROUND * Math.min(1, part / 0.88)
        if (part === 1) {
          stand.moves.lands(between(0.35, 0.72, (weight * t - leaps) / 2600))
          arrives()
          // Firefox takes some pictures to show a canvas that was empty, so for that long it is here too.
          turned = drawn = 0
          way = { is: 'there', since: 0 }
          on.style.pointerEvents = 'none'
          stand.follows()
        }
      }
    }
    puts()
    return true
  }

  let over = false, gone = () => {}
  const isGone = new Promise<void>(done => { gone = done })
  const stand = standRobot(on, false, dt => !over && step(dt), moves)
  /** It is back in its place, seen or not. */
  const arrives = () => { stand.moves.does('rest'); home?.there() }
  const end = () => { if (over) return; over = true; stand.end(); on.remove(); window.setTimeout(gone, STANDS_MS) }
  stand.moves.does(way.is === 'falls' ? 'fall' : 'held')
  on.style.width = `${sharp * 1.9}px`
  on.style.height = `${sharp}px`
  document.body.append(on)
  if (way.is === 'falls') floats = on.animate?.([{ translate: '0 0' }, { translate: '9px -12px' }, { translate: '-7px 10px' }, { translate: '0 0' }].map(key => ({ ...key, easing: 'ease-in-out' })), { duration: 2400, delay: OUT_S * 700, iterations: Infinity })
  stand.size(sharp * 1.9, sharp)
  step(0)
  stand.wake()
  return {
    on, end, moves: stand.moves, isGone,
    /** Goes to its place in this canvas, which may still move meanwhile, and says so once it is there. */
    lands(there: HTMLCanvasElement, done: () => void) { home = { on: there, there: done } },
    /** That place is no longer there. */
    stays(there: HTMLCanvasElement) { if (home?.on === there) home = null },
    goes() { mayGo = true },
    fades() {
      if (over) return
      const gone = on.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' })
      gone.onfinish = () => { arrives(); end() }
    },
    to(x: number, y: number) { if (way.is === 'held') Object.assign(way, { x, y }) },
    holds(x: number, y: number) { way = { is: 'held', x, y }; vx = vy = turns = 0; turned = Math.atan2(Math.sin(turned), Math.cos(turned)); stand.moves.does('held') },
    throws(x: number, y: number) {
      const fast = Math.hypot(x, y), by = fast > FASTEST ? FASTEST / fast : 1
      if (fast < 220) return goesHome()
      ;[vx, vy] = [x * by, y * by]
      turns = between(-15, 15, vx / 130)
      way = { is: 'thrown', still: 0 }
    },
  }
}

/* ---- Into a lesson ---- */
let coming: Flight | null = null
/** No lesson brings its place later than this after it may go there. Then it goes. */
const NOWHERE_MS = 2500
export interface Coming { /** To its place. Done when it is down, or will not come. */ goes(): Promise<void>; leaves(): void }
/** It jumps out of what was pressed and falls through the sky, until it may go to its place in the lesson. */
export function fallIn(pressed: DOMRect | null): Coming {
  coming?.end()
  const high = between(210, 380, window.innerHeight * 0.42)
  const from = pressed ? { x: pressed.left + pressed.width / 2, y: pressed.top + pressed.height / 2 + high * 0.1, high: high * 0.25 } : { x: window.innerWidth / 2, y: window.innerHeight + high, high }
  const mine = coming = flightOf(undefined, high, () => ({ is: 'falls', from, since: 0 }), () => {})
  const leaves = () => { if (coming === mine) { coming = null; mine.fades() } }
  return { leaves, goes() { mine.goes(); window.setTimeout(leaves, NOWHERE_MS); return mine.isGone } }
}
/** The robot that is on its way here. */
export const whoComes = (): Flight | null => coming
/** It is in its place. */
export function hasCome(): void { coming = null }

/* ---- In a hand ---- */
/** Held this long, or moved this far, it is picked up. A shorter press is a press. */
const [HOLD_MS, MOVED] = [260, 12]
export interface Lifts { stand: { moves: Mover; lends(next: boolean): void }; /** It is off its place, or there again. */ away(next: boolean): void; hits(hard: number): void }

/** Lets a hand pick it up from `press` and throw it. */
export function inHand(press: HTMLElement, place: HTMLCanvasElement, { stand, away, hits }: Lifts): () => void {
  let flight: ReturnType<typeof flightOf> | null = null
  let hand: { id: number; x: number; y: number; at: number; vx: number; vy: number } | null = null
  let timer = 0

  const picksUp = () => {
    window.clearTimeout(timer)
    if (!hand || flight) return
    const from = placeIn(place), { x, y } = hand
    stand.lends(true)
    away(true)
    flight = flightOf(stand.moves, from.high, at => { Object.assign(at, from); return { is: 'held', x, y } }, hits)
    flight.lands(place, () => { flight = null; stand.lends(false); stand.moves.plays('land'); away(false) })
    flight.on.addEventListener('pointerdown', down)
  }
  const down = (event: PointerEvent) => {
    if (event.button || hand) return
    hand = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, vx: 0, vy: 0 }
    if (flight) { event.preventDefault(); flight.holds(hand.x, hand.y) } else timer = window.setTimeout(picksUp, HOLD_MS)
    for (const [kind, on] of LISTENS) window.addEventListener(kind, on)
  }
  const moves = (event: PointerEvent) => {
    if (event.pointerId !== hand?.id) return
    if (!flight) {
      if (Math.hypot(event.clientX - hand.x, event.clientY - hand.y) < MOVED) return
      picksUp()
    }
    const dt = Math.max(1, event.timeStamp - hand.at) / 1000, by = Math.min(1, dt / 0.04)
    hand.vx += ((event.clientX - hand.x) / dt - hand.vx) * by
    hand.vy += ((event.clientY - hand.y) / dt - hand.vy) * by
    Object.assign(hand, { x: event.clientX, y: event.clientY, at: event.timeStamp })
    flight!.to(hand.x, hand.y)
  }
  const up = (event: PointerEvent) => {
    if (event.pointerId !== hand?.id) return
    window.clearTimeout(timer)
    // Held still at the end it is let go, not thrown.
    const still = event.timeStamp - hand.at > 90
    if (flight) {
      flight.throws(still ? 0 : hand.vx, still ? 0 : hand.vy)
      // The press that ends here was no press.
      const eats = (click: Event) => { click.stopPropagation(); click.preventDefault() }
      window.addEventListener('click', eats, { capture: true, once: true })
      window.setTimeout(() => window.removeEventListener('click', eats, true), 60)
    }
    hand = null
    for (const [kind, on] of LISTENS) window.removeEventListener(kind, on)
  }
  const LISTENS = [['pointermove', moves], ['pointerup', up], ['pointercancel', up]] as const
  press.addEventListener('pointerdown', down)
  return () => {
    window.clearTimeout(timer)
    press.removeEventListener('pointerdown', down)
    for (const [kind, on] of LISTENS) window.removeEventListener(kind, on)
    flight?.end()
  }
}
