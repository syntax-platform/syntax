import type { Art } from './art'
import { clamp } from './math'
import type { Skin } from './shade'
import {
  resolveCoreMood,
  type CoreMood,
  type SemaTier,
  type SemaTierId,
} from './tiers'

/**
 * Hand-authored integer pixel stamps for Sema's face, designed per size tier.
 *
 * Legend:
 *   E = skin.eye (main dark eye / lash; warm cream on Ink)
 *   G = skin.glint (crisp white specular highlight)
 *   I = skin.iris (soft lower-eye lift)
 *   B = skin.eye (brow pixel, always kept >= 1 art pixel above the eye)
 *   M = skin.mouth (mouth line / outline)
 *   D = skin.inside (open mouth interior)
 *   T = skin.tongue (open happy mouth tongue)
 *   . = transparent
 */
export interface MoodFaceStamp {
  leftEye: readonly string[]
  rightEye: readonly string[]
  /** Separate brow stamps, always placed with >= 1 empty art pixel row above the eye. */
  leftBrow?: readonly string[]
  rightBrow?: readonly string[]
  /** Guaranteed empty rows between lowest brow pixel and highest eye pixel (>= 1). */
  browGap?: number
  mouth: readonly string[]
  /** Optional open mouth when talking. */
  openMouth?: readonly string[]
  blush: boolean
  /** Vertical offset of eye center relative to head center (integer art px). */
  eyeOffsetY: number
  /** Horizontal half-separation between left and right eye centers (integer art px). */
  eyeHalfGap: number
  /** Vertical offset of mouth center relative to head center (integer art px). */
  mouthOffsetY: number
}

export interface TierFaceKit {
  tierId: SemaTierId
  /** Minimum safe (1-eroded) head interior span needed for normal stamps. */
  minSafeWidth: number
  minSafeHeight: number
  /** Half-closed blink frame. */
  halfBlinkEye: readonly string[]
  /** Fully closed blink frame. */
  blinkEye: readonly string[]
  /** Dedicated squashed face stamps used instead of squeezing features. */
  squashedFace: {
    /** Mild squash: eyes closed tight. */
    tight: MoodFaceStamp
    /** Strong squash / extreme stretch: "><" eyes. */
    extreme: MoodFaceStamp
  }
  moods: Record<CoreMood, MoodFaceStamp>
}

export interface PixelCoord {
  x: number
  y: number
}

export interface FacePlacementResult {
  fx: number
  fy: number
  lookX: number
  lookY: number
  kitId: SemaTierId
  squashed: false | 'tight' | 'extreme'
  browPixels: PixelCoord[]
  eyePixels: PixelCoord[]
  mouthPixels: PixelCoord[]
}

