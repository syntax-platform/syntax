/**
 * 3D Dithered Pixel Sema Engine with Page-Based Directional Coloured Lighting.
 *
 * Faithful to Sema's real semicolon silhouette (head radius 100, Catmull-Rom comma tail
 * at PIVOT = 206 with smooth exponential metaball normals and head-on-tail contact AO)
 * while upgrading shading with:
 * - Ordered Bayer 4x4 dithering across shading & coloured rim transitions
 * - Multi-directional page-based coloured lighting (Valve ambient-cube + Fresnel rim + wrap)
 * - Directional Bayer-dithered ground shadow shifting away from the strongest coloured light
 * - Zero idle raster shimmer; crisp 1px selective-color outline that catches page rim colour
 */

export type SemaSkinId = 'blueberry' | 'cream' | 'ink' | 'emerald'
export type SemaDitherMode = 'off' | 'subtle' | 'sculpt' | 'retro'
export type SemaMood = 'calm' | 'curious' | 'happy' | 'spark'

export interface SemaPageLight {
  id: string
  label: string
  hex: string
  /** Normalized 3D direction from Sema toward the light source (x: right, y: down, z: toward viewer). */
  dx: number
  dy: number
  dz: number
  /** 0..1.5 intensity */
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
  /** 0..1.5 global multiplier for page lighting */
  lightStrength: number
  /** Show page lighting */
  enablePageLight: boolean
  /** Subtle hover/press excitement (0..1) */
  poke?: number
}

type RGB = [number, number, number]

interface SemaSkin {
  label: string
  ramp: RGB[]
  spec: RGB
  bounce: RGB
  rim: RGB
  blush: RGB[]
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
    ramp: ['#352a6b', '#4545a0', '#5069ce', '#6593ec', '#8bbcf8', '#bfe3ff'],
    spec: '#ffffff',
    bounce: '#7a5cc0',
    rim: '#8fd0f5',
    blush: ['#6a3582', '#8f4aa8', '#bd62bb', '#e884bf', '#f7a3c9', '#ffc9dd'],
    eye: '#211a48',
    iris: '#4a3f96',
    glint: '#ffffff',
    mouth: '#211a48',
    inside: '#3b1746',
    tongue: '#ff7f9c',
  },
  cream: {
    label: 'Cream',
    ramp: ['#7a6797', '#a08fbd', '#c6bbdc', '#e6deef', '#f8f2f4', '#fffaf0'],
    spec: '#ffffff',
    bounce: '#c79ab8',
    rim: '#d5e6ff',
    blush: ['#a3628f', '#c97da2', '#e697b0', '#f6adbc', '#ffbec6', '#ffd3d6'],
    eye: '#2b2148',
    iris: '#5d4a91',
    glint: '#ffffff',
    mouth: '#2b2148',
    inside: '#4b1d45',
    tongue: '#ff7f9c',
  },
  ink: {
    label: 'Ink',
    ramp: ['#14122b', '#1f2044', '#2e3362', '#434d85', '#6674ad', '#97a9d8'],
    spec: '#e9f2ff',
    bounce: '#4a3670',
    rim: '#6fa3d8',
    blush: ['#4a2350', '#683063', '#8c4277', '#b5588a', '#d5769f', '#eb9cb8'],
    eye: '#fff4dc',
    iris: '#e3c9c4',
    glint: '#ffffff',
    mouth: '#fff4dc',
    inside: '#0e0b20',
    tongue: '#ff7f9c',
  },
  emerald: {
    label: 'Emerald',
    ramp: ['#12524f', '#17776a', '#24a27a', '#4cc98a', '#8be8a5', '#cdf9cb'],
    spec: '#ffffff',
    bounce: '#2f7f92',
    rim: '#a5f3d0',
    blush: ['#3a6e6a', '#56947f', '#89be8e', '#c9d79b', '#f2daaa', '#ffe7c4'],
    eye: '#103235',
    iris: '#236862',
    glint: '#ffffff',
    mouth: '#103235',
    inside: '#193b37',
    tongue: '#ff8da6',
  },
} as const

