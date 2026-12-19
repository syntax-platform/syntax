/**
 * The drawings Sema's face is made of: an eye, a shut eye, a mouth. Each is a list of pixels around its own corner, whole
 * and symmetric, and knows nothing about where it goes. Where they go is faceLayout.ts.
 */
export type Cell = [x: number, y: number]
/** What a face pixel is made of. The skin gives each ink its colour (shade.ts). */
export type Ink = 'eye' | 'iris' | 'glint' | 'mouth' | 'inside' | 'tongue' | 'blush'
export type InkCell = [x: number, y: number, ink: Ink]

/**
 * An open eye, `w` by `h`, with round corners. `slope` tips its top edge (rows a column; positive falls to the right), for
 * anger and sadness. `shut` is how many rows the lid has come down: the lid is a straight edge and the foot never moves.
 */
export function eyeSprite(w: number, h: number, slope = 0, shut = 0): Cell[] {
  const round = Math.min(w, h) >= 7 ? 2 : w >= 4 && h >= 3 ? 1 : 0, out: Cell[] = []
  const low = w >= 4 && h <= 4 && !slope && !shut
  for (let x = 0; x < w; x++) {
    const side = Math.min(x, w - 1 - x), corner = Math.max(0, round - side)
    const lid = slope ? Math.min(h - 3, Math.round(Math.abs(slope) * (slope > 0 ? x : w - 1 - x) - .25)) : low ? 0 : corner
    for (let y = Math.max(lid, shut); y < h - corner; y++) out.push([x, y])
  }
  return out
}

/** A shut eye, `w` wide: a soft arch when happy, a resting bow when not. */
export function lashSprite(w: number, arch: boolean): Cell[] {
  const thick = w >= 5 ? 2 : 1, depth = w >= 8 || (arch && w >= 6) ? 2 : 1, mid = (w - 1) / 2, out: Cell[] = []
  for (let x = 0; x < w; x++) {
    const fall = Math.max(0, Math.round(depth * (Math.abs(x - mid) / mid) ** 2 * 1.3 - .15))
    for (let k = 0; k < thick; k++) out.push([x, (arch ? fall : depth - fall) + k])
  }
  return out
}

/** A closed mouth: its ends turn up by `rise` rows (down when negative), or its right half steps down one row. */
export function closedMouth(w: number, rise: number, step = false): Cell[] {
  const n = Math.abs(rise)
  return Array.from({ length: w }, (_, x): Cell => {
    const end = Math.max(0, n - Math.min(x, w - 1 - x))
    return [x, step ? (x < w / 2 ? 0 : 1) : rise > 0 ? n - end : end]
  })
}

/** An open mouth: a bowl with a straight lip when smiling, a round mouth when not. */
export function openMouth(w: number, h: number, smiling: boolean): Cell[] {
  const out: Cell[] = []
  for (let x = 0; x < w; x++) {
    const side = Math.min(x, w - 1 - x), top = smiling || side || h < 3 ? 0 : 1
    const foot = smiling ? (side === 0 ? Math.floor(h / 2) : side === 1 && w >= 6 && h >= 4 ? 1 : 0) : top
    for (let y = top; y < h - foot; y++) out.push([x, y])
  }
  return out
}

/** Which pixels of a shape are wrapped in it on all four sides. */
function insideOf(cells: readonly Cell[]) {
  const key = (x: number, y: number) => x * 4096 + y, all = new Set(cells.map(([x, y]) => key(x, y)))
  const has = (x: number, y: number) => all.has(key(x, y))
  return (x: number, y: number) => has(x, y) && has(x - 1, y) && has(x + 1, y) && has(x, y - 1) && has(x, y + 1)
}

/**
 * Colours a pair of open eyes: dark all round, one shine upper left toward the light, a violet iris at the foot. Both go
 * only where dark wraps them, and the pair shines together or not at all. There is never a second shine (owner, N112).
 */
export function inkEyes(eyes: readonly Cell[][]): InkCell[][] {
  const inked = eyes.map(cells => {
    const inside = insideOf(cells), xs = cells.map(c => c[0]), ys = cells.map(c => c[1]), foot = Math.max(...ys)
    const w = Math.max(...xs) - Math.min(...xs) + 1, h = foot - Math.min(...ys) + 1, size = w >= 5 && h >= 7 ? 2 : 1
    const shine = [...cells].sort((p, q) => p[1] - q[1] || p[0] - q[0])
      .find(([x, y]) => inside(x, y) && inside(x + size - 1, y) && inside(x, y + size - 1) && inside(x + size - 1, y + size - 1))
    const lit = ([x, y]: Cell) => !!shine && x >= shine[0] && x < shine[0] + size && y >= shine[1] && y < shine[1] + size
    const glow = w >= 4 && h >= 6 ? foot - (h >= 10 ? 2 : 1) : Infinity
    return { shine: !!shine, cells, ink: (c: Cell, shining: boolean): Ink => shining && lit(c) ? 'glint' : c[1] >= glow && inside(c[0], c[1]) ? 'iris' : 'eye' }
  })
  const shining = inked.every(eye => eye.shine)
  return inked.map(eye => eye.cells.map((c): InkCell => [c[0], c[1], eye.ink(c, shining)]))
}

/** Colours a mouth: dark lips, and inside an open one the dark of the mouth, with a tongue in a wide laugh. */
export function inkMouth(cells: readonly Cell[], tongue: boolean): InkCell[] {
  const inside = insideOf(cells), foot = Math.max(...cells.map(c => c[1])), w = Math.max(...cells.map(c => c[0])) + 1
  return cells.map(([x, y]): InkCell => [x, y, !inside(x, y) ? 'mouth' : tongue && y >= foot - 2 && Math.min(x, w - 1 - x) >= 2 ? 'tongue' : 'inside'])
}
