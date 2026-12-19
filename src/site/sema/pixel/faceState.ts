/**
 * Sema's face contract (E1, 2026-12-09). Read this before touching anything that moves Sema's eyes or mouth.
 *
 * 1. Every eye and mouth pixel is a pure function of one small discrete FaceState: the expression and state shown,
 *    a gaze cell, a lid position, a stretch cell (with its pull direction cell), a poke cell, the mouth springs as
 *    cells, and the drawing size. The renderer keys a cache on that state: the same state always gives the same
 *    pixels, and the face cannot change at all unless the state does.
 * 2. This module is the ONE place a continuous value becomes a cell. Nothing else hands the face drawing a
 *    continuous number: the renderer draws from cell centres only (`FaceState` below), never from the live values.
 * 3. Every continuous input crosses into a cell with hysteresis: a value has to move most of a cell past the edge
 *    before the cell changes, so a value that wobbles around an edge can never flip the face back and forth. The
 *    gaze also never goes back into a cell it left less than RETURN_SEC ago; a pointer that really turns back is
 *    followed by stepping past that cell once the window is over, never by flicking into it and out again. Two
 *    gaze cells can draw the same pixels on a small grid, so the renderer also never shows again, within RETURN_SEC,
 *    a face whose pixels it left when only the gaze has moved.
 * 4. The idle drift of the head (bloub `liveliness`) turns the head and its shading but never reaches the face: the
 *    gaze cell is taken from the gaze the head is MEANT to have (the state's own gaze, a look target, or the pointer).
 * 5. Pointer input reaches the eyes only while Sema is following (PixelSema decides that in one place, `lookSource`).
 *
 * Motion stays: blinks run through their phases, glances and follow glide cell by cell, a poke squashes and springs
 * back, a pull stretches. They just step through cells instead of creeping through rounding edges.
 */
import type { HeadGaze } from '../bloub/face'

/** Degrees per gaze cell. About one art pixel of eye travel at every size Sema is drawn. */
export const GAZE_CELL = 4
/** How far past a cell's edge (as a part of a cell) an input must go before the cell changes. */
export const BAND = 0.3
/** The gaze never goes back into the cell it just left within this many seconds. */
export const RETURN_SEC = 0.3

/** A continuous value on a grid of `size`, offset by `origin`, changing cell only past the hysteresis band. */
export class GridCell {
  idx: number | null = null
  constructor(readonly size: number, readonly band = BAND) {}
  next(x: number, origin = 0): number {
    if (!Number.isFinite(x)) return this.idx ?? 0
    const rel = (x - origin) / this.size
    if (this.idx === null || Math.abs(rel - this.idx) > 0.5 + this.band) this.idx = Math.round(rel)
    return this.idx
  }
  reset() { this.idx = null }
}

/** One gaze axis: hysteresis, and no going back into any cell it left less than RETURN_SEC ago. */
export class GazeAxis {
  private cell = new GridCell(GAZE_CELL)
  private leftAt = new Map<number, number>()
  next(deg: number, now: number): number {
    const before = this.cell.idx
    const after = this.cell.next(deg)
    if (before === null || after === before) return after
    const left = this.leftAt.get(after)
    if (left !== undefined && now - left < RETURN_SEC) {
      this.cell.idx = before
      return before
    }
    this.leftAt.set(before, now)
    for (const [cell, at] of this.leftAt) if (now - at >= RETURN_SEC) this.leftAt.delete(cell)
    return after
  }
}

/** The mouth and lid springs the face reads, as their live value and the target they are settling on. */
export interface RigSprings {
  width: { x: number; goal: number }
  curve: { x: number; goal: number }
  open: { x: number; goal: number }
  skew: { x: number; goal: number }
  arch: { x: number; goal: number }
  lids: { x: number; goal: number }
}
export type RigName = keyof RigSprings
/** Cell size of each spring. The cells sit on the spring's target, so a settled face is exactly the target face. */
const RIG_STEP: Record<RigName, number> = {
  width: 0.02, curve: 0.015, open: 0.025, skew: 0.01, arch: 0.1, lids: 0.1,
}
const RIG_NAMES = Object.keys(RIG_STEP) as RigName[]

export interface FaceInputs {
  /** The face key the rig shows (expression, a drag face or a touch face). */
  key: string
  stateId: string
  /** 0..1 how far the state morph has run. */
  morph: number
  /** The gaze the head is meant to have, idle drift excluded. */
  gaze: HeadGaze
  /** Blink lid, 1 open, 0 shut. */
  lid: number
  /** Each eye's size and tilt (they change only while an expression morphs), and how far its own lid is open. */
  eyes: readonly { w: number; h: number; tilt?: number; open: number }[]
  split: number
  pokeY: number
  stretch: number
  angle: number
  dragging: boolean
}

/** The discrete face. Every number in here is a cell centre. */
export interface FaceState {
  key: string
  stateId: string
  morph: number
  gaze: HeadGaze
  /** Each eye in shares of the head's radius, its tilt in degrees, and how far its lid is open with the blink in it. */
  eyes: { w: number; h: number; tilt: number; open: number }[]
  split: number
  pokeX: number
  pokeY: number
  stretch: number
  angle: number
  dragging: boolean
  talk: number
}

/** A blink runs through this many lid positions each way, so the lid is seen to fall. */
const LID_STEP = 1 / 4
/** Cell sizes of an eye while its expression morphs: about half an art pixel, and a few degrees. */
const EYE_STEP = { w: .04, h: .04, tilt: 4 } as const
type EyePart = keyof typeof EYE_STEP

