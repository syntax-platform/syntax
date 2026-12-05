import { clamp, dot, norm, smooth, type V3 } from './math'

/**
 * Colours. Each ramp runs deep shadow to highlight and shifts hue as it goes: shadows lean toward
 * violet, lights toward cyan or cream. `glow` is the light the ground reflects back up into the
 * shadow. It sits between two ramp steps in brightness and close to them in hue, so it reads as a
 * soft lift of the shadow's lower edge, never as a patch of another colour.
 */
export interface Skin {
  label: string
  /** deep shadow, shadow, half tone, base, light, highlight */
  ramp: string[]
  spec: string
  /** Reflected light in the shadow: between ramp[1] and ramp[2] in brightness. */
  glow: string
  /**
   * Cheek colours: the pink, and the same pink a little deeper for a cheek that lies on the shaded
   * side. One hue for both, so the two cheeks always read as a pair and never as a patch of purple.
   */
  cheek: [string, string]
  eye: string
  iris: string
  glint: string
  mouth: string
  inside: string
  tongue: string
}

export const SKINS: Record<string, Skin> = {
  blueberry: {
    label: 'Blueberry',
    ramp: ['#3a3a92', '#4852b8', '#5670da', '#6a94f0', '#8ebcfa', '#c6e7ff'],
    spec: '#ffffff', glow: '#5361c8',
    cheek: ['#f78fb0', '#e97fa4'],
    eye: '#211a48', iris: '#4a3f96', glint: '#ffffff', mouth: '#211a48', inside: '#3b1746', tongue: '#ff7f9c',
  },
  cream: {
    label: 'Cream',
    ramp: ['#9a8cbf', '#b6a9d5', '#d3c9e6', '#ebe4f1', '#faf5f4', '#fffdf7'],
    spec: '#ffffff', glow: '#c5b9de',
    cheek: ['#f7b3c4', '#eea3b8'],
    eye: '#2b2148', iris: '#5d4a91', glint: '#ffffff', mouth: '#2b2148', inside: '#4b1d45', tongue: '#ff7f9c',
  },
  ink: {
    label: 'Ink',
    ramp: ['#131129', '#1d1e42', '#2b3062', '#3e4a86', '#6272ae', '#9db0e0'],
    spec: '#eef4ff', glow: '#252653',
    cheek: ['#e2809f', '#cf6f90'],
    eye: '#fff4dc', iris: '#e3c9c4', glint: '#ffffff', mouth: '#fff4dc', inside: '#0e0b20', tongue: '#ff7f9c',
  },
}

const GREEN = ['#17625a', '#1c8470', '#2aa87e', '#4fcc8d', '#8ee9a8', '#d0facd']
export const tinted = (skin: Skin, on: boolean): Skin => on ? { ...skin, ramp: GREEN, glow: '#22947a' } : skin

/** One fixed light for the whole character: from the upper left, a little toward the viewer. */
const KEY = norm([-.5, -.64, .58])
/** Light reflected up from the ground: low, from the side away from the key. */
const GROUND = norm([.5, .82, .28])
export const SPEC = 100, GLOW = 101

export interface Lit {
  /** Surface direction. */
  n: V3
  /** 0..1: how much nearby form blocks the light (contact shadow). */
  shade?: number
  /** 0..1: scales the reflected ground light. Thin parts take none. */
  ground?: number
}

/**
 * Lights one point and returns a continuous brightness 0..1 and how strongly the ground lights it.
 * Kept separate from cutting into tones so the bands can be placed, and their edges cleaned, on purpose.
 */
export function light(p: Lit) {
  const d = dot(p.n, KEY)
  // Wrapped diffuse: the turn into shadow is gradual, as on a soft matte form.
  const wrap = clamp((d + .3) / 1.3)
  const key = Math.pow(wrap, 1.15)
  // A little sky light from above keeps the top of the shadow side open.
  const sky = .5 - .5 * p.n[1]
  const value = (key * .9 + sky * .1) * (1 - (p.shade ?? 0) * .5)
  // Ground light: only inside the shadow, on the part of the rim that faces down and away from the key.
  // It peaks a little in from the outline and falls to nothing along the rim in both directions,
  // which is what gives it a crescent that tapers instead of a band with square ends.
  const facing = dot(p.n, GROUND)
  const rim = 1 - clamp(p.n[2])
  const glow = smooth(.72, .97, facing) * smooth(.34, .12, key) * smooth(.3, .62, rim) * smooth(1, .9, rim) * (p.ground ?? 1) * (1 - (p.shade ?? 0))
  return { value, glow }
}

/**
 * Where the brightness is cut into tones. The base tone is the widest area, the half tone and the
 * light are clear steps beside it, and the darkest tones stay thin. Even steps would read as stripes.
 */
export const EDGES = [.07, .2, .37, .69, .885]
export function band(value: number) {
  let t = 0
  while (t < EDGES.length && value > EDGES[t]!) t++
  return t
}

export const toneColor = (skin: Skin, t: number) => t === SPEC ? skin.spec : t === GLOW ? skin.glow : skin.ramp[t]!

/**
 * The shine: one compact, hand placed shape instead of a thresholded lobe, so it never breaks into
 * specks. Rows are relative to its top left. Sizes follow the form's radius in art pixels.
 */
export function shine(radius: number): readonly string[] {
  if (radius >= 17) return ['.##', '###', '##.']
  if (radius >= 11) return ['##', '#.']
  if (radius >= 6.5) return ['#']
  return []
}
/** Where the shine sits on a rounded form, as a direction from its centre (toward the key light, set in from the edge). */
export const SHINE_AT: V3 = norm([-.4, -.56, .72])
