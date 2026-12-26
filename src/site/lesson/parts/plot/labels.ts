// Finds each name a place where it can be read: beside what it names, clear of curves, handles and other names.
export interface Blot { x: number; y: number; r: number; weight?: number; /** Kept clear only on a quiet graph, whose names stand closer. */ quiet?: boolean }
export interface Spot { x: number; y: number; anchor: 'start' | 'middle' | 'end'; cost?: number }
export interface Label { id: string; text: string; size: number; spots: Spot[]; /** Half its height as a share of its size: less for numbers, which have nothing under the line. */ half?: number; /** How wide it is, where it is not set in the names' type. */ wide?: number; /** The point it names. It then stands nearer to that one than to any other that is named. */ of?: { x: number; y: number } }
interface Box { x1: number; y1: number; x2: number; y2: number }

/** How wide a letter of the names' type is, near enough that nothing has to be measured on the page. */
const wideOf = (letter: string) => (/[ijlI.,'’():;|!]/.test(letter) ? 0.3 : /[ frt\-1]/.test(letter) ? 0.4 : /[mwMW]/.test(letter) ? 0.9 : /[A-Z0-9=+−]/.test(letter) ? 0.68 : 0.6)

export const widthOf = (text: string, size: number) => [...text].reduce((sum, letter) => sum + wideOf(letter), 0) * size

/** The same for maths, whose digits are all half as wide as they are tall. */
export const mathsWidth = (text: string, size: number) => [...text].reduce((sum, letter) => sum + (/[ .i]/.test(letter) ? 0.28 : /[st]/.test(letter) ? 0.4 : /[0-9]/.test(letter) ? 0.5 : letter === '\u2212' ? 0.78 : letter === '°' ? 0.38 : 0.56), 0) * size

function boxOf(label: Label, spot: Spot, wide: number): Box {
  const x1 = spot.anchor === 'start' ? spot.x : spot.anchor === 'end' ? spot.x - wide : spot.x - wide / 2
  return { x1, x2: x1 + wide, y1: spot.y - label.size * (label.half ?? 0.52), y2: spot.y + label.size * (label.half ?? 0.52) }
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

const gapTo = (box: Box, { x, y }: { x: number; y: number }) => Math.hypot(Math.max(box.x1 - x, 0, x - box.x2), Math.max(box.y1 - y, 0, y - box.y2))

/** Under this a label only comes near something, and lies over nothing. */
const CLEAR = 24

/** The best spot for each label, in order. `kept` holds what each had, so a name moves only for a good reason. `over`
 *  is given those that had to be put over something. */
export function placeLabels(labels: Label[], blots: Blot[], edge: Box, kept: Map<string, number>, over?: Set<string>): Record<string, Spot> {
  const taken: Box[] = []
  const out: Record<string, Spot> = {}
  const named = labels.flatMap(({ of }) => of ?? [])
  for (const label of labels) {
    let best = { index: 0, cost: Infinity, met: 0 }
    const wide = label.wide ?? widthOf(label.text, label.size)
    label.spots.forEach((spot, index) => {
      const box = boxOf(label, spot, wide)
      const own = (spot.cost ?? 0) - (kept.get(label.id) === index ? 8 : 0)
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
        if (gap < 4) cost += (4 - gap) * (blot.weight ?? 3)
      }
      if (label.of && named.some(other => gapTo(box, other) < gapTo(box, label.of!) - 1)) cost += 390
      if (cost < best.cost) best = { index, cost, met: cost - own }
    })
    kept.set(label.id, best.index)
    out[label.id] = label.spots[best.index]!
    if (best.met >= CLEAR) over?.add(label.id)
    taken.push(boxOf(label, label.spots[best.index]!, wide))
  }
  return out
}
