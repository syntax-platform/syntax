// Finds each name a place where it can be read: beside what it names, clear of curves, handles and other names.
export interface Blot { x: number; y: number; r: number; weight?: number; /** Kept clear only on a quiet graph, whose names stand closer. */ quiet?: boolean; /** Part of a number, which a name on a plate would hide. */ number?: boolean }
export interface Spot { x: number; y: number; anchor: 'start' | 'middle' | 'end'; cost?: number }
export interface Label { id: string; text: string; size: number; spots: Spot[]; /** Half its height as a share of its size: less for numbers, which have nothing under the line. */ half?: number; /** How wide it is, where it is not set in the names' type. */ wide?: number; /** The point it names. It then stands nearer to that one than to any other that is named. */ of?: { x: number; y: number }; /** Its text in lines, one under the other. */ lines?: string[]; /** What it becomes once none of its places is clear, and then stays. */ more?: Label }
/** Where a label stands, as which of its two selves, whether a line or another name still lies behind it there, whether it hides a number,
 *  and whether it had to be put over something it should keep clear of. */
export interface Placed extends Spot { index: number; label: Label; over: boolean; hides: boolean; crowded: boolean }
export interface Box { x1: number; y1: number; x2: number; y2: number }

/** How wide a letter of the names' type is, near enough that nothing has to be measured on the page. */
const wideOf = (letter: string) => (/[ijlI.,'’():;|!]/.test(letter) ? 0.3 : /[ frt\-1]/.test(letter) ? 0.4 : /[mwMW]/.test(letter) ? 0.9 : /[A-Z0-9=+−]/.test(letter) ? 0.68 : 0.6)

export const widthOf = (text: string, size: number) => [...text].reduce((sum, letter) => sum + wideOf(letter), 0) * size

/** The same for maths, whose digits are all half as wide as they are tall. */
export const mathsWidth = (text: string, size: number) => [...text].reduce((sum, letter) => sum + (/[ .i]/.test(letter) ? 0.28 : /[st]/.test(letter) ? 0.4 : /[0-9]/.test(letter) ? 0.5 : letter === '\u2212' ? 0.78 : letter === '°' ? 0.38 : 0.56), 0) * size

const across = ({ wide, lines, text, size }: Label) => wide ?? Math.max(...(lines ?? [text]).map(line => widthOf(line, size)))

function boxOf(label: Label, spot: Spot, wide = across(label)): Box {
  const x1 = spot.anchor === 'start' ? spot.x : spot.anchor === 'end' ? spot.x - wide : spot.x - wide / 2
  const half = label.size * (label.half ?? 0.52) - firstLine(label)
  return { x1, x2: x1 + wide, y1: spot.y - half, y2: spot.y + half }
}

const meet = (a: Box, b: Box) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1

/** Whether a name sticks out at the left or the right by more than its width can be wrong. */
const isOutside = (place: Placed, edge: Box) => {
  const { x1, x2 } = boxOf(place.label, place)
  return x1 < edge.x1 - 4 || x2 > edge.x2 + 4
}

/** What stands behind a name that a line runs through, in the page's own colour. */
export function plateOf(place: Placed) {
  const { x1, x2, y1, y2 } = boxOf(place.label, place)
  return { x: x1 - 4, y: y1 - 1, width: x2 - x1 + 8, height: y2 - y1 + 2, rx: 6 }
}

/** The eight places round a point, nearest the top first. */
export const around = (x: number, y: number, far: number): Spot[] => [
  { x, y: y - far, anchor: 'middle' },
  { x: x + far * 0.78, y: y - far * 0.78, anchor: 'start', cost: 1 },
  { x: x - far * 0.78, y: y - far * 0.78, anchor: 'end', cost: 2 },
  { x: x + far, y, anchor: 'start', cost: 2 },
  { x: x + far * 0.78, y: y + far * 0.78, anchor: 'start', cost: 3 },
  { x, y: y + far, anchor: 'middle', cost: 4 },
  { x: x - far, y, anchor: 'end', cost: 4 },
  { x: x - far * 0.78, y: y + far * 0.78, anchor: 'end', cost: 5 },
]

const TURNS = [90, 50, 130, 0, 180, 25, 155, -50, -130, -25, -155, -90].map(turn => [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)] as const)
/** More places round a point and further out, so a name finds the gap between two lines that meet near it. */
export const allAround = (x: number, y: number, far: number): Spot[] => [1, 1.3, 1.7].flatMap((more, ring) => TURNS.map(([across, up], i): Spot => (
  { x: x + across * far * more, y: y - up * far * more, anchor: Math.abs(across) < 0.3 ? 'middle' : across > 0 ? 'start' : 'end', cost: ring * 7 + i * 0.6 })))

const gapTo = (box: Box, { x, y }: { x: number; y: number }) => Math.hypot(Math.max(box.x1 - x, 0, x - box.x2), Math.max(box.y1 - y, 0, y - box.y2))

/** Under this a label only comes near something, and lies over nothing. */
const CLEAR = 24

/** From one line of a name to the next, as a share of its size. */
export const NEXT = 1.2
/** How far the middle of a label's first line stands from the middle of all of it. */
export const firstLine = ({ lines, size }: Label) => (((lines?.length ?? 1) - 1) * NEXT * size) / -2

/** A name in two lines of about the same length, broken the same whatever number it ends in, so it never breaks anew in a drag. */
export function folded(words: string, ending: string, longest: string, size: number): string[] | undefined {
  const parts = words.split(' ')
  if (parts.length < 2 || widthOf(words + longest, size) < 9 * size) return undefined
  return parts.slice(1)
    .map((_, i) => [parts.slice(0, i + 1).join(' '), parts.slice(i + 1).join(' ')] as const)
    .map(([first, second]) => ({ lines: [first, second + ending], wide: Math.max(widthOf(first, size), widthOf(second + longest, size)) }))
    .reduce((one, other) => (other.wide < one.wide ? other : one)).lines
}

/** The same, where the last `even` labels matter alike: when one of them finds no clear place they are put in the other way
 *  round, and the way that leaves fewer of them over something stays. */
export function placeEvenly(labels: Label[], even: number, blots: Blot[], edge: Box, kept: Map<string, number>): Record<string, Placed> {
  const last = labels.slice(labels.length - even)
  const crowded = (placed: Record<string, Placed>) => last.filter(({ id }) => placed[id]!.crowded).length
  const back = new Map(kept)
  const first = placeLabels(labels, blots, edge, kept)
  if (even < 2 || !crowded(first)) return first
  const other = placeLabels([...labels.slice(0, labels.length - even), ...[...last].reverse()], blots, edge, back)
  if (crowded(other) >= crowded(first)) return first
  for (const [id, index] of back) kept.set(id, index)
  return other
}

/** The best spot for each label, in order. `kept` holds what each had, so a name moves only for a good reason. */
export function placeLabels(labels: Label[], blots: Blot[], edge: Box, kept: Map<string, number>): Record<string, Placed> {
  const taken: Box[] = []
  const out: Record<string, Placed> = {}
  const named = labels.flatMap(({ of }) => of ?? [])
  const best = (label: Label, id = label.id): Placed => {
    const wide = across(label)
    let least = { index: 0, cost: Infinity, met: 0 }
    label.spots.forEach((spot, index) => {
      const box = boxOf(label, spot, wide)
      const own = (spot.cost ?? 0) - (kept.get(id) === index ? 8 : 0)
      let cost = own
      cost += 20 * (Math.max(0, edge.x1 - box.x1) + Math.max(0, box.x2 - edge.x2) + Math.max(0, edge.y1 - box.y1) + Math.max(0, box.y2 - edge.y2))
      for (const other of taken) {
        const wide = Math.min(box.x2, other.x2) - Math.max(box.x1, other.x1) + 6
        const tall = Math.min(box.y2, other.y2) - Math.max(box.y1, other.y1) + 4
        if (wide > 0 && tall > 0) cost += 400 + wide * tall
      }
      for (const blot of blots) {
        const reach = blot.r + 4
        // Most are nowhere near, and this runs for every one of them at every picture of a drag.
        if (blot.x < box.x1 - reach || blot.x > box.x2 + reach || blot.y < box.y1 - reach || blot.y > box.y2 + reach) continue
        const gap = gapTo(box, blot) - blot.r
        if (gap < 4) cost += (4 - gap) * (blot.weight ?? 3) * (blot.number && id !== label.id ? 2.5 : 1)
      }
      if (label.of && named.some(other => gapTo(box, other) < gapTo(box, label.of!) - 1)) cost += 390
      if (cost < least.cost) least = { index, cost, met: cost - own }
    })
    kept.set(id, least.index)
    const spot = label.spots[least.index]!
    const { x1, x2, y1, y2 } = boxOf(label, spot, wide)
    const under = blots.filter(({ x, y, r }) => x > x1 - r && x < x2 + r && y > y1 - r + 4 && y < y2 + r - 4)
    // The axes are thin and pale enough to read a name over, so only what weighs more is in its way.
    return { ...spot, index: least.index, label, over: under.some(({ weight = 3 }) => weight >= 3) || taken.some(other => meet({ x1, x2, y1, y2 }, other)), hides: under.some(({ number }) => number), crowded: least.met >= CLEAR }
  }
  for (const label of labels) {
    const more = label.more && `${label.id} more`
    let place = best(label)
    if (more && (kept.has(more) || place.over || isOutside(place, edge))) {
      const other = best(label.more!, more)
      if (!other.hides || place.hides || isOutside(place, edge)) place = other
    }
    out[label.id] = place
    taken.push(boxOf(place.label, place))
  }
  return out
}
