import { Art, RIMTONE, addOutline, clamp, cleanup, rimBand, tone, toneColor, type V3 } from './pixelShade'
import type { PlanetShadePalette } from './palette'
import { stampInitials } from './pixelFont'

export interface PlanetRenderMetrics {
  /** Integer CSS pixels per art pixel (1 or 2) so 1x and 2x screens stay crisp. */
  artPx: number
  /** Art grid width in art pixels. */
  gridW: number
  /** Art grid height in art pixels. */
  gridH: number
  /** Rendered canvas CSS width (exact integer multiple of artPx). */
  cssW: number
  /** Rendered canvas CSS height (exact integer multiple of artPx). */
  cssH: number
  /** Sphere radius in art pixels. */
  radius: number
}

/**
 * Resolve integer pixel scaling for a planet diameter (16..72 CSS px).
 * Small planets (<= 28px) use 1 CSS px per art pixel so initials stay legible;
 * larger planets (> 28px) use 2 CSS px per art pixel for chunky pixel art.
 */
export function resolvePlanetMetrics(size: number, ring: boolean): PlanetRenderMetrics {
  const artPx = size <= 28 ? 1 : 2
  const baseGrid = Math.max(16, Math.round(size / artPx))
  let gridW = ring ? Math.ceil(baseGrid * 1.56) : baseGrid
  if (ring && (gridW - baseGrid) % 2 !== 0) {
    gridW += 1
  }
  const gridH = baseGrid
  // Reserve 1 art pixel on each side for the selective-color outline.
  const radius = Math.max(6, baseGrid / 2 - 1.2)
  return {
    artPx,
    gridW,
    gridH,
    cssW: gridW * artPx,
    cssH: gridH * artPx,
    radius,
  }
}

export interface PlanetRenderOptions {
  initials: string
  palette: PlanetShadePalette
  metrics: PlanetRenderMetrics
  phaseSec: number
  seed: number
  highlighted: boolean
  ring: boolean
  dark: boolean
}

const ROTATION_SPEED_Y = 0.68
const ROTATION_SPEED_X = 0.42
const ROTATION_SPEED_Z = 0.31
const TAU = Math.PI * 2

const TEX_W = 64
const TEX_H = 32

interface SpherePixel {
  idx: number
  n: V3
}

interface SphereGeometryCache {
  W: number
  H: number
  pixels: SpherePixel[]
}

const geometryCache = new Map<string, SphereGeometryCache>()
const surfaceMapCache = new Map<number, Float32Array>()
const canvasImageDataCache = new WeakMap<HTMLCanvasElement, ImageData>()

