/**
 * True-Resolution 3D Pixel Sema Engine (44x62 art grid, 24px head diameter).
 *
 * Matches Sema's real site pixel resolution (~24 art px head) so every pixel is chunky,
 * deliberate, and legible. Built around three disciplined pixel-art rules:
 * 1. Bold 3D planes first: crisp white specular window, clean solid lit dome, broad
 *    hero body, deep curved core shadow crescent, subtle floor bounce behind the core,
 *    and real head-cast occlusion shadow on the comma tail.
 * 2. Zero smudging: the glossy lit dome is NEVER dithered. Dithering is placed only
 *    along the curved shadow terminator (1px alternating stitch) to carve 3D volume.
 * 3. Rim-only page light polish: surrounding page colours catch strictly the outermost
 *    1-2 grazing silhouette pixels facing each light, never bleeding across the body.
 */

export type SemaSkinId = 'blueberry' | 'cream' | 'ink' | 'emerald'
export type SemaDitherMode = 'cel' | 'stitch' | 'shadow-bayer'
export type SemaMood = 'calm' | 'curious' | 'happy' | 'spark'

export interface SemaPageLight {
  id: string
  label: string
  hex: string
  /** Normalized 3D direction from Sema toward the light source (x: right, y: down, z: toward viewer). */
  dx: number
  dy: number
  dz: number
  /** 0..1.4 intensity */
  intensity: number
}

export interface SemaRenderOptions {
  skin: SemaSkinId
  dither: SemaDitherMode
  mood: SemaMood
  dark: boolean
  /** Pointer gaze (-1..1, -1..1) */
  gazeX: number
  gazeY: number
  /** Time in seconds */
  time: number
  /** Active page lights surrounding Sema */
  lights: readonly SemaPageLight[]
  /** 0..1.3 global multiplier for rim lighting */
  lightStrength: number
  /** Show page rim lighting */
  enablePageLight: boolean
}

type RGB = [number, number, number]

interface SemaSkin {
  label: string
  /**
   * 5 bold sculpted 3D tones (never muddy):
   * 0: Deep core shadow
   * 1: Core shadow turn
   * 2: Broad hero body tone
   * 3: Glossy lit upper dome
   * 4: Bright specular shoulder halo
   */
  ramp: [RGB, RGB, RGB, RGB, RGB]
  spec: RGB
  bounce: RGB
  defaultRim: RGB
  outlineDark: RGB
  outlineMid: RGB
  outlineLit: RGB
  blushLit: RGB
  blushShadow: RGB
  eye: RGB
  iris: RGB
  glint: RGB
  mouth: RGB
  inside: RGB
  tongue: RGB
}

function hexToRgb(hex: string): RGB {
  const h = hex.replace('#', '')
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ]
}

