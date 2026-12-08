import { Spring, clamp } from './math'
import { quantizeWithHysteresis } from './faceStamps'
import type { SemaTier } from './tiers'

export {
  TIER_FACE_KITS,
  buildSafeBodyMask,
  placeAndStampFace,
  quantizeWithHysteresis,
  resolveFaceKit,
  type FacePlacementResult,
  type MoodFaceStamp,
  type PixelCoord,
  type StampFaceOptions,
  type TierFaceKit,
} from './faceStamps'

/**
 * Spring + hysteresis controller for quantized look offsets and subtle head tilt.
 * Keeps eyes crisp on integer art pixels with zero flicker between steps.
 */
export class LookController {
  private springX = new Spring(0, 210, 26)
  private springY = new Spring(0, 210, 26)
  private tiltSpringX = new Spring(0, 140, 22)
  private tiltSpringY = new Spring(0, 140, 22)
  stepX = 0
  stepY = 0
  tiltX = 0
  tiltY = 0
  /** Continuous spring-eased head tilt in art-pixel units for smooth device-pixel gliding. */
  smoothTiltX = 0
  smoothTiltY = 0

  /**
   * Step toward normalized look direction nx, ny in [-1, 1].
   * When reducedMotion is true, eyes still look (information) with no spring
   * overshoot and no head tilt.
   */
  step(nx: number, ny: number, dt: number, tier: SemaTier, reducedMotion = false) {
    const [minX, maxX] = tier.lookRangeX
    const [minY, maxY] = tier.lookRangeY
    const targetX = nx >= 0 ? nx * maxX : -nx * minX
    const targetY = ny >= 0 ? ny * maxY : -ny * minY

    if (reducedMotion) {
      // Exponential critically damped approach without overshoot.
      const alpha = clamp(dt * 18, 0, 1)
      this.springX.x += (targetX - this.springX.x) * alpha
      this.springY.x += (targetY - this.springY.x) * alpha
      this.springX.v = 0
      this.springY.v = 0
      this.tiltSpringX.x = 0
      this.tiltSpringY.x = 0
      this.tiltSpringX.v = 0
      this.tiltSpringY.v = 0
      this.tiltX = 0
      this.tiltY = 0
      this.smoothTiltX = 0
      this.smoothTiltY = 0
    } else {
      this.springX.step(targetX, dt)
      this.springY.step(targetY, dt)
      const tiltTargetX = tier.headTiltPx > 0 ? clamp(nx, -1, 1) * tier.headTiltPx : 0
      const tiltTargetY = tier.headTiltPx > 0 ? clamp(ny, -1, 1) * tier.headTiltPx : 0
      this.tiltSpringX.step(tiltTargetX, dt)
      this.tiltSpringY.step(tiltTargetY, dt)
      this.smoothTiltX = tier.headTiltPx > 0 ? clamp(this.tiltSpringX.x, -tier.headTiltPx, tier.headTiltPx) : 0
      this.smoothTiltY = tier.headTiltPx > 0 ? clamp(this.tiltSpringY.x, -tier.headTiltPx, tier.headTiltPx) : 0
      this.tiltX =
        tier.headTiltPx > 0
          ? quantizeWithHysteresis(this.tiltSpringX.x, this.tiltX, -tier.headTiltPx, tier.headTiltPx, 0.25)
          : 0
      this.tiltY =
        tier.headTiltPx > 0
          ? quantizeWithHysteresis(this.tiltSpringY.x, this.tiltY, -tier.headTiltPx, tier.headTiltPx, 0.25)
          : 0
    }

    this.stepX = quantizeWithHysteresis(this.springX.x, this.stepX, minX, maxX, 0.22)
    this.stepY = quantizeWithHysteresis(this.springY.x, this.stepY, minY, maxY, 0.22)
    return {
      lookX: this.stepX,
      lookY: this.stepY,
      tiltX: this.tiltX,
      tiltY: this.tiltY,
      smoothTiltX: this.smoothTiltX,
      smoothTiltY: this.smoothTiltY,
    }
  }

  /** Jump directly to a settled look state (for still / paused frames). */
  snap(nx: number, ny: number, tier: SemaTier, reducedMotion = false) {
    const [minX, maxX] = tier.lookRangeX
    const [minY, maxY] = tier.lookRangeY
    const targetX = nx >= 0 ? nx * maxX : -nx * minX
    const targetY = ny >= 0 ? ny * maxY : -ny * minY
    this.springX.x = targetX
    this.springY.x = targetY
    this.springX.v = 0
    this.springY.v = 0
    this.stepX = clamp(Math.round(targetX), minX, maxX)
    this.stepY = clamp(Math.round(targetY), minY, maxY)
    if (reducedMotion || tier.headTiltPx <= 0) {
      this.tiltSpringX.x = 0
      this.tiltSpringY.x = 0
      this.tiltX = 0
      this.tiltY = 0
      this.smoothTiltX = 0
      this.smoothTiltY = 0
    } else {
      const tx = clamp(nx, -1, 1) * tier.headTiltPx
      const ty = clamp(ny, -1, 1) * tier.headTiltPx
      this.tiltSpringX.x = tx
      this.tiltSpringY.x = ty
      this.smoothTiltX = tx
      this.smoothTiltY = ty
      this.tiltX = clamp(Math.round(tx), -tier.headTiltPx, tier.headTiltPx)
      this.tiltY = clamp(Math.round(ty), -tier.headTiltPx, tier.headTiltPx)
    }
    return {
      lookX: this.stepX,
      lookY: this.stepY,
      tiltX: this.tiltX,
      tiltY: this.tiltY,
      smoothTiltX: this.smoothTiltX,
      smoothTiltY: this.smoothTiltY,
    }
  }
}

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
