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
  constructor(w: number, h: number) { this.w = w; this.h = h; this.cells = new Array(w * h).fill(null) }
  set(x: number, y: number, color: string) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.cells[y * this.w + x] = color }
  stamp(rows: readonly string[], x: number, y: number, colors: Record<string, string>) {
    rows.forEach((row, j) => [...row].forEach((mark, i) => { const c = colors[mark]; if (c) this.set(Math.round(x) + i, Math.round(y) + j, c) }))
  }
  put(ctx: CanvasRenderingContext2D, scale = 1) {
    const s = Math.max(1, Math.round(scale))
    if ('imageSmoothingEnabled' in ctx) ctx.imageSmoothingEnabled = false
    const outW = this.w * s
    const outH = this.h * s
    const image = ctx.createImageData(outW, outH)
    const data = image.data
    if (s === 1) {
      this.cells.forEach((color, i) => {
        if (!color) return
        const c = rgba(color), o = i * 4
        data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = c[3]
      })
    } else {
      for (let y = 0; y < this.h; y++) {
        const rowBase = y * this.w
        const outY0 = y * s
        for (let x = 0; x < this.w; x++) {
          const color = this.cells[rowBase + x]
          if (!color) continue
          const c = rgba(color)
          const r = c[0], g = c[1], b = c[2], a = c[3]
          const outX0 = x * s
          for (let dy = 0; dy < s; dy++) {
            let o = ((outY0 + dy) * outW + outX0) * 4
            for (let dx = 0; dx < s; dx++) {
              data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = a
              o += 4
            }
          }
        }
      }
    }
    ctx.putImageData(image, 0, 0)
  }
}

/** Tidies a tone map the way an artist would: no nubs on the edge, no orphan pixels inside. -1 is empty. */
export function cleanup(t: Int16Array, w: number, h: number, minNeighbors = 4, tipAfterY = h) {
  const full = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && t[y * w + x]! >= 0
  const drop: number[] = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!full(x, y)) continue
    let n = 0
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && full(x + i, y + j)) n++
    const needed = y > tipAfterY ? minNeighbors : 4
    // A lone pixel hanging under the tail's tip is a burr, not a tip.
    const burr = y > tipAfterY && !full(x - 1, y) && !full(x + 1, y) && !full(x, y + 1)
    if (n < needed || burr) drop.push(y * w + x)
  }
  for (const i of drop) t[i] = -1
  const src = t.slice()
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, value = src[i]!
    if (value < 0) continue
    const near = [src[i - 1]!, src[i + 1]!, src[i - w]!, src[i + w]!].filter(n => n >= 0)
    if (near.includes(value) || near.length < 3) continue
    const votes = (n: number) => near.filter(m => m === n).length
    t[i] = [...near].sort((a, b) => votes(b) - votes(a))[0]!
  }
}

/**
 * Shaves a bump off each side of a shape. A head caught between two sizes can keep two or three pixels outside a
 * long straight side; a real point (a drop's tip, a star's arm) has a short line behind it and stays.
 */
export function shaveBumps(t: Int16Array, w: number, h: number) {
  const shave = (lines: number, length: number, at: (line: number, k: number) => number) => {
    const count = (line: number) => { let n = 0; for (let k = 0; k < length; k++) if (t[at(line, k)]! >= 0) n++; return n }
    for (const step of [1, -1]) {
      let line = step > 0 ? 0 : lines - 1
      while (line >= 0 && line < lines && !count(line)) line += step
      if (line + step < 0 || line + step >= lines) continue
      const end = count(line)
      if (end && end <= 3 && count(line + step) >= end + 4) for (let k = 0; k < length; k++) t[at(line, k)] = -1
    }
  }
  shave(w, h, (x, y) => y * w + x)
  shave(h, w, (y, x) => y * w + x)
}

/**
 * Lays the edge lights (shade.ts, `edgeLight`) as seams: a body pixel on the edge takes its light only when a
 * neighbour on the edge takes the same one, so the light runs as a line and never stands as a loose dot.
 */
export function seams(t: Int16Array, light: Int16Array, w: number, h: number) {
  const full = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && t[y * w + x]! >= 0
  const edge = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    if (light[i] && full(x, y) && (!full(x - 1, y) || !full(x + 1, y) || !full(x, y - 1) || !full(x, y + 1))) edge[i] = 1
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    if (!edge[i]) continue
    let paired = false
    for (let j = -1; j <= 1 && !paired; j++) for (let k = -1; k <= 1; k++) {
      const X = x + k, Y = y + j
      if ((k || j) && X >= 0 && Y >= 0 && X < w && Y < h && edge[Y * w + X] && light[Y * w + X] === light[i]) { paired = true; break }
    }
    if (paired) t[i] = light[i]!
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