const SKIN_HEX = {
  blueberry: {
    label: 'Blueberry',
    ramp: [
      '#282366', // 0 deep core shadow
      '#3c4aa8', // 1 shadow turn
      '#5880ea', // 2 broad true blueberry hero body
      '#84b6fc', // 3 clean lit upper dome
      '#c2e4ff', // 4 specular halo
    ],
    spec: '#ffffff',
    bounce: '#5448a8',
    defaultRim: '#98d6ff',
    outlineDark: '#1b1647',
    outlineMid: '#2e317a',
    outlineLit: '#4661bd',
    blushLit: '#ee95c2',
    blushShadow: '#a65ca8',
    eye: '#1c1642',
    iris: '#46459e',
    glint: '#ffffff',
    mouth: '#1c1642',
    inside: '#361545',
    tongue: '#ff7d9c',
  },
  cream: {
    label: 'Cream',
    ramp: [
      '#5e4f82',
      '#8e7eb3',
      '#cdc4e2',
      '#ede8f5',
      '#fffdf7',
    ],
    spec: '#ffffff',
    bounce: '#a892c2',
    defaultRim: '#dcebff',
    outlineDark: '#423661',
    outlineMid: '#6b5c8f',
    outlineLit: '#9a8cba',
    blushLit: '#f2a4be',
    blushShadow: '#c77ea0',
    eye: '#261d42',
    iris: '#5c4b91',
    glint: '#ffffff',
    mouth: '#261d42',
    inside: '#4a1d45',
    tongue: '#ff7d9c',
  },
  ink: {
    label: 'Ink',
    ramp: [
      '#0d0d1f',
      '#1d2145',
      '#333f73',
      '#5466a3',
      '#899fd4',
    ],
    spec: '#f0f6ff',
    bounce: '#3a326b',
    defaultRim: '#7cb2e8',
    outlineDark: '#070712',
    outlineMid: '#171a38',
    outlineLit: '#2f3a6b',
    blushLit: '#c96f98',
    blushShadow: '#7d3b66',
    eye: '#fff4dc',
    iris: '#d9c4be',
    glint: '#ffffff',
    mouth: '#fff4dc',
    inside: '#0d0a1c',
    tongue: '#ff7d9c',
  },
  emerald: {
    label: 'Emerald',
    ramp: [
      '#0f4247',
      '#19756d',
      '#34b589',
      '#72e0a5',
      '#c2fad2',
    ],
    spec: '#ffffff',
    bounce: '#277882',
    defaultRim: '#a5f5d6',
    outlineDark: '#092b30',
    outlineMid: '#135252',
    outlineLit: '#228774',
    blushLit: '#f2b8a2',
    blushShadow: '#99887a',
    eye: '#0e2d33',
    iris: '#236e66',
    glint: '#ffffff',
    mouth: '#0e2d33',
    inside: '#163836',
    tongue: '#ff8ea8',
  },
} as const

export const SEMA_SKINS: Record<SemaSkinId, SemaSkin> = Object.fromEntries(
  (Object.keys(SKIN_HEX) as SemaSkinId[]).map(k => {
    const s = SKIN_HEX[k]
    return [
      k,
      {
        label: s.label,
        ramp: s.ramp.map(hexToRgb) as [RGB, RGB, RGB, RGB, RGB],
        spec: hexToRgb(s.spec),
        bounce: hexToRgb(s.bounce),
        defaultRim: hexToRgb(s.defaultRim),
        outlineDark: hexToRgb(s.outlineDark),
        outlineMid: hexToRgb(s.outlineMid),
        outlineLit: hexToRgb(s.outlineLit),
        blushLit: hexToRgb(s.blushLit),
        blushShadow: hexToRgb(s.blushShadow),
        eye: hexToRgb(s.eye),
        iris: hexToRgb(s.iris),
        glint: hexToRgb(s.glint),
        mouth: hexToRgb(s.mouth),
        inside: hexToRgb(s.inside),
        tongue: hexToRgb(s.tongue),
      } satisfies SemaSkin,
    ]
  }),
) as Record<SemaSkinId, SemaSkin>

// True site pixel resolution: 44x62 art grid (24 art-pixel head diameter!)
export const SEMA_W = 44
export const SEMA_H = 62

const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
].map(v => (v + 0.5) / 16)

function clamp(v: number, lo = 0, hi = 1): number {
  return v < lo ? lo : v > hi ? hi : v
}

function norm3(x: number, y: number, z: number): [number, number, number] {
  const l = Math.hypot(x, y, z) || 1
  return [x / l, y / l, z / l]
}

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const k = clamp(t)
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ]
}

function liftRgb(c: RGB, lift: number): RGB {
  return [
    Math.min(255, Math.round(c[0] + (255 - c[0]) * lift)),
    Math.min(255, Math.round(c[1] + (255 - c[1]) * lift)),
    Math.min(255, Math.round(c[2] + (255 - c[2]) * lift)),
  ]
}

// Authentic comma tail spine from src/site/sema/pixel/tail.ts (head radius = 100, pivot = 204)
interface Knot {
  x: number
  y: number
  z: number
  r: number
}

