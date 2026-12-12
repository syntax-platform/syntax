import { bake, Pix, roundFace, shadeRim, windowPane, type PixelScene } from '../pixels'

const PALETTE = [
  '#2c3c48',
  '#466070',
  '#f0c878',
  '#fff4d0',
  '#1c2830',
  '#6a5040',
  '#a07858',
  '#f2e6d2',
  '#c8b49a',
  '#2a3038',
  '#3a5870',
  '#8ab4d0',
  '#e4f4fc',
  '#ffe0a0',
  '#fffaf0',
  '#141210',
] as const

const EDGE = 15
const PAPER = 7
const GLASS = 11

const LENS = [
  '......oooooooo......',
  '....oolllllllloo....',
  '...olllhhhhhhlllo...',
  '..olllhhhhhhhhlllo..',
  '.olllhhhhhhhhhhlllo.',
  '.olllhhhhhhhhhhlllo.',
  'olllhhhhhhhhhhhhlllo',
  'olllhhhhhhhhhhhhlllo',
  'olllhhhhhhhhhhhhlllo',
  '.olllhhhhhhhhhhlllo.',
  '.olllhhhhhhhhhhlllo.',
  '..olllhhhhhhhhlllo..',
  '...olllhhhhhhlllo...',
  '....oolllllllloo....',
  '......oooooooo......',
]

const LENS_MAP = { o: EDGE, l: 10, h: GLASS }

const SLUG = [
  [10, 28],
  [22, 30],
  [34, 34],
  [46, 38],
  [58, 44],
  [46, 38],
  [34, 34],
  [22, 30],
] as const

function desk(): Pix {
  const pix = new Pix(0)
  pix.fillRect(0, 0, 96, 22, 1)
  pix.fillRect(0, 48, 96, 24, 5)
  pix.fillRect(0, 46, 96, 3, 6)
  windowPane(pix, 4, 4, 24, 28, 9, 4, 2)
  pix.fillRect(8, 8, 6, 6, 3)
  pix.fillRect(18, 18, 28, 4, 13)
  pix.fillRect(46, 22, 18, 3, 13)
  pix.fillRect(64, 26, 14, 3, 2)
  roundFace(pix, 22, 40, 58, 28, PAPER)
  shadeRim(pix, PAPER, 8, 14, 8)
  pix.stamp(38, 28, LENS, LENS_MAP)
  // Handle of the glass, cropped toward the right.
  pix.fillRect(56, 34, 22, 5, 9)
  pix.fillRect(56, 35, 20, 3, 1)
  pix.fillRect(74, 33, 8, 7, 9)
  return pix
}

export const lensScene: PixelScene = {
  id: 'lens',
  palette: PALETTE,
  rest: [0],
  frameMs: 90,
  frames: bake(desk(), SLUG.length, (pix, frame) => {
    const [x, y] = SLUG[frame]
    pix.fillRect(x, y, 5, 3, 14)
    pix.fillRect(x + 1, y + 1, 3, 1, 3)
  }),
}