function seededRng(seed: number): () => number {
  let s = (seed ^ 0x9e3779b9) >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function getSurfaceMap(seed: number): Float32Array {
  const cached = surfaceMapCache.get(seed)
  if (cached) return cached

  const rng = seededRng(seed)
  const archetype = Math.abs(seed) % 3
  const map = new Float32Array(TEX_W * TEX_H)

  const bandFreq = 3.2 + rng() * 2.6
  const bandWobble = 0.28 + rng() * 0.35
  const bandPhase = rng() * TAU

  const featureCount = archetype === 0 ? 3 : archetype === 1 ? 6 : 5
  const features = Array.from({ length: featureCount }, () => ({
    u: rng() * TAU,
    lat: (rng() - 0.5) * 2.1,
    rad: archetype === 1 ? 0.24 + rng() * 0.2 : 0.34 + rng() * 0.26,
    strength: archetype === 1 ? 0.32 : rng() > 0.45 ? 0.28 : -0.14,
  }))

  for (let ty = 0; ty < TEX_H; ty += 1) {
    const lat = ((ty + 0.5) / TEX_H - 0.5) * Math.PI
    const cosLat = Math.max(0.25, Math.cos(lat))
    for (let tx = 0; tx < TEX_W; tx += 1) {
      const lon = ((tx + 0.5) / TEX_W) * TAU
      let ao = 0.08

      if (archetype === 0) {
        const wave = Math.sin(lat * bandFreq + Math.sin(lon * 2 + bandPhase) * bandWobble)
        ao = wave > 0.25 ? 0.0 : wave < -0.22 ? 0.28 : 0.1
      } else if (archetype === 2) {
        const swirl =
          Math.sin(lat * 2.4 + Math.cos(lon + bandPhase) * 0.65) * 0.5 +
          Math.cos(lon * 2 - lat * 1.8 + bandPhase) * 0.5
        ao = swirl > 0.2 ? 0.0 : swirl < -0.18 ? 0.26 : 0.09
      } else {
        ao = 0.09 + Math.sin(lat * 2.2 + bandPhase) * 0.04
      }

      for (const f of features) {
        let dLon = lon - f.u
        if (dLon > Math.PI) dLon -= TAU
        if (dLon < -Math.PI) dLon += TAU
        const dLat = lat - f.lat
        const dist = Math.hypot(dLon * cosLat, dLat)
        if (dist < f.rad) {
          if (archetype === 1) {
            ao = dist < f.rad * 0.72 ? Math.min(0.36, ao + f.strength) : Math.max(0, ao - 0.1)
          } else {
            ao = clamp(ao + f.strength, 0, 0.36)
          }
        }
      }

      map[ty * TEX_W + tx] = ao
    }
  }

  surfaceMapCache.set(seed, map)
  return map
}

function getSphereGeometry(W: number, H: number, r: number): SphereGeometryCache {
  const key = `${W}x${H}@${r.toFixed(2)}`
  const cached = geometryCache.get(key)
  if (cached) return cached

  const cx = W / 2
  const cy = H / 2
  const pixels: SpherePixel[] = []

  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const nx = (x + 0.5 - cx) / r
      const ny = (y + 0.5 - cy) / r
      const r2 = nx * nx + ny * ny
      if (r2 > 1) continue

      const nz = Math.sqrt(1 - r2)
      pixels.push({
        idx: y * W + x,
        n: [nx, ny, nz],
      })
    }
  }

  const entry: SphereGeometryCache = { W, H, pixels }
  geometryCache.set(key, entry)
  return entry
}

/**
 * Render one frame of a pixel-art Planet into an Art buffer.
 * Rotates the planet surface in full 3D across X, Y, and Z axes while keeping
 * Sema's lighting pipeline and upright pixel initials crisp.
 */
