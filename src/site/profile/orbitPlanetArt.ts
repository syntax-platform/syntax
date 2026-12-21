import { Art, RIMTONE, SPEC, addOutline, clamp, cleanup, toneColor, type V3 } from '../ui/planet/pixelShade'
import type { PlanetShadePalette } from '../ui/planet/palette'
import { stampInitials } from '../ui/planet/pixelFont'

/**
 * The Profile orbit's planets (owner, 2026-12-09: "it looks like a flat 2D
 * sprite moving in 3D"). The shared Library planet (ui/planet) is lit from a
 * fixed corner; here each planet is lit by the orbit itself:
 *
 *   - The light is the centre of the orbit (Sema is the sun) plus a soft sky
 *     light from the upper left. A planet behind the centre shows its full
 *     day side, one beside it is half lit, one in front is a thick crescent,
 *     so the terminator and the bright limb move as the planet goes round.
 *   - The surface is a pixel map (bands and a storm, craters, or continents)
 *     wrapped round the sphere; it travels across the disc as the planet
 *     turns and wraps at the limb. Features move whole tone steps (light
 *     features one step up, dark features two down), so the spin reads.
 *   - Far planets are mixed toward the page background (depth haze) instead
 *     of being made transparent, so nothing shows through a planet.
 *
 * Everything is pure: one call draws one frame into an Art grid.
 */

export const TEX_W = 64
export const TEX_H = 32
const TAU = Math.PI * 2
const AXIAL_TILT = -0.3
const COS_TILT = Math.cos(AXIAL_TILT)
const SIN_TILT = Math.sin(AXIAL_TILT)

/** A ringed planet's grid is this many sphere grids wide. */
export const ORBIT_RING_GRID_WIDTH = 1.84
const RING_IN = 1.28
const RING_OUT = 1.78

/** The soft sky light: upper left, in front. */
const SKY: V3 = norm([-0.5, -0.62, 0.6])
/** How much of the light comes from the centre (the rest is the sky light). */
export const SUN_SHARE = 0.8

function norm(v: V3): V3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

/**
 * Light direction on a planet at `pos` (view space: x right, y down, z toward
 * the viewer, relative to the orbit centre): toward the centre, blended with
 * the sky light. Pure; exported for tests.
 */
export function planetLight(pos: V3): V3 {
  const toSun = norm([-pos[0], -pos[1], -pos[2]])
  return norm([
    toSun[0] * SUN_SHARE + SKY[0] * (1 - SUN_SHARE),
    toSun[1] * SUN_SHARE + SKY[1] * (1 - SUN_SHARE),
    toSun[2] * SUN_SHARE + SKY[2] * (1 - SUN_SHARE),
  ])
}

