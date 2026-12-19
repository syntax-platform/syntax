import { clamp, dot, norm, type V3 } from './math'

/** Hue shifted ramps, deep to light. Shadows cool toward violet, lights move toward cyan or cream. */
export interface Skin {
  label: string
  ramp: string[]
  spec: string
  /** Reflected ground light inside the shadow. */
  bounce: string
  rim: string
  /** Cheek colors, one per ramp step, so cheeks take the same light as the skin. */
  blush: string[]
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
    ramp: ['#352a6b', '#4545a0', '#5069ce', '#6593ec', '#8bbcf8', '#bfe3ff'],
    spec: '#ffffff', bounce: '#7a5cc0', rim: '#8fd0f5',
    blush: ['#6a3582', '#8f4aa8', '#bd62bb', '#e884bf', '#f7a3c9', '#ffc9dd'],
    eye: '#211a48', iris: '#4a3f96', glint: '#ffffff', mouth: '#211a48', inside: '#3b1746', tongue: '#ff7f9c',
  },
  cream: {
    label: 'Cream',
    ramp: ['#7a6797', '#a08fbd', '#c6bbdc', '#e6deef', '#f8f2f4', '#fffaf0'],
    spec: '#ffffff', bounce: '#c79ab8', rim: '#d5e6ff',
    blush: ['#a3628f', '#c97da2', '#e697b0', '#f6adbc', '#ffbec6', '#ffd3d6'],
    eye: '#2b2148', iris: '#5d4a91', glint: '#ffffff', mouth: '#2b2148', inside: '#4b1d45', tongue: '#ff7f9c',
  },
  ink: {
    label: 'Ink',
    ramp: ['#14122b', '#1f2044', '#2e3362', '#434d85', '#6674ad', '#97a9d8'],
    spec: '#e9f2ff', bounce: '#4a3670', rim: '#6fa3d8',
    blush: ['#4a2350', '#683063', '#8c4277', '#b5588a', '#d5769f', '#eb9cb8'],
    eye: '#fff4dc', iris: '#e3c9c4', glint: '#ffffff', mouth: '#fff4dc', inside: '#0e0b20', tongue: '#ff7f9c',
  },
}

const GREEN = ['#12524f', '#17776a', '#24a27a', '#4cc98a', '#8be8a5', '#cdf9cb']
export const tinted = (skin: Skin, on: boolean): Skin => on ? { ...skin, ramp: GREEN, bounce: '#2f7f92', rim: '#a5f3d0' } : skin

const KEY = norm([-.5, -.66, .68])
const FILL = norm([.35, .75, .45])
const RIM = norm([.86, -.1, -.28])
/** A touch higher than the true mirror angle, which keeps the shine clear of the eyes. */
const HALF = norm([-.46, -.6, .66])
export const SPEC = 100, BOUNCE = 101, RIMTONE = 102

/**
 * One fixed light for the whole character. Returns a ramp step or a special tone.
 * Wrapped diffuse gives a soft turn into shadow; each band is then a deliberate step. `form` is the direction of the
 * whole body at that point (a ball's), which places the shine.
 */
export function tone(n: V3, ao: number, glossy: boolean, form: V3 = n): number {
  const d = dot(n, KEY)
  const key = Math.pow(clamp((d + .28) / 1.28), 1.25)
  const light = (key * .88 + (.5 - .5 * n[1]) * .12) * (1 - ao * .74)
  // The shine is read off the whole form, so a body with points still has one shine, as a ball has.
  if (glossy && Math.pow(clamp(dot(form, HALF)), 70) > .52) return SPEC
  // One broad base tone with tighter steps around it. Even steps read as stripes.
  return light > .885 ? 5 : light > .68 ? 4 : light > .29 ? 3 : light > .155 ? 2 : light > .05 ? 1 : 0
}

/**
 * The light a point would catch if it sits on the body's edge: the rim light from behind on the right, or the light
 * thrown back from the ground underneath. It is drawn only as an unbroken seam one pixel inside the edge (art.ts,
 * `seams`), never as a patch or a loose dot. 0 is none.
 */
export function edgeLight(n: V3, ao: number): number {
  const d = dot(n, KEY)
  if (d < .2 && dot(n, RIM) > .6) return RIMTONE
  if (d < -.05 && dot(n, FILL) > .62 && ao < .3) return BOUNCE
  return 0
}

export const toneColor = (skin: Skin, t: number) =>
  t === SPEC ? skin.spec : t === BOUNCE ? skin.bounce : t === RIMTONE ? skin.rim : skin.ramp[t]!
