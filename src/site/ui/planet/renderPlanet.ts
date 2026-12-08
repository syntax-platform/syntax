import { Art, BOUNCE, RIMTONE, SPEC, addOutline, clamp, cleanup, rimBand, tone, toneColor, type V3 } from './pixelShade'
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

const AXIAL_TILT = -0.26
const COS_TILT = Math.cos(AXIAL_TILT)
const SIN_TILT = Math.sin(AXIAL_TILT)
const RING_PITCH_SIN = Math.sin(0.36)
const ROTATION_SPEED_RAD_PER_SEC = 0.62
const TAU = Math.PI * 2

const TEX_W = 64
const TEX_H = 32

interface SpherePixel {
  idx: number
  n: V3
  baseU: number
  texRowOffset: number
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

/**
 * Generate a deterministic equirectangular surface shading map (TEX_W x TEX_H)
 * seeded from the category id. Produces distinct bands, craters, or spots so
 * every category planet shows a clear, stable 3D pixel-art spin.
 */
function getSurfaceMap(seed: number): Float32Array {
  const cached = surfaceMapCache.get(seed)
  if (cached) return cached

  const rng = seededRng(seed)
  const archetype = Math.abs(seed) % 3 // 0 = banded gas giant, 1 = cratered rocky, 2 = spotted/continents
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
            // Crater: darker bowl with a subtle bright rim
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
      const lx = nx * COS_TILT - ny * SIN_TILT
      const ly = nx * SIN_TILT + ny * COS_TILT
      const lat = Math.asin(clamp(ly, -1, 1))
      const lon = Math.atan2(lx, nz)

      const ty = Math.min(TEX_H - 1, Math.max(0, Math.floor(((lat / Math.PI) + 0.5) * TEX_H)))
      const baseU = ((lon / TAU) % 1 + 1) % 1

      pixels.push({
        idx: y * W + x,
        n: [nx, ny, nz],
        baseU,
        texRowOffset: ty * TEX_W,
      })
    }
  }

  const entry: SphereGeometryCache = { W, H, pixels }
  geometryCache.set(key, entry)
  return entry
}

/**
 * Render one frame of a pixel-art Planet into an Art buffer.
 * Reuses Sema's shading pipeline (tone, rimBand, toneColor, cleanup, addOutline).
 */
export function renderPlanetArt(opts: PlanetRenderOptions): Art {
  const { initials, palette, metrics, phaseSec, seed, highlighted, ring, dark } = opts
  const { gridW: W, gridH: H, radius: r } = metrics
  const cx = W / 2
  const cy = H / 2

  const tones = new Int16Array(W * H).fill(-1)
  const geom = getSphereGeometry(W, H, r)
  const surfaceMap = getSurfaceMap(seed)
  const seedShift = (Math.abs(seed) % 360) / 360
  const uShift = (((phaseSec * ROTATION_SPEED_RAD_PER_SEC) / TAU + seedShift) % 1 + 1) % 1

  for (let i = 0; i < geom.pixels.length; i += 1) {
    const px = geom.pixels[i]!
    const u = px.baseU + uShift
    const tx = Math.floor((u >= 1 ? u - 1 : u) * TEX_W) & (TEX_W - 1)
    const ao = surfaceMap[px.texRowOffset + tx]!
    tones[px.idx] = surfaceTone(px.n, ao)
  }

  cleanup(tones, W, H, 3)
  rimBand(tones, W, H)

  // Highlighted state strengthens the rim crescent by lifting adjacent shadowed edge pixels.
  if (highlighted) {
    const boost: number[] = []
    for (let y = 1; y < H - 1; y += 1) {
      for (let x = 1; x < W - 1; x += 1) {
        const idx = y * W + x
        if (tones[idx]! >= 0 && tones[idx]! <= 3) {
          if (
            tones[idx + 1] === RIMTONE ||
            tones[idx - W] === RIMTONE
          ) {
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

  // Back half of the planetary ring (behind the sphere).
  if (ring) {
    paintRingHalf(art, tones, W, H, cx, cy, r, palette, false)
  }

  // Paint shaded sphere pixels.
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const t = tones[y * W + x]!
      if (t >= 0) {
        art.set(x, y, toneColor(palette, t))
      }
    }
  }

  // Selective-color 1-art-pixel outline using Sema's shared helper.
  addOutline(art, tones, W, H, palette.ramp, 1, dark ? 0 : 0)

  // Front half of the planetary ring (crosses in front of the lower hemisphere).
  if (ring) {
    paintRingHalf(art, tones, W, H, cx, cy, r, palette, true)
  }

  // Crisp pixel initials centered on the sphere (drawn on top, never turning with the surface).
  const useLargeFont = r >= 11
  stampInitials(art, initials, cx, cy, useLargeFont, palette.letter, palette.letterShadow)

  return art
}

/**
 * Light the sphere, then move each pixel a whole ramp step lighter or darker
 * by its surface feature (band, crater, continent). Small ao shifts alone sat
 * inside one broad tone, so the surface and its spin barely showed; whole
 * steps make every band read and visibly travel across the planet.
 */
function surfaceTone(n: V3, ao: number): number {
  const base = tone(n, 0, true, true)
  if (base === SPEC || base === RIMTONE || base === BOUNCE) {
    // Keep the shine and rim, except where a dark feature passes under them.
    return ao >= 0.2 && base === SPEC ? 4 : base
  }
  const band = ao <= 0.03 ? 1 : ao >= 0.2 ? -1 : 0
  // The night side only darkens; lifting it would flatten the terminator.
  const step = base <= 1 ? Math.min(0, band) : band
  return clamp(base + step, 0, 5)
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
): void {
  const rIn = r * 1.16
  const rOut = r * 1.46
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const dx = x + 0.5 - cx
      const dy = y + 0.5 - cy
      const rx = dx * COS_TILT - dy * SIN_TILT
      const ry = dx * SIN_TILT + dy * COS_TILT
      const rz = ry / RING_PITCH_SIN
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
