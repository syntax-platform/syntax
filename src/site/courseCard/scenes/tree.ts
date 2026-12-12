import { bake, fillCircle, Pix, type PixelScene } from '../pixels'

const PALETTE = [
  '#5a90b8',
  '#9ec4de',
  '#2f648c',
  '#3a6848',
  '#68a060',
  '#3a2818',
  '#6a4830',
  '#b08058',
  '#1a4828',
  '#2f8844',
  '#70c070',
  '#d0ec90',
  '#4a3424',
  '#7a5840',
  '#8a4038',
  '#101810',
] as const

const EDGE = 15
const LEAF = 9
const LEAF_DARK = 8
const LEAF_LIGHT = 10

const WIND: readonly (readonly [number, number])[] = [
  [0, 0],
  [1, 0],
  [2, 1],
  [1, 1],
  [0, 0],
  [-1, 1],
  [-2, 0],
  [-1, 0],
]

function canopy(pix: Pix, ox: number, oy: number, shift: readonly [number, number]): void {
  const clusters: readonly (readonly [number, number, number, number, boolean])[] = [
    [30, 28, 14, LEAF_DARK, false],
    [48, 22, 16, LEAF, false],
    [62, 30, 12, LEAF_DARK, true],
    [40, 18, 10, LEAF_LIGHT, true],
    [54, 34, 11, LEAF, false],
    [36, 36, 9, LEAF_DARK, false],
  ]
  for (const [x, y, r, color, outer] of clusters) {
    const dx = outer ? shift[0] : Math.round(shift[0] / 2)
    const dy = outer ? shift[1] : 0
    fillCircle(pix, ox + x + dx, oy + y + dy, r, color)
  }
  // Light only on the upper left of the whole crown.
  pix.fillRect(ox + 34, oy + 12, 4, 2, 11)
  pix.fillRect(ox + 32, oy + 16, 2, 2, 11)
}

function garden(): Pix {
  const pix = new Pix(0)
  pix.fillRect(0, 0, 96, 40, 1)
  pix.fillRect(0, 36, 96, 20, 2)
  pix.fillRect(0, 48, 96, 24, 3)
  pix.fillRect(0, 48, 96, 6, 4)
  // Window frame in the foreground, so we are indoors looking out.
  pix.fillRect(0, 0, 8, 72, 12)
  pix.fillRect(88, 0, 8, 72, 12)
  pix.fillRect(0, 0, 96, 8, 12)
  pix.fillRect(0, 60, 96, 12, 13)
  pix.fillRect(36, 58, 24, 14, 14)
  pix.fillRect(40, 56, 16, 4, 5)
  // Trunk.
  pix.fillRect(44, 40, 8, 20, 6)
  pix.fillRect(44, 40, 2, 20, 7)
  pix.fillRect(50, 40, 2, 20, 5)
  // A smaller branch, the same shape as the trunk, which is the point of the picture.
  pix.fillRect(50, 44, 14, 4, 6)
  pix.fillRect(50, 44, 14, 1, 7)
  pix.fillRect(60, 36, 4, 12, 6)
  return pix
}

export const treeScene: PixelScene = {
  id: 'tree',
  palette: PALETTE,
  rest: [0, 4],
  frameMs: 130,
  frames: bake(garden(), WIND.length, (pix, frame) => {
    canopy(pix, 0, 0, [WIND[frame][0], WIND[frame][1]])
    // Outline the crown after the leaves move, so the edge stays a clean cluster.
    const leafColors = new Set([LEAF, LEAF_DARK, LEAF_LIGHT, 11])
    const src = pix.index.slice()
    for (let y = 0; y < 72; y++) {
      for (let x = 0; x < 96; x++) {
        if (!leafColors.has(src[y * 96 + x])) continue
        const neighbor = (nx: number, ny: number) =>
          nx >= 0 && ny >= 0 && nx < 96 && ny < 72 && leafColors.has(src[ny * 96 + nx])
        if (!neighbor(x - 1, y) || !neighbor(x + 1, y) || !neighbor(x, y - 1) || !neighbor(x, y + 1)) {
          pix.set(x, y, EDGE)
        }
      }
    }
  }),
}
