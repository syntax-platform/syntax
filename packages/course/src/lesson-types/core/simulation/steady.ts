// What a hand slides clicks from number to number, so that nobody has to stop on 30.0 by luck. The numbers are whole unless
// the question asks for a decimal; then there is a box to type it in as well.
import type { Inside, Screen, Thing } from './define.js'
import type { Wanted } from './goal.js'

type Slid = Thing & { kind: 'number' }
/** A hand can leave it anywhere between two numbers. PhET itself keeps the others on whole ones. */
export const slides = (thing: Thing | undefined): thing is Slid => thing?.kind === 'number' && thing.near > 0 && !!thing.put && !!thing.look

const placesOf = (wanted: Wanted): number => {
  const ends = typeof wanted === 'number' ? [wanted] : typeof wanted === 'object' ? [wanted.from, wanted.to] : []
  return Math.max(0, ...ends.map(end => String(end ?? 0).split('.')[1]?.length ?? 0))
}
export const needsDecimals = (goal: Record<string, Wanted>): boolean => Object.values(goal).some(wanted => placesOf(wanted) > 0)

/** What PhET wrote, such as "19.5°", with a whole number. PhET rounded it once already, so 19.47 would go up to 20: where what
 *  it wrote is one of the things that can be read, that is rounded instead. */
export const inWholes = (said: string, read: readonly unknown[]): string => said.replace(/\d+\.(\d+)/, (wrote, places: string) => {
  const real = read.find((value): value is number => typeof value === 'number' && Math.abs(value).toFixed(places.length) === wrote)
  return String(Math.round(Math.abs(real ?? Number(wrote))))
})

/** What the box sets where the question needs a decimal: what it asks for, or what the learner turns to get there. */
export function typedIn({ set = {}, hide: parts = {} }: Screen, goal: Record<string, Wanted>, hide: readonly string[] = []): string | undefined {
  const [asked] = Object.entries(goal).filter(([, wanted]) => typeof wanted === 'number' && placesOf(wanted) > 0).map(([name]) => name)
  if (asked === undefined || slides(set[asked])) return asked
  if (set[asked]) return undefined
  const gone = new Set(hide.flatMap(part => parts[part]?.holds ?? []))
  return Object.keys(set).find(name => slides(set[name]) && !(name in goal) && !gone.has(name))
}

/** What stands under the picture to be typed or chosen, by name. A drawing that stands alone has its number there always,
 *  and whatever else the question asks to be changed. */
export function controlsIn(screen: Screen, { goal, hide, set: opened }: { goal: Record<string, Wanted>; hide?: readonly string[]; set?: Record<string, unknown> }): string[] {
  const { stage, set = {} } = screen
  if (!stage) return [typedIn(screen, goal, hide) ?? []].flat()
  if (stage.line) return [...stage.held]
  const asked = Object.keys(goal).filter(name => set[name]?.put && (set[name].kind === 'number' || set[name].kind === 'choice'))
  const picked = stage.picks?.(opened ?? {}, goal).filter(name => !asked.includes(name)) ?? []
  return [...picked, ...asked, ...(asked.some(name => set[name]!.kind === 'number') ? [] : stage.held.slice(0, 1))]
}

/** As far from the number as nobody sees. */
const EXACT = 0.004
/** And as far from where the hand is as it may be put: this many times what still counts as the same place. */
const REACH = 2
const TRIES = 8
/** Puts `hand` where what the question asks about stands on a number: itself, or what follows from it, such as the angle the
 *  light goes on at. Where there is no such place it stays as the hand left it. */
export function settle(inside: Inside, hand: Slid, asked: Thing | undefined, places: number): void {
  const round = (value: number) => Number(value.toFixed(places))
  const within = (value: number) => Math.min(hand.to, Math.max(hand.from, value))
  const at = hand.look!(inside)
  if (at === null) return
  const put = (value: number) => hand.put!(inside, within(value))
  if (!asked) { if (hand.whole && round(at) !== at) put(round(at)); return }
  const follows = () => { const now = asked.look!(inside); return typeof now === 'number' ? now : NaN }
  const now = follows(), to = round(now)
  if (Math.abs(now - to) <= EXACT) return
  let [x, far, before, farBefore] = [at + (at + 0.1 > hand.to ? -0.1 : 0.1), NaN, at, now - to]
  for (let i = 0; i < TRIES; i++) {
    put(x)
    far = follows() - to
    if (Math.abs(far) <= EXACT) { if (Math.abs(x - at) <= hand.near * REACH) return; break }
    const next = x - far * (x - before) / (far - farBefore)
    // It does not follow from this hand, or not near here.
    if (!Number.isFinite(next) || next < hand.from || next > hand.to) break
    ;[before, farBefore, x] = [x, far, next]
  }
  put(asked === hand || !hand.whole ? at : round(at))
}

/** What follows from a hand, when the question asks for a number that cannot be set itself. */
export const followsFrom = ({ set = {}, tells = {} }: Screen, goal: Record<string, Wanted>): { thing: Thing; places: number } | undefined => {
  const [name] = Object.keys(goal).filter(name => !set[name] && tells[name]?.kind === 'number' && (tells[name] as Slid).near > 0)
  return name === undefined ? undefined : { thing: tells[name]!, places: placesOf(goal[name]!) }
}
export const placesFor = (name: string, goal: Record<string, Wanted>): number => (goal[name] === undefined ? 0 : placesOf(goal[name]))
