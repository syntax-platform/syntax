/**
 * Hand-tuned size tiers for pixel-art Sema.
 *
 * Small Semas are drawn for their pixel budget rather than shrunk from the
 * large renderer: each tier owns its art pixel scale, outline width, face
 * sprite set, and simplified animation profile.
 *
 * Minimum size is 24 CSS px: below 24 px, the head interior drops under 10 art
 * pixels across, leaving no room for two distinct eyes, brows, and a mouth.
 */

export const MIN_SEMA_SIZE = 24

export type SemaTierId = '24' | '32' | '48' | '64' | '96' | '128'
export type SemaFaceStyle = 'micro' | 'compact' | 'standard'
export type SemaAnimProfile = 'micro' | 'compact' | 'standard'
export type SemaVariant = 'full' | 'face'

export interface SemaTier {
  id: SemaTierId
  label: string
  /** Nominal CSS size representing this tier. */
  nominalSize: number
  /** Inclusive lower CSS size bound after clamping to MIN_SEMA_SIZE. */
  minSize: number
  /** Art pixel size in CSS px for full semicolon mode (integer for crisp 1x/2x DPR). */
  artPx: number
  /** Art pixel size in CSS px for face-only avatar mode. */
  faceArtPx: number
  /** Selective-color outline thickness in art pixels. */
  outlineWidth: number
  /** Face drawing strategy tuned for this tier's pixel budget. */
  faceStyle: SemaFaceStyle
  /** Simplified animation profile for this tier. */
  animation: SemaAnimProfile
  /** Rest redraw interval in ms (lower cadence on small tiers saves CPU). */
  restFrameMs: number
  /** Max eye shift in art pixels (quantized on small tiers so eyes never shimmer). */
  maxLookPx: number
  /** Quantized horizontal look bounds [minX, maxX] in integer art pixels. */
  lookRangeX: readonly [number, number]
  /** Quantized vertical look bounds [minY, maxY] in integer art pixels. */
  lookRangeY: readonly [number, number]
  /** Subtle head tilt toward pointer in art pixels (0 on smallest tiers, 1 on larger). */
  headTiltPx: number
  /** Multiplier on 3D head yaw/pitch/roll motion. */
  motionScale: number
  /** Whether to render the ground shadow under the tail. */
  showGround: boolean
  /** Minimum comma tail tip radius in bloub units so the hook stays unbroken. */
  tailMinRadius: number
  /** Neighbor threshold for silhouette cleanup. */
  cleanupNeighbors: number
}

export const SEMA_TIERS: readonly SemaTier[] = [
  {
    id: '24',
    label: '24 px (micro)',
    nominalSize: 24,
    minSize: 24,
    artPx: 1,
    faceArtPx: 1,
    outlineWidth: 1,
    faceStyle: 'micro',
    animation: 'micro',
    restFrameMs: 66,
    maxLookPx: 1,
    lookRangeX: [-1, 1],
    lookRangeY: [-1, 0],
    headTiltPx: 0,
    motionScale: 0.35,
    showGround: false,
    tailMinRadius: 14,
    cleanupNeighbors: 2,
  },
  {
    id: '32',
    label: '32 px (compact)',
    nominalSize: 32,
    minSize: 28,
    artPx: 1,
    faceArtPx: 1,
    outlineWidth: 1,
    faceStyle: 'compact',
    animation: 'compact',
    restFrameMs: 50,
    maxLookPx: 1,
    lookRangeX: [-1, 1],
    lookRangeY: [-1, 1],
    headTiltPx: 0,
    motionScale: 0.55,
    showGround: false,
    tailMinRadius: 11,
    cleanupNeighbors: 3,
  },
  {
    id: '48',
    label: '48 px (small)',
    nominalSize: 48,
    minSize: 40,
    artPx: 1,
    faceArtPx: 2,
    outlineWidth: 1,
    faceStyle: 'standard',
    animation: 'compact',
    restFrameMs: 42,
    maxLookPx: 2,
    lookRangeX: [-2, 2],
    lookRangeY: [-1, 1],
    headTiltPx: 1,
    motionScale: 0.75,
    showGround: true,
    tailMinRadius: 9,
    cleanupNeighbors: 3,
  },
  {
    id: '64',
    label: '64 px (medium)',
    nominalSize: 64,
    minSize: 56,
    artPx: 2,
    faceArtPx: 2,
    outlineWidth: 1,
    faceStyle: 'compact',
    animation: 'compact',
    restFrameMs: 36,
    maxLookPx: 2,
    lookRangeX: [-2, 2],
    lookRangeY: [-1, 1],
    headTiltPx: 1,
    motionScale: 0.85,
    showGround: true,
    tailMinRadius: 10,
    cleanupNeighbors: 3,
  },
  {
    id: '96',
    label: '96 px (large)',
    nominalSize: 96,
    minSize: 80,
    artPx: 2,
    faceArtPx: 3,
    outlineWidth: 1,
    faceStyle: 'standard',
    animation: 'standard',
    restFrameMs: 32,
    maxLookPx: 3,
    lookRangeX: [-3, 3],
    lookRangeY: [-2, 2],
    headTiltPx: 1,
    motionScale: 1,
    showGround: true,
    tailMinRadius: 7,
    cleanupNeighbors: 4,
  },
  {
    id: '128',
    label: '128 px+ (hero)',
    nominalSize: 128,
    minSize: 112,
    artPx: 3,
    faceArtPx: 4,
    outlineWidth: 1,
    faceStyle: 'standard',
    animation: 'standard',
    restFrameMs: 32,
    maxLookPx: 3,
    lookRangeX: [-3, 3],
    lookRangeY: [-2, 2],
    headTiltPx: 1,
    motionScale: 1,
    showGround: true,
    tailMinRadius: 6.2,
    cleanupNeighbors: 4,
  },
] as const