function seededRng(seed: number): () => number {
  let s = (seed ^ 0x9e3779b9) >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const surfaceCache = new Map<number, Int8Array>()

/**
 * The planet's surface: -1 dark feature, 0 plain, +1 light feature, on an
 * equirectangular TEX_W x TEX_H map, chosen from the category's seed. Three
 * kinds: banded with a storm, cratered, or continents.
 */
export function orbitSurface(seed: number): Int8Array {
  const hit = surfaceCache.get(seed)
  if (hit) return hit
  const rng = seededRng(seed)
  const kind = seed % 3
  const map = new Int8Array(TEX_W * TEX_H)
  const phase = rng() * TAU
  const bandFreq = 3.4 + rng() * 2.2
  const blobs = Array.from({ length: kind === 1 ? 7 : 5 }, () => ({
    lon: rng() * TAU,
    lat: (rng() - 0.5) * 2.2,
    rad: kind === 1 ? 0.22 + rng() * 0.22 : 0.3 + rng() * 0.3,
  }))
  for (let ty = 0; ty < TEX_H; ty += 1) {
    const lat = ((ty + 0.5) / TEX_H - 0.5) * Math.PI
    const cosLat = Math.max(0.3, Math.cos(lat))
    for (let tx = 0; tx < TEX_W; tx += 1) {
      const lon = ((tx + 0.5) / TEX_W) * TAU
      let c = 0
      if (kind === 0) {
        const wave = Math.sin(lat * bandFreq + Math.sin(lon * 2 + phase) * 0.35)
        c = wave > 0.45 ? 1 : wave < -0.35 ? -1 : 0
      } else if (kind === 2) {
        const v =
          Math.sin(lon * 2 + phase) * Math.cos(lat * 2.6) +
          Math.sin(lon * 3 - lat * 2 + phase * 1.7) * 0.6
        c = v > 0.5 ? 1 : v < -0.55 ? -1 : 0
      }
      for (let i = 0; i < blobs.length; i += 1) {
        const b = blobs[i]!
        let dl = lon - b.lon
        if (dl > Math.PI) dl -= TAU
        if (dl < -Math.PI) dl += TAU
        const d = Math.hypot(dl * cosLat, lat - b.lat)
        if (kind === 1) {
          // Crater: a dark bowl with a light rim.
          if (d < b.rad * 0.7) c = -1
          else if (d < b.rad) c = c === -1 ? -1 : 1
        } else if (kind === 0 && i === 0) {
          // One storm on a banded planet: dark eye, light ring.
          const storm = Math.hypot(dl * cosLat * 0.7, (lat - b.lat * 0.4) * 1.4)
          if (storm < b.rad * 0.45) c = -1
          else if (storm < b.rad * 0.7) c = 1
        }
      }
      map[ty * TEX_W + tx] = c
    }
  }
  surfaceCache.set(seed, map)
  return map
}

interface SphereCell {
  idx: number
  n: V3
  baseU: number
  row: number
}

const sphereCache = new Map<string, SphereCell[]>()

function sphereCells(W: number, H: number, r: number): SphereCell[] {
  const key = `${W}x${H}@${r.toFixed(2)}`
  const hit = sphereCache.get(key)
  if (hit) return hit
  const cx = W / 2
  const cy = H / 2
  const out: SphereCell[] = []
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const nx = (x + 0.5 - cx) / r
      const ny = (y + 0.5 - cy) / r
      const r2 = nx * nx + ny * ny
      if (r2 > 1) continue
      const nz = Math.sqrt(1 - r2)
      // The spin axis leans a little on screen.
      const lx = nx * COS_TILT - ny * SIN_TILT
      const ly = nx * SIN_TILT + ny * COS_TILT
      const lat = Math.asin(clamp(ly, -1, 1))
      const lon = Math.atan2(lx, nz)
      out.push({
        idx: y * W + x,
        n: [nx, ny, nz],
        baseU: ((lon / TAU) % 1 + 1) % 1,
        row: Math.min(TEX_H - 1, Math.max(0, Math.floor((lat / Math.PI + 0.5) * TEX_H))) * TEX_W,
      })
    }
  }
  if (sphereCache.size > 400) sphereCache.clear()
  sphereCache.set(key, out)
  return out
}

/**
 * Tone (0 darkest .. 5 lightest, or SPEC / RIMTONE) for one sphere pixel with
 * normal `n`, light `L` and surface feature `f`. Exported for tests.
 */
export function orbitSurfaceTone(n: V3, L: V3, f: number): number {
  const d = n[0] * L[0] + n[1] * L[1] + n[2] * L[2]
  if (d < -0.05) {
    // Night side: plain ground is the darkest step, light features one up,
    // so the surface still turns where no light falls.
    return f > 0 ? 1 : 0
  }
  if (d < 0.14) return f > 0 ? 2 : f < 0 ? 0 : 1
  // The lit limb glows a little (an atmosphere), on whichever side faces the light.
  if (n[2] < 0.22 && d > 0.3) return RIMTONE
  const hx = L[0]
  const hy = L[1]
  const hz = L[2] + 1
  const hl = Math.hypot(hx, hy, hz) || 1
  const shine = (n[0] * hx + n[1] * hy + n[2] * hz) / hl
  if (shine > 0.968 && f >= 0) return SPEC
  let base = d < 0.34 ? 2 : d < 0.58 ? 3 : d < 0.8 ? 4 : 5
  if (base >= 3 && n[2] < 0.3) base -= 1
  if (f > 0) return Math.min(5, base + 1)
  if (f < 0) return Math.max(1, base - 2)
  return base
}

export interface OrbitPlanetFrame {
  /** Sphere diameter in art pixels. */
  grid: number
  ring: boolean
  palette: PlanetShadePalette
  seed: number
  /** Surface turn, 0..1 of a full turn. */
  spin: number
  light: V3
  /** Seconds, for the planet's own ring to rock. */
  ringPhaseSec: number
  initials: string
  /**
   * Dark pages: the night side keeps one step of ambient light, so a planet
   * turned away from the centre never sinks into a near-black background.
   */
  ambient?: boolean
}

