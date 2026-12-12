import { bake, fillCircle, Pix, windowPane, type PixelScene } from '../pixels'

const PALETTE = [
  '#121820',
  '#1c2838',
  '#2c3c50',
  '#243430',
  '#3c5048',
  '#d8d0b4',
  '#8a8470',
  '#4a3828',
  '#222a38',
  '#4a586c',
  '#8a98b0',
  '#d0d8e6',
  '#a08048',
  '#f0d498',
  '#10141c',
  '#0a0e14',
] as const

const EDGE = 15

// Profile of a Staunton knight. Light from the top left, gold along the mane.
const STAND = [
  '..........oooo............',
  '........oolllloo..........',
  '.......olhhhhhlo..........',
  '.......olhhhlhlo..........',
  '.......olhhhhhlo..oo......',
  '........ollllloo.oloo.....',
  '.......oollllloo.oloo.....',
  '.....oollllllllo.ooo......',
  '....olllhhhhlllo..........',
  '...olllhhhhhhlllo.........',
  '..olllhhhhhhhhlllo........',
  '..olllhhhhhhhllloo........',
  '..ollllllllllloo..........',
  '...oollllllllo............',
  '....oollllllo.............',
  '....oollllllo.............',
  '...oolllllllo.............',
  '..oollllllllo.............',
  '.oollllllllllo............',
  'oollllllllllllo...........',
  'ooooooooooooooo...........',
]

const STEP = [
  '..........oooo............',
  '........oolllloo..........',
  '.......olhhhhhlo..........',
  '.......olhhhlhlo..........',
  '.......olhhhhhlo..oo......',
  '........ollllloo.oloo.....',
  '.......oollllloo.oloo.....',
  '.....oollllllllo.ooo......',
  '....olllhhhhlllo..........',
  '...olllhhhhhhlllo.........',
  '..olllhhhhhhhhlllo........',
  '..olllhhhhhhhllloo........',
  '..ollllllllllloo..........',
  '...oollllllloo............',
  '....oolllllloo............',
  '.....oollllllo............',
  '....oolllllllo............',
  '...oolllllllll............',
  '..oollllllllll............',
  '.oollllllllllll...........',
  'ooooooooooooooo...........',
]

const MAP = { o: EDGE, l: 9, h: 11, g: 12 }

const MOVE: readonly (readonly [number, number, number])[] = [
  [0, 0, 0],
  [2, 0, 1],
  [4, 0, 1],
  [6, -1, 1],
  [6, -4, 0],
  [4, -4, 0],
  [2, -3, 1],
  [0, -1, 1],
]

function night(): Pix {
  const pix = new Pix(0)
  pix.fillRect(0, 0, 96, 16, 1)
  pix.fillRect(0, 52, 96, 20, 3)
  // Big floor squares, not a ruled grid.
  pix.fillRect(8, 54, 28, 16, 4)
  pix.fillRect(40, 54, 28, 16, 14)
  pix.fillRect(68, 54, 22, 16, 4)
  pix.fillRect(40, 54, 28, 16, 12)
  pix.fillRect(42, 56, 24, 12, 4)
  windowPane(pix, 8, 6, 22, 26, 7, 1, 2)
  fillCircle(pix, 16, 14, 5, 5)
  pix.fillRect(14, 12, 2, 2, 6)
  // The square the knight is leaving, and the one it steps toward.
  pix.fillRect(28, 58, 18, 12, 4)
  pix.fillRect(48, 50, 18, 12, 13)
  return pix
}

export const knightScene: PixelScene = {
  id: 'knight',
  palette: PALETTE,
  rest: [0],
  frameMs: 140,
  frames: bake(night(), MOVE.length, (pix, frame) => {
    const [dx, dy, pose] = MOVE[frame]
    const rows = pose === 1 ? STEP : STAND
    pix.stamp(36 + dx, 32 + dy, rows, MAP)
    // Mane, a short gold cluster on the back of the neck.
    pix.fillRect(40 + dx, 40 + dy, 3, 2, 13)
    pix.set(39 + dx, 41 + dy, 12)
  }),
}
