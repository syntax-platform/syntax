import { bake, Pix, type PixelScene } from '../pixels'

const PALETTE = [
  '#3a4550',
  '#5a6874',
  '#2a3238',
  '#5c4030',
  '#8a6848',
  '#3a4450',
  '#7c8894',
  '#d0d8e0',
  '#f4f7fa',
  '#7a5418',
  '#e4a848',
  '#ffe4b0',
  '#4a3828',
  '#8a6850',
  '#2e3840',
  '#14181c',
] as const

const EDGE = 15
const TIP = [0, 2, 4, 2, 0, -2, -4, -2]

const PAN = [
  'oooooooooooo',
  'ollllllllloo',
  'odddddddddo.',
  '.odddddddo..',
  '..ooooooo...',
]

const PAN_MAP = { o: EDGE, l: 7, d: 5 }

function shop(): Pix {
  const pix = new Pix(0)
  pix.fillRect(0, 0, 96, 24, 1)
  pix.fillRect(0, 52, 96, 20, 3)
  pix.fillRect(0, 50, 96, 3, 4)
  pix.fillRect(8, 62, 80, 4, 2)
  // Fulcrum.
  for (let i = 0; i < 16; i++) {
    pix.hline(48 - i, 36 + i, i * 2, 5)
  }
  pix.fillRect(32, 52, 32, 4, EDGE)
  pix.fillRect(46, 30, 4, 8, 6)
  pix.fillRect(47, 30, 2, 8, 8)
  return pix
}

export const balanceScene: PixelScene = {
  id: 'balance',
  palette: PALETTE,
  rest: [0, 4],
  frameMs: 150,
  frames: bake(shop(), TIP.length, (pix, frame) => {
    const dy = TIP[frame]
    const leftX = 18
    const rightX = 78
    const y0 = 28 + dy
    const y1 = 28 - dy
    const span = rightX - leftX
    for (let i = 0; i <= span; i++) {
      const x = leftX + i
      const y = Math.round(y0 + ((y1 - y0) * i) / span)
      pix.set(x, y - 1, 11)
      pix.set(x, y, 10)
      pix.set(x, y + 1, 9)
      pix.set(x, y + 2, EDGE)
    }
    const hang = 12
    const y = 28
    pix.fillRect(leftX - 1, y + dy, 2, hang, 6)
    pix.fillRect(rightX - 1, y - dy, 2, hang, 6)
    pix.stamp(leftX - 6, y + dy + hang, PAN, PAN_MAP)
    pix.stamp(rightX - 6, y - dy + hang, PAN, PAN_MAP)
    // A weight in the left pan, so the picture is a balance and not a blank scale.
    pix.fillRect(leftX - 3, y + dy + hang - 4, 6, 4, 12)
    pix.fillRect(leftX - 2, y + dy + hang - 4, 4, 1, 13)
  }),
}
