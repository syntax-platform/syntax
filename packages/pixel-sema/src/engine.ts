import {
  BotEngine,
  SEMA_ANIMATIONS,
  SEMA_EXPRESSIONS,
  resolveExpression,
  type BotFrame,
  type Look,
  type SemaExpressionName,
  type StateId,
} from '@syntax/sema'
import type { CommaPose } from './comma.ts'
import { TALK } from './features.ts'
import type { PixelFrame } from './grid.ts'
import { headRadii } from './head3d.ts'
import { hash01 } from './random.ts'
import { R, renderBotFrame } from './render.ts'

/**
 * Drives pixel Sema with the original bloub engine. Bloub's BotEngine runs
 * unchanged with pixel Sema's head profile; this class adds what the original
 * Sema component added around it (behavior shortcuts, gaze, the tail rig)
 * plus pixel art life: pokes, drags, bobs and a talking mouth.
 *
 * Time always comes from the caller, so the same call sequence always gives
 * the same frames.
 */

/** Shortcut states of the original Sema component, mapped onto bloub states. */
export type ShortcutState = 'speaking' | 'guiding' | 'nodding' | 'bobbing' | 'nudge' | 'celebrate' | 'focus' | 'spinner'
export type PixelStateName = StateId | ShortcutState

interface Behavior {
  engineState: StateId
  expression?: SemaExpressionName
  bob?: { amp: number; freq: number }
  nod?: number
  speak?: boolean
}

/** Same table as the original Sema component (eb8d860). */
function behaviorFor(state: PixelStateName): Behavior {
  switch (state) {
    case 'speaking':
      return { engineState: 'idle', expression: 'attentive', speak: true }
    case 'guiding':
      return { engineState: 'idle', expression: 'curious', bob: { amp: 3.5, freq: 2.0 } }
    case 'nodding':
      return { engineState: 'idle', expression: 'proud', nod: 12 }
    case 'bobbing':
      return { engineState: 'idle', expression: 'happy', bob: { amp: 5.5, freq: 2.3 } }
    case 'nudge':
      return { engineState: 'notify' }
    case 'celebrate':
      return { engineState: 'checkbox' }
    case 'focus':
      return { engineState: 'idle', expression: 'attentive' }
    case 'spinner':
      return { engineState: 'thinking' }
    default:
      return { engineState: state }
  }
}

export const PIXEL_STATES: readonly { id: PixelStateName; label: string }[] = [
  ...SEMA_ANIMATIONS,
  { id: 'speaking', label: 'Speaking' },
  { id: 'guiding', label: 'Guiding' },
  { id: 'nodding', label: 'Nodding' },
  { id: 'bobbing', label: 'Bobbing' },
  { id: 'nudge', label: 'Nudge' },
  { id: 'celebrate', label: 'Celebrate' },
  { id: 'focus', label: 'Focus' },
  { id: 'spinner', label: 'Spinner' },
]

export const PIXEL_EXPRESSIONS: readonly { id: SemaExpressionName; label: string }[] = SEMA_EXPRESSIONS

export function isPixelState(v: unknown): v is PixelStateName {
  return typeof v === 'string' && PIXEL_STATES.some((s) => s.id === v)
}

export function isPixelExpression(v: unknown): v is SemaExpressionName {
  return typeof v === 'string' && PIXEL_EXPRESSIONS.some((e) => e.id === v)
}

/** Poke reactions, in turn: a quick mood (and sometimes a state) for a beat. */
const POKES: readonly { expression: SemaExpressionName; state?: StateId }[] = [
  { expression: 'surprised', state: 'wide' },
  { expression: 'happy', state: 'wink' },
  { expression: 'laughing' },
  { expression: 'excited', state: 'swirl' },
  { expression: 'shy' },
]
export const POKE_DURATION = 0.9

export interface EngineOptions {
  seed?: number
}

export interface FrameOptions {
  reducedMotion?: boolean
  /** 0..1 mouth level while speaking. Without it Sema babbles on its own rhythm. */
  speakLevel?: number
  shadow?: boolean
  props?: boolean
}

interface TailRig {
  x: number
  y: number
  vx: number
  vy: number
  yaw: number
  pitch: number
  roll: number
  vyaw: number
  vpitch: number
  vroll: number
}

