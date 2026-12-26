// Where the rover goes: its steps as drives, which run through their corners in one curve, and as turns on the spot.
import type { RoverRun, RoverStep } from '@syntax-platform/course'

const WAYS = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const
export const wayOf = (faces: number) => WAYS[((faces % 4) + 4) % 4]!

/** How long the rover is, in roads. Of its own length: half the way between its left and its right wheels, how far its
    front and back wheels stand from its middle one, and how large they are. */
export const SIZE = 0.48
export const TRACK = 0.315
export const AXLE = 0.3
export const WHEEL = 0.165
/** Half the width of every road. */
export const HALF = 0.225

/** A place on the way, how it faces there (0 is north, a quarter to the right is one), and how its front and its back
    wheels are turned to stay on the way, in radians to the right. */
export interface Spot { x: number; y: number; turn: number; front: number; rear: number }
export interface Drive {
  does: 'drive'
  long: number
  at(gone: number): Spot
  /** Which step it carries out from where on, the places it comes through, and its curves. */
  lit: { at: number; step: number }[]
  places: { at: number; x: number; y: number }[]
  curves: { from: number; to: number; by: number }[]
  /** It ends where the road is closed or missing, and where it stands after that. */
  stops: { by: 'shut' | 'none'; back: number; edge: number } | null
}
export interface Spin { does: 'spin'; x: number; y: number; faces: number; by: number; step: number }
export interface Ask { does: 'ask'; step: number }
export type Leg = Drive | Spin | Ask

/** How far before a corner its curve begins, and how far behind it ends. */
const CUT = 0.24
/** One curve to the right, by equal parts of its length. It bends more and more, holds, and lets go, so nothing jerks. */
const curve = (() => {
  const [parts, eases] = [96, 0.36]
  const ease = (t: number) => { const at = Math.min(1, Math.max(0, t)); return at * at * (3 - 2 * at) }
  const bends = Array.from({ length: parts + 1 }, (_, i) => Math.min(ease(i / parts / eases), ease((1 - i / parts) / eases)))
  const turned = [0]
  for (let i = 0; i < parts; i++) turned.push(turned[i]! + (bends[i]! + bends[i + 1]!) / 2)
  const all = turned[parts]!
  const [ahead, aside] = [[0], [0]]
  for (let i = 0; i < parts; i++) {
    const way = ((turned[i]! + turned[i + 1]!) / 2 / all) * (Math.PI / 2)
    ahead.push(ahead[i]! + Math.cos(way)); aside.push(aside[i]! + Math.sin(way))
  }
  const unit = CUT / ahead[parts]!
  const long = parts * unit
  return { long, at(gone: number) {
    const place = Math.min(parts, Math.max(0, gone / unit))
    const i = Math.min(parts - 1, Math.floor(place))
    const of = (all: readonly number[]) => all[i]! + (all[i + 1]! - all[i]!) * (place - i)
    return { ahead: of(ahead) * unit, aside: of(aside) * unit, turn: of(turned) / all }
  } }
})()

/** It tries where the road is closed or missing: how far its middle gets past the last place, and where it stands then. */
const TRIES = { shut: { to: 0.255, back: 0.15 }, none: { to: HALF - AXLE * SIZE + 0.038, back: 0 } }

