import type { CourseArtKind, CourseCoverHue } from '../library/libraryModel'

export interface ThemeColorPair {
  light: string
  dark: string
}

/**
 * Course cover line and progress colours (matching --sx-cov-<hue>-ln in courseCover.css).
 * Shared by CourseCover on Home and Library and by the Learning activity chart so
 * every course keeps the same colour on its cover, bar segments, and popup dots.
 */
export const COURSE_HUE_LINE_COLORS: Record<CourseCoverHue, ThemeColorPair> = {
  blue: { light: '#2656e8', dark: '#7fa6ff' },
  violet: { light: '#6c3ce5', dark: '#b799ff' },
  amber: { light: '#9c6b09', dark: '#e8c35b' },
  rose: { light: '#ca2a56', dark: '#ff8aa8' },
  green: { light: '#177f46', dark: '#63d799' },
  teal: { light: '#0c7e7a', dark: '#54d4cc' },
  indigo: { light: '#4348d6', dark: '#9197ff' },
  emerald: { light: '#117c5b', dark: '#5cd6b1' },
  sky: { light: '#146ec2', dark: '#6dc0ff' },
  orange: { light: '#be5b08', dark: '#f4a85d' },
  coral: { light: '#c84426', dark: '#ff947a' },
  plum: { light: '#8632ae', dark: '#d694f5' },
  neutral: { light: '#4a5160', dark: '#a4acb9' },
}

/**
 * Six-colour fallback palette for courses without an authored colour.
 * Every stop meets 3:1 contrast against both page and popup surfaces in its theme.
 */
export const ACTIVITY_FALLBACK_PALETTE: readonly ThemeColorPair[] = [
  { light: '#1d55ee', dark: '#5c8bff' },
  { light: '#7834ce', dark: '#b68bff' },
  { light: '#c84f0a', dark: '#ff8945' },
  { light: '#00846e', dark: '#32d7ad' },
  { light: '#c52d69', dark: '#ff77ac' },
  { light: '#a87100', dark: '#f4ca45' },
]

const THEME_SURFACES: Record<'light' | 'dark', readonly string[]> = {
  light: ['#ffffff', '#f4f5f7'],
  dark: ['#111215', '#262932'],
}

const ART_CYCLE: readonly CourseArtKind[] = [
  'slope',
  'path',
  'wave',
  'dice',
  'dots',
  'gate',
  'bars',
  'tree',
  'orbit',
  'angle',
  'arc',
  'sort',
]

export function hashCourseId(input: string): number {
  let hash = 0
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0
  }
  return Math.abs(hash)
}

function parseHexChannels(hex: string): [number, number, number] {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ]
}

export function relativeLuminance(hex: string): number {
  const weights = [0.2126, 0.7152, 0.0722]
  return parseHexChannels(hex).reduce((sum, byte, idx) => {
    const channel = byte / 255
    const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    return sum + linear * (weights[idx] ?? 0)
  }, 0)
}

