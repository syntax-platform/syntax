/**
 * Sema's face contract (E1 and S11, 2026-12-09). Read this before touching anything that moves Sema's eyes, mouth or cheeks.
 *
 * 1. Every eye, mouth and cheek pixel is a pure function of one small discrete FaceState: the expression and state shown,
 *    an eye gaze cell, a face turn cell, a blink phase (five lid steps), a stretch cell (with its pull direction cell), a poke cell, the
 *    mouth and cheek springs as cells, and the drawing size. The renderer keys a cache on that state: the same state
 *    always gives the same pixels, and the face cannot change at all unless the state does.
 * 2. This module is the ONE place a continuous value becomes a cell. Nothing else hands the face drawing a continuous
 *    number: the renderer draws from cell centres only (`FaceState` below), never from the live values.
 * 3. Every continuous input crosses into a cell with hysteresis: a value has to move most of a cell past the edge before
 *    the cell changes, so a value that wobbles around an edge can never flip the face back and forth. The gaze also never
 *    goes back into a cell it left less than RETURN_SEC ago, and the renderer never shows again, within RETURN_SEC, a face
 *    whose pixels it left when only the gaze moved.
 * 4. The idle drift of the head (bloub `liveliness`) turns the head and its shading but never reaches the face: the gaze
 *    cell is taken from the gaze the head is MEANT to have (the state's own gaze, a look target, or the pointer).
 * 5. Pointer input reaches the eyes only while Sema is following (PixelSema decides that in one place).
 * 6. (S11) The face sits on a fixed origin: the head's art grid is anchored on the head's rest centre, so the face is
 *    always drawn at the same sub-pixel phase and only ever moves by whole art pixels. Breathing, drift and a hover
 *    squash change the body around it, never how a face feature rounds.
 * 7. (S11) Two gaze grids. The eyes step on fine EYE_CELL cells (about a fifth of an art pixel of eye travel), so a glance
 *    or a follow has in-between steps: the eye changes shape a column at a time and moves a pixel at a time exactly when
 *    its true place crosses a pixel. The mouth and the cheeks turn on the coarse TURN_CELL cells, so the small looks of
 *    a hover or a glance move the eyes alone; mouth and cheeks change only with the expression, a blink-free big turn,
 *    or a pull.
 *
 * Motion stays: blinks run through their phases, glances and follow glide cell by cell, a poke squashes and springs
 * back, a pull stretches. They step through cells instead of creeping through rounding edges.
 */
import type { HeadGaze } from '../bloub/face'

/**
 * Degrees per cue cell: the grid choreography names a gaze in (the profile Sema engine, D1). A cue on this grid is a
 * look target; the eyes then glide to it on the finer EYE_CELL grid.
 */
export const GAZE_CELL = 4
/** Degrees per eye gaze cell: about a fifth of an art pixel of eye travel at every size Sema is drawn. */
export const EYE_CELL = 1
/** Degrees per face turn cell: the grid the mouth and cheeks turn on. Wider than any hover look on Home (about 6 degrees). */
export const TURN_CELL = 8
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
  private cell: GridCell
  private leftAt = new Map<number, number>()
  constructor(size = EYE_CELL) { this.cell = new GridCell(size) }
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

/** The mouth, lid and cheek springs the face reads, as their live value and the target they are settling on. */
export interface RigSprings {
  width: { x: number; goal: number }
  curve: { x: number; goal: number }
  open: { x: number; goal: number }
  skew: { x: number; goal: number }
  arch: { x: number; goal: number }
  lids: { x: number; goal: number }
  drop: { x: number; goal: number }
  dragX: { x: number; goal: number }
  dragY: { x: number; goal: number }
  blush: { x: number; goal: number }
}
export type RigName = keyof RigSprings
/** Cell size of each spring. The cells sit on the spring's target, so a settled face is exactly the target face. */
const RIG_STEP: Record<RigName, number> = {
  width: 0.02, curve: 0.015, open: 0.025, skew: 0.01, arch: 0.1, lids: 0.1, drop: 0.02, dragX: 0.01, dragY: 0.01, blush: 0.1,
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
  /**
   * The eyes for a gaze cell and blink phase: capsule half sizes in bloub units (they change only while an expression
   * morphs), whether each eye is shown, and the capsule's outline (a settled expression always draws the same one).
   */
  eyes: (gaze: HeadGaze, lid: number) => { hw: number; hh: number; shown: boolean; shape: string }[]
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
  /** Where the eyes look, on EYE_CELL cells. */
  gaze: HeadGaze
  /** Where the mouth and cheeks face, on TURN_CELL cells. */
  turn: HeadGaze
  /** The blink phase, 0 open to BLINK_LIDS.length - 1 shut. */
  blink: number
  lid: number
  eyes: { hw: number; hh: number; shown: boolean }[]
  pokeX: number
  pokeY: number
  stretch: number
  angle: number
  dragging: boolean
  talk: number
}

