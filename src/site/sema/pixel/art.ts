type RGBA = [number, number, number, number]
const table = new Map<string, RGBA>()
function rgba(hex: string): RGBA {
  let c = table.get(hex)
  if (!c) {
    const a = hex.length >= 9 ? parseInt(hex.slice(7, 9), 16) : 255
    table.set(hex, c = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), a])
  }
  return c
}

/** A small sprite. A cell holds one solid color (or translucent shadow cell) or nothing, so there is never blur. */
export class Art {
  cells: (string | null)[]
  readonly w: number
  readonly h: number
  constructor(w: number, h: number, cells: (string | null)[] = new Array(w * h).fill(null)) {
    this.w = w
    this.h = h
    this.cells = cells
  }
  set(x: number, y: number, color: string) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.cells[y * this.w + x] = color }
  stamp(rows: readonly string[], x: number, y: number, colors: Record<string, string>) {
    rows.forEach((row, j) => [...row].forEach((mark, i) => { const c = colors[mark]; if (c) this.set(Math.round(x) + i, Math.round(y) + j, c) }))
  }
  put(ctx: CanvasRenderingContext2D, image = ctx.createImageData(this.w, this.h), previous?: Art) {
    const pixels = image.data
    if (!previous) pixels.fill(0)
    let changed = !previous
    const priorCells = previous?.cells
    for (let i = 0; i < this.cells.length; i++) {
      const color = this.cells[i]
      if (priorCells && color === priorCells[i]) continue
      const offset = i * 4
      if (color) {
        const channels = rgba(color)
        pixels[offset] = channels[0]
        pixels[offset + 1] = channels[1]
        pixels[offset + 2] = channels[2]
        pixels[offset + 3] = channels[3]
      } else if (priorCells) {
        pixels.fill(0, offset, offset + 4)
      }
      changed = true
    }
    if (changed) ctx.putImageData(image, 0, 0)
  }
}

/** Tidies a tone map the way an artist would: no nubs on the edge, no orphan pixels inside. -1 is empty. */
export function cleanup(t: Int16Array, w: number, h: number, minNeighbors = 4, tipAfterY = h) {
  const full = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && t[y * w + x]! >= 0
  const drop: number[] = []
  for (let y = 0, index = 0; y < h; y++) for (let x = 0; x < w; x++, index++) {
    if (t[index]! < 0) continue
    const needed = y > tipAfterY ? minNeighbors : 4
    // A filled cross already has the four neighbors the ordinary body needs.
    if (needed <= 4 && x > 0 && x < w - 1 && t[index - 1]! >= 0 && t[index + 1]! >= 0 &&
      t[index - w]! >= 0 && t[index + w]! >= 0) continue
    const count = +full(x - 1, y - 1) + +full(x, y - 1) + +full(x + 1, y - 1) +
      +full(x - 1, y) + +full(x + 1, y) +
      +full(x - 1, y + 1) + +full(x, y + 1) + +full(x + 1, y + 1)
    if (count < needed) drop.push(index)
  }
  for (const i of drop) t[i] = -1
  const src = t.slice()
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, value = src[i]!
    if (value < 0) continue
    const left = src[i - 1]!, right = src[i + 1]!, up = src[i - w]!, down = src[i + w]!
    if (left === value || right === value || up === value || down === value) continue
    if (+(left >= 0) + +(right >= 0) + +(up >= 0) + +(down >= 0) < 3) continue
    // Keep the original tie order (left, right, up, down). With at most four
    // votes, the first pair wins, or the first neighbor if they all differ.
    if (left >= 0 && (left === right || left === up || left === down)) t[i] = left
    else if (right >= 0 && (right === up || right === down)) t[i] = right
    else if (up >= 0 && up === down) t[i] = up
    else t[i] = left >= 0 ? left : right
  }
}

/** A one pixel line with doubled corners removed, so curves look drawn rather than traced. */
export function pixelLine(points: { x: number; y: number }[]) {
  const out: [number, number][] = []
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i]!, b = points[i + 1]!
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 3))
    for (let k = 0; k <= n; k++) {
      const x = Math.floor(a.x + (b.x - a.x) * k / n), y = Math.floor(a.y + (b.y - a.y) * k / n), last = out.at(-1)
      if (!last || last[0] !== x || last[1] !== y) out.push([x, y])
    }
  }
  for (let i = 1; i + 1 < out.length; i++) {
    const a = out[i - 1]!, b = out[i]!, c = out[i + 1]!
    if (Math.abs(a[0] - c[0]) === 1 && Math.abs(a[1] - c[1]) === 1 && (b[0] === a[0] || b[1] === a[1])) out.splice(i--, 1)
  }
  return out
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
/** Fades are an ordered dissolve, never blur. */
export const dissolve = (x: number, y: number, alpha: number) => alpha > (BAYER[(y & 3) * 4 + (x & 3)]! + .5) / 16
