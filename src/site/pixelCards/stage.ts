import { mixRgb, type PixelPalette, type RGB } from './palette'

export const STAGE_W = 96
export const STAGE_H = 72
export const PORTRAIT_W = 96
export const PORTRAIT_H = 134

const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
] as const

export function bayer(x: number, y: number): number {
  return (BAYER4[((y & 3) << 2) | (x & 3)]! + 0.5) / 16
}

export function clamp(v: number, lo = 0, hi = 1): number {
  return v < lo ? lo : v > hi ? hi : v
}

export type V3 = [number, number, number]

function norm3(x: number, y: number, z: number): V3 {
  const len = Math.hypot(x, y, z) || 1
  return [x / len, y / len, z / len]
}

function dot3(a: V3, b: V3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

const backdropCache = new Map<string, Uint8ClampedArray>()

export class PixelStage {
  readonly w: number
  readonly h: number
  readonly pixels: Uint8ClampedArray
  readonly depth: Float32Array
  readonly mask: Uint8Array
  readonly shade: Uint8Array
  /** Vertical scene offset when rendering a 96x72 composition onto a tall 96x134 portrait canvas. */
  oy = 0
  /** True when user is actively steering light on this specific stage (bypasses static backdrop cache). */
  liveLight = false
  /**
   * The object alone, with no room around it: the wall and floor stay see-through and a shadow is a see-through dark,
   * so the picture can stand on a lesson tile's own coloured wall.
   */
  bare = false

  constructor(w = STAGE_W, h = STAGE_H) {
    this.w = w
    this.h = h
    this.pixels = new Uint8ClampedArray(w * h * 4)
    this.depth = new Float32Array(w * h)
    this.mask = new Uint8Array(w * h)
    this.shade = new Uint8Array(w * h)
  }

  /** Normalized 3-point lighting vectors (dynamically updated by pointer tilt!). */
  keyLight: V3 = norm3(-0.52, -0.66, 0.72)
  fillLight: V3 = norm3(0.45, 0.68, 0.42)
  rimLight: V3 = norm3(0.78, -0.35, -0.25)
  halfVec: V3 = norm3(-0.35, -0.45, 0.82)

  setLightOffset(lx: number, ly: number, active = false): void {
    this.liveLight = active
    // Shift key light smoothly with user pointer (-1..1) so 3D pixel shading reacts live!
    const kx = -0.46 + clamp(lx, -1, 1) * 0.58
    const ky = -0.58 + clamp(ly, -1, 1) * 0.48
    const kz = 0.74
    this.keyLight = norm3(kx, ky, kz)
    this.halfVec = norm3(this.keyLight[0] * 0.65, this.keyLight[1] * 0.65, this.keyLight[2] + 0.7)
    this.rimLight = norm3(-this.keyLight[0] * 0.9, -0.3, -0.22)
  }

  clear(): void {
    this.depth.fill(-1e5)
    this.mask.fill(0)
    this.shade.fill(0)
  }

  setBgPixel(x: number, y: number, c: RGB): void {
    const ix = x | 0
    const iy = y | 0
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return
    const o = (iy * this.w + ix) * 4
    this.pixels[o] = c[0]
    this.pixels[o + 1] = c[1]
    this.pixels[o + 2] = c[2]
    this.pixels[o + 3] = 255
  }

  /** Blend a pixel over existing background (for cast shadows, light beams, additive glow). */
  blendBgPixel(x: number, y: number, c: RGB, alpha: number, additive = false): void {
    const ix = x | 0
    const iy = (y + this.oy) | 0
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return
    const o = (iy * this.w + ix) * 4
    if (this.bare && this.pixels[o + 3]! < 255) {
      // Nothing under it yet: the shadow or glow is laid down as see-through colour.
      this.pixels[o] = c[0]
      this.pixels[o + 1] = c[1]
      this.pixels[o + 2] = c[2]
      this.pixels[o + 3] = Math.min(254, Math.round(this.pixels[o + 3]! + alpha * (additive ? 150 : 120)))
      return
    }
    if (additive) {
      this.pixels[o] = Math.min(255, Math.round(this.pixels[o]! + c[0] * alpha))
      this.pixels[o + 1] = Math.min(255, Math.round(this.pixels[o + 1]! + c[1] * alpha))
      this.pixels[o + 2] = Math.min(255, Math.round(this.pixels[o + 2]! + c[2] * alpha))
    } else {
      const inv = 1 - alpha
      this.pixels[o] = Math.round(this.pixels[o]! * inv + c[0] * alpha)
      this.pixels[o + 1] = Math.round(this.pixels[o + 1]! * inv + c[1] * alpha)
      this.pixels[o + 2] = Math.round(this.pixels[o + 2]! * inv + c[2] * alpha)
    }
  }

  /** Plot a Z-buffered foreground 3D pixel with shade level for selective outlines. */
  plot3D(x: number, y: number, z: number, c: RGB, shadeLvl: number, matId = 1): void {
    const ix = x | 0
    const iy = (y + this.oy) | 0
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return
    const idx = iy * this.w + ix
    if (z < this.depth[idx]!) return
    this.depth[idx] = z
    this.mask[idx] = matId
    this.shade[idx] = shadeLvl
    const o = idx * 4
    this.pixels[o] = c[0]
    this.pixels[o + 1] = c[1]
    this.pixels[o + 2] = c[2]
    this.pixels[o + 3] = 255
  }

  /** Evaluate 3-point 3D shading against any palette ramp, with ordered Bayer dithering between steps! */
  shadeRamp(
    x: number,
    y: number,
    n: V3,
    ramp: readonly RGB[],
    opts?: { ao?: number; glossy?: boolean; specColor?: RGB; rimColor?: RGB; dither?: number },
  ): { color: RGB; level: number } {
    const ao = opts?.ao ?? 0
    const ditherAmt = opts?.dither ?? 0.28
    const ndl = dot3(n, this.keyLight)
    const key = Math.pow(clamp((ndl + 0.34) / 1.34), 1.15)
    const fill = clamp(dot3(n, this.fillLight)) * 0.22
    const sky = (0.5 - 0.5 * n[1]) * 0.14
    const lit = clamp((key * 0.84 + fill + sky) * (1 - ao * 0.62))

    if (opts?.glossy) {
      const spec = dot3(n, this.halfVec)
      if (spec > 0.945) {
        return { color: opts.specColor ?? [255, 255, 255], level: 7 }
      }
    }

    const edge = 1 - clamp(n[2])
    if (opts?.rimColor && ndl < 0.2 && edge > 0.68 && dot3(n, this.rimLight) > 0.42) {
      return { color: opts.rimColor, level: 6 }
    }

    const maxIdx = ramp.length - 1
    const scaled = lit * maxIdx
    const baseIdx = Math.floor(scaled)
    const frac = scaled - baseIdx
    const stepped =
      frac > 0.5 - ditherAmt && bayer(x, y) < (frac - (0.5 - ditherAmt)) / (2 * ditherAmt)
        ? Math.min(maxIdx, baseIdx + 1)
        : baseIdx
    const level = Math.round((stepped / Math.max(1, maxIdx)) * 7)
    return { color: ramp[stepped]!, level }
  }

  /**
   * Atmospheric studio backdrop: Bayer-dithered radial spotlight on the wall +
   * crisp horizon step onto a lit studio floor plane!
   */
  drawStudioBackdrop(pal: PixelPalette, floorY = 54, opts?: { grid?: boolean; space?: boolean }): void {
    if (this.bare) {
      this.pixels.fill(0)
      return
    }
    const effFloorY = opts?.space || floorY >= 72 ? this.h : floorY + this.oy
    const cacheKey = !this.liveLight
      ? `${this.w}x${this.h}:${effFloorY}:${this.oy}:${opts?.grid ? 1 : 0}:${opts?.space ? 1 : 0}:${pal.wallLit.join(',')}:${pal.wallDeep.join(',')}`
      : null

    if (cacheKey) {
      const cached = backdropCache.get(cacheKey)
      if (cached) {
        this.pixels.set(cached)
        return
      }
    }

    const lx = this.w * 0.5 + this.keyLight[0] * 18
    const ly = (this.h > 90 ? 44 : this.h * 0.28) + this.keyLight[1] * 10

    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const b = bayer(x, y)
        if (y < effFloorY || opts?.space) {
          const dx = (x - lx) / (this.w * 0.68)
          const dy = (y - ly) / (this.h * 0.66)
          const dist = clamp(Math.hypot(dx, dy))
          let c: RGB
          if (dist < 0.34) {
            c = pal.wallLit
          } else if (dist < 0.52) {
            const t = (dist - 0.34) / 0.18
            c = t > b ? pal.wallMid : pal.wallLit
          } else if (dist < 0.76) {
            c = pal.wallMid
          } else if (dist < 0.94) {
            const t = (dist - 0.76) / 0.18
            c = t > b ? pal.wallDeep : pal.wallMid
          } else {
            c = pal.wallDeep
          }
          this.setBgPixel(x, y, c)
        } else {
          const dy = (y - effFloorY) / Math.max(1, this.h - effFloorY)
          const dx = Math.abs(x - this.w * 0.5) / (this.w * 0.58)
          const fall = clamp(dy * 0.62 + dx * 0.44)
          let c: RGB
          if (fall < 0.36) c = pal.floorLit
          else if (fall < 0.62) c = (fall - 0.36) / 0.26 > b ? pal.floorMid : pal.floorLit
          else c = pal.floorMid
          this.setBgPixel(x, y, c)
        }
      }
    }

    const savedOy = this.oy
    this.oy = 0

    // Crisp 1px horizon lip where wall meets floor
    if (!opts?.space && effFloorY < this.h) {
      for (let x = 0; x < this.w; x++) {
        this.blendBgPixel(x, effFloorY, pal.wallLit, 0.24)
      }
    }

    // Optional clean orthographic drafting grid across the entire canvas!
    if (opts?.grid) {
      const majorY = 40 + savedOy
      for (let x = 8; x < this.w; x += 8) {
        const isMajor = x === 48
        for (let y = 4; y < this.h - 4; y++) {
          if (y % 2 === 0 || isMajor) {
            this.blendBgPixel(x, y, isMajor ? pal.gridMajor : pal.gridLine, isMajor ? 0.42 : 0.24)
          }
        }
      }
      for (let y = 8; y < this.h; y += 8) {
        const isMajor = Math.abs(y - majorY) < 4
        for (let x = 4; x < this.w - 4; x++) {
          if (x % 2 === 0 || isMajor) {
            this.blendBgPixel(x, y, isMajor ? pal.gridMajor : pal.gridLine, isMajor ? 0.42 : 0.24)
          }
        }
      }
    }

    this.oy = savedOy
    if (cacheKey) {
      backdropCache.set(cacheKey, new Uint8ClampedArray(this.pixels))
    }
  }

  /** Soft Bayer-dithered directional ground shadow underneath a floating 3D object. */
  drawCastShadow(cx: number, cy: number, rx: number, ry: number, pal: PixelPalette, strength = 0.75): void {
    const x0 = Math.max(0, Math.floor(cx - rx - 1))
    const x1 = Math.min(this.w - 1, Math.ceil(cx + rx + 1))
    const y0 = Math.max(0, Math.floor(cy - ry - 1))
    const y1 = Math.min(this.h - 1, Math.ceil(cy + ry + 1))
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x - cx) / rx
        const ny = (y - cy) / ry
        const d = Math.hypot(nx, ny)
        if (d >= 1) continue
        const alpha = (1 - d * d) * strength
        if (alpha > bayer(x, y) * 0.92) {
          this.blendBgPixel(x, y, pal.floorShadow, 0.62)
        }
      }
    }
  }

  /**
   * LASER-STRAIGHT 3D Cylindrical Tube Line!
   * Solves crooked/jaggy Bresenham lines completely: evaluates exact analytic distance
   * from every pixel to the segment, computes cylindrical 3D normals across the tube width,
   * and shades it with the 3-point light rig!
   */
  drawTubeLine(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    radius: number,
    ramp: readonly RGB[],
    zBase: number,
    opts?: { glossy?: boolean; specColor?: RGB; matId?: number; shadowPal?: PixelPalette; shadowOffset?: [number, number] },
  ): void {
    const dx = x1 - x0
    const dy = y1 - y0
    const lenSq = dx * dx + dy * dy || 1
    const len = Math.sqrt(lenSq)
    // Unit perpendicular vector pointing "up-left" across the tube
    const px = -dy / len
    const py = dx / len

    // Optional crisp cast shadow underneath the tube
    if (opts?.shadowPal) {
      const [sx, sy] = opts.shadowOffset ?? [2, 4]
      const minX = Math.max(0, Math.floor(Math.min(x0, x1) + sx - radius - 1))
      const maxX = Math.min(this.w - 1, Math.ceil(Math.max(x0, x1) + sx + radius + 1))
      const minY = Math.max(0, Math.floor(Math.min(y0, y1) + sy - radius - 1))
      const maxY = Math.min(this.h - 1, Math.ceil(Math.max(y0, y1) + sy + radius + 1))
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const t = clamp(((x - (x0 + sx)) * dx + (y - (y0 + sy)) * dy) / lenSq)
          const cx = x0 + sx + t * dx
          const cy = y0 + sy + t * dy
          const d = Math.hypot(x - cx, y - cy)
          if (d <= radius * 1.05 && (1 - d / (radius * 1.15)) > bayer(x, y) * 0.7) {
            this.blendBgPixel(x, y, opts.shadowPal.floorShadow, 0.5)
          }
        }
      }
    }

    const minX = Math.max(0, Math.floor(Math.min(x0, x1) - radius - 1))
    const maxX = Math.min(this.w - 1, Math.ceil(Math.max(x0, x1) + radius + 1))
    const minY = Math.max(0, Math.floor(Math.min(y0, y1) - radius - 1))
    const maxY = Math.min(this.h - 1, Math.ceil(Math.max(y0, y1) + radius + 1))
    const matId = opts?.matId ?? 1

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const t = clamp(((x - x0) * dx + (y - y0) * dy) / lenSq)
        const cx = x0 + t * dx
        const cy = y0 + t * dy
        const ox = x - cx
        const oy = y - cy
        const d = Math.hypot(ox, oy)
        if (d > radius) continue

        // True cylindrical 3D normal across the tube cross-section
        const side = (ox * px + oy * py) / Math.max(0.01, radius)
        const nz = Math.sqrt(Math.max(0.05, 1 - Math.min(0.95, (d / radius) ** 2)))
        const n = norm3(px * side, py * side, nz)
        const { color, level } = this.shadeRamp(x, y, n, ramp, {
          glossy: opts?.glossy ?? true,
          specColor: opts?.specColor,
          dither: 0.16,
        })
        this.plot3D(x, y, zBase + nz * radius, color, level, matId)
      }
    }
  }

  /** True analytic 3D shaded pixel sphere with optional rotating latitude bands / craters. */
  drawSphere3D(
    cx: number,
    cy: number,
    cz: number,
    r: number,
    ramp: readonly RGB[],
    opts?: {
      glossy?: boolean
      specColor?: RGB
      rimColor?: RGB
      matId?: number
      bandSpin?: number
      bandFreq?: number
    },
  ): void {
    const x0 = Math.max(0, Math.floor(cx - r - 1))
    const x1 = Math.min(this.w - 1, Math.ceil(cx + r + 1))
    const y0 = Math.max(0, Math.floor(cy - r - 1))
    const y1 = Math.min(this.h - 1, Math.ceil(cy + r + 1))
    const matId = opts?.matId ?? 1

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x - cx) / r
        const ny = (y - cy) / r
        const d2 = nx * nx + ny * ny
        if (d2 > 1) continue
        const nz = Math.sqrt(Math.max(0, 1 - d2))
        let ao = 0
        if (opts?.bandSpin !== undefined) {
          const lon = Math.atan2(nx, nz) + opts.bandSpin
          const freq = opts.bandFreq ?? 5.5
          const wave = Math.sin(ny * freq + Math.sin(lon * 2) * 0.45)
          ao = wave > 0.25 ? 0 : wave < -0.25 ? 0.34 : 0.14
        }
        const { color, level } = this.shadeRamp(x, y, [nx, ny, nz], ramp, {
          ao,
          glossy: opts?.glossy ?? true,
          specColor: opts?.specColor,
          rimColor: opts?.rimColor,
        })
        this.plot3D(x, y, cz + nz * r, color, level, matId)
      }
    }
  }

  /** True Z-buffered tilted 3D orbital ring (back passes cleanly behind planet, front wraps in front!). */
  drawRing3D(
    cx: number,
    cy: number,
    cz: number,
    rxIn: number,
    rxOut: number,
    ryRatio: number,
    tiltRad: number,
    ramp: readonly RGB[],
    matId = 2,
  ): void {
    const cosT = Math.cos(tiltRad)
    const sinT = Math.sin(tiltRad)
    const bound = Math.ceil(rxOut + 2)
    const x0 = Math.max(0, Math.floor(cx - bound))
    const x1 = Math.min(this.w - 1, Math.ceil(cx + bound))
    const y0 = Math.max(0, Math.floor(cy - bound))
    const y1 = Math.min(this.h - 1, Math.ceil(cy + bound))

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx
        const dy = y - cy
        const lx = dx * cosT + dy * sinT
        const ly = (-dx * sinT + dy * cosT) / ryRatio
        const rad = Math.hypot(lx, ly)
        if (rad < rxIn || rad > rxOut) continue

        // True depth along the tilted ring plane: front half (ly > 0) has positive z!
        const z = cz + ly * 0.92
        const band = Math.sin(((rad - rxIn) / Math.max(0.1, rxOut - rxIn)) * Math.PI)
        const n = norm3(lx / rxOut * 0.3, -0.75, 0.65)
        const { color, level } = this.shadeRamp(x, y, n, ramp, {
          ao: 0.32 - band * 0.32,
          dither: 0.2,
        })
        this.plot3D(x, y, z, color, level, matId)
      }
    }
  }

  /**
   * 3D Extruded Beveled Box (lit top face, crisp front face with beveled highlight edge,
   * deeper right side extrusion!) for dice, speakers, sorting bars, logic chips, right-angle locks!
   */
  drawBevelBox3D(
    x: number,
    y: number,
    w: number,
    h: number,
    extX: number,
    extY: number,
    zFront: number,
    ramp: readonly RGB[],
    opts?: { radius?: number; matId?: number; rimColor?: RGB; topLightBoost?: number },
  ): void {
    const r = opts?.radius ?? 2
    const matId = opts?.matId ?? 1
    const ix = Math.round(x)
    const iy = Math.round(y)
    const iw = Math.round(w)
    const ih = Math.round(h)

    const inRoundRect = (px: number, py: number, rx0: number, ry0: number, rw: number, rh: number, rad: number) => {
      const lx = px - rx0
      const ly = py - ry0
      if (lx < 0 || ly < 0 || lx >= rw || ly >= rh) return false
      if (rad <= 0) return true
      const cx = lx < rad ? rad : lx > rw - 1 - rad ? rw - 1 - rad : lx
      const cy = ly < rad ? rad : ly > rh - 1 - rad ? rh - 1 - rad : ly
      return Math.hypot(lx - cx, ly - cy) <= rad + 0.35
    }

    // 1. Extruded Side / Top thickness (drawn slightly behind front face in Z)
    const steps = Math.max(Math.abs(extX), Math.abs(extY))
    for (let s = steps; s >= 1; s--) {
      const ox = Math.round((extX * s) / Math.max(1, steps))
      const oy = Math.round((extY * s) / Math.max(1, steps))
      const zSlice = zFront - s * 0.5
      // The next slice in (or, for the last slice, the front face) is drawn later and always nearer, so a pixel it
      // covers ends up its colour whatever this slice puts there: that pixel is left to it. Same pixels, less work.
      const nearOx = s > 1 ? Math.round((extX * (s - 1)) / Math.max(1, steps)) : 0
      const nearOy = s > 1 ? Math.round((extY * (s - 1)) / Math.max(1, steps)) : 0
      for (let py = iy + oy; py < iy + oy + ih; py++) {
        for (let px = ix + ox; px < ix + ox + iw; px++) {
          if (!inRoundRect(px, py, ix + ox, iy + oy, iw, ih, r)) continue
          if (inRoundRect(px, py, ix + nearOx, iy + nearOy, iw, ih, r)) continue
          // Determine if this extruded sliver is on the top (bright!) or right/bottom side (shaded!)
          const isTopEdge = oy < 0 && py < iy + 2
          const n: V3 = isTopEdge ? norm3(-0.25, -0.92, 0.35) : norm3(0.82, 0.38, 0.32)
          const { color, level } = this.shadeRamp(px, py, n, ramp, {
            ao: isTopEdge ? 0 : 0.28,
            dither: 0.2,
          })
          this.plot3D(px, py, zSlice, color, level, matId)
        }
      }
    }

    // 2. Front Face with subtle 1px beveled normal cushion at borders!
    for (let py = iy; py < iy + ih; py++) {
      for (let px = ix; px < ix + iw; px++) {
        if (!inRoundRect(px, py, ix, iy, iw, ih, r)) continue
        const dl = px - ix
        const dr = ix + iw - 1 - px
        const dt = py - iy
        const db = iy + ih - 1 - py
        let nx = 0
        let ny = 0
        if (dl === 0) nx -= 0.55
        if (dr === 0) nx += 0.55
        if (dt === 0) ny -= 0.65
        if (db === 0) ny += 0.55
        // Gentle micro-curvature across the face so light breathes across it
        nx += ((px - (ix + iw / 2)) / Math.max(1, iw)) * 0.22
        ny += ((py - (iy + ih / 2)) / Math.max(1, ih)) * 0.22
        const n = norm3(nx, ny, 0.92)
        const { color, level } = this.shadeRamp(px, py, n, ramp, {
          ao: 0.04,
          glossy: dt === 0 && dl <= 2,
          rimColor: opts?.rimColor,
          dither: 0.22,
        })
        this.plot3D(px, py, zFront, color, level, matId)
      }
    }
  }

  /** Soft additive pixel light bloom / halo around luminous focal points. */
  drawGlow(cx: number, cy: number, radius: number, color: RGB, intensity = 0.55): void {
    const x0 = Math.max(0, Math.floor(cx - radius))
    const x1 = Math.min(this.w - 1, Math.ceil(cx + radius))
    const y0 = Math.max(0, Math.floor(cy - radius))
    const y1 = Math.min(this.h - 1, Math.ceil(cy + radius))
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x - cx, y - cy) / radius
        if (d >= 1) continue
        const falloff = (1 - d) * (1 - d) * intensity
        // Quantized pixel bloom using ordered Bayer dither for authentic retro-modern glow!
        if (falloff > bayer(x, y) * 0.55) {
          this.blendBgPixel(x, y, color, falloff * 0.72, true)
        }
      }
    }
  }

  /** Crisp 4-point pixel diamond sparkle. */
  drawSparkle(cx: number, cy: number, reach: number, core: RGB, glow?: RGB): void {
    const ix = Math.round(cx)
    const iy = Math.round(cy)
    const r = Math.max(1, Math.round(reach))
    if (glow) {
      for (let d = -r; d <= r; d++) {
        this.blendBgPixel(ix + d, iy, glow, 0.75, true)
        this.blendBgPixel(ix, iy + d, glow, 0.75, true)
      }
    }
    const ay = iy + this.oy
    this.setBgPixel(ix, ay, core)
    if (r >= 2) {
      this.setBgPixel(ix - 1, ay, core)
      this.setBgPixel(ix + 1, ay, core)
      this.setBgPixel(ix, ay - 1, core)
      this.setBgPixel(ix, ay + 1, core)
    }
  }

  /**
   * Automatic 1px Selective-Color Outline (`sel-out`) around all 3D foreground objects!
   * Lit top edges receive a refined mid-dark outline; shadowed undersides receive the deepest cool outline.
   */
  applySelOut(pal: PixelPalette): void {
    const darkOutline = pal.ramp[0]
    const midOutline = pal.ramp[1]
    const toDraw: { x: number; y: number; color: RGB }[] = []

    for (let y = 1; y < this.h - 1; y++) {
      for (let x = 1; x < this.w - 1; x++) {
        const idx = y * this.w + x
        if (this.mask[idx]! > 0) continue
        const nL = this.mask[idx - 1]! > 0 ? this.shade[idx - 1]! : -1
        const nR = this.mask[idx + 1]! > 0 ? this.shade[idx + 1]! : -1
        const nU = this.mask[idx - this.w]! > 0 ? this.shade[idx - this.w]! : -1
        const nD = this.mask[idx + this.w]! > 0 ? this.shade[idx + this.w]! : -1
        const best = Math.max(nL, nR, nU, nD)
        if (best < 0) continue
        toDraw.push({ x, y, color: best >= 5 ? midOutline : darkOutline })
      }
    }

    for (const pt of toDraw) {
      this.setBgPixel(pt.x, pt.y, pt.color)
    }
  }

  /**
   * Pixel-Crisp Earned Light & Rare Card Atmosphere!
   * Catches the lit 3D ridges of foreground objects with a subtle pearlescent sweep
   * and drifts gentle ambient light & twinkling pixel starlight across rare scenes.
   */
  applyFoilEffect(t: number, pointerX: number | null): void {
    const savedOy = this.oy
    this.oy = 0
    const sweep =
      pointerX !== null
        ? 0.14 + pointerX * 0.72
        : 0.5 + 0.4 * Math.sin(t * 0.65)

    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const diag = (x / this.w) * 0.68 + (y / this.h) * 0.46
        const dist = Math.abs(diag - sweep)
        if (dist > 0.2) continue

        const idx = y * this.w + x
        const isObj = this.mask[idx]! > 0
        const sh = this.shade[idx]!

        // Stronger specular gleam on lit 3D foreground ridges, whisper-soft light shaft on backdrop
        const falloff = 1 - dist / 0.2
        const strength = isObj
          ? (sh >= 4 ? falloff * falloff * 0.42 : falloff * 0.12)
          : falloff * falloff * 0.16

        if (strength < bayer(x, y) * 0.22) continue

        const phase = (diag - sweep + 0.2) / 0.4
        const col: RGB =
          phase < 0.34
            ? [255, 238, 178]
            : phase < 0.68
              ? [186, 240, 255]
              : [255, 206, 236]
        this.blendBgPixel(x, y, col, strength, true)
      }
    }

    this.oy = savedOy
  }

  /** Fast zero-GC blit to a 96x72 HTMLCanvasElement. */
  blit(ctx: CanvasRenderingContext2D, imageData: ImageData): void {
    imageData.data.set(this.pixels)
    ctx.putImageData(imageData, 0, 0)
  }
}

export { mixRgb }
