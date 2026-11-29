import type { SemaExpressionName } from '@syntax/sema'
import type { Sprite } from './grid.ts'

/**
 * The pixel face kit. Eyes are not fixed sprites: each frame they are drawn
 * from bloub's live eye (its size, openness, turn and tilt), following the
 * rules pixel artists use for cute characters:
 *
 * - big eyes, slightly taller than wide, with soft one pixel corner rounding;
 * - a 2x2 highlight in the upper left and a small twinkle in the lower right;
 * - a blue glow in the lower iris so the eye is not a flat black blob;
 * - closed eyes drawn as soft arcs, never as a hard bar.
 *
 * Legend: `#` eye, `e` lower iris, `o` highlight, `m` mouth, `r` tongue,
 * `k` blush, `K` soft blush.
 */

export type ClosedStyle = 'arch' | 'smile' | 'line'

export interface EyeStyle {
  closed: ClosedStyle
}

/** Builds an eye sprite of the given pixel size. */
export function eyeSprite(w: number, h: number, tilt: number, twinkle: boolean, style: EyeStyle): Sprite {
  const W = Math.max(1, Math.min(7, Math.round(w)))
  const H = Math.max(1, Math.min(9, Math.round(h)))
  let rows: string[]
  if (H <= 1 || W <= 1) {
    if (W >= 3 && style.closed === 'arch') rows = ['.' + '#'.repeat(W - 2) + '.', '#' + '.'.repeat(W - 2) + '#']
    else if (W >= 3 && style.closed === 'smile') rows = ['#' + '.'.repeat(W - 2) + '#', '.' + '#'.repeat(W - 2) + '.']
    else rows = ['#'.repeat(Math.max(2, W))]
  } else if (H === 2) {
    rows = ['#'.repeat(W), W >= 3 ? '.' + 'e'.repeat(W - 2) + '.' : '#'.repeat(W)]
  } else {
    rows = []
    for (let r = 0; r < H; r++) {
      const cap = r === 0 || r === H - 1
      const inset = cap && W >= 3 ? 1 : 0
      rows.push('.'.repeat(inset) + '#'.repeat(W - inset * 2) + '.'.repeat(inset))
    }
    const put = (x: number, y: number, ch: string) => {
      if (y < 0 || y >= H || x < 0 || x >= W) return
      const row = rows[y]!
      if (row[x] === '.') return
      rows[y] = row.slice(0, x) + ch + row.slice(x + 1)
    }
    // Lower iris glow on the last full row.
    if (H >= 4 && W >= 3) for (let x = 1; x < W - 1; x++) put(x, H - 2, 'e')
    // Big highlight up and to the left.
    if (W >= 4 && H >= 5) {
      put(1, 1, 'o')
      put(2, 1, 'o')
      put(1, 2, 'o')
      put(2, 2, 'o')
    } else if (W >= 2 && H >= 3) put(W >= 3 ? 1 : 0, 1, 'o')
    // Small twinkle down and to the right.
    if (twinkle && W >= 4 && H >= 6) put(W - 2, H - 3, 'o')
  }
  return shear(rows, tilt)
}

/** Leans a sprite by shifting rows: the pixel way to draw a tilted eye. */
function shear(rows: string[], tilt: number): Sprite {
  const t = Math.tan(Math.max(-0.7, Math.min(0.7, tilt)))
  if (Math.abs(t) < 0.12 || rows.length < 3) return rows
  const mid = (rows.length - 1) / 2
  const shifts = rows.map((_, r) => Math.round(t * (mid - r)))
  const min = Math.min(...shifts)
  const max = Math.max(...shifts)
  const width = rows[0]!.length + (max - min)
  return rows.map((row, r) => ('.'.repeat(shifts[r]! - min) + row).padEnd(width, '.'))
}

export interface FaceDecor {
  mouth: Sprite
  blush: 0 | 1 | 2
  closed: ClosedStyle
  extra?: 'tear' | 'sweat'
}

const SMILE: Sprite = ['m..m', '.mm.']
const OPEN: Sprite = ['mmmm', 'mrrm', '.mm.']
const LAUGH: Sprite = ['mmmmm', 'mrrrm', '.mmm.']
const DOT: Sprite = ['mm']
const O_SMALL: Sprite = ['.m.', 'm.m', '.m.']
const O_BIG: Sprite = ['.mm.', 'm..m', 'm..m', '.mm.']
const FROWN: Sprite = ['.mm.', 'm..m']
const FLAT: Sprite = ['mmm']
const WAVY: Sprite = ['.m.m.', 'm.m.m']
const SMIRK: Sprite = ['...m', 'mmm.']
const TINY_WAVE: Sprite = ['.m.', 'm.m']

/** Mouth, blush and closed eye style for each of bloub's sixteen moods. */
export const FACE_DECOR: Readonly<Record<SemaExpressionName, FaceDecor>> = {
  neutral: { mouth: SMILE, blush: 1, closed: 'smile' },
  attentive: { mouth: DOT, blush: 0, closed: 'line' },
  surprised: { mouth: O_BIG, blush: 0, closed: 'line' },
  excited: { mouth: OPEN, blush: 1, closed: 'arch' },
  happy: { mouth: OPEN, blush: 1, closed: 'arch' },
  laughing: { mouth: LAUGH, blush: 2, closed: 'arch' },
  angry: { mouth: FROWN, blush: 0, closed: 'line' },
  sad: { mouth: FROWN, blush: 0, closed: 'smile', extra: 'tear' },
  scared: { mouth: WAVY, blush: 0, closed: 'line', extra: 'sweat' },
  suspicious: { mouth: FLAT, blush: 0, closed: 'line' },
  confused: { mouth: WAVY, blush: 0, closed: 'line' },
  curious: { mouth: O_SMALL, blush: 1, closed: 'smile' },
  proud: { mouth: SMIRK, blush: 1, closed: 'smile' },
  shy: { mouth: TINY_WAVE, blush: 2, closed: 'smile' },
  unimpressed: { mouth: FLAT, blush: 0, closed: 'line' },
  sleepy: { mouth: O_SMALL, blush: 1, closed: 'smile' },
}

/** Mouth frames for talking, from closed to wide. */
export const TALK: readonly Sprite[] = [DOT, ['mmm', 'mrm', '.m.'], ['.mm.', 'mrrm', 'mrrm', '.mm.']]

export const BLUSH: Readonly<Record<1 | 2, Sprite>> = {
  1: ['KkK'],
  2: ['KkkK', '.KK.'],
}

export const CHECK: Sprite = ['......gg', '.....gg.', 'gg..gg..', '.gggg...', '..gg....']
export const SPARKLES: readonly Sprite[] = [['w'], ['.O.', 'OwO', '.O.'], ['..O..', '.OwO.', 'OwwwO', '.OwO.', '..O..']]
export const TEAR: Sprite = ['e', 'e']
export const SWEAT: Sprite = ['.e.', 'eee', 'ewe', '.e.']
