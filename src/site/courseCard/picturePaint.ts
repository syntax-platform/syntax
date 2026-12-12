import { SCENE_H, SCENE_W } from './pixels'

const CHECK = [
  '...........',
  '...........',
  '.......##..',
  '.......##..',
  '.......##..',
  '.##...##...',
  '..##.##....',
  '...###.....',
  '....#......',
  '...........',
  '...........',
]

const DISC = [
  '...#####...',
  '..#######..',
  '.#########.',
  '.#########.',
  '###########',
  '###########',
  '###########',
  '.#########.',
  '.#########.',
  '..#######..',
  '...#####...',
]

const PAPER: [number, number, number] = [246, 241, 230]
const INK: [number, number, number] = [26, 20, 14]
const GLEAM: [number, number, number] = [255, 246, 224]

function blend(value: number, toward: number, amount: number): number {
  return Math.round(value + (toward - value) * amount)
}

export function paintScene(
  image: ImageData,
  indices: Uint8Array,
  palette: readonly string[],
  gleamColumn: number,
  showCheck: boolean,
): void {
  const data = image.data
  const rgb = palette.map(hex => [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ])
  for (let i = 0; i < indices.length; i++) {
    const color = rgb[indices[i]] ?? rgb[0]
    const offset = i * 4
    let r = color[0]
    let g = color[1]
    let b = color[2]
    const x = i % SCENE_W
    if (gleamColumn >= 0 && x >= gleamColumn && x < gleamColumn + 3) {
      const lum = r * 0.3 + g * 0.59 + b * 0.11
      if (lum > 36) {
        r = blend(r, GLEAM[0], 0.62)
        g = blend(g, GLEAM[1], 0.62)
        b = blend(b, GLEAM[2], 0.62)
      }
    }
    data[offset] = r
    data[offset + 1] = g
    data[offset + 2] = b
    data[offset + 3] = 255
  }
  if (!showCheck) return
  const originX = 74
  const originY = 10
  for (let y = 0; y < DISC.length; y++) {
    for (let x = 0; x < DISC[y].length; x++) {
      const mark = CHECK[y][x] === '#'
      const disc = DISC[y][x] === '#'
      if (!mark && !disc) continue
      const px = originX + x
      const py = originY + y
      if (px < 0 || py < 0 || px >= SCENE_W || py >= SCENE_H) continue
      const offset = (py * SCENE_W + px) * 4
      const ink = mark ? INK : PAPER
      data[offset] = ink[0]
      data[offset + 1] = ink[1]
      data[offset + 2] = ink[2]
      data[offset + 3] = 255
    }
  }
}

/** Gleam steps across the grid, then stops. -1 means it is not running. */
export function gleamColumn(step: number): number {
  if (step < 0) return -1
  return 4 + step * 11
}

export const GLEAM_STEPS = 8