/** Turns the live face inputs into the discrete FaceState. The only place that quantizes the face. */
export class FaceQuantizer {
  private yaw = new GazeAxis()
  private pitch = new GazeAxis()
  private roll = new GridCell(GAZE_CELL)
  private poke = new GridCell(0.04)
  private stretchCell = new GridCell(0.02)
  private angleCell = new GridCell(Math.PI / 16)
  private talkCell = new GridCell(0.05)
  private morph = 0
  private eyeCells = [0, 1].map(() => ({ w: new GridCell(EYE_STEP.w), h: new GridCell(EYE_STEP.h), tilt: new GridCell(EYE_STEP.tilt) }))
  private lidCells = [0, 1].map(() => new GridCell(LID_STEP, .1))
  private splitCell = new GridCell(1)
  private lastEyes: FaceInputs['eyes'] = []
  private meanCell = new GridCell(4)
  private centreX = new GridCell(0.25)
  private centreY = new GridCell(0.25)
  private rigCells = Object.fromEntries(RIG_NAMES.map(n => [n, new GridCell(RIG_STEP[n])])) as Record<RigName, GridCell>
  private lastStateId = ''

  /** The talk level, as a cell, for the mouth rig to aim at (so its targets are discrete too). */
  talk(x: number): number {
    return this.talkCell.next(x) * 0.05
  }

  step(inp: FaceInputs, now: number): FaceState {
    // A state's morph only runs forward, so its cell (quarters) only steps forward.
    if (inp.stateId !== this.lastStateId) { this.morph = 0; this.lastStateId = inp.stateId }
    this.morph = Math.max(this.morph, Math.min(4, Math.floor(inp.morph * 4 + 1e-9)))
    // A settled expression hands over the same eyes every frame, so they are already discrete: only a morph needs cells.
    const settled = inp.eyes === this.lastEyes
    this.lastEyes = inp.eyes
    const stretchIdx = this.stretchCell.next(inp.stretch - 1)
    const stretch = 1 + stretchIdx * 0.02
    const pokeY = 1 + this.poke.next(inp.pokeY - 1) * 0.04
    const gaze = {
      yaw: this.yaw.next(inp.gaze.yaw, now) * GAZE_CELL,
      pitch: this.pitch.next(inp.gaze.pitch, now) * GAZE_CELL,
      roll: this.roll.next(inp.gaze.roll) * GAZE_CELL,
    }
    return {
      key: inp.key,
      stateId: inp.stateId,
      morph: this.morph / 4,
      gaze,
      eyes: inp.eyes.map((eye, i) => {
        const cell = (part: EyePart) => {
          const c = this.eyeCells[i]![part], v = eye[part] ?? 0
          if (settled) { c.reset(); return v }
          return c.next(v) * EYE_STEP[part]
        }
        return { w: cell('w'), h: cell('h'), tilt: cell('tilt'), open: this.lidCells[i]!.next(Math.min(inp.lid, eye.open)) * LID_STEP }
      }),
      split: settled ? inp.split : this.splitCell.next(inp.split),
      pokeX: 1 / Math.sqrt(pokeY),
      pokeY,
      stretch,
      angle: stretch > 1 ? this.angleCell.next(inp.angle) * (Math.PI / 16) : 0,
      dragging: inp.dragging,
      talk: this.talkCell.idx === null ? 0 : this.talkCell.idx * 0.05,
    }
  }

  /** The head's mean radius as a cell (it changes with the head shape, never with breathing). */
  mean(mean: number): number {
    return this.meanCell.next(mean) * 4
  }

  /** Where the body's centre sits from the head's rest centre, in art pixels, as quarter-pixel cells. */
  centre(dx: number, dy: number): { x: number; y: number } {
    return { x: this.centreX.next(dx) * 0.25, y: this.centreY.next(dy) * 0.25 }
  }

  /** The mouth and lid springs as cells sitting on each spring's target. */
  rig(springs: RigSprings): Record<RigName, number> {
    const out = {} as Record<RigName, number>
    for (const n of RIG_NAMES) {
      const s = springs[n]
      out[n] = s.goal + this.rigCells[n].next(s.x, s.goal) * RIG_STEP[n]
    }
    return out
  }
}

/** A string that names the face exactly: the cache key, and what `data-sema-face` shows. */
export function faceKey(s: FaceState, rig: Record<RigName, number>, extra: string): string {
  const n = (v: number) => (Math.round(v * 1000) / 1000).toString()
  return [
    s.key, s.stateId, n(s.morph), `g${n(s.gaze.yaw)},${n(s.gaze.pitch)},${n(s.gaze.roll)}`, 
    s.eyes.map(e => `${n(e.w)}x${n(e.h)}/${n(e.tilt)}/${n(e.open)}`).join('&'), `w${n(s.split)}`,
    `p${n(s.pokeY)}`, `s${n(s.stretch)}@${n(s.angle)}`, s.dragging ? 'd' : '', `t${n(s.talk)}`,
    RIG_NAMES.map(k => n(rig[k])).join(','), extra,
  ].join('|')
}

/** True when two face keys differ in nothing but the gaze cell. */
export function sameApartFromGaze(a: string, b: string): boolean {
  const x = a.split('|'), y = b.split('|')
  return x.length === y.length && x.every((part, i) => i === 3 || part === y[i])
}
