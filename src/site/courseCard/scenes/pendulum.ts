import { bake, fillCircle, Pix, rod, shadeRim, windowPane, type PixelScene } from '../pixels'

const PALETTE = [
  '#3c261c',
  '#5c3a28',
  '#2a1812',
  '#1a3048',
  '#4a78a8',
  '#d5e2f0',
  '#6a442c',
  '#a86a3c',
  '#e0a868',
  '#3a2418',
  '#8a5c20',
  '#e8a848',
  '#ffe4b0',
  '#243848',
  '#6a8cb0',
  '#140e0c',
] as const

const WOOD = 6
const EDGE = 15
const GLASS = 13

const BOB = [
  '....oooooo....',
  '..oodmmmmdo...',
  '.odmhhmmmmdo..',
  'odmhhhmmmmmdo.',
  'odmhhmmmmmmdo.',
  'odmmmmmmmmmdo.',
  '.odmmmmmmmdo..',
  '..odmmmmmdo...',
  '...oooooo.....',
]

const BOB_MAP = { o: EDGE, d: 10, m: 11, h: 12 }

const DX = [0, 3, 7, 11, 14, 11, 7, 3, 0, -3, -7, -11, -14, -11, -7, -3]
const RISE = [0, 0, 1, 2, 4, 2, 1, 0, 0, 0, 1, 2, 4, 2, 1, 0]

function room(): Pix {
  const pix = new Pix(0)
  pix.fillRect(0, 0, 96, 18, 1)
  pix.fillRect(0, 58, 96, 14, 2)
  pix.fillRect(0, 56, 96, 3, 9)
  windowPane(pix, 6, 10, 26, 32, 9, 3, 4)
  fillCircle(pix, 14, 20, 4, 5)
  pix.fillRect(12, 18, 2, 2, 14)
  // Tall case, cropped on the right. The face is mostly above the frame.
  pix.fillRect(40, 0, 56, 72, WOOD)
  shadeRim(pix, WOOD, EDGE, 8, 9)
  fillCircle(pix, 68, 2, 16, 5)
  fillCircle(pix, 68, 2, 14, 13)
  pix.fillRect(67, 4, 2, 12, EDGE)
  pix.fillRect(68, 4, 8, 2, EDGE)
  // Glass door over the pendulum.
  pix.fillRect(50, 24, 40, 40, GLASS)
  pix.fillRect(50, 24, 40, 2, EDGE)
  pix.fillRect(50, 62, 40, 2, EDGE)
  pix.fillRect(50, 24, 2, 40, EDGE)
  pix.fillRect(88, 24, 2, 40, 9)
  pix.fillRect(52, 26, 1, 12, 14)
  return pix
}

export const pendulumScene: PixelScene = {
  id: 'pendulum',
  palette: PALETTE,
  rest: [0, 8],
  frameMs: 110,
  frames: bake(room(), DX.length, (pix, frame) => {
    const pivotX = 70
    const pivotY = 28
    const dx = DX[frame]
    const rise = RISE[frame]
    const endX = pivotX + dx
    const endY = pivotY + 26 - rise
    rod(pix, pivotX, pivotY, endX, endY, 12, 11, 10, EDGE)
    fillCircle(pix, pivotX, pivotY, 2, 12)
    pix.stamp(endX - 7, endY - 2, BOB, BOB_MAP)
  }),
}
