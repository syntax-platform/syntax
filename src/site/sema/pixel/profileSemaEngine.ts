/**
 * The profile Sema engine (D1, 2026-12-09): the choreography for the two Semas of the profile dropdown, the small one
 * inside the round profile button and the large one in the dropdown's header.
 *
 * It does not draw anything and it does not fork the renderer. A reaction name goes in; a timeline of cues comes out,
 * and each cue is what one PixelSema is told: its state, its expression, where it looks, and whether it blinks once.
 *
 * Every cue is a discrete face state in the sense of faceState.ts (E1): the gaze is given in whole gaze cells
 * (GAZE_CELL degrees each), never as a smooth number, the expression and state are names, and a blink is one blink
 * through the engine's lid, which the face reads as blink phases. Nothing here feeds a continuous value to the face;
 * PixelSema turns the cell gaze into its look target and the FaceQuantizer keeps it on those cells.
 *
 * Reactions:
 * - idle: both Semas at rest, the button Sema glancing around on its own, in the expression chosen in Settings.
 * - open: the button Sema perks up and looks down toward the panel; the header Sema greets with a blink and a happy
 *   look, then settles into "attend".
 * - attend: the open panel at rest: the header Sema looks at you in the chosen expression.
 * - row: a row is hovered or focused: the header Sema glances toward it.
 * - farewell: "Sign Out" or "Leave the Demo" is hovered or focused: a small sad look toward it.
 * - close: both settle back to idle.
 */
import type { SemaExpressionName, StateId } from '../bloub'
import { GAZE_CELL } from './faceState'

export type ProfileReactionName = 'idle' | 'open' | 'attend' | 'row' | 'farewell' | 'close'

export const PROFILE_REACTIONS: readonly ProfileReactionName[] = ['idle', 'open', 'attend', 'row', 'farewell', 'close']

/** A gaze in whole cells. Positive yaw looks toward the right of the screen, positive pitch looks up. */
export interface GazeCells {
  yaw: number
  pitch: number
}

export interface SemaCue {
  state: StateId
  expression: SemaExpressionName
  /** Where to look, in cells. null: the Sema keeps its own idle glance. */
  gaze: GazeCells | null
  /** Blink once when this cue starts. */
  blink: boolean
}

export interface ProfileSemaCues {
  button: SemaCue
  header: SemaCue
}

export interface ReactionStep {
  /** When this step starts, in ms after the reaction began. */
  atMs: number
  cues: ProfileSemaCues
}

export interface ReactionInput {
  /** The expression chosen in Settings: what both Semas show at rest. */
  rest: SemaExpressionName
  /** The row a row or farewell reaction looks at (0 is the top row). */
  row?: number
  /** How many rows the panel has. */
  rowCount?: number
}

/** How long the header Sema's happy greeting holds before it settles. */
export const GREET_MS = 1200

/** The furthest the look target reaches (PixelSema clamps yaw to 36 degrees and pitch to 30), in cells. */
const MAX_YAW_CELLS = Math.floor(36 / GAZE_CELL)
const MAX_PITCH_CELLS = Math.floor(30 / GAZE_CELL)

/** The button Sema looking down and to the left, toward the panel that opens under it. */
const BUTTON_TOWARD_PANEL: GazeCells = { yaw: -4, pitch: -4 }
/** The header Sema looking straight at you. */
const AT_YOU: GazeCells = { yaw: 0, pitch: 0 }

function clampCells(value: number, max: number): number {
  return Math.max(-max, Math.min(max, Math.round(value)))
}

/** The header Sema's glance toward a row: the rows sit below it and a little to its right. */
export function gazeTowardRow(row: number, rowCount: number): GazeCells {
  const count = Math.max(1, Math.round(rowCount))
  const index = Math.max(0, Math.min(count - 1, Math.round(row)))
  return {
    yaw: clampCells(2, MAX_YAW_CELLS),
    pitch: clampCells(-(3 + index * 2), MAX_PITCH_CELLS),
  }
}

function cue(state: StateId, expression: SemaExpressionName, gaze: GazeCells | null, blink = false): SemaCue {
  return { state, expression, gaze, blink }
}

function restCues(rest: SemaExpressionName): ProfileSemaCues {
  return { button: cue('idle', rest, null), header: cue('idle', rest, AT_YOU) }
}

