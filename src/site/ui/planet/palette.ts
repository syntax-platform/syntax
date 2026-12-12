import type { CourseCoverHue } from '../../library/libraryModel'
import type { ShadePalette } from './pixelShade'
import type { PlanetColorRoles } from './categories'

type RGB = [number, number, number]

export interface PlanetShadePalette extends ShadePalette {
  letter: string
  letterShadow: string
  ringLit: string
  ringDark: string
  glow: string
}

/** Fallback token values matching courseCover.css when DOM styles are unavailable (SSR / jsdom). */
const FALLBACK_TOKENS: Record<'light' | 'dark', Record<CourseCoverHue, { bg: string; md: string; ln: string }>> = {
  light: {
    blue:    { bg: '#e8efff', md: '#c7d8ff', ln: '#2656e8' },
    violet:  { bg: '#efeafd', md: '#d8c8fb', ln: '#6c3ce5' },
    amber:   { bg: '#fbf1d8', md: '#efd99f', ln: '#9c6b09' },
    rose:    { bg: '#fde9ee', md: '#f8c6d2', ln: '#ca2a56' },
    green:   { bg: '#e3f5e9', md: '#bce4ca', ln: '#177f46' },
    teal:    { bg: '#dff4f3', md: '#b2e2e0', ln: '#0c7e7a' },
    indigo:  { bg: '#eaeafd', md: '#c9cbf9', ln: '#4348d6' },
    emerald: { bg: '#e2f5ee', md: '#b8e4d4', ln: '#117c5b' },
    sky:     { bg: '#e4f2fe', md: '#bdddfa', ln: '#146ec2' },
    orange:  { bg: '#fdeed9', md: '#f7d2a3', ln: '#be5b08' },
    coral:   { bg: '#fcebe6', md: '#f6cabd', ln: '#c84426' },
    plum:    { bg: '#f4eaf8', md: '#dfc6ec', ln: '#8632ae' },
    neutral: { bg: '#eef0f4', md: '#d6dae2', ln: '#4a5160' },
  },
  dark: {
    blue:    { bg: '#152038', md: '#243968', ln: '#7fa6ff' },
    violet:  { bg: '#201936', md: '#392b66', ln: '#b799ff' },
    amber:   { bg: '#292211', md: '#54431a', ln: '#e8c35b' },
    rose:    { bg: '#2d161d', md: '#592434', ln: '#ff8aa8' },
    green:   { bg: '#13281d', md: '#215239', ln: '#63d799' },
    teal:    { bg: '#102727', md: '#1c4d4c', ln: '#54d4cc' },
    indigo:  { bg: '#1a1c39', md: '#2e326a', ln: '#9197ff' },
    emerald: { bg: '#112822', md: '#1d5142', ln: '#5cd6b1' },
    sky:     { bg: '#122336', md: '#1e4266', ln: '#6dc0ff' },
    orange:  { bg: '#2c1e10', md: '#5a3a18', ln: '#f4a85d' },
    coral:   { bg: '#2e1915', md: '#5c2e25', ln: '#ff947a' },
    plum:    { bg: '#271930', md: '#4b2b5e', ln: '#d694f5' },
    neutral: { bg: '#1d2027', md: '#2e3340', ln: '#a4acb9' },
  },
}

const WHITE: RGB = [255, 255, 255]
const DEEP_SHADOW: RGB = [18, 16, 36]

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)))
}

function rgbToHex(c: RGB): string {
  const h = (n: number) => clampByte(n).toString(16).padStart(2, '0')
  return `#${h(c[0])}${h(c[1])}${h(c[2])}`
}

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ]
}

function luminance(c: RGB): number {
  return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255
}

function parseColor(raw: string): RGB | null {
  const s = raw.trim()
  const hex = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (hex) {
    const digits = hex[1]!
    if (digits.length === 3) {
      return [
        parseInt(digits[0]! + digits[0]!, 16),
        parseInt(digits[1]! + digits[1]!, 16),
        parseInt(digits[2]! + digits[2]!, 16),
      ]
    }
    return [
      parseInt(digits.slice(0, 2), 16),
      parseInt(digits.slice(2, 4), 16),
      parseInt(digits.slice(4, 6), 16),
    ]
  }
  const rgb = s.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i)
  if (rgb) {
    return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
  }
  return null
}