export function contrastRatio(hexA: string, hexB: string): number {
  const a = relativeLuminance(hexA)
  const b = relativeLuminance(hexB)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

export function ensureThemeContrast(
  color: string | null | undefined,
  fallback: string,
  theme: 'light' | 'dark',
): string {
  if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return fallback
  const surfaces = THEME_SURFACES[theme]
  const passes = (candidate: string) => surfaces.every(surface => contrastRatio(candidate, surface) >= 3)
  if (passes(color)) return color

  const target = theme === 'light' ? 0 : 255
  const source = parseHexChannels(color)
  for (let step = 1; step <= 20; step += 1) {
    const adjusted =
      '#' +
      source
        .map(byte =>
          Math.round(byte + ((target - byte) * step) / 20)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
    if (passes(adjusted)) return adjusted
  }
  return fallback
}

export function hexToCoverHue(hex?: string | null): CourseCoverHue {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return 'neutral'
  const r = Number.parseInt(hex.slice(1, 3), 16) / 255
  const g = Number.parseInt(hex.slice(3, 5), 16) / 255
  const b = Number.parseInt(hex.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  if (delta < 0.08) return 'neutral'
  let deg = 0
  if (max === r) deg = ((g - b) / delta) % 6
  else if (max === g) deg = (b - r) / delta + 2
  else deg = (r - g) / delta + 4
  deg = Math.round(deg * 60)
  if (deg < 0) deg += 360

  if (deg < 20) return 'coral'
  if (deg < 38) return 'orange'
  if (deg < 62) return 'amber'
  if (deg < 145) return 'green'
  if (deg < 172) return 'emerald'
  if (deg < 196) return 'teal'
  if (deg < 214) return 'sky'
  if (deg < 236) return 'blue'
  if (deg < 254) return 'indigo'
  if (deg < 285) return 'violet'
  if (deg < 322) return 'plum'
  return 'rose'
}

export function resolveSharedCourseCoverStyle(
  courseId: string,
  accentColor?: string | null,
  hasArtwork = true,
): { hue: CourseCoverHue; art: CourseArtKind } {
  const id = courseId.toLowerCase()
  if (!hasArtwork) {
    return {
      hue: accentColor ? hexToCoverHue(accentColor) : 'neutral',
      art: 'letter',
    }
  }
  if (id.includes('probab') || id.includes('dice') || id.includes('game')) return { hue: 'amber', art: 'dice' }
  if (id.includes('stat') || id.includes('data') || id.includes('regression')) {
    return { hue: 'orange', art: 'bars' }
  }
  if (id.includes('circuit') || id.includes('logic')) return { hue: 'indigo', art: 'gate' }
  if (id.includes('calc') || id.includes('trig') || id.includes('wave') || id.includes('curve')) {
    return { hue: 'rose', art: 'wave' }
  }
  if (id.includes('geom') || id.includes('angle') || id.includes('vector')) {
    return { hue: 'emerald', art: 'angle' }
  }
  if (id.includes('linear') || id.includes('algebra') || id.includes('equation')) {
    return { hue: 'sky', art: 'slope' }
  }
  const hue = accentColor ? hexToCoverHue(accentColor) : 'blue'
  const art = ART_CYCLE[hashCourseId(courseId) % ART_CYCLE.length] ?? 'letter'
  return { hue, art }
}

/**
 * Resolves the chart and popup colour pair for a course, keeping it locked to
 * the course cover's hue colour when known, or assigning a stable contrast-checked
 * slot from the 6-colour fallback palette when a course has no authored colour.
 */
export function resolveCourseChartColor(options: {
  courseId: string
  hue?: CourseCoverHue
  accentColor?: string | null
  fallbackIndex?: number
}): ThemeColorPair {
  const fallbackSlot =
    ACTIVITY_FALLBACK_PALETTE[
      (options.fallbackIndex ?? hashCourseId(options.courseId)) % ACTIVITY_FALLBACK_PALETTE.length
    ]!

  if (options.hue && options.hue !== 'neutral') {
    const coverPair = COURSE_HUE_LINE_COLORS[options.hue]
    return {
      light: ensureThemeContrast(coverPair.light, fallbackSlot.light, 'light'),
      dark: ensureThemeContrast(coverPair.dark, fallbackSlot.dark, 'dark'),
    }
  }

  // Check well-known built-in and keyword-mapped courses before falling back.
  const id = options.courseId.toLowerCase()
  const hasKnownCoverRule =
    id.includes('probab') ||
    id.includes('dice') ||
    id.includes('game') ||
    id.includes('stat') ||
    id.includes('data') ||
    id.includes('regression') ||
    id.includes('circuit') ||
    id.includes('logic') ||
    id.includes('calc') ||
    id.includes('trig') ||
    id.includes('wave') ||
    id.includes('curve') ||
    id.includes('geom') ||
    id.includes('angle') ||
    id.includes('vector') ||
    id.includes('linear') ||
    id.includes('algebra') ||
    id.includes('equation')

  if (hasKnownCoverRule) {
    const style = resolveSharedCourseCoverStyle(options.courseId, options.accentColor, true)
    const coverPair = COURSE_HUE_LINE_COLORS[style.hue]
    return {
      light: ensureThemeContrast(coverPair.light, fallbackSlot.light, 'light'),
      dark: ensureThemeContrast(coverPair.dark, fallbackSlot.dark, 'dark'),
    }
  }

  if (options.accentColor && /^#[0-9a-f]{6}$/i.test(options.accentColor)) {
    const derivedHue = hexToCoverHue(options.accentColor)
    if (derivedHue !== 'neutral') {
      const coverPair = COURSE_HUE_LINE_COLORS[derivedHue]
      return {
        light: ensureThemeContrast(coverPair.light, fallbackSlot.light, 'light'),
        dark: ensureThemeContrast(coverPair.dark, fallbackSlot.dark, 'dark'),
      }
    }
  }

  return fallbackSlot
}

/** The ink a course page puts on its own colour: white in light, near black in dark. */
export const COURSE_PAGE_INK: ThemeColorPair = { light: '#ffffff', dark: '#111318' }

function mixToward(hex: string, target: number, amount: number): string {
  return (
    '#' +
    parseHexChannels(hex)
      .map(byte => Math.round(byte + (target - byte) * amount).toString(16).padStart(2, '0'))
      .join('')
  )
}

/**
 * The course page's one hue (plan/design/in-course.md 3): the cover's line colour, moved
 * darker in light and lighter in dark only as far as its label needs 4.5 : 1.
 * Orange is 4.48 as a line colour, so its light value comes out as #b85707.
 */
export function coursePageHue(hue: CourseCoverHue): ThemeColorPair {
  const line = COURSE_HUE_LINE_COLORS[hue] ?? COURSE_HUE_LINE_COLORS.neutral
  const fit = (start: string, ink: string, target: number) => {
    let colour = start
    for (let step = 1; step <= 40 && contrastRatio(colour, ink) < 4.5; step += 1) {
      colour = mixToward(start, target, step / 40)
    }
    return colour
  }
  const light = hue === 'orange' ? '#b85707' : fit(line.light, COURSE_PAGE_INK.light, 0)
  const dark = fit(line.dark, COURSE_PAGE_INK.dark, 255)
  return { light, dark }
}