export const SEMA_SKINS: Record<SemaSkinId, SemaSkin> = Object.fromEntries(
  (Object.keys(SKIN_HEX) as SemaSkinId[]).map(k => {
    const s = SKIN_HEX[k]
    return [
      k,
      {
        label: s.label,
        ramp: s.ramp.map(hexToRgb),
        spec: hexToRgb(s.spec),
        bounce: hexToRgb(s.bounce),
        rim: hexToRgb(s.rim),
        blush: s.blush.map(hexToRgb),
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

export const SEMA_W = 64
export const SEMA_H = 92

// Ordered 4x4 Bayer matrix normalized to [0..1)
const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
].map(v => (v + 0.5) / 16)

// Ordered 2x2 Bayer matrix for crisp retro mode
const BAYER2 = [0.125, 0.625, 0.875, 0.375]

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

function screenRgb(base: RGB, light: RGB, amount: number): RGB {
  const k = clamp(amount)
  const sr = 255 - ((255 - base[0]) * (255 - light[0])) / 255
  const sg = 255 - ((255 - base[1]) * (255 - light[1])) / 255
  const sb = 255 - ((255 - base[2]) * (255 - light[2])) / 255
  return [
    Math.round(base[0] + (sr - base[0]) * k),
    Math.round(base[1] + (sg - base[1]) * k),
    Math.round(base[2] + (sb - base[2]) * k),
  ]
}

// Authentic comma tail spine from src/site/sema/pixel/tail.ts (head radius = 100, pivot = 206)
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
  { x: -3, y: 62, z: -4, r: 9 },
  { x: -25, y: 72, z: -9, r: 4.5 },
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
  const count = 28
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
    const wave = Math.sin(time * 2.0 - free * 2.1) * 3.4 * swayGain * free * free
    const turn = ((11 + wave + gazeX * 5 * free) * Math.PI) / 180
    const cs = Math.cos(turn)
    const sn = Math.sin(turn)
    const x1 = x0 * cs - y0 * sn
    const y1 = x0 * sn + y0 * cs - 29

    out.push({
      x: x1,
      y: PIVOT + y1,
      z: z0,
      r: Math.max(6.4, r0),
      s,
    })
  }
  return out
}

const tubeQ = new Float32Array(32)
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

// Studio key / fill / rim directions matching src/site/sema/pixel/shade.ts
const KEY = norm3(-0.48, -0.64, 0.68)
const FILL = norm3(0.35, 0.76, 0.44)
const STUDIO_RIM = norm3(0.86, -0.1, -0.28)
const HALF = norm3(-0.44, -0.58, 0.68)

// Nonlinear perceptual ramp stops matching shade.ts
const BAND_STOPS = [0.055, 0.165, 0.31, 0.67, 0.88]

function ditherBand(lightVal: number, x: number, y: number, mode: SemaDitherMode): number {
  const bayer =
    mode === 'retro'
      ? BAYER2[(y & 1) * 2 + (x & 1)]!
      : BAYER4[(y & 3) * 4 + (x & 3)]!

  if (mode === 'off') {
    for (let i = 0; i < BAND_STOPS.length; i++) {
      if (lightVal <= BAND_STOPS[i]!) return i
    }
    return 5
  }

  // Band transition width controls how crisp vs sculptural the dithering feels
  const spread = mode === 'subtle' ? 0.068 : mode === 'sculpt' ? 0.125 : 0.105
  let band = 0
  for (let i = 0; i < BAND_STOPS.length; i++) {
    const edge = BAND_STOPS[i]!
    const t = clamp((lightVal - (edge - spread * 0.5)) / spread)
    if (t > bayer) band = i + 1
  }
  return band
}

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
  isCheek: boolean,
  skin: SemaSkin,
  dither: SemaDitherMode,
  dark: boolean,
  lights: readonly ParsedLight[],
  lightStrength: number,
): { rgb: RGB; rampScore: number; rimColor: RGB | null; rimAmt: number } {
  const dKey = nx * KEY[0] + ny * KEY[1] + nz * KEY[2]
  const wrapped = Math.pow(clamp((dKey + 0.3) / 1.3), 1.2)
  const sky = 0.5 - 0.5 * ny
  const ambientDim = dark ? 0.88 : 1.0
  const lightVal = (wrapped * 0.86 + sky * 0.14) * (1 - ao * 0.72) * ambientDim

  const bayer =
    dither === 'retro'
      ? BAYER2[(y & 1) * 2 + (x & 1)]!
      : BAYER4[(y & 3) * 4 + (x & 3)]!

  // Primary ramp step with ordered Bayer dithering
  const band = ditherBand(lightVal, x, y, dither)
  let base: RGB = isCheek ? skin.blush[band]! : skin.ramp[band]!
  let score = band

  // Studio specular highlight crown
  const halfDot = clamp(nx * HALF[0] + ny * HALF[1] + nz * HALF[2])
  const specPow = Math.pow(halfDot, 58)
  if (glossy && specPow > 0.52) {
    base = skin.spec
    score = 6
  } else if (glossy && dither !== 'off' && specPow > 0.36 && (specPow - 0.36) / 0.16 > bayer) {
    base = skin.ramp[5]!
    score = 5
  } else {
    // Studio bounce & subtle default rim when page lighting is muted
    const edge = 1 - clamp(nz)
    const dRim = nx * STUDIO_RIM[0] + ny * STUDIO_RIM[1] + nz * STUDIO_RIM[2]
    const dFill = nx * FILL[0] + ny * FILL[1] + nz * FILL[2]
    if (dKey < 0.12 && edge > 0.72 && dRim > 0.64 && (!lights.length || lightStrength < 0.25)) {
      base = skin.rim
    } else if (dKey < -0.08 && edge > 0.4 && edge < 0.86 && dFill > 0.78 && ao < 0.3) {
      if (dither === 'off' || bayer < 0.65) {
        base = skin.bounce
      }
    }
  }

  // ================= PAGE-BASED DIRECTIONAL COLOURED LIGHTING =================
  let bestRimColor: RGB | null = null
  let bestRimAmt = 0

  if (lights.length > 0 && lightStrength > 0.01) {
    const fresnel = Math.pow(1 - clamp(nz), 1.85)
    let sumR = 0
    let sumG = 0
    let sumB = 0
    let sumW = 0
    let specBoost = 0
    let specR = 0
    let specG = 0
    let specB = 0

    for (let i = 0; i < lights.length; i++) {
      const L = lights[i]!
      const ndl = nx * L.dx + ny * L.dy + nz * L.dz
      if (ndl <= -0.18) continue

      const rimDot = clamp((ndl + 0.14) / 1.14)
      const wrapDot = Math.pow(clamp((ndl + 0.22) / 1.22), 1.45)

      // Strong directional Fresnel edge glow + gentle directional diffuse bounce
      const darkBoost = dark ? 1.24 : 0.94
      const rimTerm = rimDot * (0.16 + 1.05 * fresnel) * L.intensity * lightStrength * darkBoost
      const wrapTerm = wrapDot * 0.24 * L.intensity * lightStrength * (dark ? 1.15 : 0.9)
      const total = rimTerm + wrapTerm

      if (total > 0.01) {
        sumR += L.rgb[0] * total
        sumG += L.rgb[1] * total
        sumB += L.rgb[2] * total
        sumW += total
        if (rimTerm > bestRimAmt) {
          bestRimAmt = rimTerm
          bestRimColor = L.rgb
        }
      }

      // Secondary coloured catchlight glint on glossy outer dome (kept clear of the eyes!)
      const clearOfFace = ny < -0.22 || Math.abs(nx) > 0.56
      if (glossy && clearOfFace && ndl > 0.25) {
        const hx = L.dx
        const hy = L.dy
        const hz = L.dz + 1.0
        const hl = Math.hypot(hx, hy, hz) || 1
        const hDot = clamp((nx * hx + ny * hy + nz * hz) / hl)
        const sp = Math.pow(hDot, 42) * L.intensity * lightStrength * 0.8
        if (sp > specBoost) {
          specBoost = sp
          specR = L.rgb[0]
          specG = L.rgb[1]
          specB = L.rgb[2]
        }
      }
    }

    if (sumW > 0.04) {
      const avgLight: RGB = [
        clamp(Math.round(sumR / sumW), 0, 255),
        clamp(Math.round(sumG / sumW), 0, 255),
        clamp(Math.round(sumB / sumW), 0, 255),
      ]
      const strength = clamp(sumW * (1 - ao * 0.45), 0, 1.05)

      // Quantize coloured rim into 4 crisp ordered-dithered pixel-art steps (never blurry smear!)
      let stepAmt = 0
      if (dither === 'off') {
        stepAmt = strength > 0.72 ? 0.86 : strength > 0.42 ? 0.56 : strength > 0.2 ? 0.28 : 0
      } else {
        const steps = 4
        const scaled = clamp(strength) * steps
        const lo = Math.floor(scaled)
        const frac = scaled - lo
        const chosen = frac > bayer ? Math.min(steps, lo + 1) : lo
        stepAmt = (chosen / steps) * 0.9
      }

      if (stepAmt > 0.01) {
        // Luminous screen + direct tint blend keeps coloured rims vivid even on Ink or Blueberry skins!
        const lit = screenRgb(base, avgLight, stepAmt * 0.88)
        base = mixRgb(lit, avgLight, stepAmt * (dark ? 0.48 : 0.36))
      }
    }

    // Coloured secondary glossy catchlight dot
    if (specBoost > 0.42 && score < 6) {
      const glintRgb: RGB = [
        Math.min(255, Math.round(specR * 0.55 + 125)),
        Math.min(255, Math.round(specG * 0.55 + 125)),
        Math.min(255, Math.round(specB * 0.55 + 125)),
      ]
      if (specBoost > 0.62 || (dither !== 'off' && (specBoost - 0.42) / 0.2 > bayer)) {
        base = mixRgb(base, glintRgb, 0.85)
      }
    }
  }

  return { rgb: base, rampScore: score, rimColor: bestRimColor, rimAmt: bestRimAmt }
}

/**
 * Computes real page-based directional lights for Sema from DOM bounding rects in ONE pass.
 */
export function computePageLightsFromRects(
  semaRect: DOMRect,
  sources: readonly { id: string; label: string; hex: string; rect: DOMRect; weight?: number }[],
): SemaPageLight[] {
  const sx = semaRect.left + semaRect.width * 0.5
  const sy = semaRect.top + semaRect.height * 0.36
  const out: SemaPageLight[] = []

  for (const src of sources) {
    const cx = src.rect.left + src.rect.width * 0.5
    const cy = src.rect.top + src.rect.height * 0.5
    const vx = cx - sx
    const vy = cy - sy
    const dist = Math.hypot(vx, vy)
    if (dist < 1) continue
    // Smooth perceptual falloff
    const normDist = dist / 340
    const intensity = clamp((src.weight ?? 1) / (1 + normDist * normDist * 0.95), 0.08, 1.35)
    const [dx, dy, dz] = norm3(vx, vy, 120)
    out.push({
      id: src.id,
      label: src.label,
      hex: src.hex,
      dx,
      dy,
      dz,
      intensity,
    })
  }
  return out
}

/**
 * Renders 3D Dithered Pixel Sema directly onto a 64x92 CanvasRenderingContext2D.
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

  // Gentle breathing bob (quantized only via whole visual rhythm, zero head shimmer!)
  const moodEnergy = opts.mood === 'spark' ? 1.55 : opts.mood === 'happy' ? 1.2 : 0.85
  const bob = Math.sin(opts.time * 1.9) * 0.65 * moodEnergy
  const headR = 18.6
  const headCx = 32
  const headCy = 29.5 + bob
  const unit = 100 / headR // bloub units per art pixel (~5.37)

  // Determine dominant light direction for shifting the ground shadow
  let domX = -0.35
  let domColor: RGB | null = null
  let maxI = 0
  if (activeLights.length > 0 && opts.lightStrength > 0.05) {
    let sx = 0
    let sw = 0
    for (const l of activeLights) {
      sx += l.dx * l.intensity
      sw += l.intensity
      if (l.intensity > maxI) {
        maxI = l.intensity
        domColor = l.rgb
      }
    }
    if (sw > 0.01) domX = clamp(sx / sw, -1, 1)
  }

  // ================= 1. DIRECTIONAL BAYER-DITHERED GROUND SHADOW =================
  const shCx = 31.5 - domX * 5.2
  const shCy = 84.5
  const shRx = 14.5
  const shRy = 3.6
  const shadowBase: RGB = opts.dark ? [4, 6, 14] : [36, 44, 72]
  const shadowRgb = domColor ? mixRgb(shadowBase, domColor, opts.dark ? 0.22 : 0.14) : shadowBase

  for (let y = Math.floor(shCy - shRy - 1); y <= Math.ceil(shCy + shRy + 1); y++) {
    for (let x = Math.floor(shCx - shRx - 1); x <= Math.ceil(shCx + shRx + 1); x++) {
      const dx = (x + 0.5 - shCx) / shRx
      const dy = (y + 0.5 - shCy) / shRy
      const d = Math.hypot(dx, dy)
      if (d >= 1) continue
      const density = (1 - d * d) * (opts.dark ? 0.52 : 0.28)
      const bayer = BAYER4[(y & 3) * 4 + (x & 3)]!
      if (density > bayer * 0.72) {
        setPx(x, y, shadowRgb[0], shadowRgb[1], shadowRgb[2], opts.dark ? 140 : 74)
      }
    }
  }

  // Track filled silhouette + rim colour per pixel for crisp 1px selective-color outline
  const mask = new Uint8Array(W * H)
  const scoreMap = new Int8Array(W * H).fill(-1)
  const rimR = new Uint8Array(W * H)
  const rimG = new Uint8Array(W * H)
  const rimB = new Uint8Array(W * H)
  const rimW = new Float32Array(W * H)

  // ================= 2. 3D-SHADED COMMA TAIL WITH HEAD OCCLUSION AO =================
  const tailBalls = buildTailBalls(opts.time, moodEnergy, opts.gazeX)
  for (let y = 46; y < H - 4; y++) {
    for (let x = 8; x < W - 8; x++) {
      const bx = (x + 0.5 - headCx) * unit
      const by = (y + 0.5 - headCy) * unit
      const hit = sampleTailTube(tailBalls, bx, by)
      if (!hit) continue

      // Head hangs above the comma dot and casts natural contact ambient occlusion!
      const tx = -bx
      const ty = -by
      const tz = -hit.z
      const far = Math.hypot(tx, ty, tz) || 1
      const facing = hit.nx * (tx / far) + hit.ny * (ty / far) + hit.nz * (tz / far)
      const ao = clamp(facing * 1.15 + 0.14) * Math.min(1, (116 / far) ** 2)

      const shaded = shadeSurfacePixel(
        x,
        y,
        hit.nx,
        hit.ny,
        hit.nz,
        ao,
        hit.s < 0.44,
        false,
        skin,
        opts.dither,
        opts.dark,
        activeLights,
        opts.lightStrength,
      )
      const idx = y * W + x
      mask[idx] = 1
      scoreMap[idx] = shaded.rampScore
      if (shaded.rimColor && shaded.rimAmt > 0.15) {
        rimR[idx] = shaded.rimColor[0]
        rimG[idx] = shaded.rimColor[1]
        rimB[idx] = shaded.rimColor[2]
        rimW[idx] = clamp(shaded.rimAmt)
      }
      setPx(x, y, shaded.rgb[0], shaded.rgb[1], shaded.rgb[2], 255)
    }
  }

  // ================= 3. 3D-SHADED GLOSSY HEAD SPHERE + ROSY CHEEKS =================
  const gazeYaw = clamp(opts.gazeX, -1, 1) * 0.24
  const gazePitch = clamp(opts.gazeY, -1, 1) * 0.18
  const blushOn = opts.mood === 'happy' || opts.mood === 'spark' ? 1.15 : 0.85

  for (let y = Math.floor(headCy - headR - 1); y <= Math.ceil(headCy + headR + 1); y++) {
    for (let x = Math.floor(headCx - headR - 1); x <= Math.ceil(headCx + headR + 1); x++) {
      const nx = (x + 0.5 - headCx) / headR
      const ny = (y + 0.5 - headCy) / headR
      const r2 = nx * nx + ny * ny
      if (r2 >= 1) continue
      const nz = Math.sqrt(1 - r2)

      // Subtle underside occlusion facing the comma tail
      const ao = clamp((ny - 0.72) / 0.28) * 0.22

      // Spherical cheeks that turn gently with gaze
      const cxRel = nx - gazeYaw * 0.85
      const cyRel = ny - gazePitch * 0.75
      const leftCheek = ((cxRel + 0.48) / 0.17) ** 2 + ((cyRel - 0.28) / 0.1) ** 2 < blushOn
      const rightCheek = ((cxRel - 0.48) / 0.17) ** 2 + ((cyRel - 0.28) / 0.1) ** 2 < blushOn
      const isCheek = (leftCheek || rightCheek) && nz > 0.25

      const shaded = shadeSurfacePixel(
        x,
        y,
        nx,
        ny,
        nz,
        ao,
        true,
        isCheek,
        skin,
        opts.dither,
        opts.dark,
        activeLights,
        opts.lightStrength,
      )
      const idx = y * W + x
      mask[idx] = 2
      scoreMap[idx] = shaded.rampScore
      if (shaded.rimColor && shaded.rimAmt > 0.15) {
        rimR[idx] = shaded.rimColor[0]
        rimG[idx] = shaded.rimColor[1]
        rimB[idx] = shaded.rimColor[2]
        rimW[idx] = clamp(shaded.rimAmt)
      }
      setPx(x, y, shaded.rgb[0], shaded.rgb[1], shaded.rgb[2], 255)
    }
  }

  // ================= 4. CRISP 1PX SELECTIVE-COLOR OUTLINE (CATCHES PAGE RIM LIGHT!) =================
  const darkFloor = opts.dark && opts.skin === 'ink' ? 1 : 0
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const idx = y * W + x
      if (mask[idx]! > 0) continue
      let bestScore = -1
      let bestRimW = 0
      let rr = 0
      let rg = 0
      let rb = 0
      const dirs = [idx - 1, idx + 1, idx - W, idx + W]
      for (let d = 0; d < 4; d++) {
        const ni = dirs[d]!
        if (mask[ni]! > 0) {
          const sc = scoreMap[ni]!
          if (sc > bestScore) bestScore = sc
          if (rimW[ni]! > bestRimW) {
            bestRimW = rimW[ni]!
            rr = rimR[ni]!
            rg = rimG[ni]!
            rb = rimB[ni]!
          }
        }
      }
      if (bestScore < 0) continue
      const baseIdx = bestScore >= 4 ? 2 : bestScore >= 2 ? 1 : darkFloor
      let outRgb = skin.ramp[baseIdx]!
      if (bestRimW > 0.28) {
        // Lit silhouette edge gently catches the page's coloured rim light!
        outRgb = mixRgb(outRgb, [rr, rg, rb], clamp(bestRimW * 0.52, 0, 0.56))
      }
      setPx(x, y, outRgb[0], outRgb[1], outRgb[2], 255)
    }
  }

  // ================= 5. EXPRESSIVE PIXEL FACE (TRACKS POINTER + NATURAL BLINK) =================
  const blinkCycle = opts.time % 4.1
  const isBlinking = blinkCycle > 3.92
  const faceShiftX = Math.round(clamp(opts.gazeX, -1, 1) * 4.2)
  const faceShiftY = Math.round(clamp(opts.gazeY, -1, 1) * 2.6)
  const eyeY = Math.round(headCy - 1.2) + faceShiftY
  const leftEyeX = Math.round(headCx - 6.2) + faceShiftX
  const rightEyeX = Math.round(headCx + 6.2) + faceShiftX

  const onHead = (x: number, y: number) =>
    x >= 2 && y >= 2 && x < W - 2 && y < H - 2 && mask[y * W + x] === 2

  const drawEye = (cx: number, cy: number) => {
    if (isBlinking || (opts.mood === 'happy' && blinkCycle > 3.7)) {
      // Soft upward happy arch or calm closed lash
      const happyArch = opts.mood === 'happy' || opts.mood === 'spark'
      for (let dx = -2; dx <= 2; dx++) {
        const dy = happyArch ? (Math.abs(dx) === 2 ? 1 : 0) : Math.abs(dx) === 2 ? -1 : 0
        if (onHead(cx + dx, cy + dy)) setPx(cx + dx, cy + dy, skin.eye[0], skin.eye[1], skin.eye[2])
      }
      return
    }

    const ew = opts.mood === 'curious' ? 5 : 4
    const eh = opts.mood === 'spark' || opts.mood === 'curious' ? 6 : 5
    const x0 = cx - Math.floor(ew / 2)
    const y0 = cy - Math.floor(eh / 2)

    for (let dy = 0; dy < eh; dy++) {
      for (let dx = 0; dx < ew; dx++) {
        // Round off the 4 outer corners cleanly
        const isCorner = (dx === 0 || dx === ew - 1) && (dy === 0 || dy === eh - 1)
        if (isCorner) continue
        const px = x0 + dx
        const py = y0 + dy
        if (!onHead(px, py)) continue
        // Subtle lower iris glow inside eye
        const isIris = dy === eh - 1 || (dy === eh - 2 && dx > 0 && dx < ew - 1)
        const c = isIris ? skin.iris : skin.eye
        setPx(px, py, c[0], c[1], c[2])
      }
    }

    // Crisp specular catchlight glint (shifts slightly with dominant page light)
    const gx = x0 + 1
    const gy = y0 + 1
    if (onHead(gx, gy)) setPx(gx, gy, skin.glint[0], skin.glint[1], skin.glint[2])
    if (opts.mood === 'spark' && onHead(x0 + ew - 2, y0 + eh - 2)) {
      setPx(x0 + ew - 2, y0 + eh - 2, skin.glint[0], skin.glint[1], skin.glint[2])
    }
  }

  drawEye(leftEyeX, eyeY)
  drawEye(rightEyeX, eyeY)

  // Expressive pixel mouth
  const mouthCx = Math.round(headCx) + faceShiftX
  const mouthY = eyeY + 6

  if (opts.mood === 'curious') {
    // Small curious 'o' mouth
    for (let dy = 0; dy <= 2; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if ((dx === -1 || dx === 1) && (dy === 0 || dy === 2)) continue
        const px = mouthCx + dx
        const py = mouthY + dy
        if (onHead(px, py)) {
          const inner = dx === 0 && dy === 1
          const c = inner ? skin.inside : skin.mouth
          setPx(px, py, c[0], c[1], c[2])
        }
      }
    }
  } else if (opts.mood === 'happy' || opts.mood === 'spark') {
    // Wide joyful open smile with subtle rosy tongue
    for (let dx = -3; dx <= 3; dx++) {
      if (onHead(mouthCx + dx, mouthY)) {
        setPx(mouthCx + dx, mouthY, skin.mouth[0], skin.mouth[1], skin.mouth[2])
      }
    }
    for (let dx = -2; dx <= 2; dx++) {
      if (onHead(mouthCx + dx, mouthY + 1)) {
        const c = Math.abs(dx) <= 1 ? skin.inside : skin.mouth
        setPx(mouthCx + dx, mouthY + 1, c[0], c[1], c[2])
      }
    }
    for (let dx = -1; dx <= 1; dx++) {
      if (onHead(mouthCx + dx, mouthY + 2)) {
        setPx(mouthCx + dx, mouthY + 2, skin.tongue[0], skin.tongue[1], skin.tongue[2])
      }
    }
  } else {
    // Calm signature gentle smile
    const smilePts: [number, number][] = [
      [-3, 0],
      [-2, 1],
      [-1, 1],
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 0],
    ]
    for (const [dx, dy] of smilePts) {
      if (onHead(mouthCx + dx, mouthY + dy)) {
        setPx(mouthCx + dx, mouthY + dy, skin.mouth[0], skin.mouth[1], skin.mouth[2])
      }
    }
  }

  ctx.putImageData(img, 0, 0)
}
