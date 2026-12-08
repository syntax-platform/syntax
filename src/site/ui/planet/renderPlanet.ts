import { Art, RIMTONE, SPEC, addOutline, clamp, cleanup, rimBand, toneColor, type V3 } from './pixelShade'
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
  let gridW = ring ? Math.ceil(baseGrid * RING_GRID_WIDTH) : baseGrid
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

/** A ringed planet's grid is this many sphere grids wide, enough for the ring's outer edge. */
const RING_GRID_WIDTH = 1.84
/** Ring inner and outer radius, in sphere radii. */
export const PLANET_RING_IN = 1.28
export const PLANET_RING_OUT = 1.78

export interface PlanetRenderOptions {
  /** Initials to stamp; empty or omitted draws a clean sphere. */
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
 * Render one frame of a pixel-art Planet into an Art buffer: a lit sphere
 * with a clear day side and night side (a terminator), limb darkening, a
 * rim light on the night edge, a small specular highlight, and a surface map
 * (bands, craters or continents) that turns with the spin. A ringed planet
 * gets one whole 3D ring that tilts and turns, with the sphere hiding the
 * ring behind it and the ring crossing in front of it.
 */
export function renderPlanetArt(opts: PlanetRenderOptions): Art {
  const { initials, palette, metrics, phaseSec, seed, ring, dark } = opts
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

  const art = new Art(W, H)
  const ringCells = ring ? planetRingCells(W, H, cx, cy, r, phaseSec, seed) : null

  // The ring behind the sphere.
  if (ringCells) paintRing(art, ringCells, tones, palette, false)

  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const t = tones[y * W + x]!
      if (t >= 0) art.set(x, y, toneColor(palette, t))
    }
  }

  // Selective-color 1-art-pixel outline using Sema's shared helper.
  addOutline(art, tones, W, H, palette.ramp, 1, dark ? 0 : 0)

  // The ring in front of the sphere.
  if (ringCells) paintRing(art, ringCells, tones, palette, true)

  if (initials) {
    const useLargeFont = r >= 11
    stampInitials(art, initials, cx, cy, useLargeFont, palette.letter, palette.letterShadow)
  }

  return art
}

/** Key light from the upper left and a little in front, so a third of the disc is in shadow. */
const PLANET_KEY: V3 = (() => {
  const v: V3 = [-0.66, -0.5, 0.56]
  const l = Math.hypot(v[0], v[1], v[2])
  return [v[0] / l, v[1] / l, v[2] / l]
})()
const PLANET_HALF: V3 = (() => {
  const v: V3 = [PLANET_KEY[0], PLANET_KEY[1], PLANET_KEY[2] + 1]
  const l = Math.hypot(v[0], v[1], v[2])
  return [v[0] / l, v[1] / l, v[2] / l]
})()

/**
 * Tone for one sphere pixel: Lambert light in five day steps and a night
 * step, a one-step darkening toward the limb, a small specular highlight,
 * then the surface feature moves the pixel one whole step lighter or darker
 * (only darker on the night side, so the terminator stays clean).
 */
export function surfaceTone(n: V3, ao: number): number {
  const d = n[0] * PLANET_KEY[0] + n[1] * PLANET_KEY[1] + n[2] * PLANET_KEY[2]
  const shine = n[0] * PLANET_HALF[0] + n[1] * PLANET_HALF[1] + n[2] * PLANET_HALF[2]
  const feature = ao <= 0.03 ? 1 : ao >= 0.2 ? -1 : 0
  if (shine > 0.975 && feature >= 0) return SPEC
  let base: number
  if (d < -0.06) base = 0
  else if (d < 0.14) base = 1
  else if (d < 0.36) base = 2
  else if (d < 0.6) base = 3
  else if (d < 0.82) base = 4
  else base = 5
  // Limb darkening: the edge of the day side turns away from the viewer.
  if (base >= 2 && n[2] < 0.3) base -= 1
  const step = base <= 1 ? Math.min(0, feature) : feature
  return clamp(base + step, 0, 5)
}