/** Width and height in art pixels of a planet's grid. */
export function orbitPlanetGrid(grid: number, ring: boolean): { w: number; h: number } {
  if (!ring) return { w: grid, h: grid }
  let w = Math.ceil(grid * ORBIT_RING_GRID_WIDTH)
  if ((w - grid) % 2 !== 0) w += 1
  return { w, h: grid }
}

export function renderOrbitPlanet(frame: OrbitPlanetFrame): Art {
  const { grid, ring, palette, seed, spin, light, ringPhaseSec, initials } = frame
  const { w: W, h: H } = orbitPlanetGrid(grid, ring)
  const r = Math.max(3, grid / 2 - 1.1)
  const tones = new Int16Array(W * H).fill(-1)
  const surface = orbitSurface(seed)
  const cells = sphereCells(W, H, r)
  for (let i = 0; i < cells.length; i += 1) {
    const c = cells[i]!
    const u = c.baseU + spin
    const tx = Math.floor((u - Math.floor(u)) * TEX_W) & (TEX_W - 1)
    const tone = orbitSurfaceTone(c.n, light, surface[c.row + tx]!)
    tones[c.idx] = frame.ambient && tone >= 0 && tone < 2 ? tone + 1 : tone
  }
  cleanup(tones, W, H, 3)

  const art = new Art(W, H)
  const ringCells = ring ? planetRingCells(W, H, r, ringPhaseSec, seed, light) : null
  if (ringCells) paintRing(art, ringCells, tones, palette, false, r)
  for (let k = 0; k < tones.length; k += 1) {
    const t = tones[k]!
    if (t >= 0) art.set(k % W, (k - (k % W)) / W, toneColor(palette, t))
  }
  addOutline(art, tones, W, H, palette.ramp, 1, 0)
  if (ringCells) paintRing(art, ringCells, tones, palette, true, r)
  if (initials) stampInitials(art, initials, W / 2, H / 2, r >= 11, palette.letter, palette.letterShadow)
  return art
}

interface RingCells {
  kind: Uint8Array
  z: Float32Array
}

/**
 * The planet's own ring: a flat annulus whose plane rocks slowly. Each pixel
 * is tested at four sub-points, so the thinnest stretch never breaks; the
 * part in the planet's shadow (along the light) is drawn dark. Bright streaks
 * with fading tails ride round it, the inner band faster than the outer one:
 * a plain ring looks the same at every turn, so without them it never seemed
 * to spin (owner, 2026-12-12).
 */
function planetRingCells(W: number, H: number, r: number, phaseSec: number, seed: number, L: V3): RingCells {
  const kind = new Uint8Array(W * H)
  const z = new Float32Array(W * H)
  const cx = W / 2
  const cy = H / 2
  const t = phaseSec + (seed % 97)
  const elev = 0.45 + 0.13 * Math.sin((t / 11) * TAU)
  const roll = AXIAL_TILT + 0.2 * Math.cos((t / 11) * TAU)
  const ny0 = -Math.cos(elev)
  const nz = Math.sin(elev)
  const nx = -ny0 * Math.sin(roll)
  const ny = ny0 * Math.cos(roll)
  const rIn = r * RING_IN
  const rOut = r * RING_OUT
  const rMid = r * (RING_IN + (RING_OUT - RING_IN) * 0.55)
  // The ring's own two axes, so a point on it has an angle round the planet.
  const e1x = Math.cos(roll)
  const e1y = Math.sin(roll)
  const e2x = -nz * e1y
  const e2y = nz * e1x
  const e2z = nx * e1y - ny * e1x
  const sub = [0.25, 0.75]
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      let hit = 0
      let hitZ = 0
      let outer = 0
      let shadow = 0
      let ax = 0
      let ay = 0
      for (const oy of sub) {
        for (const ox of sub) {
          const dx = x + ox - cx
          const dy = y + oy - cy
          const pz = -(nx * dx + ny * dy) / nz
          const d = Math.hypot(dx, dy, pz)
          if (d < rIn || d > rOut) continue
          hit += 1
          hitZ += pz
          if (d > rMid) outer += 1
          ax += dx * e1x + dy * e1y
          ay += dx * e2x + dy * e2y + pz * e2z
          const along = dx * L[0] + dy * L[1] + pz * L[2]
          if (along < 0) {
            const px = dx - along * L[0]
            const py = dy - along * L[1]
            const pzz = pz - along * L[2]
            if (px * px + py * py + pzz * pzz < r * r) shadow += 1
          }
        }
      }
      if (hit === 0) continue
      const k = y * W + x
      const isOuter = outer * 2 > hit
      const streak = ringStreak(Math.atan2(ay, ax), t, isOuter)
      kind[k] = shadow * 2 >= hit ? RING_SHADOW : (isOuter ? 4 : 1) + streak
      z[k] = hitZ / hit
    }
  }
  return { kind, z }
}