const TAIL_SPINE: readonly Knot[] = [
  { x: 0, y: -29, z: 0, r: 45 },
  { x: 12, y: -13, z: 3, r: 40 },
  { x: 22, y: 6, z: 5, r: 31 },
  { x: 24, y: 26, z: 4, r: 22.5 },
  { x: 15, y: 46, z: 1, r: 15 },
  { x: -3, y: 62, z: -4, r: 9.5 },
  { x: -24, y: 71, z: -9, r: 6.2 },
]

const PIVOT = 204

function catmull(a: number, b: number, c: number, d: number, t: number): number {
  return (
    0.5 *
    (2 * b +
      (c - a) * t +
      (2 * a - 5 * b + 4 * c - d) * t * t +
      (3 * b - a - 3 * c + d) * t * t * t)
  )
}

interface TailBall {
  x: number
  y: number
  z: number
  r: number
  s: number
}

function buildTailBalls(time: number, swayGain: number, gazeX: number): TailBall[] {
  const count = 24
  const last = TAIL_SPINE.length - 1
  const out: TailBall[] = []
  const knot = (q: number) => TAIL_SPINE[Math.max(0, Math.min(last, q))]!

  for (let i = 0; i <= count; i++) {
    const s = i / count
    const j = Math.min(last - 1, Math.floor(s * last))
    const k = s * last - j
    const x0 = catmull(knot(j - 1).x, knot(j).x, knot(j + 1).x, knot(j + 2).x, k)
    const y0 = catmull(knot(j - 1).y, knot(j).y, knot(j + 1).y, knot(j + 2).y, k) + 29
    const z0 = catmull(knot(j - 1).z, knot(j).z, knot(j + 1).z, knot(j + 2).z, k)
    const r0 = catmull(knot(j - 1).r, knot(j).r, knot(j + 1).r, knot(j + 2).r, k)

    const free = Math.max(0, s - 0.16) / 0.84
    const wave = Math.sin(time * 1.9 - free * 2.0) * 2.8 * swayGain * free * free
    const turn = ((11 + wave + gazeX * 5 * free) * Math.PI) / 180
    const cs = Math.cos(turn)
    const sn = Math.sin(turn)
    const x1 = x0 * cs - y0 * sn
    const y1 = x0 * sn + y0 * cs - 29

    out.push({
      x: x1,
      y: PIVOT + y1,
      z: z0,
      r: Math.max(7.2, r0),
      s,
    })
  }
  return out
}

const tubeQ = new Float32Array(28)
function sampleTailTube(
  balls: readonly TailBall[],
  x: number,
  y: number,
): { nx: number; ny: number; nz: number; z: number; s: number } | null {
  let top = -Infinity
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i]!
    const dx = x - b.x
    const dy = y - b.y
    const q = b.r * b.r - dx * dx - dy * dy
    tubeQ[i] = q
    if (q > 0) {
      const z = b.z + Math.sqrt(q)
      if (z > top) top = z
    }
  }
  if (top === -Infinity) return null
  let nx = 0
  let ny = 0
  let nz = 0
  let s = 0
  let w = 0
  for (let i = 0; i < balls.length; i++) {
    const q = tubeQ[i]!
    if (q <= 0) continue
    const b = balls[i]!
    const z = Math.sqrt(q)
    const k = Math.exp((b.z + z - top) / 1.8)
    nx += ((x - b.x) / b.r) * k
    ny += ((y - b.y) / b.r) * k
    nz += (z / b.r) * k
    s += b.s * k
    w += k
  }
  const len = Math.hypot(nx, ny, nz) || 1
  return { nx: nx / len, ny: ny / len, nz: nz / len, z: top, s: s / w }
}

