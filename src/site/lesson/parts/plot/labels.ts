// Finds each name a place where it can be read: beside what it names, clear of curves, handles and other names.
export interface Blot { x: number; y: number; r: number; weight?: number }
export interface Spot { x: number; y: number; anchor: 'start' | 'middle' | 'end'; cost?: number }
export interface Label { id: string; text: string; size: number; spots: Spot[] }
interface Box { x1: number; y1: number; x2: number; y2: number }

/** How wide a letter of the names' type is, near enough that nothing has to be measured on the page. */
const wideOf = (letter: string) => (/[ijlI.,'’():;|!]/.test(letter) ? 0.3 : /[ frt\-1]/.test(letter) ? 0.4 : /[mwMW]/.test(letter) ? 0.9 : /[A-Z0-9=+−]/.test(letter) ? 0.68 : 0.6)

function boxOf(label: Label, spot: Spot, wide: number): Box {
  const x1 = spot.anchor === 'start' ? spot.x : spot.anchor === 'end' ? spot.x - wide : spot.x - wide / 2
  return { x1, x2: x1 + wide, y1: spot.y - label.size * 0.52, y2: spot.y + label.size * 0.52 }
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

/** The best spot for each label, in order, and how crowded it is there. `kept` holds what each had, so a name moves only for a good reason. */
export function placeLabels(labels: Label[], blots: Blot[], edge: Box, kept: Map<string, number>): Record<string, Spot & { crowded: number }> {
  const taken: Box[] = []
  const out: Record<string, Spot & { crowded: number }> = {}
  for (const label of labels) {
    let best = { index: 0, cost: Infinity }
    const wide = [...label.text].reduce((sum, letter) => sum + wideOf(letter), 0) * label.size
    label.spots.forEach((spot, index) => {
      const box = boxOf(label, spot, wide)
      let cost = (spot.cost ?? 0) - (kept.get(label.id) === index ? 8 : 0)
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
        const gap = Math.hypot(Math.max(box.x1 - blot.x, 0, blot.x - box.x2), Math.max(box.y1 - blot.y, 0, blot.y - box.y2)) - blot.r
        if (gap < 4) cost += (4 - gap) * (blot.weight ?? 3)
      }
      if (cost < best.cost) best = { index, cost }
    })
    kept.set(label.id, best.index)
    out[label.id] = { ...label.spots[best.index]!, crowded: best.cost }
    taken.push(boxOf(label, label.spots[best.index]!, wide))
  }
  return out
}