function openButton(): SemaCue {
  return cue('idle', 'attentive', BUTTON_TOWARD_PANEL)
}

/** The timeline of a reaction: its steps, in order, the first at 0 ms. */
export function reactionSteps(name: ProfileReactionName, input: ReactionInput): ReactionStep[] {
  const { rest } = input
  switch (name) {
    case 'idle':
    case 'close':
      return [{ atMs: 0, cues: restCues(rest) }]
    case 'open':
      return [
        {
          atMs: 0,
          cues: { button: { ...openButton(), blink: true }, header: cue('idle', 'happy', AT_YOU, true) },
        },
        { atMs: GREET_MS, cues: { button: openButton(), header: cue('idle', rest, AT_YOU) } },
      ]
    case 'attend':
      return [{ atMs: 0, cues: { button: openButton(), header: cue('idle', rest, AT_YOU) } }]
    case 'row':
    case 'farewell': {
      const gaze = gazeTowardRow(input.row ?? 0, input.rowCount ?? 1)
      const expression: SemaExpressionName = name === 'farewell' ? 'sad' : rest
      return [{ atMs: 0, cues: { button: openButton(), header: cue('idle', expression, gaze) } }]
    }
  }
}

/** The look target PixelSema takes for a gaze in cells (its lookAt: yaw = x * 34 degrees, pitch = -y * 28 degrees). */
export function lookAtForGaze(gaze: GazeCells | null): { x: number; y: number } | null {
  if (!gaze) return null
  return { x: (gaze.yaw * GAZE_CELL) / 34, y: -(gaze.pitch * GAZE_CELL) / 28 }
}

export interface ProfileSemaSnapshot {
  reaction: ProfileReactionName
  cues: ProfileSemaCues
  /** Counts the blinks each Sema has been cued, so a PixelSema can take it as its blinkKey. */
  blinks: { button: number; header: number }
}

/**
 * The running state machine: one reaction at a time, a new reaction replaces the one playing. Time is passed in, so the
 * same calls always give the same cues (the hook below feeds it the clock).
 */
export class ProfileSemaEngine {
  private reaction: ProfileReactionName = 'idle'
  private input: ReactionInput
  private steps: ReactionStep[]
  private startedAt = 0
  private stepIndex = 0
  private blinks = { button: 0, header: 0 }

  constructor(rest: SemaExpressionName) {
    this.input = { rest }
    this.steps = reactionSteps('idle', this.input)
  }

  /** Starts a reaction at `nowMs`. Returns the snapshot it starts with. */
  react(name: ProfileReactionName, nowMs: number, extra: Omit<ReactionInput, 'rest'> = {}): ProfileSemaSnapshot {
    this.reaction = name
    this.input = { rest: this.input.rest, ...extra }
    this.steps = reactionSteps(name, this.input)
    this.startedAt = nowMs
    this.stepIndex = 0
    this.countBlinks(this.steps[0]!)
    return this.snapshot()
  }

  /** The chosen expression changed in Settings: the current step is rebuilt with it, without replaying blinks. */
  setRest(rest: SemaExpressionName): void {
    if (rest === this.input.rest) return
    this.input = { ...this.input, rest }
    this.steps = reactionSteps(this.reaction, this.input)
  }

  /** Moves to the step due at `nowMs`. Returns the snapshot. */
  advance(nowMs: number): ProfileSemaSnapshot {
    const elapsed = nowMs - this.startedAt
    while (this.stepIndex + 1 < this.steps.length && this.steps[this.stepIndex + 1]!.atMs <= elapsed) {
      this.stepIndex += 1
      this.countBlinks(this.steps[this.stepIndex]!)
    }
    return this.snapshot()
  }

  /** How long until the next step, or null when the reaction has played out. */
  msUntilNext(nowMs: number): number | null {
    const next = this.steps[this.stepIndex + 1]
    if (!next) return null
    return Math.max(0, next.atMs - (nowMs - this.startedAt))
  }

  snapshot(): ProfileSemaSnapshot {
    return {
      reaction: this.reaction,
      cues: this.steps[this.stepIndex]!.cues,
      blinks: { ...this.blinks },
    }
  }

  private countBlinks(step: ReactionStep) {
    if (step.cues.button.blink) this.blinks.button += 1
    if (step.cues.header.blink) this.blinks.header += 1
  }
}