/** Clamp any requested Sema CSS size to the supported minimum (24 CSS px). */
export function clampSemaSize(size: number): number {
  if (!Number.isFinite(size)) return MIN_SEMA_SIZE
  return Math.max(MIN_SEMA_SIZE, Math.round(size))
}

/** Select the hand-tuned tier for a requested CSS size. */
export function selectSemaTier(size: number): SemaTier {
  const clamped = clampSemaSize(size)
  let chosen = SEMA_TIERS[0]!
  for (const tier of SEMA_TIERS) {
    if (clamped >= tier.minSize) {
      chosen = tier
    }
  }
  return chosen
}

/**
 * Resolve the integer CSS-pixel size of one art pixel for a clamped CSS size,
 * preserving the approved 3px/4px/5px steps on hero sizes (120, 168, 220+).
 */
export function resolveArtPixelSize(size: number, variant: SemaVariant = 'full'): number {
  const clamped = clampSemaSize(size)
  const tier = selectSemaTier(clamped)
  if (variant === 'face') {
    if (clamped >= 160) return 5
    return tier.faceArtPx
  }
  if (tier.id === '128') {
    if (clamped >= 210) return 5
    if (clamped >= 152) return 4
    return 3
  }
  return tier.artPx
}

/**
 * Resolve the effective face style given the head's diameter in art pixels.
 * In face-only mode the head fills the whole circle, so a 38px face avatar
 * has ~32 art pixels across its head and can use a richer face set than a
 * 38px full semicolon whose head is only ~20 art pixels across.
 */
export function resolveFaceStyle(headDiameterArtPx: number, tier: SemaTier): SemaFaceStyle {
  if (headDiameterArtPx <= 15.5) return 'micro'
  if (headDiameterArtPx <= 21.5) return 'compact'
  return tier.faceStyle === 'micro' ? 'compact' : 'standard'
}

/** Pixel-art bitmap stamps for micro and compact faces. */
export interface PixelFaceStamp {
  leftEye: readonly string[]
  rightEye: readonly string[]
  mouth: readonly string[]
  /** Optional blush offset below eye center (0 = no blush). */
  blush: boolean
  /** Vertical offset for eyes relative to head center. */
  eyeOffsetY: number
  /** Horizontal half-separation between eye centers. */
  eyeHalfGap: number
  /** Vertical offset for mouth relative to head center. */
  mouthOffsetY: number
}

export type CoreMood =
  | 'neutral'
  | 'happy'
  | 'sad'
  | 'angry'
  | 'scared'
  | 'unimpressed'
  | 'suspicious'
  | 'sleepy'

export const CORE_MOODS: readonly CoreMood[] = [
  'neutral',
  'happy',
  'sad',
  'angry',
  'scared',
  'unimpressed',
  'suspicious',
  'sleepy',
] as const

