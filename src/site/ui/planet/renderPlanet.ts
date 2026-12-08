import { Art, cleanup } from '../../sema/pixel/art'
import { clamp, type V3 } from '../../sema/pixel/math'
import { RIMTONE, addOutline, rimBand, tone, toneColor } from '../../sema/pixel/shade'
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
const ROTATION_SPEED_RAD_PER_SEC = 0.36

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
  const seedPhase = ((seed % 360) * Math.PI) / 180
  const spinAngle = phaseSec * ROTATION_SPEED_RAD_PER_SEC + seedPhase

  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const nx = (x + 0.5 - cx) / r
      const ny = (y + 0.5 - cy) / r
      const r2 = nx * nx + ny * ny
      if (r2 > 1) continue

      const nz = Math.sqrt(1 - r2)
      const n: V3 = [nx, ny, nz]

      // Rotate into tilted planet-local coordinates for 3D drifting bands and spots.
      const lx = nx * COS_TILT - ny * SIN_TILT
      const ly = nx * SIN_TILT + ny * COS_TILT
      const lat = Math.asin(clamp(ly, -1, 1))
      const lon = Math.atan2(lx, nz) + spinAngle

      const band = Math.sin(lat * 4.4 + Math.sin(lon * 2.0 + seedPhase) * 0.38)
      const spotA = Math.cos(lon - 0.7) * Math.cos(lat * 2.2 - 0.3)
      const spotB = Math.cos(lon + 2.1) * Math.cos(lat * 2.8 + 0.5)
      const surface = band * 0.52 + spotA * 0.34 + spotB * 0.18

      const ao = surface > 0.3 ? 0 : surface < -0.26 ? 0.24 : 0.09
      tones[y * W + x] = tone(n, ao, true, true)
    }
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

  // Crisp pixel initials centered on the sphere.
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

/** Paint a rendered Art sprite onto a canvas context. */
export function drawPlanetToCanvas(canvas: HTMLCanvasElement, art: Art): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  if (canvas.width !== art.w || canvas.height !== art.h) {
    canvas.width = art.w
    canvas.height = art.h
  }
  ctx.clearRect(0, 0, art.w, art.h)
  art.put(ctx)
}