function resolveCssToken(
  value: string,
  style: CSSStyleDeclaration | null,
  rootStyle: CSSStyleDeclaration | null,
  hue: CourseCoverHue,
  dark: boolean,
): RGB {
  const trimmed = value.trim()
  const varMatch = trimmed.match(/^var\(\s*(--[a-z0-9-]+)\s*(?:,\s*([^)]+))?\)$/i)
  if (varMatch) {
    const prop = varMatch[1]!
    const fromEl = style?.getPropertyValue(prop)?.trim()
    const fromRoot = rootStyle?.getPropertyValue(prop)?.trim()
    const resolved = fromEl || fromRoot || varMatch[2]?.trim() || ''
    const parsed = parseColor(resolved)
    if (parsed) return parsed

    const covMatch = prop.match(/^--sx-cov-([a-z]+)-(bg|md|ln)$/)
    if (covMatch) {
      const tokenHue = covMatch[1] as CourseCoverHue
      const slot = covMatch[2] as 'bg' | 'md' | 'ln'
      const themeTable = dark ? FALLBACK_TOKENS.dark : FALLBACK_TOKENS.light
      const fallbackHex = themeTable[tokenHue]?.[slot] ?? themeTable[hue][slot]
      return parseColor(fallbackHex) ?? [96, 128, 224]
    }
  }
  const direct = parseColor(trimmed)
  if (direct) return direct

  const themeTable = dark ? FALLBACK_TOKENS.dark : FALLBACK_TOKENS.light
  return parseColor(themeTable[hue].ln) ?? [96, 128, 224]
}

/**
 * Build a 6-step Sema-compatible shading palette from a category's colour roles.
 * Handles both light mode (--sx-cov-*-bg is pale, *-ln is rich) and dark mode
 * (--sx-cov-*-bg is deep, *-ln is luminous), plus custom hex mod palettes.
 */
export function buildPlanetPalette(
  colors: PlanetColorRoles,
  hue: CourseCoverHue,
  dark: boolean,
  highlighted: boolean,
  element: Element | null,
): PlanetShadePalette {
  const style = element && typeof window !== 'undefined' ? window.getComputedStyle(element) : null
  const rootStyle =
    typeof document !== 'undefined' && typeof window !== 'undefined'
      ? window.getComputedStyle(document.documentElement)
      : null

  const cLight = resolveCssToken(colors.light, style, rootStyle, hue, dark)
  const cMid = resolveCssToken(colors.mid, style, rootStyle, hue, dark)
  const cDark = resolveCssToken(colors.dark, style, rootStyle, hue, dark)
  const cRim = resolveCssToken(colors.rim, style, rootStyle, hue, dark)

  let rampRgb: [RGB, RGB, RGB, RGB, RGB, RGB]
  let rimRgb: RGB
  let bounceRgb: RGB
  let glowRgb: RGB

  if (luminance(cLight) >= luminance(cDark)) {
    // Light-mode token order (bg is light, md is mid-light, ln is rich saturated brand colour)
    // or a custom mod palette with light > dark.
    const step0 = mixRgb(cDark, DEEP_SHADOW, 0.44)
    const step1 = mixRgb(cDark, DEEP_SHADOW, 0.18)
    const step2 = cDark
    const step3 = mixRgb(cDark, cMid, 0.36)
    const step4 = mixRgb(cDark, cMid, 0.7)
    const step5 = mixRgb(cMid, cLight, 0.65)
    rampRgb = [step0, step1, step2, step3, step4, step5]
    rimRgb = highlighted ? mixRgb(cRim, WHITE, 0.78) : mixRgb(cMid, WHITE, 0.48)
    bounceRgb = mixRgb(cDark, cMid, 0.24)
    glowRgb = cDark
  } else {
    // Dark-mode token order (bg is deep shadow, md is medium-dark, ln is luminous accent).
    const step0 = mixRgb(cLight, DEEP_SHADOW, 0.32)
    const step1 = cMid
    const step2 = mixRgb(cMid, cDark, 0.34)
    const step3 = mixRgb(cMid, cDark, 0.66)
    const step4 = cDark
    const step5 = mixRgb(cDark, WHITE, 0.44)
    rampRgb = [step0, step1, step2, step3, step4, step5]
    rimRgb = highlighted ? mixRgb(cRim, WHITE, 0.5) : mixRgb(cRim, cDark, 0.35)
    bounceRgb = mixRgb(cMid, cDark, 0.28)
    glowRgb = cDark
  }

  const specRgb = highlighted ? WHITE : mixRgb(rampRgb[5], WHITE, 0.76)
  const letterShadow = rgbToHex(mixRgb(rampRgb[0], DEEP_SHADOW, 0.45))

  return {
    ramp: rampRgb.map(rgbToHex),
    spec: rgbToHex(specRgb),
    bounce: rgbToHex(bounceRgb),
    rim: rgbToHex(rimRgb),
    letter: '#ffffff',
    letterShadow,
    ringLit: rgbToHex(mixRgb(rampRgb[4], WHITE, 0.25)),
    ringDark: rgbToHex(rampRgb[1]),
    glow: `rgba(${clampByte(glowRgb[0])}, ${clampByte(glowRgb[1])}, ${clampByte(glowRgb[2])}, ${dark ? 0.55 : 0.42})`,
  }
}