/** Map any bloub or touch expression into one of the core pixel face moods. */
export function resolveCoreMood(mood: string): CoreMood {
  switch (mood) {
    case 'happy':
    case 'laughing':
    case 'excited':
    case 'beam':
    case 'giggle':
    case 'purr':
      return 'happy'
    case 'sad':
      return 'sad'
    case 'angry':
    case 'strain':
      return 'angry'
    case 'scared':
    case 'surprised':
    case 'gasp':
    case 'dizzy':
      return 'scared'
    case 'unimpressed':
      return 'unimpressed'
    case 'suspicious':
    case 'confused':
      return 'suspicious'
    case 'sleepy':
    case 'proud':
    case 'yawn':
      return 'sleepy'
    default:
      return 'neutral'
  }
}

/**
 * Hand-crafted micro face stamps (head interior ~12x12 art px, Tier 24).
 * Legend: E = eye/brow, G = glint, I = iris/inside, M = mouth, T = tongue, . = transparent.
 */
export const MICRO_FACES: Record<CoreMood, PixelFaceStamp> = {
  neutral: {
    leftEye: ['GE', 'EE', 'EE'],
    rightEye: ['GE', 'EE', 'EE'],
    mouth: ['M..M', '.MM.'],
    blush: true,
    eyeOffsetY: -1,
    eyeHalfGap: 3,
    mouthOffsetY: 3,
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
    leftEye: ['..E', 'GE.', 'EE.'],
    rightEye: ['E..', '.GE', '.EE'],
    mouth: ['.MM.', 'M..M'],
    blush: false,
    eyeOffsetY: -1,
    eyeHalfGap: 3,
    mouthOffsetY: 3,
  },
  angry: {
    leftEye: ['E..', '.EE', '.EE'],
    rightEye: ['..E', 'EE.', 'EE.'],
    mouth: ['.MM.', 'M..M'],
    blush: false,
    eyeOffsetY: -1,
    eyeHalfGap: 3,
    mouthOffsetY: 3,
  },
  scared: {
    leftEye: ['..E', 'GE.', 'EE.', 'EE.'],
    rightEye: ['E..', '.GE', '.EE', '.EE'],
    mouth: ['MM', 'MM'],
    blush: false,
    eyeOffsetY: -1,
    eyeHalfGap: 3,
    mouthOffsetY: 3,
  },
  unimpressed: {
    leftEye: ['EEE', '.EE'],
    rightEye: ['EEE', '.EE'],
    mouth: ['MMMM'],
    blush: false,
    eyeOffsetY: -1,
    eyeHalfGap: 3,
    mouthOffsetY: 3,
  },
  suspicious: {
    leftEye: ['EEE', '.EE'],
    rightEye: ['.EE', '.GE', '.EE'],
    mouth: ['..MM', 'MM..'],
    blush: false,
    eyeOffsetY: -1,
    eyeHalfGap: 3,
    mouthOffsetY: 3,
  },
  sleepy: {
    leftEye: ['E.E', '.E.'],
    rightEye: ['E.E', '.E.'],
    mouth: ['MM', 'MM'],
    blush: true,
    eyeOffsetY: -1,
    eyeHalfGap: 3,
    mouthOffsetY: 3,
  },
}

/**
 * Hand-crafted compact face stamps (head interior ~16x16 art px, Tiers 32 & 64).
 */
