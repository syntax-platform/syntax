import { bake, fillCircle, keySpans, outlineTouch, Pix, shadeRim, type PixelScene } from '../pixels'

const PALETTE = [
  '#123832',
  '#1c5048',
  '#0c2420',
  '#6a3a22',
  '#a85a32',
  '#d48458',
  '#f0b088',
  '#1a1014',
  '#6a2838',
  '#e07080',
  '#7a8088',
  '#e4e8ee',
  '#f8fafc',
  '#4a3024',
  '#c08058',
  '#140c10',
] as const

const WOOD = 4
const EDGE = 15
const HOLE = 7

// Neck, shoulders, upper bout, waist, lower bout. Placed by hand, then stepped.
const BODY: readonly (readonly [number, number, number])[] = [
  [0, 42, 54],
  [8, 40, 56],
  [14, 34, 62],
  [22, 18, 78],
  [30, 22, 74],
  [38, 30, 66],
  [46, 16, 80],
  [56, 12, 84],
  [71, 14, 86],
]

const AMP = [0, 2, 4, 2, 0, -2, -4, -2]
const ENV = [0, 0, 1, 2, 3, 3, 2, 1, 0, 0]

const GRAIN: readonly (readonly [number, number, number])[] = [
  [22, 28, 10],
  [58, 34, 8],
  [24, 50, 14],
  [62, 58, 12],
  [30, 64, 9],
]

function body(): Pix {
  const pix = new Pix(0)
  pix.fillRect(0, 0, 96, 20, 1)
  pix.fillRect(0, 64, 96, 8, 2)
  for (let y = 0; y < 72; y++) {
    const span = keySpans(BODY, y)
    if (!span) continue
    pix.hline(span[0], y, span[1] - span[0], WOOD)
  }
  shadeRim(pix, WOOD, EDGE, 6, 3)
  for (const [x, y, len] of GRAIN) {
    for (let i = 0; i < len; i += 2) pix.set(x + i, y, 14)
  }
  // Frets on the neck.
  for (const y of [4, 8, 12]) pix.hline(41, y, 14, 13)
  fillCircle(pix, 48, 46, 14, HOLE)
  fillCircle(pix, 48, 46, 11, 2)
  outlineTouch(pix, WOOD, HOLE, EDGE)
  // Rosette, a broken ring so it is not a perfect circle.
  for (let a = 0; a < 24; a++) {
    if (a % 7 === 2) continue
    const t = (a / 24) * Math.PI * 2
    pix.set(48 + Math.round(Math.cos(t) * 15), 46 + Math.round(Math.sin(t) * 15), a % 2 ? 9 : 8)
  }
  pix.set(40, 36, 6)
  pix.set(41, 35, 6)
  return pix
}

function stringX(frame: number, step: number): number {
  const env = ENV[Math.min(ENV.length - 1, step)]
  return 48 + Math.round((AMP[frame] * env) / 3)
}

export const guitarScene: PixelScene = {
  id: 'guitar',
  palette: PALETTE,
  rest: [0, 4],
  frameMs: 70,
  frames: bake(body(), AMP.length, (pix, frame) => {
    const top = 6
    const bottom = 66
    const steps = ENV.length - 1
    for (let i = 0; i < steps; i++) {
      const y0 = Math.round(top + ((bottom - top) * i) / steps)
      const y1 = Math.round(top + ((bottom - top) * (i + 1)) / steps)
      const x0 = stringX(frame, i)
      const x1 = stringX(frame, i + 1)
      const rows = Math.max(1, y1 - y0)
      for (let k = 0; k <= rows; k++) {
        const x = Math.round(x0 + ((x1 - x0) * k) / rows)
        const y = y0 + k
        pix.set(x, y, 12)
        pix.set(x + 1, y, 11)
        pix.set(x + 2, y, 10)
      }
    }
  }),
}