export function legsOf(steps: readonly RoverStep[], end: RoverRun['end'], start: { x: number; y: number; faces: number }): Leg[] {
  const legs: Leg[] = []
  let { x, y, faces } = start
  const fails = (at: number) => at === steps.length - 1 && steps[at]!.does === 'forward' && (end === 'shut' || end === 'none')
  const turns = (at: number) => steps[at]?.does === 'left' || steps[at]?.does === 'right'
  const past = (at: number) => { while (steps[at]?.does === 'ask') at += 1; return at }
  const by = (at: number) => (steps[at]!.does === 'left' ? -1 : 1)

  for (let i = 0; i < steps.length; ) {
    if (steps[i]!.does === 'ask') { legs.push({ does: 'ask', step: i }); i += 1; continue }
    if (turns(i)) { legs.push({ does: 'spin', x, y, faces, by: by(i), step: i }); faces += by(i); i += 1; continue }

    type Piece = { from: number; long: number; x: number; y: number; faces: number; by: number }
    const pieces: Piece[] = []
    const drive: Omit<Drive, 'at' | 'long'> = { does: 'drive', lit: [{ at: 0, step: i }], places: [], curves: [], stops: null }
    let line: Piece = { from: 0, long: 0, x, y, faces, by: 0 }
    const here = () => line.from + line.long
    for (;;) {
      if (fails(i)) {
        const tries = TRIES[end as 'shut' | 'none']
        drive.stops = { by: end as 'shut' | 'none', back: here() + tries.back, edge: here() + HALF - AXLE * SIZE }
        line.long += tries.to
        i += 1
        break
      }
      line.long += 1
      x += wayOf(faces)[0]; y += wayOf(faces)[1]
      const asked = i + 1
      const next = past(asked)
      if (steps[next]?.does === 'forward') {
        // What is asked between two roads is asked as it rolls.
        for (let n = asked; n < next; n++) drive.lit.push({ at: here() - 0.42 * (1 - (n - asked) / (next - asked)), step: n })
        drive.places.push({ at: here(), x, y })
        drive.lit.push({ at: here(), step: next })
        i = next
        continue
      }
      const after = turns(next) ? past(next + 1) : steps.length
      if (steps[after]?.does !== 'forward' || (fails(after) && end === 'none')) { drive.places.push({ at: here(), x, y }); i = asked; break }
      // On through the corner. The turn is lit for as long as it bends.
      line.long -= CUT
      const from = here()
      for (let n = asked; n < next; n++) drive.lit.push({ at: from - 0.34 * (1 - (n - asked) / (next - asked)), step: n })
      const to = from + curve.long
      const [dx, dy] = wayOf(faces)
      pieces.push(line, { from, long: curve.long, x: x - dx * CUT, y: y - dy * CUT, faces, by: by(next) })
      drive.curves.push({ from, to, by: by(next) })
      drive.places.push({ at: (from + to) / 2, x, y })
      drive.lit.push({ at: from, step: next })
      faces += by(next)
      const [ax, ay] = wayOf(faces)
      line = { from: to, long: -CUT, x: x + ax * CUT, y: y + ay * CUT, faces, by: 0 }
      for (let n = next + 1; n <= after; n++) drive.lit.push({ at: to + 0.13 * (n - next - 1), step: n })
      i = after
    }
    pieces.push(line)
    const on = (gone: number) => {
      const piece = pieces.reduce((is, one) => (gone >= one.from ? one : is))
      const [dx, dy] = wayOf(piece.faces)
      const along = gone - piece.from
      if (!piece.by) return { x: piece.x + dx * along, y: piece.y + dy * along, turn: piece.faces }
      const { ahead, aside, turn } = curve.at(along)
      const out = aside * piece.by
      return { x: piece.x + dx * ahead + dy * out, y: piece.y + dy * ahead - dx * out, turn: piece.faces + turn * piece.by }
    }
    // Its front and its back wheels both stay on the way, and it stands between them.
    const quarter = Math.PI / 2
    const at = (gone: number): Spot => {
      const [a, b] = [on(gone + AXLE * SIZE), on(gone - AXLE * SIZE)]
      const seen = Math.atan2(a.x - b.x, a.y - b.y) / quarter
      const turn = seen + 4 * Math.round(((a.turn + b.turn) / 2 - seen) / 4)
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, turn, front: (a.turn - turn) * quarter, rear: (b.turn - turn) * quarter }
    }
    legs.push({ ...drive, long: here(), at })
  }
  return legs
}

/** The steps without those that only led back to where it had been, facing as it had: the short way home. */
export function direct(run: RoverRun): RoverStep[] {
  const out: RoverStep[] = []
  const states: string[] = []
  const known = (at: readonly [number, number], faces: number) => {
    const state = [...at, ((faces % 4) + 4) % 4].join()
    const before = states.indexOf(state)
    if (before >= 0) { out.length = before; states.length = before }
    return state
  }
  for (const step of run.steps) if (step.does !== 'ask') { const state = known(step.at, step.faces); out.push(step); states.push(state) }
  if (run.end !== 'shut' && run.end !== 'none') known(run.at, run.faces)
  return out
}