export function renderPlanetArt(opts: PlanetRenderOptions): Art {
  const { initials, palette, metrics, phaseSec, seed, highlighted, ring, dark } = opts
  const { gridW: W, gridH: H, radius: r } = metrics
  const cx = W / 2
  const cy = H / 2

  const tones = new Int16Array(W * H).fill(-1)
  const geom = getSphereGeometry(W, H, r)
  const surfaceMap = getSurfaceMap(seed)
  const seedPhase = ((Math.abs(seed) % 360) * Math.PI) / 180

  const ay = phaseSec * ROTATION_SPEED_Y + seedPhase
  const ax = phaseSec * ROTATION_SPEED_X * 0.55 + Math.sin(seedPhase) * 0.6
  const az = phaseSec * ROTATION_SPEED_Z * 0.45 + Math.cos(seedPhase) * 0.4

  const cyA = Math.cos(ay)
  const syA = Math.sin(ay)
  const cxA = Math.cos(ax)
  const sxA = Math.sin(ax)
  const czA = Math.cos(az)
  const szA = Math.sin(az)

  const m00 = cyA * czA + syA * sxA * szA
  const m01 = -cyA * szA + syA * sxA * czA
  const m02 = syA * cxA
  const m10 = cxA * szA
  const m11 = cxA * czA
  const m12 = -sxA
  const m20 = -syA * czA + cyA * sxA * szA
  const m21 = syA * szA + cyA * sxA * czA
  const m22 = cyA * cxA

  for (let i = 0; i < geom.pixels.length; i += 1) {
    const px = geom.pixels[i]!
    const [nx, ny, nz] = px.n
    const lx = m00 * nx + m01 * ny + m02 * nz
    const ly = m10 * nx + m11 * ny + m12 * nz
    const lz = m20 * nx + m21 * ny + m22 * nz

    const lat = Math.asin(clamp(ly, -1, 1))
    const lon = Math.atan2(lx, lz)
    const tx = Math.floor((((lon / TAU) % 1 + 1) % 1) * TEX_W) & (TEX_W - 1)
    const ty = Math.min(TEX_H - 1, Math.max(0, Math.floor((lat / Math.PI + 0.5) * TEX_H)))
    const ao = surfaceMap[ty * TEX_W + tx]!
    tones[px.idx] = tone(px.n, ao, true, true)
  }

  cleanup(tones, W, H, 3)
  rimBand(tones, W, H)

  if (highlighted) {
    const boost: number[] = []
    for (let y = 1; y < H - 1; y += 1) {
      for (let x = 1; x < W - 1; x += 1) {
        const idx = y * W + x
        if (tones[idx]! >= 0 && tones[idx]! <= 3) {
          if (tones[idx + 1] === RIMTONE || tones[idx - W] === RIMTONE) {
            boost.push(idx)
          }
        }
      }
    }
    for (const idx of boost) {
      tones[idx] = RIMTONE
    }
  }

  const art = new Art(W, H)

  const ringRoll = -0.26 + Math.sin(phaseSec * 0.35 + seedPhase) * 0.25
  const ringPitchSin = Math.max(0.24, Math.abs(Math.sin(0.42 + Math.cos(phaseSec * 0.28 + seedPhase) * 0.18)))

  if (ring) {
    paintRingHalf(art, tones, W, H, cx, cy, r, palette, false, ringRoll, ringPitchSin)
  }

  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const t = tones[y * W + x]!
      if (t >= 0) {
        art.set(x, y, toneColor(palette, t))
      }
    }
  }

  addOutline(art, tones, W, H, palette.ramp, 1, dark ? 0 : 0)

  if (ring) {
    paintRingHalf(art, tones, W, H, cx, cy, r, palette, true, ringRoll, ringPitchSin)
  }

  const useLargeFont = r >= 11
  stampInitials(art, initials, cx, cy, useLargeFont, palette.letter, palette.letterShadow)

  return art
}

function paintRingHalf(
  art: Art,
  tones: Int16Array,
  W: number,
  H: number,
  cx: number,
  cy: number,
  r: number,
  palette: PlanetShadePalette,
  front: boolean,
  roll: number,
  pitchSin: number,
): void {
  const cosRoll = Math.cos(roll)
  const sinRoll = Math.sin(roll)
  const rIn = r * 1.16
  const rOut = r * 1.46
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const dx = x + 0.5 - cx
      const dy = y + 0.5 - cy
      const rx = dx * cosRoll - dy * sinRoll
      const ry = dx * sinRoll + dy * cosRoll
      const rz = ry / pitchSin
      const isFront = rz >= 0
      if (isFront !== front) continue

      const dist = Math.hypot(rx, rz)
      if (dist < rIn || dist > rOut) continue
      if (!front && tones[y * W + x]! >= 0) continue

      const litSide = rx < r * 0.25
      art.set(x, y, litSide ? palette.ringLit : palette.ringDark)
    }
  }
}

/** Paint a rendered Art sprite onto a canvas context, reusing ImageData to avoid GC churn. */
export function drawPlanetToCanvas(canvas: HTMLCanvasElement, art: Art): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  if (canvas.width !== art.w || canvas.height !== art.h) {
    canvas.width = art.w
    canvas.height = art.h
  }
  let image = canvasImageDataCache.get(canvas)
  if (!image || image.width !== art.w || image.height !== art.h) {
    image = ctx.createImageData(art.w, art.h)
    canvasImageDataCache.set(canvas, image)
  }
  art.put(ctx, image)
}
