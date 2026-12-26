// The skies, each from the layers of one of Syntax's own pixel pictures (shell/space/scenes.ts), hung one behind the other.
import cloud from '../../../shell/space/art/star-back.webp'
import sparks from '../../../shell/space/art/star-stars.webp'
import plum from '../../../shell/space/art/rings-back.webp'
import dust from '../../../shell/space/art/rings-stars.webp'
import ball from '../../../shell/space/art/rings-big.webp'
import ring from '../../../shell/space/art/rings-ring.webp'
import dusk from '../../../shell/space/art/desert-sky.webp'
import saturn from '../../../shell/space/art/desert-planet.webp'
import night from '../../../shell/space/art/sea-back.webp'
import clouds from '../../../shell/space/art/sea-clouds.webp'
import moon from '../../../shell/space/art/sea-moon.webp'
import large from '../../../shell/space/art/rock-large.webp'
import middle from '../../../shell/space/art/rock-middle.webp'
import small from '../../../shell/space/art/rock-small.webp'

export type Sky = 'star' | 'rings' | 'desert' | 'sea'
/** `far` counts how far away the planet's own middle is, and x and y are parts of the picture from its middle. */
export interface Piece {
  art: string; far: number; x: number; y: number; times: number; light?: string; dim?: number
  /** The part of the art that is shown: left, top, right, bottom. */
  part?: readonly [number, number, number, number]
  /** It goes on to all sides, and is this many times as wide as its art. */
  wide?: number
  /** It dims and lights, or drifts by at this speed and turns. */
  moves?: 'twinkles' | readonly [speed: number, spin: number]
}
const rocks = (one: string, two: string, three: string): Piece[] => [
  { art: middle, far: 1.7, x: -0.3, y: 0.8, times: 0.17, light: one, moves: [0.021, 0.09] },
  { art: small, far: 1.5, x: 0.12, y: 0.7, times: 0.13, light: two, moves: [0.03, -0.13] },
  { art: large, far: 0.95, x: 0.98, y: 0.42, times: 0.17, light: three, moves: [-0.016, 0.06] },
]
export const SKIES: Record<Sky, readonly Piece[]> = {
  star: [
    { art: cloud, far: 6, x: 0, y: 0.66, times: 0.55, wide: 7 },
    { art: sparks, far: 4.6, x: 0, y: 0.62, times: 0.55, wide: 7, moves: 'twinkles' },
    { art: saturn, far: 3.4, x: 0.62, y: 0.7, times: 0.17, part: [212, 20, 410, 332] },
    { art: ball, far: 2.6, x: -0.78, y: 0.46, times: 0.2, light: '#b9c4ff' },
    ...rocks('#c9a08c', '#b88f80', '#d8b09a'),
  ],
  rings: [
    { art: plum, far: 6, x: 0, y: 0.66, times: 0.55, wide: 7 },
    { art: dust, far: 4.6, x: 0, y: 0.62, times: 0.55, wide: 7, moves: 'twinkles' },
    { art: ball, far: 3.4, x: 0.66, y: 0.62, times: 0.6 },
    { art: ring, far: 2.6, x: -0.72, y: 0.6, times: 0.42 },
    ...rocks('#c08c8c', '#a87a80', '#cf9c98'),
  ],
  desert: [
    { art: dusk, far: 6, x: 0, y: 0.3, times: 0.6, wide: 5, light: '#b48ca8' },
    { art: sparks, far: 4.6, x: 0, y: 0.62, times: 0.55, wide: 7, moves: 'twinkles' },
    { art: saturn, far: 3.4, x: -0.62, y: 0.62, times: 0.2, part: [212, 20, 410, 332] },
    ...rocks('#d09080', '#b87a78', '#e0a088'),
  ],
  sea: [
    // Only its sky: the sea would be a line behind the planet.
    { art: night, far: 6, x: 0, y: -0.6, times: 0.6, wide: 5 },
    { art: clouds, far: 4.6, x: 0, y: 0.45, times: 0.42, wide: 5 },
    { art: moon, far: 3.4, x: 0.62, y: 0.62, times: 0.62, part: [280, 40, 356, 120] },
    ...rocks('#8fa4d0', '#7f92c0', '#a0b4e0'),
  ],
}