export class PixelSemaEngine {
  private readonly bot: BotEngine
  private readonly seed: number
  private state: PixelStateName = 'idle'
  private behavior: Behavior = behaviorFor('idle')
  private expression: SemaExpressionName = 'neutral'
  private shownExpression: SemaExpressionName = 'neutral'
  private look: { x: number; y: number } | null = null
  private pokeAt = -10
  private pokeIndex = -1
  private drag: { vx: number; vy: number } | null = null
  private last: number | null = null
  private tail: TailRig | null = null

  constructor(options: EngineOptions = {}) {
    this.seed = options.seed ?? 7
    this.bot = new BotEngine(R, 'idle', headRadii(), resolveExpression('neutral'))
  }

  setState(state: PixelStateName, now: number): void {
    if (state === this.state) return
    this.state = state
    this.behavior = behaviorFor(state)
    this.bot.setState(this.behavior.engineState, now)
    this.applyExpression(now)
  }

  setExpression(expression: SemaExpressionName, now: number): void {
    this.expression = expression
    this.applyExpression(now)
  }

  /** Gaze target in -1..1 (positive y is down), or null to let Sema roam. */
  setLookTarget(target: { x: number; y: number } | null): void {
    this.look = target
  }

  poke(now: number): void {
    this.pokeAt = now
    this.pokeIndex = (this.pokeIndex + 1) % POKES.length
    const r = POKES[this.pokeIndex]!
    if (r.state) this.bot.setState(r.state, now)
    this.applyExpression(now)
  }

  /** Drag velocity in CSS pixels per second, or null when released. */
  setDrag(velocity: { vx: number; vy: number } | null): void {
    this.drag = velocity
  }

  isReacting(now: number): boolean {
    return now - this.pokeAt < POKE_DURATION
  }

  private reaction(now: number) {
    return now - this.pokeAt < POKE_DURATION && this.pokeIndex >= 0 ? POKES[this.pokeIndex]! : null
  }

  private applyExpression(now: number): void {
    const reacting = this.reaction(now)
    const dragFace: SemaExpressionName | null = this.drag ? (Math.hypot(this.drag.vx, this.drag.vy) > 900 ? 'scared' : 'excited') : null
    const next = dragFace ?? reacting?.expression ?? this.behavior.expression ?? this.expression
    if (next !== this.shownExpression) {
      this.shownExpression = next
      this.bot.setExpression(resolveExpression(next), now)
    }
  }

  /** The bloub frame for a time, for callers that want the raw engine output. */
  sampleBot(now: number): BotFrame {
    return this.bot.sample(now)
  }

