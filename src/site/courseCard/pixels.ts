/** Pixel scenes are baked on a 96 by 72 grid. Motion is extra frames, never a rotated sprite. */

export const SCENE_W = 96
export const SCENE_H = 72

export class Pix {
  readonly index: Uint8Array

  constructor(fill = 0) {
    this.index = new Uint8Array(SCENE_W * SCENE_H)
    if (fill) this.index.fill(fill)
  }

  clone(): Pix {
    const next = new Pix(0)
    next.index.set(this.index)
    return next
  }

  get(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= SCENE_W || y >= SCENE_H) return -1
    return this.index[y * SCENE_W + x]
  }

  set(x: number, y: number, color: number): void {
    if (x < 0 || y < 0 || x >= SCENE_W || y >= SCENE_H) return
    this.index[y * SCENE_W + x] = color
  }

  fillRect(x: number, y: number, w: number, h: number, color: number): void {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) this.set(x + i, y + j, color)
    }
  }

  /** Letters missing from the map are left alone, so `.` can mean "keep what is there". */
  stamp(x: number, y: number, rows: readonly string[], map: Record<string, number>): void {
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j]
      for (let i = 0; i < row.length; i++) {
        const color = map[row[i]]
        if (color === undefined) continue
        this.set(x + i, y + j, color)
      }
    }
  }

  hline(x: number, y: number, w: number, color: number): void {
    this.fillRect(x, y, w, 1, color)
  }
}

export function line(pix: Pix, x0: number, y0: number, x1: number, y1: number, color: number): void {
  let x = x0
  let y = y0
  const dx = Math.abs(x1 - x0)
  const dy = Math.abs(y1 - y0)
  const sx = x0 < x1 ? 1 : -1
  const sy = y0 < y1 ? 1 : -1
  let err = dx - dy
  for (;;) {
    pix.set(x, y, color)
    if (x === x1 && y === y1) break
    const e2 = err * 2
    if (e2 > -dy) {
      err -= dy
      x += sx
    }
    if (e2 < dx) {
      err += dx
      y += sy
    }
  }
}

/** A near-vertical rod: light on the left, shadow on the right, snapped to the grid. */
export function rod(
  pix: Pix,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  light: number,
  mid: number,
  dark: number,
  edge: number,
): void {
  const steps = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0))
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps)
    const y = Math.round(y0 + ((y1 - y0) * i) / steps)
    pix.set(x - 1, y, light)
    pix.set(x, y, mid)
    pix.set(x + 1, y, dark)
    pix.set(x + 2, y, edge)
  }
}

/**
 * One pixel outline, then a top-left light and a bottom-right shadow.
 * Light stays on the rim, not in the middle of the form.
 */
export function shadeRim(pix: Pix, fill: number, edge: number, light: number, shadow: number): void {
  const w = SCENE_W
  const src = pix.index.slice()
  const isFill = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < SCENE_W && y < SCENE_H && src[y * w + x] === fill
  for (let y = 0; y < SCENE_H; y++) {
    for (let x = 0; x < w; x++) {
      if (!isFill(x, y)) continue
      if (!isFill(x - 1, y) || !isFill(x + 1, y) || !isFill(x, y - 1) || !isFill(x, y + 1)) {
        pix.set(x, y, edge)
      }
    }
  }
  const mid = pix.index.slice()
  const isEdge = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < SCENE_W && y < SCENE_H && mid[y * w + x] === edge
  for (let y = 0; y < SCENE_H; y++) {
    for (let x = 0; x < w; x++) {
      if (mid[y * w + x] !== fill) continue
      if (isEdge(x, y - 1) || isEdge(x - 1, y)) pix.set(x, y, light)
      else if (isEdge(x, y + 1) || isEdge(x + 1, y)) pix.set(x, y, shadow)
    }
  }
}

export function outlineTouch(pix: Pix, fill: number, against: number, edge: number): void {
  const w = SCENE_W
  const src = pix.index.slice()
  const at = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < SCENE_W && y < SCENE_H ? src[y * w + x] : -1
  for (let y = 0; y < SCENE_H; y++) {
    for (let x = 0; x < w; x++) {
      if (at(x, y) !== fill) continue
      if (at(x - 1, y) === against || at(x + 1, y) === against || at(x, y - 1) === against || at(x, y + 1) === against) {
        pix.set(x, y, edge)
      }
    }
  }
}

export function fillCircle(pix: Pix, cx: number, cy: number, r: number, color: number): void {
  const r2 = r * r
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r2) pix.set(cx + x, cy + y, color)
    }
  }
}

/** Hand-tuned corner insets so a face is a cluster, not a shrunk vector. */
const CORNER = [4, 2, 1, 1, 0]

export function roundFace(
  pix: Pix,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: number,
): void {
  for (let row = 0; row < h; row++) {
    const fromTop = row < CORNER.length ? CORNER[row] : 0
    const fromBottom = h - 1 - row < CORNER.length ? CORNER[h - 1 - row] : 0
    const inset = Math.max(fromTop, fromBottom)
    pix.hline(x + inset, y + row, w - inset * 2, fill)
  }
}

export function windowPane(
  pix: Pix,
  x: number,
  y: number,
  w: number,
  h: number,
  frame: number,
  glass: number,
  sky: number,
): void {
  pix.fillRect(x, y, w, h, frame)
  pix.fillRect(x + 2, y + 2, w - 4, h - 4, glass)
  const mx = x + Math.floor(w / 2) - 1
  const my = y + Math.floor(h / 2) - 1
  pix.fillRect(mx, y + 2, 2, h - 4, frame)
  pix.fillRect(x + 2, my, w - 4, 2, frame)
  pix.fillRect(x + 3, y + 3, 2, Math.floor(h / 2) - 4, sky)
}

export function keySpans(
  keys: readonly (readonly [number, number, number])[],
  y: number,
): readonly [number, number] | null {
  if (y < keys[0][0] || y > keys[keys.length - 1][0]) return null
  let i = 0
  while (i < keys.length - 2 && keys[i + 1][0] < y) i += 1
  const a = keys[i]
  const b = keys[i + 1]
  const span = b[0] - a[0] || 1
  const t = (y - a[0]) / span
  return [Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)]
}

export interface PixelScene {
  id: string
  palette: readonly string[]
  frames: readonly Uint8Array[]
  /** Frames that sit at rest. Playback finishes on the next one. */
  rest: readonly number[]
  frameMs: number
}

export function bake(base: Pix, count: number, draw: (pix: Pix, frame: number) => void): Uint8Array[] {
  const frames: Uint8Array[] = []
  for (let i = 0; i < count; i++) {
    const pix = base.clone()
    draw(pix, i)
    frames.push(pix.index.slice())
  }
  return frames
}