// Clean studio key light from upper-left so 3D sphere form + core shadow crescent read instantly
const KEY = norm3(-0.54, -0.62, 0.57)
const BOUNCE_DIR = norm3(0.45, 0.78, 0.42)
const STUDIO_RIM = norm3(0.84, -0.16, -0.34)
// Specular reflection high on the upper-left glossy dome, well clear of the eyes
const SPEC_HALF = norm3(-0.46, -0.58, 0.67)

interface ParsedLight {
  rgb: RGB
  dx: number
  dy: number
  dz: number
  intensity: number
}

function shadeSurfacePixel(
  x: number,
  y: number,
  nx: number,
  ny: number,
  nz: number,
  ao: number,
  glossy: boolean,
  skin: SemaSkin,
  dither: SemaDitherMode,
  dark: boolean,
  lights: readonly ParsedLight[],
  lightStrength: number,
): { rgb: RGB; band: number; rimColor: RGB | null; rimAmt: number } {
  // 1. BOLD, UN-SMUDGED 5-PLANE 3D SPHERE SHADING
  const dKey = nx * KEY[0] + ny * KEY[1] + nz * KEY[2]
  const keyTerm = Math.pow(clamp((dKey + 0.19) / 1.19), 1.18)
  const skyTerm = (0.5 - 0.5 * ny) * 0.1
  const lightVal = clamp((keyTerm * 0.9 + skyTerm) * (1 - ao * 0.76))

  // Specular highlight: ALWAYS 100% crisp & solid (never dithered!)
  const halfDot = clamp(nx * SPEC_HALF[0] + ny * SPEC_HALF[1] + nz * SPEC_HALF[2])
  if (glossy && Math.pow(halfDot, 54) > 0.56) {
    return { rgb: skin.spec, band: 5, rimColor: null, rimAmt: 0 }
  }

  // Determine clean 5-plane tone (0..4):
  // Lit upper planes (2 -> 3 -> 4) stay 100% CLEAN & SOLID like real glossy vinyl/ceramic!
  // Only the curved shadow terminator (between 2->1 and 1->0) uses crisp intentional pixel stitching!
  let band: number
  if (lightVal > 0.87) {
    band = 4
  } else if (lightVal > 0.65) {
    band = 3
  } else if (lightVal > 0.34) {
    // Broad clean hero body plane
    band = 2
  } else if (lightVal > 0.145) {
    band = 1
  } else {
    band = 0
  }

  // Surgical shadow-terminator pixel stitch (adds 3D curvature WITHOUT smudging the glossy body!)
  if (dither === 'stitch') {
    const checker = ((x + y) & 1) === 0
    // Single 1px-wide crisp alternating stitch strictly along the hero->shadow seam (0.30..0.38)
    if (lightVal >= 0.3 && lightVal <= 0.38) {
      band = checker ? 2 : 1
    } else if (lightVal >= 0.12 && lightVal <= 0.17) {
      // And a crisp 1px stitch along the shadow->deep-core seam
      band = checker ? 1 : 0
    }
  } else if (dither === 'shadow-bayer') {
    const bayer = BAYER4[(y & 3) * 4 + (x & 3)]!
    // Ordered Bayer strictly inside the shadow transitions only (lit dome stays razor clean!)
    if (lightVal >= 0.27 && lightVal <= 0.41) {
      const t = (lightVal - 0.27) / 0.14
      band = t > bayer ? 2 : 1
    } else if (lightVal >= 0.09 && lightVal <= 0.2) {
      const t = (lightVal - 0.09) / 0.11
      band = t > bayer ? 1 : 0
    }
  }

  let base: RGB = skin.ramp[band]!

  // Classic 3D reflected floor bounce tucked strictly inside the deep shadow underside
  const edge = 1 - clamp(nz)
  const dBounce = clamp(nx * BOUNCE_DIR[0] + ny * BOUNCE_DIR[1] + nz * BOUNCE_DIR[2])
  if (dKey < -0.08 && edge > 0.4 && edge < 0.82 && dBounce > 0.78 && ao < 0.28) {
    base = skin.bounce
  }

  // Calm studio back-rim when page lighting is off
  if ((!lights.length || lightStrength < 0.05) && dKey < 0.1 && edge > 0.66) {
    const dStudioRim = clamp(nx * STUDIO_RIM[0] + ny * STUDIO_RIM[1] + nz * STUDIO_RIM[2])
    if (dStudioRim > 0.62) {
      base = mixRgb(base, skin.defaultRim, dark ? 0.55 : 0.4)
    }
  }

  // 2. RAZOR-CRISP RIM-ONLY PAGE LIGHTING (Strictly outer 1-2px grazing edge!)
  let bestRimColor: RGB | null = null
  let bestRimAmt = 0

  if (lights.length > 0 && lightStrength > 0.02 && edge > 0.5) {
    // Strictly outer 1-2px grazing contour on a 24px head: ZERO colour bleed onto Sema's face!
    const rimZone = clamp((edge - 0.5) / 0.5)
    let sumR = 0
    let sumG = 0
    let sumB = 0
    let sumW = 0

    for (let i = 0; i < lights.length; i++) {
      const L = lights[i]!
      const facing = nx * L.dx + ny * L.dy + nz * L.dz * 0.12
      if (facing <= 0.28) continue

      const dirArc = Math.pow(clamp((facing - 0.28) / 0.72), 1.25)
      const energy = rimZone * dirArc * L.intensity * lightStrength * (dark ? 1.08 : 0.9)

      if (energy > 0.05) {
        sumR += L.rgb[0] * energy
        sumG += L.rgb[1] * energy
        sumB += L.rgb[2] * energy
        sumW += energy
        if (energy > bestRimAmt) {
          bestRimAmt = energy
          bestRimColor = L.rgb
        }
      }
    }

    if (sumW > 0.14) {
      const avgLight: RGB = [
        clamp(Math.round(sumR / sumW), 0, 255),
        clamp(Math.round(sumG / sumW), 0, 255),
        clamp(Math.round(sumB / sumW), 0, 255),
      ]
      const rimSpec = liftRgb(avgLight, dark ? 0.35 : 0.28)
      const strength = clamp(sumW * (1 - ao * 0.45), 0, 1)

      // Sleek continuous outer 1px specular rim + clean subtle step inward (no broken dotted rim!)
      if (edge > 0.66 && strength > 0.26) {
        base = mixRgb(base, rimSpec, clamp(0.45 + strength * 0.4, 0, 0.82))
      } else if (strength > 0.42) {
        base = mixRgb(base, rimSpec, 0.34)
      }
    }
  }

  return { rgb: base, band, rimColor: bestRimColor, rimAmt: bestRimAmt }
}

