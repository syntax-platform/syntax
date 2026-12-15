export type SyntaxHue =
  | 'blue'
  | 'violet'
  | 'amber'
  | 'rose'
  | 'green'
  | 'teal'
  | 'indigo'
  | 'emerald'
  | 'sky'
  | 'orange'
  | 'coral'
  | 'plum'
  | 'neutral'

export type RGB = readonly [number, number, number]

export const ALL_HUES: readonly SyntaxHue[] = [
  'blue',
  'sky',
  'indigo',
  'violet',
  'plum',
  'rose',
  'coral',
  'orange',
  'amber',
  'green',
  'emerald',
  'teal',
  'neutral',
] as const

/** Base brand colour for each of Syntax's 13 hues (matching src/site/components/courseColors.ts). */
export const HUE_BASE_HEX: Record<SyntaxHue, { light: string; dark: string }> = {
  blue:    { light: '#2656e8', dark: '#7fa6ff' },
  violet:  { light: '#6c3ce5', dark: '#b799ff' },
  amber:   { light: '#b57b08', dark: '#e8c35b' },
  rose:    { light: '#ca2a56', dark: '#ff8aa8' },
  green:   { light: '#177f46', dark: '#63d799' },
  teal:    { light: '#0c7e7a', dark: '#54d4cc' },
  indigo:  { light: '#4348d6', dark: '#9197ff' },
  emerald: { light: '#117c5b', dark: '#5cd6b1' },
  sky:     { light: '#146ec2', dark: '#6dc0ff' },
  orange:  { light: '#be5b08', dark: '#f4a85d' },
  coral:   { light: '#c84426', dark: '#ff947a' },
  plum:    { light: '#8632ae', dark: '#d694f5' },
  neutral: { light: '#4a5160', dark: '#a4acb9' },
}

export interface PixelPalette {
  /** Background wall gradient stops (top-lit, mid, deep corner). */
  wallLit: RGB
  wallMid: RGB
  wallDeep: RGB
  /** Floor plane behind objects. */
  floorLit: RGB
  floorMid: RGB
  floorShadow: RGB
  /** Subtle drafting grid lines. */
  gridLine: RGB
  gridMajor: RGB
  /** 8-step hue-shifted object ramp: 0 = deepest shadow outline, 7 = brightest warm highlight. */
  ramp: readonly [RGB, RGB, RGB, RGB, RGB, RGB, RGB, RGB]
  /** Crisp specular white-cream gleam. */
  spec: RGB
  /** Back-rim highlight. */
  rim: RGB
  /** Warm gold accent ramp (for stars, locks, coins, bells, right-angle markers). */
  gold: readonly [RGB, RGB, RGB, RGB, RGB]
  /** Cool porcelain white/silver ramp (for dice, clock face, speaker body, glass prism). */
  ivory: readonly [RGB, RGB, RGB, RGB, RGB]
  /** Vibrant contrasting coral-crimson accent (for focal dots, red die, lasers, bob). */
  accent: readonly [RGB, RGB, RGB, RGB, RGB]
}

const COOL_DEEP: RGB = [14, 15, 36]
const WARM_CREAM: RGB = [255, 250, 236]
const PURE_WHITE: RGB = [255, 255, 255]
const DARK_CANVAS: RGB = [14, 16, 24]

export function hexToRgb(hex: string): RGB {
  const n = hex.replace('#', '')
  return [
    parseInt(n.slice(0, 2), 16),
    parseInt(n.slice(2, 4), 16),
    parseInt(n.slice(4, 6), 16),
  ]
}

export function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const k = Math.max(0, Math.min(1, t))
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ]
}

/**
 * Perceptual hue shift in HSL space: shadows drift cooler (toward deep indigo/blue),
 * highlights drift warmer (toward golden-yellow), just like handcrafted Japanese pixel art!
 */
export function shiftHueRgb(rgb: RGB, degShift: number, satScale = 1, lumShift = 0): RGB {
  const r = rgb[0] / 255
  const g = rgb[1] / 255
  const b = rgb[2] / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  let h = 0
  let s = 0
  let l = (max + min) / 2

  if (d > 1e-4) {
    s = d / (1 - Math.abs(2 * l - 1))
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h = (h * 60 + 360) % 360
  }

  h = (h + degShift + 360) % 360
  s = Math.max(0, Math.min(1, s * satScale))
  l = Math.max(0.04, Math.min(0.98, l + lumShift))

  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - c / 2
  let nr = 0
  let ng = 0
  let nb = 0
  if (h < 60) [nr, ng, nb] = [c, x, 0]
  else if (h < 120) [nr, ng, nb] = [x, c, 0]
  else if (h < 180) [nr, ng, nb] = [0, c, x]
  else if (h < 240) [nr, ng, nb] = [0, x, c]
  else if (h < 300) [nr, ng, nb] = [x, 0, c]
  else [nr, ng, nb] = [c, 0, x]

  return [
    Math.round((nr + m) * 255),
    Math.round((ng + m) * 255),
    Math.round((nb + m) * 255),
  ]
}

