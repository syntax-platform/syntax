type RGB = [number, number, number]
const table = new Map<string, RGB>()
function rgb(hex: string): RGB {
  let c = table.get(hex)
  if (!c) table.set(hex, c = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)])
  return c
}
const ids = new Map<string, number>()
/** A small stable number per colour, for comparing two drawings cheaply. */
const colourId = (hex: string) => { let n = ids.get(hex); if (n === undefined) ids.set(hex, n = ids.size + 1); return n }

/** A small sprite. A cell holds one solid colour or nothing, so there is never a blended pixel. */
export class Art {
  cells: (string | null)[]
  readonly w: number
  readonly h: number
  constructor(w: number, h: number) { this.w = w; this.h = h; this.cells = new Array(w * h).fill(null) }
  get(x: number, y: number) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.cells[y * this.w + x]! : null }
  set(x: number, y: number, color: string) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.cells[y * this.w + x] = color }
  stamp(rows: readonly string[], x: number, y: number, colors: Record<string, string>) {
    rows.forEach((row, j) => [...row].forEach((mark, i) => { const c = colors[mark]; if (c) this.set(Math.round(x) + i, Math.round(y) + j, c) }))
  }
  /** Identifies the drawing. Two arts with the same signature are pixel for pixel the same. */
  signature() {
    let a = 2166136261, b = 5381, filled = 0
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i]
      if (!c) continue
      const v = colourId(c) * 131071 + i
      a = Math.imul(a ^ v, 16777619)
      b = (Math.imul(b, 33) + v) | 0
      filled++
    }
    return filled + '.' + (a >>> 0).toString(36) + (b >>> 0).toString(36)
  }
  put(ctx: CanvasRenderingContext2D) {
    const image = ctx.createImageData(this.w, this.h)
    this.cells.forEach((color, i) => {
      if (!color) return
      const c = rgb(color), o = i * 4
      image.data[o] = c[0]; image.data[o + 1] = c[1]; image.data[o + 2] = c[2]; image.data[o + 3] = 255
    })
    ctx.putImageData(image, 0, 0)
  }
}

/**
 * Tidies a tone map the way an artist would: no nubs on the outline, no orphan pixels inside, and no
 * one pixel wide slivers of a tone. -1 is empty. `part` marks which form a pixel belongs to, so a
 * tone on the head is never "fixed" from its neighbours on the tail.
 */
export function cleanup(t: Int16Array, w: number, h: number, part?: Uint8Array) {
  const full = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && t[y * w + x]! >= 0
  // Outline: drop single pixel nubs, twice, so the silhouette steps cleanly.
  for (let pass = 0; pass < 2; pass++) {
    const drop: number[] = []
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!full(x, y)) continue
      let n = 0
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && full(x + i, y + j)) n++
      const sides = +full(x - 1, y) + +full(x + 1, y) + +full(x, y - 1) + +full(x, y + 1)
      if (n <= 3 || sides <= 1) drop.push(y * w + x)
    }
    for (const i of drop) t[i] = -1
    if (!drop.length) break
  }
  // Inside: a pixel whose tone none of its four neighbours share takes the commonest neighbour tone.
  const same = (i: number, j: number) => !part || part[i] === part[j]
  for (let pass = 0; pass < 2; pass++) {
    const src = t.slice()
    let changed = 0
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, value = src[i]!
      if (value < 0) continue
      const near = [i - 1, i + 1, i - w, i + w].filter(j => src[j]! >= 0 && same(i, j)).map(j => src[j]!)
      if (near.length < 3) continue
      const mine = near.filter(n => n === value).length
      // Alone, or the tip of a one pixel wide sliver: join the neighbours.
      if (mine === 0 || (mine === 1 && near.length === 4 && new Set(near).size === 2 && near.filter(n => n !== value).length === 3)) {
        const votes = (n: number) => near.filter(m => m === n).length
        t[i] = [...near].filter(n => n !== value).sort((a, b) => votes(b) - votes(a))[0]!
        changed++
      }
    }
    if (!changed) break
  }
}

/**
 * Cuts a field of continuous brightness into tone bands with clean edges, the way a pixel artist
 * shades: decide the big shapes first, then tidy each boundary.
 *  1. The brightness is smoothed a little along the form (a 3x3 mean inside the shape), so a band
 *     edge follows the form instead of every wobble of one pixel's value.
 *  2. Each pixel takes its band. A pixel that sits within a hair of an edge takes the band most of
 *     its neighbours took, so an edge runs in steady steps and never zigzags one pixel at a time.
 *  3. Bands thinner than two pixels are absorbed, so no sliver of a tone is left stranded.
 * `value` is brightness per pixel, NaN outside the shape. Returns the band per pixel, -1 outside.
 */
export function paint(value: Float32Array, w: number, h: number, edges: readonly number[]) {
  const smoothV = new Float32Array(w * h).fill(NaN)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    if (Number.isNaN(value[i]!)) continue
    let sum = 0, n = 0
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const xx = x + k, yy = y + j
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue
      const v = value[yy * w + xx]!
      if (!Number.isNaN(v)) { const wgt = j || k ? 1 : 2; sum += v * wgt; n += wgt }
    }
    smoothV[i] = sum / n
  }
  const bandOf = (v: number) => { let t = 0; while (t < edges.length && v > edges[t]!) t++; return t }
  const out = new Int16Array(w * h).fill(-1)
  for (let i = 0; i < out.length; i++) if (!Number.isNaN(smoothV[i]!)) out[i] = bandOf(smoothV[i]!)
  // Tidy the boundaries: a pixel takes the majority band of its 8 neighbours when it is the odd one out
  // on its side of an edge. Two passes settle staircases into even runs.
  for (let pass = 0; pass < 2; pass++) {
    const src = out.slice()
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, me = src[i]!
      if (me < 0) continue
      const count = new Map<number, number>()
      let inside = 0
      for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
        if (!j && !k) continue
        const v = src[i + j * w + k]!
        if (v < 0) continue
        inside++
        count.set(v, (count.get(v) ?? 0) + 1)
      }
      const mine = count.get(me) ?? 0
      // Fewer than three of eight neighbours agree: this pixel is a notch or a spur.
      if (inside >= 6 && mine <= 2) {
        let best = me, most = mine
        for (const [v, n] of count) if (n > most && Math.abs(v - me) === 1) { best = v; most = n }
        out[i] = best
      }
    }
  }
  return out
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