  frame(now: number, options: FrameOptions = {}): PixelFrame {
    const reduced = options.reducedMotion === true
    const dt = this.last === null ? 0 : Math.max(0, Math.min(0.1, now - this.last))
    this.last = now

    // End a poke reaction and restore the real state.
    if (this.pokeIndex >= 0 && now - this.pokeAt >= POKE_DURATION && now - this.pokeAt < POKE_DURATION + 1) {
      this.bot.setState(this.behavior.engineState, now)
      this.pokeAt = -10
    }
    this.applyExpression(now)

    // Gaze, as the original component fed it, with a friendly front facing
    // default so the pixel face reads straight on.
    let look: Look
    if (this.drag && Math.hypot(this.drag.vx, this.drag.vy) > 1) {
      const s = Math.hypot(this.drag.vx, this.drag.vy)
      look = { yaw: (this.drag.vx / s) * 30, pitch: (-this.drag.vy / s) * 24, mix: 0.9, spin: 0, wander: 0 }
    } else if (this.look) {
      look = { yaw: this.look.x * 30, pitch: -this.look.y * 24, mix: 0.88, spin: 0, wander: reduced ? 0 : 0.12 }
    } else if (this.behavior.nod) {
      look = { yaw: 4, pitch: 6 + (reduced ? 0 : Math.sin(now * Math.PI * 2 * 1.45) * this.behavior.nod), mix: 0.85, spin: 0, wander: 0 }
    } else {
      look = { yaw: 2, pitch: -4, mix: 0.86, spin: 0, wander: reduced ? 0 : 1 }
    }
    // Reduced motion snaps the gaze: the morph is dated just before now so it
    // has already finished (bloub returns the old gaze at the morph's start).
    if (reduced) this.bot.setLook(look, now - 0.01, 0.001)
    else this.bot.setLook(look, now)
    if (reduced) this.bot.reset(this.reaction(now)?.state ?? this.behavior.engineState, now - 0.6)

    const bf = this.bot.sample(now)

    // Pixel life: squash and stretch around the chin, bobs and a talking mouth.
    let squashX = 1
    let squashY = 1
    let offsetY = 0
    const age = now - this.pokeAt
    if (!reduced && age >= 0 && age < POKE_DURATION) {
      if (age < 0.08) [squashX, squashY] = [1.16, 0.8]
      else if (age < 0.2) [squashX, squashY] = [0.9, 1.14]
      else if (age < 0.32) [squashX, squashY] = [1.04, 0.95]
      offsetY = age > 0.08 && age < 0.3 ? -2 : 0
    } else if (!reduced && this.drag) {
      const s = Math.min(0.2, Math.hypot(this.drag.vx, this.drag.vy) / 2500)
      squashY = 1 + s
      squashX = 1 - s * 0.6
    }
    if (!reduced && this.behavior.bob) {
      const phase = (now * this.behavior.bob.freq) % 1
      offsetY -= Math.abs(Math.sin(phase * Math.PI)) * this.behavior.bob.amp * 0.4
      if (phase < 0.08) [squashX, squashY] = [1.08, 0.92]
    }
    let mouth = null
    if (this.behavior.speak) {
      let level = options.speakLevel ?? -1
      if (!(level >= 0)) {
        const syl = Math.floor(now / 0.11)
        level = hash01(this.seed, syl, 7) < 0.25 ? 0 : hash01(this.seed, syl, 8)
      }
      mouth = TALK[level < 0.2 ? 0 : level < 0.6 ? 1 : 2]!
      if (!reduced && level > 0.6) squashY *= 1.04
    }

    // The tail rig from the original component: springs that follow the head
    // a beat late, driven by bloub's semicolon choreography.
    const p = bf.pose3d
    const ch = bf.semicolon.choreo
    const targetX = p.offX * 100 + ch.extraOffX
    const targetY = p.offY * 100 + ch.extraOffY
    const targetYaw = p.yaw + ch.extraYaw
    const targetPitch = p.pitch + ch.extraPitch
    const targetRoll = p.roll + ch.extraRoll
    if (!this.tail || reduced || dt === 0) {
      this.tail = { x: targetX, y: targetY, vx: 0, vy: 0, yaw: targetYaw, pitch: targetPitch, roll: targetRoll, vyaw: 0, vpitch: 0, vroll: 0 }
    } else {
      const t = this.tail
      t.vx += ((targetX - t.x) * 190 - t.vx * 15) * dt
      t.vy += ((targetY - t.y) * 190 - t.vy * 15) * dt
      t.x += t.vx * dt
      t.y += t.vy * dt
      t.vyaw += ((targetYaw - t.yaw) * 125 - t.vyaw * 13) * dt
      t.vpitch += ((targetPitch - t.pitch) * 125 - t.vpitch * 13) * dt
      t.vroll += ((targetRoll - t.roll) * 135 - t.vroll * 13.5) * dt
      t.yaw += t.vyaw * dt
      t.pitch += t.vpitch * dt
      t.roll += t.vroll * dt
    }
    const t = this.tail
    const comma: CommaPose | null =
      ch.alphaMult > 0.5
        ? {
            yaw: t.yaw,
            pitch: t.pitch,
            roll: t.roll,
            bodyRot: p.rot,
            x: t.x,
            y: t.y,
            sx: 1 + (p.sx - 1) * 0.72,
            sy: 1 + (p.sy - 1) * 0.72,
            scale: ch.scaleMult,
          }
        : null

    return renderBotFrame(bf, {
      expression: this.shownExpression,
      time: now,
      seed: this.seed,
      squashX,
      squashY,
      offsetY,
      comma,
      mouth,
      shadow: options.shadow,
      props: options.props,
    })
  }
}