/**
 * The lid openness of each blink phase. A blink closes in about 80 ms and opens in about 100 ms, so five phases give it
 * eight drawn steps at 60 Hz (more on a faster display), as smooth as before E1, while the face stays a pure function of
 * the phase: the lid only ever runs one way through a blink, so a phase can never flicker.
 */
export const BLINK_LIDS = [1, 0.75, 0.5, 0.25, 0] as const

/** The phase whose lid is nearest; open needs the lid all but open, so a resting eye is never a phase in. */
export function blinkPhase(lid: number): number {
  return lid >= 0.875 ? 0 : lid >= 0.625 ? 1 : lid >= 0.375 ? 2 : lid >= 0.125 ? 3 : 4
}

/** Turns the live face inputs into the discrete FaceState. The only place that quantizes the face. */
export class FaceQuantizer {
  private yaw = new GazeAxis(EYE_CELL)
  private pitch = new GazeAxis(EYE_CELL)
  private roll = new GridCell(EYE_CELL)
  private turnYaw = new GazeAxis(TURN_CELL)
  private turnPitch = new GazeAxis(TURN_CELL)
  private poke = new GridCell(0.04)
  private stretchCell = new GridCell(0.02)
  private angleCell = new GridCell(Math.PI / 16)
  private talkCell = new GridCell(0.05)
  private morph = 0
  private eyeCells = [0, 1].map(() => ({ hw: new GridCell(1), hh: new GridCell(1) }))
  private eyeShapes: string[] = []
  private meanCell = new GridCell(4)
  private leastCell = new GridCell(4)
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
    const blink = blinkPhase(inp.lid)
    const stretchIdx = this.stretchCell.next(inp.stretch - 1)
    const stretch = 1 + stretchIdx * 0.02
    const pokeY = 1 + this.poke.next(inp.pokeY - 1) * 0.04
    const gaze = {
      yaw: this.yaw.next(inp.gaze.yaw, now) * EYE_CELL,
      pitch: this.pitch.next(inp.gaze.pitch, now) * EYE_CELL,
      roll: this.roll.next(inp.gaze.roll) * EYE_CELL,
    }
    const turn = {
      yaw: this.turnYaw.next(inp.gaze.yaw, now) * TURN_CELL,
      pitch: this.turnPitch.next(inp.gaze.pitch, now) * TURN_CELL,
      // The head's lean (roll) does not follow a look; it changes only with the state, so it keeps the fine cell.
      roll: gaze.roll,
    }
    return {
      key: inp.key,
      stateId: inp.stateId,
      morph: this.morph / 4,
      gaze,
      turn,
      blink,
      lid: BLINK_LIDS[blink]!,
      // A settled expression draws one fixed capsule, so its exact size is already discrete; only while the expression
      // morphs (the capsule changes frame to frame) does the size go through cells.
      eyes: inp.eyes(gaze, BLINK_LIDS[blink]!).map((e, i) => {
        const cells = this.eyeCells[i]!, settled = this.eyeShapes[i] === e.shape
        this.eyeShapes[i] = e.shape
        if (settled) { cells.hw.reset(); cells.hh.reset() }
        return { hw: settled ? e.hw : cells.hw.next(e.hw), hh: settled ? e.hh : cells.hh.next(e.hh), shown: e.shown }
      }),
      pokeX: 1 / Math.sqrt(pokeY),
      pokeY,
      stretch,
      angle: stretch > 1 ? this.angleCell.next(inp.angle) * (Math.PI / 16) : 0,
      dragging: inp.dragging,
      talk: this.talkCell.idx === null ? 0 : this.talkCell.idx * 0.05,
    }
  }

  /** The head silhouette's mean and least radius as cells (they change with the head shape, never with breathing). */
  shape(mean: number, least: number): { mean: number; least: number } {
    return { mean: this.meanCell.next(mean) * 4, least: Number.isFinite(least) ? this.leastCell.next(least) * 4 : mean }
  }

  /** The mouth, lid and cheek springs as cells sitting on each spring's target. */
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
    s.key, s.stateId, n(s.morph),
    // The gaze and the turn share one field: `sameApartFromGaze` treats both as "only the look moved".
    `g${n(s.gaze.yaw)},${n(s.gaze.pitch)},${n(s.gaze.roll)}t${n(s.turn.yaw)},${n(s.turn.pitch)},${n(s.turn.roll)}`, `b${s.blink}`,
    s.eyes.map(e => `${e.shown ? '' : 'x'}${n(e.hw)}x${n(e.hh)}`).join('/'),
    `p${n(s.pokeY)}`, `s${n(s.stretch)}@${n(s.angle)}`, s.dragging ? 'd' : '', `t${n(s.talk)}`,
    RIG_NAMES.map(k => n(rig[k])).join(','), extra,
  ].join('|')
}

/** True when two face keys differ in nothing but the look (the gaze and turn cells). */
export function sameApartFromGaze(a: string, b: string): boolean {
  const x = a.split('|'), y = b.split('|')
  return x.length === y.length && x.every((part, i) => i === 3 || part === y[i])
}
