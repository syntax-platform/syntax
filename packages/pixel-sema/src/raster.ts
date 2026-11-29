import type { Pt } from './svg-path.ts'

/**
 * Pixel masks. Shapes are sampled at pixel centers, which gives clean,
 * hard edged pixel art with no partial coverage.
 */
export class Mask {
  readonly w: number
  readonly h: number
  readonly data: Uint8Array

  constructor(w: number, h: number) {
    this.w = w
    this.h = h
    this.data = new Uint8Array(w * h)
  }

  has(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h && this.data[y * this.w + x] === 1
  }

  set(x: number, y: number, v = 1): void {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[y * this.w + x] = v
  }

  count(): number {
    let n = 0
    for (const v of this.data) n += v
    return n
  }

  /** Adds polygons (even-odd inside test per polygon, union across polygons). */
  fillPolygons(polys: Pt[][]): this {
    for (const poly of polys) {
      if (poly.length < 3) continue
      let minY = Infinity
      let maxY = -Infinity
      for (const p of poly) {
        minY = Math.min(minY, p.y)
        maxY = Math.max(maxY, p.y)
      }
      const y0 = Math.max(0, Math.floor(minY))
      const y1 = Math.min(this.h - 1, Math.ceil(maxY))
      for (let y = y0; y <= y1; y++) {
        const cy = y + 0.5
        const xs: number[] = []
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
          const a = poly[i]!
          const b = poly[j]!
          if (a.y > cy !== b.y > cy) xs.push(a.x + ((cy - a.y) * (b.x - a.x)) / (b.y - a.y))
        }
        xs.sort((p, q) => p - q)
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const xa = Math.max(0, Math.ceil(xs[k]! - 0.5))
          const xb = Math.min(this.w - 1, Math.floor(xs[k + 1]! - 0.5))
          for (let x = xa; x <= xb; x++) this.data[y * this.w + x] = 1
        }
      }
    }
    return this
  }

  /** Adds every pixel whose center lies within `width / 2` of the polyline. */
  strokePolyline(pts: Pt[], width: number): this {
    const r = Math.max(0.5, width / 2)
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i]!
      const b = pts[i + 1]!
      const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x) - r))
      const x1 = Math.min(this.w - 1, Math.ceil(Math.max(a.x, b.x) + r))
      const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y) - r))
      const y1 = Math.min(this.h - 1, Math.ceil(Math.max(a.y, b.y) + r))
      const dx = b.x - a.x
      const dy = b.y - a.y
      const len2 = dx * dx + dy * dy || 1
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5
          const py = y + 0.5
          const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / len2))
          if (Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy)) <= r) this.data[y * this.w + x] = 1
        }
      }
    }
    return this
  }

  /** Adds a disc. Tiny discs still produce at least one pixel. */
  fillDisc(cx: number, cy: number, r: number): this {
    if (r < 0.75) {
      this.set(Math.floor(cx), Math.floor(cy))
      return this
    }
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) this.set(x, y)
      }
    }
    return this
  }

  clearDisc(cx: number, cy: number, r: number): this {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) this.set(x, y, 0)
      }
    }
    return this
  }

  /** True for mask pixels with an empty side neighbor. */
  isEdge(x: number, y: number): boolean {
    return this.has(x, y) && (!this.has(x - 1, y) || !this.has(x + 1, y) || !this.has(x, y - 1) || !this.has(x, y + 1))
  }

  /** Removes lone pixels and one pixel spurs so silhouettes stay clean. */
  despeckle(): this {
    const drop: number[] = []
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (!this.has(x, y)) continue
        const n = (this.has(x - 1, y) ? 1 : 0) + (this.has(x + 1, y) ? 1 : 0) + (this.has(x, y - 1) ? 1 : 0) + (this.has(x, y + 1) ? 1 : 0)
        if (n <= 1) drop.push(y * this.w + x)
      }
    }
    for (const i of drop) this.data[i] = 0
    return this
  }
}