/** One ring cell: 1 = lit band, 2 = second band, 3 = in the planet's shadow; z > 0 is toward the viewer. */
interface PlanetRingCells {
  kind: Uint8Array
  z: Float32Array
}

/**
 * The planet's own ring as a flat annulus in 3D. Its plane tilts and turns
 * slowly (elevation and roll both drift with time, a quarter turn apart), so
 * it reads as a ring in space, not a sticker. Each pixel is tested at four
 * sub-points against the true annulus, so even the thinnest stretch of the
 * ring stays one whole line with no breaks, and every cell gets one colour.
 */
function planetRingCells(
  W: number,
  H: number,
  cx: number,
  cy: number,
  r: number,
  phaseSec: number,
  seed: number,
): PlanetRingCells {
  const kind = new Uint8Array(W * H)
  const z = new Float32Array(W * H)
  const t = phaseSec + (Math.abs(seed) % 97)
  // Elevation of the view above the ring plane (0.32..0.58 rad) and roll of the ring on screen.
  const elev = 0.45 + 0.13 * Math.sin((t / 11) * TAU)
  const roll = AXIAL_TILT + 0.2 * Math.cos((t / 11) * TAU)
  // Ring plane normal: start pointing up the screen (edge-on), tip toward the viewer by elev, roll on screen.
  const ny0 = -Math.cos(elev)
  const nz = Math.sin(elev)
  const nx = -ny0 * Math.sin(roll)
  const ny = ny0 * Math.cos(roll)
  const rIn = r * PLANET_RING_IN
  const rOut = r * PLANET_RING_OUT
  const rMid = r * (PLANET_RING_IN + (PLANET_RING_OUT - PLANET_RING_IN) * 0.55)
  const sub = [0.25, 0.75]
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      let hit = 0
      let hitZ = 0
      let outer = 0
      let shadow = 0
      for (const oy of sub) {
        for (const ox of sub) {
          const dx = x + ox - cx
          const dy = y + oy - cy
          // Where the view ray through (dx, dy) meets the ring plane.
          const pz = -(nx * dx + ny * dy) / nz
          const d = Math.hypot(dx, dy, pz)
          if (d < rIn || d > rOut) continue
          hit += 1
          hitZ += pz
          if (d > rMid) outer += 1
          // In the planet's shadow: behind the sphere along the key light.
          const along = dx * PLANET_KEY[0] + dy * PLANET_KEY[1] + pz * PLANET_KEY[2]
          if (along < 0) {
            const px = dx - along * PLANET_KEY[0]
            const py = dy - along * PLANET_KEY[1]
            const pzz = pz - along * PLANET_KEY[2]
            if (px * px + py * py + pzz * pzz < r * r) shadow += 1
          }
        }
      }
      if (hit === 0) continue
      const k = y * W + x
      kind[k] = shadow * 2 >= hit ? 3 : outer * 2 > hit ? 2 : 1
      z[k] = hitZ / hit
    }
  }
  return { kind, z }
}

function paintRing(
  art: Art,
  cells: PlanetRingCells,
  tones: Int16Array,
  palette: PlanetShadePalette,
  front: boolean,
): void {
  const { kind, z } = cells
  const W = art.w
  const H = art.h
  const r = (Math.min(W, H) / 2)
  for (let k = 0; k < kind.length; k += 1) {
    const c = kind[k]!
    if (c === 0) continue
    const isFront = z[k]! >= 0
    if (isFront !== front) continue
    const onSphere = tones[k]! >= 0
    // Behind the sphere: only where the sphere does not cover it.
    if (!front && onSphere) continue
    if (front && onSphere) {
      // In front of the sphere only where the ring is nearer than the sphere's surface.
      const x = k % W
      const y = (k - x) / W
      const dx = x + 0.5 - W / 2
      const dy = y + 0.5 - H / 2
      const sz = Math.sqrt(Math.max(0, r * r - dx * dx - dy * dy))
      if (z[k]! < sz * 0.2) continue
    }
    art.set(k % W, Math.floor(k / W), c === 3 ? palette.ringDark : c === 2 ? palette.ramp[3]! : palette.ringLit)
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