// ---------------------------------------------------------------------------
// Tier 24 kit (head interior ~13 art px, 1-eroded safe interior ~11 art px)
// ---------------------------------------------------------------------------
const KIT_24: TierFaceKit = {
  tierId: '24',
  minSafeWidth: 9,
  minSafeHeight: 8,
  halfBlinkEye: ['EE'],
  blinkEye: ['EE'],
  squashedFace: {
    tight: {
      leftEye: ['EE'],
      rightEye: ['EE'],
      mouth: ['MM'],
      blush: false,
      eyeOffsetY: -1,
      eyeHalfGap: 2,
      mouthOffsetY: 1,
    },
    extreme: {
      leftEye: ['E.', '.E', 'E.'],
      rightEye: ['.E', 'E.', '.E'],
      mouth: ['MM'],
      blush: false,
      eyeOffsetY: -1,
      eyeHalfGap: 3,
      mouthOffsetY: 2,
    },
  },
  moods: {
    neutral: {
      leftEye: ['GE', 'EE', 'EE'],
      rightEye: ['GE', 'EE', 'EE'],
      mouth: ['M..M', '.MM.'],
      openMouth: ['.MM.', 'MDDM'],
      blush: true,
      eyeOffsetY: -1,
      eyeHalfGap: 3,
      mouthOffsetY: 2,
    },
    happy: {
      leftEye: ['.E.', 'E.E'],
      rightEye: ['.E.', 'E.E'],
      mouth: ['MMMM', '.MM.'],
      blush: true,
      eyeOffsetY: -1,
      eyeHalfGap: 3,
      mouthOffsetY: 2,
    },
    sad: {
      leftBrow: ['.B', 'B.'],
      rightBrow: ['B.', '.B'],
      browGap: 1,
      leftEye: ['GE', 'EE'],
      rightEye: ['GE', 'EE'],
      mouth: ['.MM.', 'M..M'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 3,
      mouthOffsetY: 3,
    },
    angry: {
      leftBrow: ['B.', '.B'],
      rightBrow: ['.B', 'B.'],
      browGap: 1,
      leftEye: ['GE', 'EE'],
      rightEye: ['GE', 'EE'],
      mouth: ['.MM.', 'M..M'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 3,
      mouthOffsetY: 3,
    },
    scared: {
      leftBrow: ['.B', 'B.'],
      rightBrow: ['B.', '.B'],
      browGap: 1,
      leftEye: ['GE', 'EE'],
      rightEye: ['GE', 'EE'],
      mouth: ['MM', 'MM'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 3,
      mouthOffsetY: 3,
    },
    unimpressed: {
      leftBrow: ['BB'],
      rightBrow: ['BB'],
      browGap: 1,
      leftEye: ['GE', 'EE'],
      rightEye: ['GE', 'EE'],
      mouth: ['MMMM'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 3,
      mouthOffsetY: 3,
    },
    suspicious: {
      leftBrow: ['BB'],
      rightBrow: ['.B', 'B.'],
      browGap: 1,
      leftEye: ['GE', 'EE'],
      rightEye: ['GE', 'EE'],
      mouth: ['..MM', 'MM..'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 3,
      mouthOffsetY: 3,
    },
    sleepy: {
      leftEye: ['E.E', '.E.'],
      rightEye: ['E.E', '.E.'],
      mouth: ['MM'],
      blush: true,
      eyeOffsetY: -1,
      eyeHalfGap: 3,
      mouthOffsetY: 2,
    },
  },
}

// ---------------------------------------------------------------------------
// Tier 32 & 64 kit (head interior ~18 art px, 1-eroded safe interior ~16 art px)
// ---------------------------------------------------------------------------
const KIT_32_BASE: Omit<TierFaceKit, 'tierId'> = {
  minSafeWidth: 13,
  minSafeHeight: 11,
  halfBlinkEye: ['EEE', 'EIE'],
  blinkEye: ['EEE'],
  squashedFace: {
    tight: {
      leftEye: ['EEE'],
      rightEye: ['EEE'],
      mouth: ['MMM'],
      blush: false,
      eyeOffsetY: -1,
      eyeHalfGap: 4,
      mouthOffsetY: 2,
    },
    extreme: {
      leftEye: ['E.', '.E', 'E.'],
      rightEye: ['.E', 'E.', '.E'],
      mouth: ['MMM'],
      blush: false,
      eyeOffsetY: -1,
      eyeHalfGap: 4,
      mouthOffsetY: 2,
    },
  },
  moods: {
    neutral: {
      leftEye: ['GEE', 'EEE', 'EEE', 'EIE'],
      rightEye: ['GEE', 'EEE', 'EEE', 'EIE'],
      mouth: ['M...M', '.MMM.'],
      openMouth: ['.MMM.', 'MDDDM', '.MMM.'],
      blush: true,
      eyeOffsetY: -1,
      eyeHalfGap: 4,
      mouthOffsetY: 3,
    },
    happy: {
      leftEye: ['.EE.', 'E..E'],
      rightEye: ['.EE.', 'E..E'],
      mouth: ['MMMMMM', 'MDDDDM', '.MMMM.'],
      blush: true,
      eyeOffsetY: -1,
      eyeHalfGap: 4,
      mouthOffsetY: 3,
    },
    sad: {
      leftBrow: ['..B', 'BB.'],
      rightBrow: ['B..', '.BB'],
      browGap: 1,
      leftEye: ['GEE', 'EEE', 'EIE'],
      rightEye: ['GEE', 'EEE', 'EIE'],
      mouth: ['.MMM.', 'M...M'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 4,
      mouthOffsetY: 4,
    },
    angry: {
      leftBrow: ['BB.', '..B'],
      rightBrow: ['.BB', 'B..'],
      browGap: 1,
      leftEye: ['GEE', 'EEE', 'EIE'],
      rightEye: ['GEE', 'EEE', 'EIE'],
      mouth: ['.MMM.', 'M...M'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 4,
      mouthOffsetY: 4,
    },
    scared: {
      leftBrow: ['..B', 'BB.'],
      rightBrow: ['B..', '.BB'],
      browGap: 1,
      leftEye: ['GEE', 'EEE', 'EEE', 'EIE'],
      rightEye: ['GEE', 'EEE', 'EEE', 'EIE'],
      mouth: ['.MM.', 'MDDM', '.MM.'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 4,
      mouthOffsetY: 4,
    },
    unimpressed: {
      leftBrow: ['BBB'],
      rightBrow: ['BBB'],
      browGap: 1,
      leftEye: ['GEE', 'EEE'],
      rightEye: ['GEE', 'EEE'],
      mouth: ['MMMMM'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 4,
      mouthOffsetY: 4,
    },
    suspicious: {
      leftBrow: ['BBB'],
      rightBrow: ['.BB', 'B..'],
      browGap: 1,
      leftEye: ['GEE', 'EEE'],
      rightEye: ['GEE', 'EEE', 'EIE'],
      mouth: ['...MM', 'MMM..'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 4,
      mouthOffsetY: 4,
    },
    sleepy: {
      leftEye: ['E..E', '.EE.'],
      rightEye: ['E..E', '.EE.'],
      mouth: ['.M.', 'MDM', '.M.'],
      blush: true,
      eyeOffsetY: -1,
      eyeHalfGap: 4,
      mouthOffsetY: 3,
    },
  },
}

const KIT_32: TierFaceKit = { tierId: '32', ...KIT_32_BASE }
const KIT_64: TierFaceKit = { tierId: '64', ...KIT_32_BASE }

// ---------------------------------------------------------------------------
// Tier 48 & 96 kit (head interior ~26 art px, 1-eroded safe interior ~24 art px)
// ---------------------------------------------------------------------------
const KIT_48_BASE: Omit<TierFaceKit, 'tierId'> = {
  minSafeWidth: 18,
  minSafeHeight: 15,
  halfBlinkEye: ['EEEE', 'EIIE'],
  blinkEye: ['EEEE'],
  squashedFace: {
    tight: {
      leftEye: ['EEEE'],
      rightEye: ['EEEE'],
      mouth: ['MMMM'],
      blush: false,
      eyeOffsetY: -1,
      eyeHalfGap: 5,
      mouthOffsetY: 3,
    },
    extreme: {
      leftEye: ['E..', '.E.', '..E', '.E.', 'E..'],
      rightEye: ['..E', '.E.', 'E..', '.E.', '..E'],
      mouth: ['M..M', '.MM.'],
      blush: false,
      eyeOffsetY: -1,
      eyeHalfGap: 5,
      mouthOffsetY: 3,
    },
  },
  moods: {
    neutral: {
      leftEye: ['.EE.', 'EGEE', 'EEEE', 'EIIE', '.EE.'],
      rightEye: ['.EE.', 'EGEE', 'EEEE', 'EIIE', '.EE.'],
      mouth: ['M....M', '.MMMM.'],
      openMouth: ['.MMMM.', 'MDDDDM', 'MTTTTM', '.MMMM.'],
      blush: true,
      eyeOffsetY: -1,
      eyeHalfGap: 5,
      mouthOffsetY: 4,
    },
    happy: {
      leftEye: ['.EEE.', 'E...E', 'E...E'],
      rightEye: ['.EEE.', 'E...E', 'E...E'],
      mouth: ['MMMMMMMM', 'MDDDDDDM', '.MTTTTM.', '..MMMM..'],
      blush: true,
      eyeOffsetY: -1,
      eyeHalfGap: 5,
      mouthOffsetY: 4,
    },
    sad: {
      leftBrow: ['..BB', 'BB..'],
      rightBrow: ['BB..', '..BB'],
      browGap: 1,
      leftEye: ['.EE.', 'EGEE', 'EIIE', '.EE.'],
      rightEye: ['.EE.', 'EGEE', 'EIIE', '.EE.'],
      mouth: ['.MMMM.', 'M....M'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 5,
      mouthOffsetY: 5,
    },
    angry: {
      leftBrow: ['BB..', '..BB'],
      rightBrow: ['..BB', 'BB..'],
      browGap: 1,
      leftEye: ['.EE.', 'EGEE', 'EIIE', '.EE.'],
      rightEye: ['.EE.', 'EGEE', 'EIIE', '.EE.'],
      mouth: ['.MMMM.', 'M....M'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 5,
      mouthOffsetY: 5,
    },
    scared: {
      leftBrow: ['..BB', 'BB..'],
      rightBrow: ['BB..', '..BB'],
      browGap: 1,
      leftEye: ['.EE.', 'EGEE', 'EEEE', 'EIIE', '.EE.'],
      rightEye: ['.EE.', 'EGEE', 'EEEE', 'EIIE', '.EE.'],
      mouth: ['.MM.', 'MDDM', 'MDDM', '.MM.'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 5,
      mouthOffsetY: 5,
    },
    unimpressed: {
      leftBrow: ['BBBB'],
      rightBrow: ['BBBB'],
      browGap: 1,
      leftEye: ['EEEE', 'EGEE', 'EIIE'],
      rightEye: ['EEEE', 'EGEE', 'EIIE'],
      mouth: ['MMMMMM'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 5,
      mouthOffsetY: 5,
    },
    suspicious: {
      leftBrow: ['BBBB'],
      rightBrow: ['.BBB', 'B...'],
      browGap: 1,
      leftEye: ['EEEE', 'EGEE', 'EIIE'],
      rightEye: ['.EE.', 'EGEE', 'EIIE', '.EE.'],
      mouth: ['...MMM', 'MMM...'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 5,
      mouthOffsetY: 5,
    },
    sleepy: {
      leftEye: ['E...E', '.EEE.'],
      rightEye: ['E...E', '.EEE.'],
      mouth: ['.MM.', 'MDDM', '.MM.'],
      blush: true,
      eyeOffsetY: -1,
      eyeHalfGap: 5,
      mouthOffsetY: 4,
    },
  },
}

const KIT_48: TierFaceKit = { tierId: '48', ...KIT_48_BASE }
const KIT_96: TierFaceKit = { tierId: '96', ...KIT_48_BASE }

// ---------------------------------------------------------------------------
// Tier 128 hero kit (head interior ~24-30 art px, 1-eroded safe interior ~22+ art px)
// ---------------------------------------------------------------------------
const KIT_128: TierFaceKit = {
  tierId: '128',
  minSafeWidth: 19,
  minSafeHeight: 16,
  halfBlinkEye: ['EEEEE', 'EIIIE'],
  blinkEye: ['EEEEE'],
  squashedFace: {
    tight: {
      leftEye: ['EEEEE'],
      rightEye: ['EEEEE'],
      mouth: ['MMMM'],
      blush: false,
      eyeOffsetY: -1,
      eyeHalfGap: 5,
      mouthOffsetY: 3,
    },
    extreme: {
      leftEye: ['E..', '.E.', '..E', '.E.', 'E..'],
      rightEye: ['..E', '.E.', 'E..', '.E.', '..E'],
      mouth: ['M..M', '.MM.'],
      blush: false,
      eyeOffsetY: -1,
      eyeHalfGap: 5,
      mouthOffsetY: 3,
    },
  },
  moods: {
    neutral: {
      leftEye: ['.EEE.', 'EGEEE', 'EEEEE', 'EEEGE', 'EIIIE', '.EEE.'],
      rightEye: ['.EEE.', 'EGEEE', 'EEEEE', 'EEEGE', 'EIIIE', '.EEE.'],
      mouth: ['M....M', '.MMMM.'],
      openMouth: ['.MMMM.', 'MDDDDM', 'MTTTTM', '.MMMM.'],
      blush: true,
      eyeOffsetY: -1,
      eyeHalfGap: 5,
      mouthOffsetY: 5,
    },
    happy: {
      leftEye: ['.EEE.', 'E...E', 'E...E'],
      rightEye: ['.EEE.', 'E...E', 'E...E'],
      mouth: ['MMMMMMMM', 'MDDDDDDM', '.MTTTTM.', '..MMMM..'],
      blush: true,
      eyeOffsetY: -1,
      eyeHalfGap: 5,
      mouthOffsetY: 4,
    },
    sad: {
      leftBrow: ['...BB', 'BBB..'],
      rightBrow: ['BB...', '..BBB'],
      browGap: 1,
      leftEye: ['.EEE.', 'EGEEE', 'EEEEE', 'EIIIE', '.EEE.'],
      rightEye: ['.EEE.', 'EGEEE', 'EEEEE', 'EIIIE', '.EEE.'],
      mouth: ['.MMMM.', 'M....M'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 5,
      mouthOffsetY: 5,
    },
    angry: {
      leftBrow: ['BBB..', '...BB'],
      rightBrow: ['..BBB', 'BB...'],
      browGap: 1,
      leftEye: ['.EEE.', 'EGEEE', 'EEEEE', 'EIIIE', '.EEE.'],
      rightEye: ['.EEE.', 'EGEEE', 'EEEEE', 'EIIIE', '.EEE.'],
      mouth: ['.MMMM.', 'M....M'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 5,
      mouthOffsetY: 5,
    },
    scared: {
      leftBrow: ['...BB', 'BBB..'],
      rightBrow: ['BB...', '..BBB'],
      browGap: 1,
      leftEye: ['.EEE.', 'EGEEE', 'EEEEE', 'EEEGE', 'EIIIE', '.EEE.'],
      rightEye: ['.EEE.', 'EGEEE', 'EEEEE', 'EEEGE', 'EIIIE', '.EEE.'],
      mouth: ['.MM.', 'MDDM', 'MDDM', '.MM.'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 5,
      mouthOffsetY: 5,
    },
    unimpressed: {
      leftBrow: ['BBBBB'],
      rightBrow: ['BBBBB'],
      browGap: 1,
      leftEye: ['EEEEE', 'EGEEE', 'EIIIE'],
      rightEye: ['EEEEE', 'EGEEE', 'EIIIE'],
      mouth: ['MMMMMM'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 5,
      mouthOffsetY: 5,
    },
    suspicious: {
      leftBrow: ['BBBBB'],
      rightBrow: ['..BBB', 'BB...'],
      browGap: 1,
      leftEye: ['EEEEE', 'EGEEE', 'EIIIE'],
      rightEye: ['.EEE.', 'EGEEE', 'EEEEE', 'EIIIE', '.EEE.'],
      mouth: ['...MMM', 'MMM...'],
      blush: false,
      eyeOffsetY: 0,
      eyeHalfGap: 5,
      mouthOffsetY: 5,
    },
    sleepy: {
      leftEye: ['E...E', '.EEE.'],
      rightEye: ['E...E', '.EEE.'],
      mouth: ['.MM.', 'MDDM', '.MM.'],
      blush: true,
      eyeOffsetY: -1,
      eyeHalfGap: 5,
      mouthOffsetY: 4,
    },
  },
}

export const TIER_FACE_KITS: Record<SemaTierId, TierFaceKit> = {
  '24': KIT_24,
  '32': KIT_32,
  '48': KIT_48,
  '64': KIT_64,
  '96': KIT_96,
  '128': KIT_128,
}

const FALLBACK_ORDER: readonly TierFaceKit[] = [KIT_128, KIT_96, KIT_48, KIT_64, KIT_32, KIT_24]

/**
 * Pick the face kit for a tier, stepping down only if the actual safe head
 * interior (e.g. a small face-avatar circle) is narrower than the tier's nominal kit.
 */
export function resolveFaceKit(tier: SemaTier, safeWidth: number, safeHeight: number): TierFaceKit {
  const preferred = TIER_FACE_KITS[tier.id]
  if (safeWidth >= preferred.minSafeWidth && safeHeight >= preferred.minSafeHeight) {
    return preferred
  }
  const startIdx = FALLBACK_ORDER.findIndex(k => k.tierId === tier.id)
  for (let i = Math.max(0, startIdx); i < FALLBACK_ORDER.length; i++) {
    const kit = FALLBACK_ORDER[i]!
    if (safeWidth >= kit.minSafeWidth && safeHeight >= kit.minSafeHeight) {
      return kit
    }
  }
  return KIT_24
}

/**
 * Quantize a continuous look coordinate into integer steps with hysteresis so
 * Sema's eyes never flicker between two adjacent pixels.
 */
export function quantizeWithHysteresis(
  value: number,
  current: number,
  min: number,
  max: number,
  hysteresis = 0.22,
): number {
  let next = clamp(Math.round(current), min, max)
  while (next < max && value >= next + 0.5 + hysteresis) {
    next += 1
  }
  while (next > min && value <= next - 0.5 - hysteresis) {
    next -= 1
  }
  return clamp(next, min, max)
}

/**
 * Compute the 1-art-pixel eroded body mask so every pixel placed in safeBody
 * is guaranteed to stay strictly inside the head outline with >= 1 art pixel margin.
 */
export function buildSafeBodyMask(body: Uint8Array, W: number, H: number): Uint8Array {
  const safe = new Uint8Array(W * H)
  for (let y = 1; y < H - 1; y++) {
    const row = y * W
    for (let x = 1; x < W - 1; x++) {
      const i = row + x
      if (
        body[i] === 1 &&
        body[i - 1] === 1 &&
        body[i + 1] === 1 &&
        body[i - W] === 1 &&
        body[i + W] === 1
      ) {
        safe[i] = 1
      }
    }
  }
  return safe
}

interface ResolvedStampLayout {
  leftEye: readonly string[]
  rightEye: readonly string[]
  leftBrow?: readonly string[]
  rightBrow?: readonly string[]
  mouth: readonly string[]
  leftEyeX: number
  leftEyeY: number
  rightEyeX: number
  rightEyeY: number
  leftBrowX: number
  leftBrowY: number
  rightBrowX: number
  rightBrowY: number
  mouthX: number
  mouthY: number
}

function buildLayout(
  stamp: MoodFaceStamp,
  fx: number,
  fy: number,
  leftEyeRows: readonly string[],
  rightEyeRows: readonly string[],
  mouthRows: readonly string[],
  showBrows: boolean,
  gapDelta = 0,
  eyeYDelta = 0,
  mouthYDelta = 0,
): ResolvedStampLayout {
  const leW = leftEyeRows[0]?.length ?? 0
  const leH = leftEyeRows.length
  const reW = rightEyeRows[0]?.length ?? 0
  const reH = rightEyeRows.length
  const effectiveGap = Math.max(2, stamp.eyeHalfGap + gapDelta)
  const eyeCenterY = fy + stamp.eyeOffsetY + eyeYDelta
  const leftEyeX = Math.round(fx - effectiveGap - leW / 2)
  const leftEyeY = Math.round(eyeCenterY - leH / 2)
  const rightEyeX = Math.round(fx + effectiveGap - reW / 2)
  const rightEyeY = Math.round(eyeCenterY - reH / 2)

  // Guarantee at least 1 empty art pixel row between the lowest brow pixel and the highest eye pixel.
  const gap = Math.max(1, stamp.browGap ?? 1)
  const highestEyeTop = Math.min(leftEyeY, rightEyeY)

  const lbRows = showBrows ? stamp.leftBrow : undefined
  const rbRows = showBrows ? stamp.rightBrow : undefined
  const lbW = lbRows?.[0]?.length ?? 0
  const lbH = lbRows?.length ?? 0
  const rbW = rbRows?.[0]?.length ?? 0
  const rbH = rbRows?.length ?? 0

  const leftBrowX = Math.round(fx - effectiveGap - lbW / 2)
  const leftBrowY = highestEyeTop - gap - lbH
  const rightBrowX = Math.round(fx + effectiveGap - rbW / 2)
  const rightBrowY = highestEyeTop - gap - rbH

  const mW = mouthRows[0]?.length ?? 0
  const mH = mouthRows.length
  const mouthX = Math.round(fx - mW / 2)
  const lowestEyeBottom = Math.max(leftEyeY + leH - 1, rightEyeY + reH - 1)
  const rawMouthY = Math.round(fy + stamp.mouthOffsetY + mouthYDelta - mH / 2)
  const mouthY = Math.max(lowestEyeBottom + 1, rawMouthY)

  return {
    leftEye: leftEyeRows,
    rightEye: rightEyeRows,
    leftBrow: lbRows,
    rightBrow: rbRows,
    mouth: mouthRows,
    leftEyeX,
    leftEyeY,
    rightEyeX,
    rightEyeY,
    leftBrowX,
    leftBrowY,
    rightBrowX,
    rightBrowY,
    mouthX,
    mouthY,
  }
}

function rowsFitMask(
  rows: readonly string[] | undefined,
  x0: number,
  y0: number,
  mask: Uint8Array,
  W: number,
  H: number,
): boolean {
  if (!rows) return true
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j]!
    const y = y0 + j
    if (y < 0 || y >= H) return false
    for (let i = 0; i < row.length; i++) {
      if (row[i] === '.') continue
      const x = x0 + i
      if (x < 0 || x >= W || mask[y * W + x] !== 1) return false
    }
  }
  return true
}

function layoutFitsMask(layout: ResolvedStampLayout, mask: Uint8Array, W: number, H: number, dx = 0, dy = 0): boolean {
  return (
    rowsFitMask(layout.leftEye, layout.leftEyeX + dx, layout.leftEyeY + dy, mask, W, H) &&
    rowsFitMask(layout.rightEye, layout.rightEyeX + dx, layout.rightEyeY + dy, mask, W, H) &&
    rowsFitMask(layout.leftBrow, layout.leftBrowX + dx, layout.leftBrowY + dy, mask, W, H) &&
    rowsFitMask(layout.rightBrow, layout.rightBrowX + dx, layout.rightBrowY + dy, mask, W, H) &&
    rowsFitMask(layout.mouth, layout.mouthX + dx, layout.mouthY + dy, mask, W, H)
  )
}

function deformStampRows(
  rows: readonly string[],
  scaleX: number,
  scaleY: number,
): readonly string[] {
  if (rows.length === 0) return rows
  const extraY = scaleY >= 1.23 ? 2 : scaleY >= 1.12 ? 1 : scaleY <= 0.86 ? -1 : 0
  const extraX = scaleX >= 1.23 ? 2 : scaleX >= 1.12 ? 1 : scaleX <= 0.86 ? -1 : 0
  if (extraX === 0 && extraY === 0) return rows

  let out: string[] = [...rows]
  if (extraY > 0 && out.length >= 3) {
    const mid = Math.floor(out.length / 2)
    const add = Math.min(extraY, Math.max(0, 8 - out.length))
    for (let k = 0; k < add; k++) out.splice(mid, 0, out[mid]!)
  } else if (extraY < 0 && out.length >= 4) {
    const mid = Math.floor(out.length / 2)
    out.splice(mid, 1)
  }

  const w = out[0]?.length ?? 0
  if (extraX > 0 && w >= 3) {
    const mid = Math.floor(w / 2)
    const add = Math.min(extraX, Math.max(0, 9 - w))
    out = out.map(r => r.slice(0, mid) + r[mid]!.repeat(add) + r.slice(mid))
  } else if (extraX < 0 && w >= 5) {
    const mid = Math.floor(w / 2)
    out = out.map(r => r.slice(0, mid) + r.slice(mid + 1))
  }
  return out
}

function findClosestFittingPosition(
  stamp: MoodFaceStamp,
  desiredX: number,
  desiredY: number,
  anchorX: number,
  anchorY: number,
  leftEyeRows: readonly string[],
  rightEyeRows: readonly string[],
  mouthRows: readonly string[],
  showBrows: boolean,
  mask: Uint8Array,
  W: number,
  H: number,
  gapDelta = 0,
  eyeYDelta = 0,
  mouthYDelta = 0,
): { fx: number; fy: number; layout: ResolvedStampLayout } | null {
  const direct = buildLayout(
    stamp,
    desiredX,
    desiredY,
    leftEyeRows,
    rightEyeRows,
    mouthRows,
    showBrows,
    gapDelta,
    eyeYDelta,
    mouthYDelta,
  )
  if (layoutFitsMask(direct, mask, W, H)) {
    return { fx: desiredX, fy: desiredY, layout: direct }
  }
  // Search outward from desired position, preferring candidates closest to desiredX/Y
  // while staying inside the safe interior.
  let bestDist = Infinity
  let bestX = desiredX
  let bestY = desiredY
  const maxR = 6
  for (let dy = -maxR; dy <= maxR; dy++) {
    for (let dx = -maxR; dx <= maxR; dx++) {
      const fx = anchorX + dx
      const fy = anchorY + dy
      const offsetX = fx - desiredX
      const offsetY = fy - desiredY
      const dist2 = offsetX ** 2 + offsetY ** 2
      if (dist2 >= bestDist) continue
      // Each candidate translates the same whole-pixel layout.
      if (layoutFitsMask(direct, mask, W, H, offsetX, offsetY)) {
        bestDist = dist2
        bestX = fx
        bestY = fy
      }
    }
  }
  if (bestDist === Infinity) return null
  const layout = buildLayout(
    stamp,
    bestX,
    bestY,
    leftEyeRows,
    rightEyeRows,
    mouthRows,
    showBrows,
    gapDelta,
    eyeYDelta,
    mouthYDelta,
  )
  return { fx: bestX, fy: bestY, layout }
}

export interface StampFaceOptions {
  art: Art
  body: Uint8Array
  safeBody?: Uint8Array
  W: number
  H: number
  tier: SemaTier
  mood: string
  skin: Skin
  lookX: number
  lookY: number
  leftBlink: 'open' | 'half' | 'closed'
  rightBlink: 'open' | 'half' | 'closed'
  talking: boolean
  /** Current squash/stretch metrics from body deformation. */
  stretch: number
  pokeY: number
  /** Optional head deformation scale along X/Y for elastic face spacing. */
  scaleX?: number
  scaleY?: number
  /** Optional elastic face drag offset in art pixels during pulls. */
  faceDragX?: number
  faceDragY?: number
  /** Optional spring mouth openness from FaceRig. */
  mouthOpen?: number
  /** Optional strained mouth variant for extreme stretch squint. */
  stretchMouth?: 'tight' | 'open'
  /** Optional previous body centroid for hysteresis (prevents 1px rest flicker on .5 seams). */
  prevBodyCx?: number | null
  prevBodyCy?: number | null
  /** Optional explicit squashed face override (with hysteresis managed by renderer). */
  squashMode?: false | 'tight' | 'extreme'
}

/**
 * Place and stamp Sema's face at an integer offset inside the head's safe
 * (1-art-pixel inset) interior. Never scales or resamples face features.
 */
export function placeAndStampFace(opts: StampFaceOptions): FacePlacementResult {
  const { art, body, W, H, tier, mood, skin, lookX, lookY, leftBlink, rightBlink, talking, stretch, pokeY } = opts
  const safeBody = opts.safeBody ?? buildSafeBodyMask(body, W, H)

  // Compute centroid and span of the deformed head body.
  let sumX = 0
  let sumY = 0
  let count = 0
  let minSafeX = W
  let maxSafeX = -1
  let minSafeY = H
  let maxSafeY = -1
  for (let y = 0; y < H; y++) {
    const row = y * W
    for (let x = 0; x < W; x++) {
      const i = row + x
      if (body[i] === 1) {
        sumX += x
        sumY += y
        count += 1
      }
      if (safeBody[i] === 1) {
        if (x < minSafeX) minSafeX = x
        if (x > maxSafeX) maxSafeX = x
        if (y < minSafeY) minSafeY = y
        if (y > maxSafeY) maxSafeY = y
      }
    }
  }

  const rawCx = count > 0 ? sumX / count : Math.floor(W / 2)
  const rawCy = count > 0 ? sumY / count : Math.floor(H / 2)
  const bodyCx =
    opts.prevBodyCx !== undefined && opts.prevBodyCx !== null
      ? quantizeWithHysteresis(rawCx, opts.prevBodyCx, 0, W - 1, 0.28)
      : Math.round(rawCx)
  const bodyCy =
    opts.prevBodyCy !== undefined && opts.prevBodyCy !== null
      ? quantizeWithHysteresis(rawCy, opts.prevBodyCy, 0, H - 1, 0.28)
      : Math.round(rawCy)
  const safeWidth = maxSafeX >= minSafeX ? maxSafeX - minSafeX + 1 : 0
  const safeHeight = maxSafeY >= minSafeY ? maxSafeY - minSafeY + 1 : 0

  const kit = resolveFaceKit(tier, safeWidth, safeHeight)
  const coreMood = resolveCoreMood(mood)

  const extraRange = stretch > 1.04 ? 1 : 0
  const clampedLookX = clamp(
    Math.round(lookX + (opts.faceDragX ?? 0)),
    tier.lookRangeX[0] - extraRange,
    tier.lookRangeX[1] + extraRange,
  )
  const clampedLookY = clamp(
    Math.round(lookY + (opts.faceDragY ?? 0)),
    tier.lookRangeY[0] - extraRange,
    tier.lookRangeY[1] + extraRange,
  )
  const desiredX = bodyCx + clampedLookX
  const desiredY = bodyCy + clampedLookY

  // Elastic face spacing: widen/narrow eyes and stretch mouth offset when the head
  // visibly deforms (stretch or poke squish), while staying 0 at rest so still poses stay exact.
  const sx = opts.scaleX ?? 1
  const sy = opts.scaleY ?? 1
  const gapDelta =
    sx >= 1.07 ? (sx >= 1.18 ? 2 : 1) : sx <= 0.91 ? -1 : 0
  const eyeYDelta =
    sy >= 1.12 ? -1 : sy <= 0.86 ? 1 : 0
  const mouthYDelta =
    sy >= 1.10 ? (sy >= 1.22 ? 2 : 1) : sy <= 0.88 ? -1 : 0

  const isExtremeSquash =
    opts.squashMode !== undefined ? opts.squashMode === 'extreme' : pokeY <= 0.72 || stretch >= 1.26
  const isTightSquash =
    opts.squashMode !== undefined ? opts.squashMode === 'tight' : pokeY <= 0.78 || stretch >= 1.22

  const pickEyeRows = (normalRows: readonly string[], blinkState: 'open' | 'half' | 'closed') => {
    if (blinkState === 'closed') return kit.blinkEye
    if (blinkState === 'half') return kit.halfBlinkEye
    return normalRows
  }

  let chosen: { fx: number; fy: number; layout: ResolvedStampLayout } | null = null
  let squashed: false | 'tight' | 'extreme' = false
  let usedKitId: SemaTierId = kit.tierId

  if (isExtremeSquash) {
    const sq = kit.squashedFace.extreme
    const extremeMouth: readonly string[] =
      opts.stretchMouth === 'open'
        ? (kit.tierId === '24' || kit.tierId === '32'
          ? ['MM', 'MM']
          : ['.MM.', 'MDDM', '.MM.'])
        : opts.stretchMouth === 'tight'
          ? (kit.tierId === '24' || kit.tierId === '32'
            ? ['MMM']
            : ['.MM.', 'M..M'])
          : sq.mouth
    const defLeft = deformStampRows(sq.leftEye, sx, sy)
    const defRight = deformStampRows(sq.rightEye, sx, sy)
    const defMouth = deformStampRows(extremeMouth, sx, sy)
    chosen = findClosestFittingPosition(
      sq,
      desiredX,
      desiredY,
      bodyCx,
      bodyCy,
      defLeft,
      defRight,
      defMouth,
      false,
      safeBody,
      W,
      H,
      gapDelta,
      eyeYDelta,
      mouthYDelta,
    )
    if (!chosen && (defLeft !== sq.leftEye || defMouth !== extremeMouth || gapDelta !== 0 || eyeYDelta !== 0 || mouthYDelta !== 0)) {
      chosen = findClosestFittingPosition(
        sq,
        desiredX,
        desiredY,
        bodyCx,
        bodyCy,
        sq.leftEye,
        sq.rightEye,
        extremeMouth,
        false,
        safeBody,
        W,
        H,
      )
    }
    if (chosen) squashed = 'extreme'
  }

  if (!chosen && !isTightSquash) {
    const normal = kit.moods[coreMood]
    const le = pickEyeRows(normal.leftEye, leftBlink)
    const re = pickEyeRows(normal.rightEye, rightBlink)
    const openNow = talking || (opts.mouthOpen ?? 0) >= 0.16
    const mouthRows = openNow && normal.openMouth ? normal.openMouth : normal.mouth
    const showBrows = leftBlink !== 'closed' || rightBlink !== 'closed'
    const defLe = deformStampRows(le, sx, sy)
    const defRe = deformStampRows(re, sx, sy)
    const defMouth = deformStampRows(mouthRows, sx, sy)
    chosen = findClosestFittingPosition(
      normal,
      desiredX,
      desiredY,
      bodyCx,
      bodyCy,
      defLe,
      defRe,
      defMouth,
      showBrows,
      safeBody,
      W,
      H,
      gapDelta,
      eyeYDelta,
      mouthYDelta,
    )
    if (!chosen && (defLe !== le || defMouth !== mouthRows || gapDelta !== 0 || eyeYDelta !== 0 || mouthYDelta !== 0)) {
      chosen = findClosestFittingPosition(
        normal,
        desiredX,
        desiredY,
        bodyCx,
        bodyCy,
        le,
        re,
        mouthRows,
        showBrows,
        safeBody,
        W,
        H,
      )
    }
  }

  // If normal stamp did not fit inside the deformed head (or tight squash active),
  // switch to the dedicated squashed stamp rather than squeezing features.
  if (!chosen) {
    const sqTight = kit.squashedFace.tight
    chosen = findClosestFittingPosition(
      sqTight,
      desiredX,
      desiredY,
      bodyCx,
      bodyCy,
      sqTight.leftEye,
      sqTight.rightEye,
      sqTight.mouth,
      false,
      safeBody,
      W,
      H,
    )
    if (chosen) squashed = 'tight'
  }

  // Ultimate fallback to the smallest tight stamp so the face still stays strictly inside safeBody.
  if (!chosen) {
    const miniTight = KIT_24.squashedFace.tight
    usedKitId = '24'
    chosen = findClosestFittingPosition(
      miniTight,
      desiredX,
      desiredY,
      bodyCx,
      bodyCy,
      miniTight.leftEye,
      miniTight.rightEye,
      miniTight.mouth,
      false,
      safeBody,
      W,
      H,
    )
    if (chosen) squashed = 'tight'
  }

  // Fallback against full body only if head was shrunken below ~6 art px.
  if (!chosen) {
    const miniTight = KIT_24.squashedFace.tight
    usedKitId = '24'
    chosen = findClosestFittingPosition(
      miniTight,
      bodyCx,
      bodyCy,
      bodyCx,
      bodyCy,
      miniTight.leftEye,
      miniTight.rightEye,
      miniTight.mouth,
      false,
      body,
      W,
      H,
    )
    if (chosen) squashed = 'tight'
  }

  const browPixels: PixelCoord[] = []
  const eyePixels: PixelCoord[] = []
  const mouthPixels: PixelCoord[] = []

  if (!chosen) {
    return {
      fx: bodyCx,
      fy: bodyCy,
      lookX: 0,
      lookY: 0,
      kitId: usedKitId,
      squashed: 'tight',
      browPixels,
      eyePixels,
      mouthPixels,
    }
  }

  const palette: Record<string, string> = {
    E: skin.eye,
    G: skin.glint,
    I: skin.iris,
    B: skin.eye,
    M: skin.mouth,
    D: skin.inside,
    T: skin.tongue,
  }

  const stampRows = (
    rows: readonly string[] | undefined,
    x0: number,
    y0: number,
    record: PixelCoord[],
  ) => {
    if (!rows) return
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j]!
      for (let i = 0; i < row.length; i++) {
        const ch = row[i]!
        const color = palette[ch]
        if (!color) continue
        const px = x0 + i
        const py = y0 + j
        if (px >= 0 && py >= 0 && px < W && py < H && body[py * W + px] === 1) {
          art.set(px, py, color)
          record.push({ x: px, y: py })
        }
      }
    }
  }

  const { layout } = chosen
  stampRows(layout.leftEye, layout.leftEyeX, layout.leftEyeY, eyePixels)
  stampRows(layout.rightEye, layout.rightEyeX, layout.rightEyeY, eyePixels)
  stampRows(layout.leftBrow, layout.leftBrowX, layout.leftBrowY, browPixels)
  stampRows(layout.rightBrow, layout.rightBrowX, layout.rightBrowY, browPixels)
  stampRows(layout.mouth, layout.mouthX, layout.mouthY, mouthPixels)

  return {
    fx: chosen.fx,
    fy: chosen.fy,
    lookX: chosen.fx - bodyCx,
    lookY: chosen.fy - bodyCy,
    kitId: usedKitId,
    squashed,
    browPixels,
    eyePixels,
    mouthPixels,
  }
}