export const COMPACT_FACES: Record<CoreMood, PixelFaceStamp> = {
  neutral: {
    leftEye: ['GEE', 'EEE', 'EEE', 'EIE'],
    rightEye: ['GEE', 'EEE', 'EEE', 'EIE'],
    mouth: ['M...M', '.MMM.'],
    blush: true,
    eyeOffsetY: -1,
    eyeHalfGap: 4,
    mouthOffsetY: 4,
  },
  happy: {
    leftEye: ['.EE.', 'E..E'],
    rightEye: ['.EE.', 'E..E'],
    mouth: ['MMMMMM', 'MIIIIM', '.MMMM.'],
    blush: true,
    eyeOffsetY: -1,
    eyeHalfGap: 4,
    mouthOffsetY: 3,
  },
  sad: {
    leftEye: ['..EE', 'EE..', 'GEE.', 'EEE.'],
    rightEye: ['EE..', '..EE', '.GEE', '.EEE'],
    mouth: ['.MMM.', 'M...M'],
    blush: false,
    eyeOffsetY: -1,
    eyeHalfGap: 4,
    mouthOffsetY: 4,
  },
  angry: {
    leftEye: ['EE..', '..EE', '.GEE', '.EEE'],
    rightEye: ['..EE', 'EE..', 'GEE.', 'EEE.'],
    mouth: ['.MMM.', 'M...M'],
    blush: false,
    eyeOffsetY: -1,
    eyeHalfGap: 4,
    mouthOffsetY: 4,
  },
  scared: {
    leftEye: ['..EE', 'GEE.', 'EEE.', 'EEE.', 'EIE.'],
    rightEye: ['EE..', '.GEE', '.EEE', '.EEE', '.EIE'],
    mouth: ['.MM.', 'MIIM', '.MM.'],
    blush: false,
    eyeOffsetY: -1,
    eyeHalfGap: 4,
    mouthOffsetY: 4,
  },
  unimpressed: {
    leftEye: ['EEEE', '.GEE', '.EEE'],
    rightEye: ['EEEE', '.GEE', '.EEE'],
    mouth: ['MMMMM'],
    blush: false,
    eyeOffsetY: -1,
    eyeHalfGap: 4,
    mouthOffsetY: 4,
  },
  suspicious: {
    leftEye: ['EEEE', '.GEE', '.EEE'],
    rightEye: ['.EE.', '.GEE', '.EEE', '.EIE'],
    mouth: ['...MM', 'MMM..'],
    blush: false,
    eyeOffsetY: -1,
    eyeHalfGap: 4,
    mouthOffsetY: 4,
  },
  sleepy: {
    leftEye: ['E..E', '.EE.'],
    rightEye: ['E..E', '.EE.'],
    mouth: ['.M.', 'MIM', '.M.'],
    blush: true,
    eyeOffsetY: -1,
    eyeHalfGap: 4,
    mouthOffsetY: 4,
  },
}

export const MICRO_BLINK_EYE: readonly string[] = ['EEE']
export const COMPACT_BLINK_EYE: readonly string[] = ['EEEE']

export type SemaStretchPreset = 'rest' | 'tall' | 'wide' | 'squash' | 'extreme'

export interface StretchPresetConfig {
  id: SemaStretchPreset
  label: string
  /** Pull angle in radians. */
  angle: number
  /** Stretch factor along pull axis (>= 1). */
  stretch: number
  /** Horizontal poke scale. */
  pokeX: number
  /** Vertical poke scale (< 1 squashes, > 1 stretches vertically). */
  pokeY: number
  /** Head displacement in bloub units. */
  headX: number
  headY: number
}

export const SEMA_STRETCH_PRESETS: Record<SemaStretchPreset, StretchPresetConfig> = {
  rest: {
    id: 'rest',
    label: 'Rest',
    angle: 0,
    stretch: 1,
    pokeX: 1,
    pokeY: 1,
    headX: 0,
    headY: 0,
  },
  tall: {
    id: 'tall',
    label: 'Tall',
    angle: Math.PI / 2,
    stretch: 1.18,
    pokeX: 0.92,
    pokeY: 1.18,
    headX: 0,
    headY: -10,
  },
  wide: {
    id: 'wide',
    label: 'Wide',
    angle: 0,
    stretch: 1.22,
    pokeX: 1.14,
    pokeY: 0.88,
    headX: 12,
    headY: 0,
  },
  squash: {
    id: 'squash',
    label: 'Squash',
    angle: 0,
    stretch: 1.08,
    pokeX: 1.18,
    pokeY: 0.72,
    headX: 0,
    headY: 8,
  },
  extreme: {
    id: 'extreme',
    label: 'Extreme',
    angle: 0.22,
    stretch: 1.32,
    pokeX: 1.24,
    pokeY: 0.65,
    headX: 18,
    headY: 12,
  },
}

export const SEMA_STRETCH_PRESET_LIST: readonly StretchPresetConfig[] = [
  SEMA_STRETCH_PRESETS.rest,
  SEMA_STRETCH_PRESETS.tall,
  SEMA_STRETCH_PRESETS.wide,
  SEMA_STRETCH_PRESETS.squash,
  SEMA_STRETCH_PRESETS.extreme,
] as const