const paletteCache = new Map<string, PixelPalette>()

/**
 * Generates a cohesive, museum-grade hue-shifted pixel palette for any Syntax hue
 * in Light or Dark mode. Light mode uses luminous rich jewel grounds (matching look-1.md
 * album covers!) while Dark mode uses deep atmospheric nocturnal jewel grounds.
 */
export function buildPixelPalette(hue: SyntaxHue, dark: boolean): PixelPalette {
  const key = `${hue}:${dark ? 'd' : 'l'}`
  const cached = paletteCache.get(key)
  if (cached) return cached

  const base = hexToRgb(HUE_BASE_HEX[hue].light)
  const darkBase = hexToRgb(HUE_BASE_HEX[hue].dark)

  // Wall & floor: rich silky jewel atmosphere with gentle, cohesive studio light falloff
  const wallLit = dark
    ? mixRgb(base, DARK_CANVAS, 0.44)
    : mixRgb(shiftHueRgb(base, -4, 1.02, 0.05), PURE_WHITE, 0.1)
  const wallMid = dark
    ? mixRgb(base, DARK_CANVAS, 0.56)
    : mixRgb(base, COOL_DEEP, 0.08)
  const wallDeep = dark
    ? mixRgb(base, DARK_CANVAS, 0.67)
    : mixRgb(shiftHueRgb(base, 8, 1.03, -0.05), COOL_DEEP, 0.22)

  const floorLit = dark
    ? mixRgb(wallMid, COOL_DEEP, 0.2)
    : mixRgb(wallMid, COOL_DEEP, 0.18)
  const floorMid = dark
    ? mixRgb(wallDeep, COOL_DEEP, 0.28)
    : mixRgb(wallDeep, COOL_DEEP, 0.26)
  const floorShadow = mixRgb(floorMid, COOL_DEEP, 0.54)

  const gridLine = dark
    ? mixRgb(wallMid, darkBase, 0.22)
    : mixRgb(wallMid, PURE_WHITE, 0.16)
  const gridMajor = dark
    ? mixRgb(wallMid, darkBase, 0.38)
    : mixRgb(wallMid, PURE_WHITE, 0.28)

  // 8-step hue-shifted object ramp (bright, readable on the jewel ground!)
  const core = dark ? darkBase : shiftHueRgb(base, -4, 1.1, 0.16)
  const ramp: [RGB, RGB, RGB, RGB, RGB, RGB, RGB, RGB] = [
    mixRgb(shiftHueRgb(base, 18, 0.95, -0.28), COOL_DEEP, 0.58), // 0: deep shadow outline
    mixRgb(shiftHueRgb(base, 14, 1.0, -0.18), COOL_DEEP, 0.34),  // 1: dark shade
    shiftHueRgb(base, 8, 1.05, -0.06),                            // 2: cool mid-shadow
    core,                                                          // 3: rich base
    shiftHueRgb(core, -6, 1.06, 0.11),                             // 4: lit midtone
    mixRgb(shiftHueRgb(core, -10, 1.0, 0.2), WARM_CREAM, 0.24),    // 5: bright lit
    mixRgb(shiftHueRgb(core, -14, 0.88, 0.28), WARM_CREAM, 0.56),  // 6: near-spec
    mixRgb(WARM_CREAM, PURE_WHITE, 0.68),                          // 7: crisp highlight
  ]

  const gold: [RGB, RGB, RGB, RGB, RGB] = [
    [104, 54, 10],
    [176, 102, 16],
    [234, 164, 34],
    [255, 214, 88],
    [255, 248, 204],
  ]

  const ivory: [RGB, RGB, RGB, RGB, RGB] = [
    mixRgb([58, 64, 88], base, 0.18),
    mixRgb([124, 134, 162], base, 0.14),
    mixRgb([196, 204, 220], base, 0.08),
    [238, 241, 247],
    [255, 255, 255],
  ]

  // Contrasting coral/crimson or cyan accent so focal details pop on rose/coral/orange too!
  const isWarmHue = hue === 'rose' || hue === 'coral' || hue === 'orange' || hue === 'amber'
  const accent: [RGB, RGB, RGB, RGB, RGB] = isWarmHue
    ? [
        [14, 72, 108],
        [24, 126, 174],
        [56, 186, 228],
        [136, 228, 252],
        [226, 250, 255],
      ]
    : [
        [116, 22, 48],
        [184, 38, 72],
        [238, 74, 104],
        [255, 146, 164],
        [255, 226, 232],
      ]

  const pal: PixelPalette = {
    wallLit,
    wallMid,
    wallDeep,
    floorLit,
    floorMid,
    floorShadow,
    gridLine,
    gridMajor,
    ramp,
    spec: PURE_WHITE,
    rim: mixRgb(ramp[6], PURE_WHITE, 0.45),
    gold,
    ivory,
    accent,
  }
  paletteCache.set(key, pal)
  return pal
}
