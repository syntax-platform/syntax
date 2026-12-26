// What a hand is doing on a drawing, from when it comes down to when it is lifted. The mouse, a finger, a pen and the
// keyboard all go through here, so a tool does the same for each.
import { newId } from '../model'
import type { Tools } from '../tools'
import { cornerAt, far, inside, markAt, moveCorner, moveMark, nextName, same, snap, type Mark, type Pt } from './shapes'

export type Doing =
  | { k: 'point' | 'axes'; at: Pt }
  | { k: 'line' | 'circle'; a: Pt; b: Pt; second: boolean }
  | { k: 'erase'; ids: ReadonlySet<string> }
  | { k: 'corner'; from: Pt; to: Pt }
  | { k: 'carry'; ids: ReadonlySet<string>; from: Pt; by: Pt; free: boolean }
  | { k: 'frame'; a: Pt; b: Pt }

export interface Reach {
  /** How near counts, in squares. */
  near: number
  /** Alt is held: nothing snaps. */
  free?: boolean
}

const whole = (p: Pt): Pt => [Math.round(p[0]), Math.round(p[1])]
const halves = (p: Pt): Pt => [Math.round(p[0] * 2) / 2, Math.round(p[1] * 2) / 2]
const place = (p: Pt, marks: readonly Mark[], { near, free }: Reach): Pt => (free ? p : snap(p, marks, near))

/** `first` is where a line or a circle was begun with a press of its own. */
export function begin(tools: Tools, marks: readonly Mark[], chosen: ReadonlySet<string>, first: Pt | null, p: Pt, reach: Reach): { doing: Doing | null; chosen: ReadonlySet<string> } {
  const none: ReadonlySet<string> = new Set()
  switch (tools.tool) {
    case 'point': return { doing: { k: 'point', at: place(p, marks, reach) }, chosen: none }
    case 'axes': return { doing: { k: 'axes', at: whole(p) }, chosen: none }
    case 'line': case 'circle': {
      const at = place(p, marks, reach)
      return { doing: { k: tools.tool, a: first ?? at, b: at, second: first !== null }, chosen: none }
    }
    case 'eraser': return { doing: { k: 'erase', ids: rubbed(new Set(), marks, p, reach.near) }, chosen: none }
    case 'move': {
      const on = markAt(marks, p, reach.near)
      if (on && chosen.size > 1 && chosen.has(on.id)) return { doing: carry(marks, chosen, p), chosen }
      const corner = cornerAt(marks, p, reach.near)
      if (corner && on?.t !== 'label' && on?.t !== 'ink') return { doing: { k: 'corner', from: corner, to: corner }, chosen: new Set(on ? [on.id] : []) }
      if (on) return { doing: carry(marks, new Set([on.id]), p), chosen: new Set([on.id]) }
      return { doing: { k: 'frame', a: p, b: p }, chosen: none }
    }
    default: return { doing: null, chosen }
  }
}

const carry = (marks: readonly Mark[], ids: ReadonlySet<string>, from: Pt): Doing =>
  ({ k: 'carry', ids, from, by: [0, 0], free: marks.every(mark => !ids.has(mark.id) || mark.t === 'ink' || mark.t === 'label') })

/** The eraser takes a whole line of ink or a whole shape. Axes lie under everything, so they go only when nothing else is there. */
function rubbed(ids: ReadonlySet<string>, marks: readonly Mark[], p: Pt, near: number): ReadonlySet<string> {
  const on = markAt(marks.filter(mark => !ids.has(mark.id) && (mark.t !== 'axes' || !ids.size)), p, near)
  return on ? new Set([...ids, on.id]) : ids
}

export function goOn(doing: Doing, marks: readonly Mark[], p: Pt, reach: Reach): Doing {
  switch (doing.k) {
    case 'point': return { ...doing, at: place(p, marks, reach) }
    case 'axes': return { ...doing, at: whole(p) }
    case 'line': case 'circle': return { ...doing, b: place(p, marks, reach) }
    case 'erase': {
      const ids = rubbed(doing.ids, marks, p, reach.near)
      return ids === doing.ids ? doing : { ...doing, ids }
    }
    case 'corner': return { ...doing, to: place(p, moveCorner(marks, doing.from, [NaN, NaN]).filter((mark, i) => mark === marks[i]), reach) }
    case 'carry': {
      const by: Pt = [p[0] - doing.from[0], p[1] - doing.from[1]]
      const axes = marks.some(mark => mark.t === 'axes' && doing.ids.has(mark.id))
      return { ...doing, by: doing.free || reach.free ? by : axes ? whole(by) : halves(by) }
    }
    case 'frame': return { ...doing, b: p }
  }
}

/** The drawing with what the hand is doing done. */
export function done(doing: Doing, marks: readonly Mark[], tools: Tools): Mark[] {
  const { colour, dashed } = tools
  switch (doing.k) {
    case 'point':
      return marks.some(mark => mark.t === 'point' && same(mark.at, doing.at)) ? [...marks] : [...marks, { id: newId(), colour, t: 'point', at: doing.at, name: nextName(marks) }]
    // There is one pair of axes: put down again, they move.
    case 'axes': return [...marks.filter(mark => mark.t !== 'axes'), { id: newId(), colour: 'ink', t: 'axes', at: doing.at, step: tools.step }]
    case 'line': return same(doing.a, doing.b) ? [...marks] : [...marks, { id: newId(), colour, t: 'line', a: doing.a, b: doing.b, whole: tools.whole, dashed }]
    case 'circle': return same(doing.a, doing.b) ? [...marks] : [...marks, { id: newId(), colour, t: 'circle', c: doing.a, through: doing.b, dashed }]
    case 'erase': return marks.filter(mark => !doing.ids.has(mark.id))
    case 'corner': return same(doing.from, doing.to) ? [...marks] : moveCorner(marks, doing.from, doing.to)
    case 'carry': return far(doing.by, [0, 0]) ? marks.map(mark => (doing.ids.has(mark.id) ? moveMark(mark, doing.by) : mark)) : [...marks]
    case 'frame': return [...marks]
  }
}

export const framed = (doing: Doing, marks: readonly Mark[]): ReadonlySet<string> => new Set(doing.k === 'frame' ? inside(marks, doing.a, doing.b) : [])

/** Where the hand has hold, to be ringed and read out. */
export const holdOf = (doing: Doing | null): Pt | null =>
  !doing ? null : doing.k === 'point' || doing.k === 'axes' ? doing.at : doing.k === 'line' || doing.k === 'circle' ? doing.b : doing.k === 'corner' ? doing.to : null