/** Seconds for a streak to go once round the planet. */
export const RING_STREAK_SEC = { inner: 4.2, outer: 6 } as const

/**
 * 2 in a streak's bright head, 1 in its tail, 0 between streaks, for the
 * ring angle `angle` at time `t`. Pure; exported for tests.
 */
export function ringStreak(angle: number, t: number, outer: boolean): 0 | 1 | 2 {
  const turn = (angle + (outer ? 1.1 : 0)) / TAU - t / (outer ? RING_STREAK_SEC.outer : RING_STREAK_SEC.inner)
  const count = outer ? 2 : 3
  // 0 at a head, growing toward the tail behind it.
  const behind = 1 - (((turn * count) % 1) + 1) % 1
  return behind < 0.14 ? 2 : behind < 0.42 ? 1 : 0
}

/** Cell kinds: 1 to 3 inner band, 4 to 6 outer band (plain, tail, head), 7 in shadow. */
const RING_SHADOW = 7

function ringTone(kind: number, palette: PlanetShadePalette): string {
  const tones = [palette.ramp[4]!, palette.ringLit, palette.spec, palette.ramp[2]!, palette.ramp[4]!, palette.ringLit, palette.ringDark]
  return tones[kind - 1]!
}

function paintRing(art: Art, cells: RingCells, tones: Int16Array, palette: PlanetShadePalette, front: boolean, r: number): void {
  const { kind, z } = cells
  const W = art.w
  const H = art.h
  for (let k = 0; k < kind.length; k += 1) {
    const c = kind[k]!
    if (c === 0) continue
    if (z[k]! >= 0 !== front) continue
    const onSphere = tones[k]! >= 0
    if (!front && onSphere) continue
    if (front && onSphere) {
      const x = k % W
      const y = (k - x) / W
      const dx = x + 0.5 - W / 2
      const dy = y + 0.5 - H / 2
      const sz = Math.sqrt(Math.max(0, r * r - dx * dx - dy * dy))
      if (z[k]! < sz * 0.2) continue
    }
    art.set(k % W, Math.floor(k / W), ringTone(c, palette))
  }
}

type RGB = [number, number, number]

function hexRgb(hex: string): RGB {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
}

function rgbHex(c: RGB): string {
  return `#${c.map(n => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')).join('')}`
}

const hazeCache = new Map<string, string>()

/**
 * A colour mixed toward the page background by `haze` (0 = as drawn, 1 =
 * the background), after taking `grey` of its colour away. Depth haze in
 * whole steps keeps the pixel art flat. Exported for tests.
 */
export function hazeColor(hex: string, bg: RGB, haze: number, grey: number): string {
  const key = `${hex}|${bg.join(',')}|${haze.toFixed(3)}|${grey.toFixed(2)}`
  const hit = hazeCache.get(key)
  if (hit) return hit
  let c = hexRgb(hex)
  if (grey > 0) {
    const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    c = [c[0] + (l - c[0]) * grey, c[1] + (l - c[1]) * grey, c[2] + (l - c[2]) * grey]
  }
  const out = rgbHex([c[0] + (bg[0] - c[0]) * haze, c[1] + (bg[1] - c[1]) * haze, c[2] + (bg[2] - c[2]) * haze])
  if (hazeCache.size > 4000) hazeCache.clear()
  hazeCache.set(key, out)
  return out
}

/** Applies depth haze to every cell of a drawn planet. */
export function hazeArt(art: Art, bg: RGB, haze: number, grey: number): Art {
  if (haze <= 0 && grey <= 0) return art
  const cells = art.cells
  // A planet is a few flat colours, each worked out once.
  const hazed = new Map<string, string>()
  for (let i = 0; i < cells.length; i += 1) {
    const c = cells[i]
    if (!c || c.length !== 7) continue
    let out = hazed.get(c)
    if (out === undefined) hazed.set(c, (out = hazeColor(c, bg, haze, grey)))
    cells[i] = out
  }
  return art
}

/** How hazy a planet is at scene depth 0 (far side) .. 1 (near side): whole steps of 1/12. */
export function depthHaze(depth: number, max = 0.6): number {
  const raw = Math.max(0, Math.min(1, 1 - depth)) * max
  return Math.round(raw * 12) / 12
}
