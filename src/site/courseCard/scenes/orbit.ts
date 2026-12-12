import { bake, Pix, type PixelScene } from '../pixels'

const PALETTE = [
  '#101828',
  '#1a3050',
  '#0c1420',
  '#8a8470',
  '#d8d0b4',
  '#f6f1e2',
  '#2a4080',
  '#7090e0',
  '#e0c080',
  '#4a3828',
  '#8a6848',
  '#2a3038',
  '#7a8898',
  '#d0a050',
  '#e8eef8',
  '#080c14',
] as const

const EDGE = 15

const MOON = [
  '.....ooooooo.....',
  '...ooddddddddo...',
  '..odmmmmmmmmmdo..',
  '.odmmhhhhhmmmmdo.',
  '.odmhhhhhhmmmmdo.',
  'odmhhhhhhhmmmmmdo',
  'odmhhhhhhmmmmmmdo',
  'odmmhhhhmmmmmmmdo',
  'odmmmmmmmmmmmmmdo',
  '.odmmmmmmmmmmmdo.',
  '.odmmmmmmmmmmmdo.',
  '..odmmmmmmmmmdo..',
  '...ooddddddddo...',
  '.....ooooooo.....',
]

const PLANET = [
  '..ooo..',
  '.ohhho.',
  'ohbbbho',
  'ohbbbho',
  'ohbbbho',
  '.ohhho.',
  '..ooo..',
]

const MOON_MAP = { o: EDGE, d: 3, m: 4, h: 5 }
const PLANET_MAP = { o: EDGE, h: 7, b: 8 }

const PATH: readonly (readonly [number, number])[] = [
  [18, 30],
  [24, 24],
  [32, 20],
  [40, 22],
  [46, 28],
  [40, 34],
  [32, 36],
  [24, 34],
]

const STARS: readonly (readonly [number, number])[] = [
  [8, 8],
  [30, 6],
  [44, 12],
  [12, 22],
  [52, 8],
]

function observatory(): Pix {
  const pix = new Pix(0)
  pix.fillRect(0, 0, 96, 48, 1)
  pix.fillRect(0, 46, 96, 26, 9)
  pix.fillRect(0, 46, 96, 4, 10)
  // Window frame in front of the sky, so the moon sits outside.
  pix.fillRect(4, 4, 70, 40, 11)
  pix.fillRect(8, 8, 62, 32, 0)
  for (const [x, y] of STARS) {
    pix.fillRect(x, y, 2, 2, 14)
  }
  pix.stamp(58, 2, MOON, MOON_MAP)
  // Telescope on the sill, cropped by the bottom.
  pix.fillRect(18, 44, 28, 8, 11)
  pix.fillRect(22, 40, 8, 10, 12)
  pix.fillRect(30, 36, 22, 6, 13)
  pix.fillRect(50, 34, 6, 8, 11)
  pix.fillRect(20, 52, 10, 16, 12)
  pix.fillRect(34, 54, 6, 14, 11)
  return pix
}

export const orbitScene: PixelScene = {
  id: 'orbit',
  palette: PALETTE,
  rest: [0],
  frameMs: 160,
  frames: bake(observatory(), PATH.length, (pix, frame) => {
    const [x, y] = PATH[frame]
    pix.stamp(x, y, PLANET, PLANET_MAP)
  }),
}
