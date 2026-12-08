import { Art, dissolve } from './art'
import { clamp, dot, norm, type V3 } from './math'

/** Minimal 6-step pixel shading palette shared by Sema skins and Planets. */
export interface ShadePalette {
  ramp: readonly string[]
  spec: string
  /** Reflected ground light inside the shadow. */
  bounce: string
  rim: string
}

/** Hue shifted ramps, deep to light. Shadows cool toward violet, lights move toward cyan or cream. */
export interface Skin extends ShadePalette {
  label: string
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
 * Wrapped diffuse gives a soft turn into shadow; each band is then a deliberate step.
 */
export function tone(n: V3, ao: number, glossy: boolean, rim = true): number {
  const d = dot(n, KEY)
  const key = Math.pow(clamp((d + .28) / 1.28), 1.25)
  const light = (key * .88 + (.5 - .5 * n[1]) * .12) * (1 - ao * .74)
  if (glossy) {
    const shine = dot(n, HALF)
    // Below .98 the 70th power cannot reach the specular cutoff.
    if (shine > .98 && Math.pow(clamp(shine), 70) > .52) return SPEC
  }
  const edge = 1 - clamp(n[2])
  if (rim && d < .12 && edge > .74 && dot(n, RIM) > .66) return RIMTONE
  if (d < -.1 && edge > .42 && edge < .86 && dot(n, FILL) > .8 && ao < .3) return BOUNCE
  // One broad base tone with tighter steps around it. Even steps read as stripes.
  return light > .885 ? 5 : light > .68 ? 4 : light > .29 ? 3 : light > .155 ? 2 : light > .05 ? 1 : 0
}

export const toneColor = (palette: ShadePalette, t: number) =>
  t === SPEC ? palette.spec : t === BOUNCE ? palette.bounce : t === RIMTONE ? palette.rim : palette.ramp[t]!

/** Where the rim light comes from on screen: right and a little up. */
const RIM_SCREEN = (() => { const l = Math.hypot(RIM[0], RIM[1]); return [RIM[0] / l, RIM[1] / l] as const })()

/**
 * Paints the rim light as one unbroken line of edge pixels on the side facing
 * the rim light. Shading each pixel from its own normal left a few lone dots
 * along the edge; working on the silhouette in screen space gives a clean
 * crescent that never gaps. Only shadowed and mid tones take it, so the lit
 * side and the shine stay as they were.
 */
export function rimBand(tones: Int16Array, W: number, H: number) {
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && tones[y * W + x]! >= 0
  const marks: number[] = []
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = tones[y * W + x]!
    if (t < 0 || t > 3) continue
    let ox = 0, oy = 0
    if (!inside(x - 1, y)) ox -= 1
    if (!inside(x + 1, y)) ox += 1
    if (!inside(x, y - 1)) oy -= 1
    if (!inside(x, y + 1)) oy += 1
    if (ox === 0 && oy === 0) continue
    const l = Math.hypot(ox, oy)
    if ((ox * RIM_SCREEN[0] + oy * RIM_SCREEN[1]) / l > .55) marks.push(y * W + x)
  }
  for (const i of marks) tones[i] = RIMTONE
}

/**
 * Adds a crisp 1-art-pixel selective-color outline around a sprite using the
 * palette's own ramp tones so lit edges get a softer outline than shadowed ones.
 */
export function addOutline(
  art: Art,
  tones: Int16Array,
  W: number,
  H: number,
  ramp: readonly string[],
  alpha = 1,
  darkFloor = 0,
) {
  if (alpha <= .02) return
  const score = (t: number) => t === SPEC ? 5 : t >= 100 ? 1 : t
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const idx = y * W + x
    if (tones[idx]! >= 0) continue
    const left = x > 0 ? tones[idx - 1]! : -1
    const right = x + 1 < W ? tones[idx + 1]! : -1
    const up = y > 0 ? tones[idx - W]! : -1
    const down = y + 1 < H ? tones[idx + W]! : -1
    if (Math.max(left, right, up, down) < 0 || !dissolve(x, y, alpha)) continue
    const best = Math.max(score(left), score(right), score(up), score(down))
    const rampIdx = best >= 4 ? 2 : best >= 2 ? 1 : darkFloor
    art.set(x, y, ramp[rampIdx]!)
  }
}