/**
 * Renders true-resolution 3D Pixel Sema onto a 44x62 CanvasRenderingContext2D.
 */
export function renderSema3D(ctx: CanvasRenderingContext2D, opts: SemaRenderOptions): void {
  const W = SEMA_W
  const H = SEMA_H
  const img = ctx.createImageData(W, H)
  const data = img.data
  const skin = SEMA_SKINS[opts.skin] ?? SEMA_SKINS.blueberry
  const activeLights: ParsedLight[] = opts.enablePageLight
    ? opts.lights.map(l => {
        const [dx, dy, dz] = norm3(l.dx, l.dy, l.dz)
        return { rgb: hexToRgb(l.hex), dx, dy, dz, intensity: l.intensity }
      })
    : []

  const setPx = (x: number, y: number, r: number, g: number, b: number, a = 255) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return
    const o = (y * W + x) * 4
    data[o] = r
    data[o + 1] = g
    data[o + 2] = b
    data[o + 3] = a
  }

  // Calm bob without idle pixel jitter
  const moodEnergy = opts.mood === 'spark' ? 1.35 : opts.mood === 'happy' ? 1.1 : 0.75
  const bob = Math.round(Math.sin(opts.time * 1.8) * 0.55 * moodEnergy * 2) / 2
  const headR = 12.0 // Exact authentic 24px art diameter!
  const headCx = 22.0
  const headCy = 19.5 + bob
  const unit = 100 / headR // ~8.33 bloub units per art pixel

  // Subtle ground shadow shift opposite the dominant page light
  let domX = -0.35
  if (activeLights.length > 0 && opts.lightStrength > 0.1) {
    let sx = 0
    let sw = 0
    for (const l of activeLights) {
      sx += l.dx * l.intensity
      sw += l.intensity
    }
    if (sw > 0.01) domX = clamp((sx / sw) * 0.65 - 0.2, -0.85, 0.85)
  }

  // ================= 1. CLEAN PIXEL GROUND SHADOW =================
  const shCx = 22.0 - domX * 2.4
  const shCy = 56.5
  const shRx = 9.6
  const shRy = 2.3
  const shadowRgb: RGB = opts.dark ? [4, 6, 15] : [30, 38, 68]

  for (let y = Math.floor(shCy - shRy - 1); y <= Math.ceil(shCy + shRy + 1); y++) {
    for (let x = Math.floor(shCx - shRx - 1); x <= Math.ceil(shCx + shRx + 1); x++) {
      const dx = (x + 0.5 - shCx) / shRx
      const dy = (y + 0.5 - shCy) / shRy
      const d = Math.hypot(dx, dy)
      if (d >= 1) continue
      if (d < 0.58) {
        setPx(x, y, shadowRgb[0], shadowRgb[1], shadowRgb[2], opts.dark ? 145 : 74)
      } else if (((x + y) & 1) === 0) {
        setPx(x, y, shadowRgb[0], shadowRgb[1], shadowRgb[2], opts.dark ? 95 : 44)
      }
    }
  }

  const mask = new Uint8Array(W * H)
  const bandMap = new Int8Array(W * H).fill(-1)
  const rimR = new Uint8Array(W * H)
  const rimG = new Uint8Array(W * H)
  const rimB = new Uint8Array(W * H)
  const rimW = new Float32Array(W * H)

  // ================= 2. 3D CHUNKY COMMA TAIL WITH HEAD OCCLUSION =================
  const tailBalls = buildTailBalls(opts.time, moodEnergy, opts.gazeX)
  for (let y = 31; y < H - 3; y++) {
    for (let x = 5; x < W - 5; x++) {
      const bx = (x + 0.5 - headCx) * unit
      const by = (y + 0.5 - headCy) * unit
      const hit = sampleTailTube(tailBalls, bx, by)
      if (!hit) continue

      const tx = -bx
      const ty = -by
      const tz = -hit.z
      const far = Math.hypot(tx, ty, tz) || 1
      const facing = hit.nx * (tx / far) + hit.ny * (ty / far) + hit.nz * (tz / far)
      const ao = clamp(facing * 1.15 + 0.16) * Math.min(1, (124 / far) ** 2) * 0.92

      const shaded = shadeSurfacePixel(
        x,
        y,
        hit.nx,
        hit.ny,
        hit.nz,
        ao,
        hit.s < 0.48,
        skin,
        opts.dither,
        opts.dark,
        activeLights,
        opts.lightStrength,
      )
      const idx = y * W + x
      mask[idx] = 1
      bandMap[idx] = shaded.band
      if (shaded.rimColor && shaded.rimAmt > 0.25) {
        rimR[idx] = shaded.rimColor[0]
        rimG[idx] = shaded.rimColor[1]
        rimB[idx] = shaded.rimColor[2]
        rimW[idx] = clamp(shaded.rimAmt)
      }
      setPx(x, y, shaded.rgb[0], shaded.rgb[1], shaded.rgb[2], 255)
    }
  }

  // ================= 3. 3D CHUNKY HEAD SPHERE (24 ART PX DIAMETER) =================
  for (let y = Math.floor(headCy - headR - 1); y <= Math.ceil(headCy + headR + 1); y++) {
    for (let x = Math.floor(headCx - headR - 1); x <= Math.ceil(headCx + headR + 1); x++) {
      const nx = (x + 0.5 - headCx) / headR
      const ny = (y + 0.5 - headCy) / headR
      const r2 = nx * nx + ny * ny
      if (r2 >= 1) continue
      const nz = Math.sqrt(1 - r2)

      const ao = clamp((ny - 0.74) / 0.26) * 0.22

      const shaded = shadeSurfacePixel(
        x,
        y,
        nx,
        ny,
        nz,
        ao,
        true,
        skin,
        opts.dither,
        opts.dark,
        activeLights,
        opts.lightStrength,
      )
      const idx = y * W + x
      mask[idx] = 2
      bandMap[idx] = shaded.band
      if (shaded.rimColor && shaded.rimAmt > 0.25) {
        rimR[idx] = shaded.rimColor[0]
        rimG[idx] = shaded.rimColor[1]
        rimB[idx] = shaded.rimColor[2]
        rimW[idx] = clamp(shaded.rimAmt)
      }
      setPx(x, y, shaded.rgb[0], shaded.rgb[1], shaded.rgb[2], 255)
    }
  }

  // ================= 4. CRISP 1PX SELECTIVE-COLOR OUTLINE =================
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const idx = y * W + x
      if (mask[idx]! > 0) continue
      let bestBand = -1
      let bestRimW = 0
      let rr = 0
      let rg = 0
      let rb = 0
      const dirs = [idx - 1, idx + 1, idx - W, idx + W]
      for (let d = 0; d < 4; d++) {
        const ni = dirs[d]!
        if (mask[ni]! > 0) {
          const b = bandMap[ni]!
          if (b > bestBand) bestBand = b
          if (rimW[ni]! > bestRimW) {
            bestRimW = rimW[ni]!
            rr = rimR[ni]!
            rg = rimG[ni]!
            rb = rimB[ni]!
          }
        }
      }
      if (bestBand < 0) continue
      let outRgb =
        bestBand >= 3 ? skin.outlineLit : bestBand >= 2 ? skin.outlineMid : skin.outlineDark
      if (bestRimW > 0.34) {
        outRgb = mixRgb(outRgb, [rr, rg, rb], clamp((bestRimW - 0.3) * 0.55, 0, 0.44))
      }
      setPx(x, y, outRgb[0], outRgb[1], outRgb[2], 255)
    }
  }

  // ================= 5. ICONIC CHUNKY PIXEL FACE (AUTHENTIC SEMA PROPORTIONS) =================
  const blinkCycle = opts.time % 4.1
  const isBlinking = blinkCycle > 3.92
  const faceShiftX = Math.round(clamp(opts.gazeX, -1, 1) * 2.5)
  const faceShiftY = Math.round(clamp(opts.gazeY, -1, 1) * 1.5)
  const eyeY = Math.round(headCy - 1) + faceShiftY
  const leftEyeX = Math.round(headCx - 4) + faceShiftX
  const rightEyeX = Math.round(headCx + 4) + faceShiftX

  const onHead = (x: number, y: number) =>
    x >= 2 && y >= 2 && x < W - 2 && y < H - 2 && mask[y * W + x] === 2

  // Subtle 2x1 rosy cheek pixels tucked neatly below outer eye corners
  const drawCheek = (cx: number, cy: number) => {
    for (let dx = 0; dx <= 1; dx++) {
      const px = cx + dx
      if (!onHead(px, cy)) continue
      const b = bandMap[cy * W + px]!
      const c = b >= 2 ? skin.blushLit : skin.blushShadow
      setPx(px, cy, c[0], c[1], c[2])
    }
  }
  drawCheek(leftEyeX - 3, eyeY + 2)
  drawCheek(rightEyeX + 2, eyeY + 2)

  // Chunky expressive pixel eyes (3x4 capsule with 1px white specular glint)
  const drawEye = (cx: number, cy: number) => {
    if (isBlinking || (opts.mood === 'happy' && blinkCycle > 3.7)) {
      const happyArch = opts.mood === 'happy' || opts.mood === 'spark'
      for (let dx = -1; dx <= 1; dx++) {
        const dy = happyArch ? (Math.abs(dx) === 1 ? 1 : 0) : Math.abs(dx) === 1 ? -1 : 0
        if (onHead(cx + dx, cy + dy)) setPx(cx + dx, cy + dy, skin.eye[0], skin.eye[1], skin.eye[2])
      }
      return
    }

    const eh = opts.mood === 'spark' || opts.mood === 'curious' ? 5 : 4
    const x0 = cx - 1
    const y0 = cy - Math.floor(eh / 2)

    for (let dy = 0; dy < eh; dy++) {
      for (let dx = 0; dx < 3; dx++) {
        // Round top-left/top-right corners only on tall 5px eyes
        if (eh >= 5 && (dy === 0 || dy === eh - 1) && (dx === 0 || dx === 2)) continue
        const px = x0 + dx
        const py = y0 + dy
        if (!onHead(px, py)) continue
        const isIris = dy === eh - 1 && dx === 1
        const c = isIris ? skin.iris : skin.eye
        setPx(px, py, c[0], c[1], c[2])
      }
    }

    // Crisp 1px white catchlight at top-left of eye
    if (onHead(x0, y0)) {
      setPx(x0, y0, skin.glint[0], skin.glint[1], skin.glint[2])
    }
    if (opts.mood === 'spark' && onHead(x0 + 2, y0 + eh - 2)) {
      setPx(x0 + 2, y0 + eh - 2, skin.glint[0], skin.glint[1], skin.glint[2])
    }
  }

  drawEye(leftEyeX, eyeY)
  drawEye(rightEyeX, eyeY)

  // Clean chunky pixel mouth sitting cleanly inside the bright Blueberry face
  const mouthCx = Math.round(headCx) + faceShiftX
  const mouthY = eyeY + 3

  if (opts.mood === 'curious') {
    const pts: [number, number][] = [
      [0, 0],
      [-1, 1],
      [1, 1],
      [0, 2],
    ]
    for (const [dx, dy] of pts) {
      if (onHead(mouthCx + dx, mouthY + dy)) {
        setPx(mouthCx + dx, mouthY + dy, skin.mouth[0], skin.mouth[1], skin.mouth[2])
      }
    }
    if (onHead(mouthCx, mouthY + 1)) {
      setPx(mouthCx, mouthY + 1, skin.inside[0], skin.inside[1], skin.inside[2])
    }
  } else if (opts.mood === 'happy' || opts.mood === 'spark') {
    for (let dx = -2; dx <= 2; dx++) {
      if (onHead(mouthCx + dx, mouthY)) {
        setPx(mouthCx + dx, mouthY, skin.mouth[0], skin.mouth[1], skin.mouth[2])
      }
    }
    for (let dx = -1; dx <= 1; dx++) {
      if (onHead(mouthCx + dx, mouthY + 1)) {
        const c = dx === 0 ? skin.tongue : skin.inside
        setPx(mouthCx + dx, mouthY + 1, c[0], c[1], c[2])
      }
    }
  } else {
    const smilePts: [number, number][] = [
      [-2, 0],
      [-1, 1],
      [0, 1],
      [1, 1],
      [2, 0],
    ]
    for (const [dx, dy] of smilePts) {
      if (onHead(mouthCx + dx, mouthY + dy)) {
        setPx(mouthCx + dx, mouthY + dy, skin.mouth[0], skin.mouth[1], skin.mouth[2])
      }
    }
  }

  ctx.putImageData(img, 0, 0)
}
