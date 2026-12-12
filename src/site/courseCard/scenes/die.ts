import { bake, Pix, roundFace, shadeRim, type PixelScene } from '../pixels'

const PALETTE = [
  '#2e2040',
  '#4a3468',
  '#241830',
  '#6a4838',
  '#a07858',
  '#8a7a68',
  '#f0e6d4',
  '#fff8ee',
  '#2a2040',
  '#6a3048',
  '#d07080',
  '#a07828',
  '#ffe090',
  '#1e4038',
  '#f8f4ea',
  '#140c18',
] as const

const FACE = 6
const EDGE = 15
const PIP = 8

const HOP = [0, -2, -4, -5, -3, -1, 0, 1]
const PIPS = [5, 5, 5, 3, 3, 2, 5, 5]

const PIP_DOT = ['ooooo', 'odddo', 'odddo', 'odddo', 'ooooo']

function pip(pix: Pix, x: number, y: number): void {
  pix.stamp(x, y, PIP_DOT, { o: EDGE, d: PIP })
}

function facePips(pix: Pix, x: number, y: number, count: number): void {
  const spots: Record<number, readonly (readonly [number, number])[]> = {
    5: [
      [8, 8],
      [30, 8],
      [19, 18],
      [8, 28],
      [30, 28],
    ],
    3: [
      [8, 8],
      [19, 18],
      [30, 28],
    ],
    2: [
      [30, 8],
      [8, 28],
    ],
  }
  for (const [px, py] of spots[count] ?? []) pip(pix, x + px, y + py)
}

function table(): Pix {
  const pix = new Pix(0)
  pix.fillRect(0, 0, 96, 28, 1)
  pix.fillRect(0, 44, 96, 28, 13)
  pix.fillRect(0, 44, 96, 3, 3)
  pix.fillRect(6, 58, 28, 3, 4)
  pix.fillRect(8, 61, 24, 3, 3)
  // Coin stack, a second object so the table has depth.
  for (let i = 0; i < 4; i++) {
    pix.fillRect(14, 36 - i * 3, 16, 3, i % 2 ? 12 : 11)
    pix.hline(14, 36 - i * 3, 16, 14)
  }
  pix.fillRect(70, 18, 16, 22, 9)
  pix.fillRect(72, 16, 12, 6, 10)
  pix.fillRect(74, 20, 8, 14, 2)
  return pix
}

export const dieScene: PixelScene = {
  id: 'die',
  palette: PALETTE,
  rest: [0, 6],
  frameMs: 90,
  frames: bake(table(), HOP.length, (pix, frame) => {
    const x = 36
    const y = 22 + HOP[frame]
    roundFace(pix, x, y, 44, 42, FACE)
    shadeRim(pix, FACE, EDGE, 7, 5)
    facePips(pix, x, y, PIPS[frame])
  }),
}
