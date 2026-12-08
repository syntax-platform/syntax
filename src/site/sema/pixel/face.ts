import { Spring, clamp } from './math'

export interface MouthShape { width: number; curve: number; open: number; skew: number }
const m = (width: number, curve: number, open = 0, skew = 0): MouthShape => ({ width, curve, open, skew })

/** Angles on the head sphere, in radians. A positive curve smiles. */
export const MOUTHS: Record<string, MouthShape> = {
  neutral: m(.235, .115), attentive: m(.13, .05), happy: m(.22, .09, .17), laughing: m(.26, .08, .25),
  excited: m(.23, .08, .21), proud: m(.21, .09, 0, .022), curious: m(.07, 0, .09), surprised: m(.105, 0, .2),
  confused: m(.13, -.045, 0, .028), suspicious: m(.15, 0, 0, .025), shy: m(.12, .06), sleepy: m(.08, .02, .05),
  unimpressed: m(.15, -.012), sad: m(.16, -.075), angry: m(.17, -.065), scared: m(.17, -.05, .1),
  // Only reached by touching Sema.
  yawn: m(.15, 0, .27), beam: m(.23, .09, .15), dizzy: m(.12, -.03, .1), purr: m(.17, .105), giggle: m(.24, .085, .22), strain: m(.24, -.02, .13), gasp: m(.11, 0, .21),
}
export const BLUSH: Record<string, number> = {
  neutral: .75, happy: 1, laughing: 1.15, excited: 1, shy: 1.45, proud: 1, curious: .75, sleepy: .8, purr: 1.5, giggle: 1.25, beam: 1.15,
}
/**
 * Moods drawn with a brow at pixel sizes, where narrowed eyes alone read as
 * closed. 1 slants the inner end down (cross), -1 lifts it (worried).
 */
export const BROWS: Record<string, number> = { angry: 1, sad: -1, scared: -1 }
/** Moods whose eyes narrow; at pixel sizes they keep at least three rows. */
export const NARROW: Record<string, number> = { angry: 1, sad: 1, scared: 1, unimpressed: 1, suspicious: 1 }
/** Moods that rest with their eyes closed. */
export const LIDS: Record<string, number> = { proud: 1 }
/** Happy eyes bow upward into soft arches when they close. */
export const ARCH: Record<string, number> = { happy: 1, laughing: 1, purr: 1, giggle: 1 }

/** Every feature is a spring, so faces melt into each other and overshoot a little. */
export class FaceRig {
  /** The mood the face is moving toward, for features drawn per mood (brows). */
  mood = 'neutral'
  width = new Spring(.235, 260, 22)
  curve = new Spring(.115, 240, 19)
  open = new Spring(0, 300, 22)
  skew = new Spring(0, 160, 16)
  blush = new Spring(.75, 60, 14)
  arch = new Spring(0, 220, 24)
  teeth = new Spring(0, 200, 24)
  lids = new Spring(0, 160, 24)
  /** Where the mouth sits below the eye line. Big eyes push it down. */
  drop = new Spring(.375, 200, 24)
  dragX = new Spring(0, 150, 12)
  dragY = new Spring(0, 150, 12)

  step(key: string, dt: number, pull: { x: number; y: number; amount: number }, squash: number, talk: number, eyeHeight: number) {
    this.mood = key
    const t = MOUTHS[key] ?? MOUTHS.neutral!
    const p = pull.amount, across = Math.abs(pull.x)
    // A pull drags the lips wide along its axis, or long across it, on top of the body's own stretch.
    const wide = 1 + p * (.75 * across - .28 * (1 - across))
    this.width.step(t.width * wide * (1 + clamp(1 - squash, -.3, .3) * .9), dt)
    this.open.step(Math.max(t.open, talk) + p * (.05 + .13 * (1 - across)), dt)
    this.curve.step(t.curve * (1 - p * .35), dt)
    this.skew.step(t.skew + pull.x * pull.y * p * .16, dt)
    this.dragX.step(pull.x * p * .1, dt)
    this.dragY.step(pull.y * p * .07, dt)
    this.blush.step(BLUSH[key] ?? 0, dt)
    this.teeth.step(key === 'strain' && across > .6 ? 1 : 0, dt)
    this.lids.step(LIDS[key] ?? 0, dt)
    this.drop.step(Math.max(.375, eyeHeight + .13), dt)
    this.arch.step(ARCH[key] ?? 0, dt)
  }
}
