/**
 * The drawings Sema's face is made of: an eye, a shut eye, a mouth. Each is a list of pixels around its own corner, whole
 * and symmetric, and knows nothing about where it goes. Where they go is faceLayout.ts.
 */
export type Cell = [x: number, y: number]
/** What a face pixel is made of. The skin gives each ink its colour (shade.ts). */
export type Ink = 'eye' | 'iris' | 'glint' | 'mouth' | 'inside' | 'tongue' | 'blush'
export type InkCell = [x: number, y: number, ink: Ink]

/**
 * An open eye, `w` by `h`, with round corners: the same round eye in every mood. The lid does the acting. `shut` is how
 * many rows it has come down, and `slope` how many rows lower it ends on one side (positive: on the right), for anger and
 * sadness. A lid is drawn as a lash line that reaches one pixel past the eye on its `flick` side (-1 left, 1 right). The
 * foot never moves, and no lid leaves a spike at a corner.
 */
export function eyeSprite(w: number, h: number, slope = 0, shut = 0, flick = 0): Cell[] {
  const round = Math.min(w, h) >= 7 ? 2 : w >= 4 && h >= 3 ? 1 : 0, out: Cell[] = []
  const top = (x: number) => {
    const corner = Math.max(0, round - Math.min(x, w - 1 - x)), along = (slope > 0 ? x : w - 1 - x) / (w - 1)
    const lid = shut + Math.round(Math.abs(slope) * along)
    return Math.min(h - 3, shut ? lid : Math.max(corner, lid))
  }
  for (let x = 0; x < w; x++) for (let y = top(x); y < h - Math.max(0, round - Math.min(x, w - 1 - x)); y++) out.push([x, y])
  if (flick) out.push([flick > 0 ? w : -1, top(flick > 0 ? w - 1 : 0)])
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
    const side = Math.min(x, w - 1 - x), top = smiling || side || h < 4 ? 0 : 1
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
 * Colours a pair of open eyes: dark all round, one shine toward the light, a violet iris at the foot. Both go only where
 * dark wraps them. The shine is the highest spot, then the furthest left, that lies inside BOTH eyes measured from
 * under their own lids, so two eyes always shine alike however their lids tip or how far each one is open. There is never a second shine (owner, N112).
 */
export function inkEyes(eyes: readonly Cell[][]): InkCell[][] {
  const boxes = eyes.map(cells => {
    const foot = Math.max(...cells.map(c => c[1])), top = Math.min(...cells.map(c => c[1])), ground = cells.filter(c => c[1] >= foot - 1).map(c => c[0])
    return { cells, foot, top, left: Math.min(...ground), w: Math.max(...ground) - Math.min(...ground) + 1, h: foot - top + 1, inside: insideOf(cells) }
  })
  const both = (x: number, y: number) => boxes.every(b => b.inside(b.left + x, b.top + y))
  const shortest = Math.min(...boxes.map(b => b.h)), narrowest = Math.min(...boxes.map(b => b.w))
  let shine: { x: number; y: number; size: number } | null = null
  for (const size of narrowest >= 5 && shortest >= 6 ? [2, 1] : [1]) {
    for (let y = 0; y < shortest && !shine; y++) for (let x = 0; x < narrowest && !shine; x++) {
      // A big shine stays clear of the iris; only a half-shut eye lets them touch.
      if (size === 2 && y > shortest - 5) continue
      if (both(x, y) && both(x + size - 1, y) && both(x, y + size - 1) && both(x + size - 1, y + size - 1)) shine = { x, y, size }
    }
  }
  return boxes.map(b => b.cells.map(([x, y]): InkCell => {
    const dx = x - b.left, dy = y - b.top, up = b.foot - y
    if (shine && dx >= shine.x && dx < shine.x + shine.size && dy >= shine.y && dy < shine.y + shine.size) return [x, y, 'glint']
    return [x, y, b.w >= 4 && up <= (b.h >= 10 ? 2 : 1) && b.inside(x, y) ? 'iris' : 'eye']
  }))
}

/** Colours a mouth: dark lips, and inside an open one the dark of the mouth, with a tongue in a wide laugh. */
export function inkMouth(cells: readonly Cell[], tongue: boolean): InkCell[] {
  const inside = insideOf(cells), foot = Math.max(...cells.map(c => c[1])), w = Math.max(...cells.map(c => c[0])) + 1
  return cells.map(([x, y]): InkCell => [x, y, !inside(x, y) ? 'mouth' : tongue && y >= foot - 2 && Math.min(x, w - 1 - x) >= 2 ? 'tongue' : 'inside'])
}
