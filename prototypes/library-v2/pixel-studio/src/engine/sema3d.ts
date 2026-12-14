/**
 * Zero-Glitch 3D Pixel Sema Engine with Smooth Continuous Rim Lighting.
 *
 * Key engineering & visual rules (honoring plan/blueprints/sema-smooth.md & sema-fixes.md):
 * 1. ZERO raster bobbing or idle pixel shimmer: head geometry is locked to an exact constant
 *    center inside the 44x62 art grid (24 art-px head). Breathing bob glides smoothly on
 *    device pixels via CSS transform, never shifting pixels inside the rasterizer.
 * 2. Authentic chunky pixel-art interior: 5 bold sculpted 3D planes (solid white specular,
 *    clean un-smudged lit dome, broad hero body, curved core shadow crescent, subtle floor
 *    bounce, and head-cast occlusion on the comma tail). Optional 1px Shadow Stitch strictly
 *    along the curved shadow terminator.
 * 3. Thoughtful edging & continuous rim lighting:
 *    - Smooth Edge (default): renders crisp chunky pixel art inside an exact device-resolution
 *      smooth sphere + comma silhouette (same growBody + clip principle as renderer.ts), then
 *      paints a silky, continuously tapering directional Fresnel rim highlight around the true
 *      3D edge facing each coloured page light. Zero choppiness, zero abrupt cut-offs, zero
 *      dark outline smothering the rim, and zero colour bleed onto Sema's face.
 *    - Pixel Edge: walks the exact connected perimeter contour with smooth angular luminance
 *      tapering so pure pixel-grid rims never skip pixels or break into choppy islands.
 */

export type SemaSkinId = 'blueberry' | 'cream' | 'ink' | 'emerald'
export type SemaDitherMode = 'cel' | 'stitch' | 'shadow-bayer'
export type SemaEdgeMode = 'smooth' | 'pixel'
export type SemaMood = 'calm' | 'curious' | 'happy' | 'spark'

export interface SemaPageLight {
  id: string
  label: string
  hex: string
  /** Direction vector from Sema toward the light source (x: right, y: down, z: toward viewer). */
  dx: number
  dy: number
  dz: number
  /** 0..1.4 intensity */
  intensity: number
}

export interface SemaRenderOptions {
  skin: SemaSkinId
  dither: SemaDitherMode
  edge: SemaEdgeMode
  mood: SemaMood
  dark: boolean
  /** Discrete integer-quantized gaze offsets (-2..2, -1..1) with hysteresis */
  gazeStepX: number
  gazeStepY: number
  /** Smooth gaze (-1..1) for subtle tail turn */
  gazeX: number
  /** Monotonic seconds from single clock */
  time: number
  /** Active page lights surrounding Sema */
  lights: readonly SemaPageLight[]
  /** 0..1.35 global multiplier for rim lighting */
  lightStrength: number
  /** Show page rim lighting */
  enablePageLight: boolean
}

type RGB = [number, number, number]

interface SemaSkin {
  label: string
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

function rgbCss(c: RGB, a = 1): string {
  return a >= 0.999 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`
}

const SKIN_HEX = {
  blueberry: {
    label: 'Blueberry',
    ramp: [
      '#282366', // 0 deep core shadow
      '#3c4aa8', // 1 shadow turn
      '#5880ea', // 2 broad true blueberry hero body
      '#84b6fc', // 3 clean glossy lit upper dome
      '#c2e4ff', // 4 specular halo
    ],
    spec: '#ffffff',
    bounce: '#5448a8',
    defaultRim: '#9cd8ff',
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
    ramp: ['#5e4f82', '#8e7eb3', '#cdc4e2', '#ede8f5', '#fffdf7'],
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
    ramp: ['#0d0d1f', '#1d2145', '#333f73', '#5466a3', '#899fd4'],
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
    ramp: ['#0f4247', '#19756d', '#34b589', '#72e0a5', '#c2fad2'],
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

// True site pixel grid: 44x62 art pixels (exact 24 art-pixel head diameter!)
export const SEMA_W = 44
export const SEMA_H = 62

const HEAD_R = 12.0
const HEAD_CX = 22.0
const HEAD_CY = 19.5 // LOCKED CONSTANT: zero idle raster shimmer!
const UNIT = 100 / HEAD_R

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

// Authentic comma tail spine (head radius = 100, pivot = 204)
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
    const wave = Math.sin(time * 1.75 - free * 1.9) * 2.4 * swayGain * free * free
    const turn = ((11 + wave + gazeX * 4.5 * free) * Math.PI) / 180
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

/**
 * Computes the smooth outer closed contour of the comma tail in art-pixel coordinates
 * by walking left & right side offsets perpendicular to the spline tangent, plus semicircular
 * endcaps on the round dot top and curled hook tip.
 */
function buildSmoothTailContour(balls: readonly TailBall[]): { x: number; y: number }[] {
  const n = balls.length
  const leftSide: { x: number; y: number }[] = []
  const rightSide: { x: number; y: number }[] = []

  const tangent = (i: number): [number, number] => {
    const a = balls[Math.max(0, i - 1)]!
    const b = balls[Math.min(n - 1, i + 1)]!
    const dx = b.x - a.x
    const dy = b.y - a.y
    const l = Math.hypot(dx, dy) || 1
    return [dx / l, dy / l]
  }

  for (let i = 0; i < n; i++) {
    const b = balls[i]!
    const [tx, ty] = tangent(i)
    // Perpendicular normal (right-hand side in screen coords)
    const px = -ty
    const py = tx
    rightSide.push({
      x: HEAD_CX + (b.x + px * b.r) / UNIT,
      y: HEAD_CY + (b.y + py * b.r) / UNIT,
    })
    leftSide.push({
      x: HEAD_CX + (b.x - px * b.r) / UNIT,
      y: HEAD_CY + (b.y - py * b.r) / UNIT,
    })
  }

  const pts: { x: number; y: number }[] = []

  // Top round comma bulb semicircular cap
  const b0 = balls[0]!
  const [t0x, t0y] = tangent(0)
  const a0Start = Math.atan2(-t0x, t0y) // left side
  const a0End = a0Start + Math.PI // sweep around top (-tangent) to right side
  for (let k = 0; k <= 10; k++) {
    const ang = a0Start - (k / 10) * Math.PI
    pts.push({
      x: HEAD_CX + (b0.x + Math.cos(ang) * b0.r) / UNIT,
      y: HEAD_CY + (b0.y + Math.sin(ang) * b0.r) / UNIT,
    })
  }
  void a0End

  // Right outer edge top -> tip
  for (let i = 1; i < n - 1; i++) pts.push(rightSide[i]!)

  // Tip semicircular rounded endcap (sweep outward in +tangent direction from rightSide to leftSide)
  const bLast = balls[n - 1]!
  const [tLx, tLy] = tangent(n - 1)
  const aLStart = Math.atan2(tLx, -tLy) // rightSide normal (-tLy, tLx)
  for (let k = 0; k <= 8; k++) {
    const ang = aLStart - (k / 8) * Math.PI
    pts.push({
      x: HEAD_CX + (bLast.x + Math.cos(ang) * bLast.r) / UNIT,
      y: HEAD_CY + (bLast.y + Math.sin(ang) * bLast.r) / UNIT,
    })
  }

  // Left inner edge tip -> top
  for (let i = n - 2; i >= 1; i--) pts.push(leftSide[i]!)

  // One light Chaikin-like laplacian smoothing pass so the comma curve is silky continuous
  const out = pts.map((p, i) => {
    const prev = pts[(i - 1 + pts.length) % pts.length]!
    const next = pts[(i + 1) % pts.length]!
    return {
      x: p.x * 0.6 + (prev.x + next.x) * 0.2,
      y: p.y * 0.6 + (prev.y + next.y) * 0.2,
    }
  })
  return out
}

function traceSmoothPolygon(ctx: CanvasRenderingContext2D, pts: readonly { x: number; y: number }[], s: number) {
  const n = pts.length
  if (n < 3) return
  const mid = (i: number) => {
    const a = pts[(i + n) % n]!
    const b = pts[(i + 1) % n]!
    return { x: ((a.x + b.x) * 0.5) * s, y: ((a.y + b.y) * 0.5) * s }
  }
  ctx.beginPath()
  const m0 = mid(-1)
  ctx.moveTo(m0.x, m0.y)
  for (let i = 0; i < n; i++) {
    const p = pts[i]!
    const m = mid(i)
    ctx.quadraticCurveTo(p.x * s, p.y * s, m.x, m.y)
  }
  ctx.closePath()
}

// Studio key light from upper-left so 3D volume + curved shadow crescent read immediately
const KEY = norm3(-0.54, -0.62, 0.57)
const BOUNCE_DIR = norm3(0.45, 0.78, 0.42)
const STUDIO_RIM = norm3(0.84, -0.16, -0.34)
const SPEC_HALF = norm3(-0.46, -0.58, 0.67)

interface ParsedLight {
  rgb: RGB
  dx: number
  dy: number
  dz: number
  intensity: number
}

function shadeBasePixel(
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
  hasPageLights: boolean,
): { rgb: RGB; band: number } {
  const dKey = nx * KEY[0] + ny * KEY[1] + nz * KEY[2]
  const keyTerm = Math.pow(clamp((dKey + 0.19) / 1.19), 1.18)
  const skyTerm = (0.5 - 0.5 * ny) * 0.1
  const lightVal = clamp((keyTerm * 0.9 + skyTerm) * (1 - ao * 0.76))

  // Solid crisp upper-left glossy specular highlight (NEVER dithered!)
  const halfDot = clamp(nx * SPEC_HALF[0] + ny * SPEC_HALF[1] + nz * SPEC_HALF[2])
  if (glossy && Math.pow(halfDot, 54) > 0.56) {
    return { rgb: skin.spec, band: 5 }
  }

  let band: number
  if (lightVal > 0.87) band = 4
  else if (lightVal > 0.65) band = 3
  else if (lightVal > 0.34) band = 2
  else if (lightVal > 0.145) band = 1
  else band = 0

  // Surgical shadow-terminator dithering ONLY (glossy lit planes stay 100% clean and solid!)
  if (dither === 'stitch') {
    const checker = ((x + y) & 1) === 0
    if (lightVal >= 0.3 && lightVal <= 0.38) band = checker ? 2 : 1
    else if (lightVal >= 0.12 && lightVal <= 0.17) band = checker ? 1 : 0
  } else if (dither === 'shadow-bayer') {
    const bayer = BAYER4[(y & 3) * 4 + (x & 3)]!
    if (lightVal >= 0.27 && lightVal <= 0.41) {
      band = (lightVal - 0.27) / 0.14 > bayer ? 2 : 1
    } else if (lightVal >= 0.09 && lightVal <= 0.2) {
      band = (lightVal - 0.09) / 0.11 > bayer ? 1 : 0
    }
  }

  let base: RGB = skin.ramp[band]!

  // Classic 3D floor bounce light tucked strictly behind the deep core shadow crescent
  const edge = 1 - clamp(nz)
  const dBounce = clamp(nx * BOUNCE_DIR[0] + ny * BOUNCE_DIR[1] + nz * BOUNCE_DIR[2])
  if (dKey < -0.08 && edge > 0.4 && edge < 0.82 && dBounce > 0.78 && ao < 0.28) {
    base = skin.bounce
  }

  // Calm cool studio back-rim when page lighting is off
  if (!hasPageLights && dKey < 0.1 && edge > 0.66) {
    const dStudioRim = clamp(nx * STUDIO_RIM[0] + ny * STUDIO_RIM[1] + nz * STUDIO_RIM[2])
    if (dStudioRim > 0.62) {
      base = mixRgb(base, skin.defaultRim, dark ? 0.52 : 0.38)
    }
  }

  return { rgb: base, band }
}

/**
 * Dilates body pixel colors outward by 2 rings so smooth device-resolution clipping
 * NEVER reveals empty anti-aliased fringe gaps around the sprite.
 */
function dilateColors(
  rgba: Uint8ClampedArray,
  mask: Uint8Array,
  targetVal: number,
  W: number,
  H: number,
  rings = 2,
) {
  let filled = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) if (mask[i] === targetVal) filled[i] = 1

  for (let ring = 0; ring < rings; ring++) {
    const next = filled.slice()
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const idx = y * W + x
        if (filled[idx]) continue
        const neighbors = [idx - 1, idx + 1, idx - W, idx + W, idx - W - 1, idx - W + 1, idx + W - 1, idx + W + 1]
        for (let k = 0; k < neighbors.length; k++) {
          const ni = neighbors[k]!
          if (!filled[ni]) continue
          const o = idx * 4
          const no = ni * 4
          rgba[o] = rgba[no]!
          rgba[o + 1] = rgba[no + 1]!
          rgba[o + 2] = rgba[no + 2]!
          rgba[o + 3] = 255
          next[idx] = 1
          break
        }
      }
    }
    filled = next
  }
}

/**
 * Evaluates smooth directional rim lighting at any continuous 2D outward unit normal (nx, ny).
 * Returns blended luminous rim colour + smooth continuous strength (0..1) that tapers gently
 * to zero around the perimeter (NEVER abruptly cut off!).
 */
function evalContinuousRim(
  nx: number,
  ny: number,
  lights: readonly ParsedLight[],
  lightStrength: number,
  dark: boolean,
): { rgb: RGB; alpha: number } | null {
  if (!lights.length || lightStrength <= 0.01) return null
  let sr = 0
  let sg = 0
  let sb = 0
  let sw = 0
  let peak = 0

  for (let i = 0; i < lights.length; i++) {
    const L = lights[i]!
    const l2d = Math.hypot(L.dx, L.dy) || 1
    const dot2 = (nx * L.dx + ny * L.dy) / l2d
    if (dot2 <= 0) continue
    // Smooth cosine-power arc: bright along the facing arc, tapering cleanly to 0 with zero cut-off!
    const arc = Math.pow(dot2, 1.85)
    const energy = arc * L.intensity * lightStrength * (dark ? 1.05 : 0.92)
    if (energy > 0.01) {
      sr += L.rgb[0] * energy
      sg += L.rgb[1] * energy
      sb += L.rgb[2] * energy
      sw += energy
      if (energy > peak) peak = energy
    }
  }

  if (sw <= 0.02) return null
  const avg: RGB = [
    clamp(Math.round(sr / sw), 0, 255),
    clamp(Math.round(sg / sw), 0, 255),
    clamp(Math.round(sb / sw), 0, 255),
  ]
  const luminous = liftRgb(avg, dark ? 0.42 : 0.32)
  return { rgb: luminous, alpha: clamp(peak, 0, 0.95) }
}

/**
 * Paints a silky, smoothly tapering multi-layer directional Fresnel rim around ANY closed
 * smooth contour at full device resolution:
 * - Subtle base silhouette contour (lit upper-left -> dark lower-right)
 * - Continuous inner Fresnel rim glow (tapers smoothly into Sema's interior, zero choppiness!)
 * - Crisp thin outer specular edge catchlight facing each coloured page light!
 */
function paintSmoothRimOverlay(
  ctx: CanvasRenderingContext2D,
  pts: readonly { x: number; y: number }[],
  scalePx: number,
  skin: SemaSkin,
  lights: readonly ParsedLight[],
  lightStrength: number,
  dark: boolean,
) {
  const n = pts.length
  if (n < 3) return

  // Compute bounding box for base rim gradient
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const p of pts) {
    if (p.x < x0) x0 = p.x
    if (p.y < y0) y0 = p.y
    if (p.x > x1) x1 = p.x
    if (p.y > y1) y1 = p.y
  }

  // 1. Refined thin base 3D silhouette edge (clipped cleanly inside the shape)
  ctx.save()
  traceSmoothPolygon(ctx, pts, scalePx)
  ctx.clip()

  const baseGrad = ctx.createLinearGradient(x0 * scalePx, y0 * scalePx, x1 * scalePx, y1 * scalePx)
  baseGrad.addColorStop(0, rgbCss(skin.outlineLit, 0.85))
  baseGrad.addColorStop(0.55, rgbCss(skin.outlineMid, 0.9))
  baseGrad.addColorStop(1, rgbCss(skin.outlineDark, 0.95))
  ctx.strokeStyle = baseGrad
  ctx.lineWidth = scalePx * 1.15 // clipped in half -> clean ~0.58 art-px crisp bevel edge!
  ctx.lineJoin = 'round'
  ctx.stroke()

  // 2. Continuous smoothly tapering coloured directional Fresnel rim light (ZERO choppiness, ZERO cut-offs!)
  if (lights.length > 0 && lightStrength > 0.01) {
    // Walk perimeter segments and stroke smooth tapered inner glow + razor-thin edge catchlight
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    const cx = (x0 + x1) * 0.5
    const cy = (y0 + y1) * 0.5

    for (let i = 0; i < n; i++) {
      const a = pts[i]!
      const b = pts[(i + 1) % n]!
      const mx = (a.x + b.x) * 0.5
      const my = (a.y + b.y) * 0.5
      // Outward segment normal (oriented away from shape interior)
      const tx = b.x - a.x
      const ty = b.y - a.y
      const tl = Math.hypot(tx, ty) || 1
      let nx = ty / tl
      let ny = -tx / tl
      // Ensure outward orientation relative to local centroid
      if (nx * (mx - cx) + ny * (my - cy) < 0) {
        nx = -nx
        ny = -ny
      }

      const rim = evalContinuousRim(nx, ny, lights, lightStrength, dark)
      if (!rim || rim.alpha < 0.03) continue

      // Layer A: Soft inner Fresnel rim shelf (strictly hugging the outer 1.2 art-px contour!)
      ctx.beginPath()
      ctx.moveTo(a.x * scalePx, a.y * scalePx)
      ctx.lineTo(b.x * scalePx, b.y * scalePx)
      ctx.strokeStyle = rgbCss(rim.rgb, rim.alpha * (dark ? 0.52 : 0.42))
      ctx.lineWidth = scalePx * (1.2 + rim.alpha * 1.15)
      ctx.stroke()

      // Layer B: Razor-crisp bright specular rim highlight kissing the exact edge!
      ctx.beginPath()
      ctx.moveTo(a.x * scalePx, a.y * scalePx)
      ctx.lineTo(b.x * scalePx, b.y * scalePx)
      ctx.strokeStyle = rgbCss(liftRgb(rim.rgb, 0.45), rim.alpha * (dark ? 0.92 : 0.82))
      ctx.lineWidth = scalePx * (0.55 + rim.alpha * 0.48)
      ctx.stroke()
    }
  }

  ctx.restore()
}

// Reusable scratch offscreen canvases for crisp pixel -> Retina device-resolution compositing
let scratchHeadCanvas: HTMLCanvasElement | null = null
let scratchTailCanvas: HTMLCanvasElement | null = null

function getScratch(which: 'head' | 'tail'): HTMLCanvasElement {
  if (which === 'head') {
    if (!scratchHeadCanvas) {
      scratchHeadCanvas = document.createElement('canvas')
      scratchHeadCanvas.width = SEMA_W
      scratchHeadCanvas.height = SEMA_H
    }
    return scratchHeadCanvas
  }
  if (!scratchTailCanvas) {
    scratchTailCanvas = document.createElement('canvas')
    scratchTailCanvas.width = SEMA_W
    scratchTailCanvas.height = SEMA_H
  }
  return scratchTailCanvas
}

// Precomputed 64-vertex smooth circle for the head contour (locked constant!)
const HEAD_CIRCLE_PTS: readonly { x: number; y: number }[] = Array.from({ length: 64 }, (_, i) => {
  const a = (i / 64) * Math.PI * 2
  return {
    x: HEAD_CX + Math.cos(a) * HEAD_R,
    y: HEAD_CY + Math.sin(a) * HEAD_R,
  }
})

/**
 * Renders 3D Pixel Sema onto a full device-resolution canvas (`SEMA_W * scalePx` x `SEMA_H * scalePx`)
 * with crisp chunky 24px pixel art inside and silky, continuous, un-cut rim lighting on the edge!
 */
export function renderSema3D(
  ctx: CanvasRenderingContext2D,
  scalePx: number,
  opts: SemaRenderOptions,
): void {
  const W = SEMA_W
  const H = SEMA_H
  const outW = Math.round(W * scalePx)
  const outH = Math.round(H * scalePx)

  if (ctx.canvas.width !== outW || ctx.canvas.height !== outH) {
    ctx.canvas.width = outW
    ctx.canvas.height = outH
  }
  ctx.clearRect(0, 0, outW, outH)

  const skin = SEMA_SKINS[opts.skin] ?? SEMA_SKINS.blueberry
  const activeLights: ParsedLight[] = opts.enablePageLight
    ? opts.lights.map(l => {
        const [dx, dy, dz] = norm3(l.dx, l.dy, l.dz)
        return { rgb: hexToRgb(l.hex), dx, dy, dz, intensity: l.intensity }
      })
    : []
  const hasPageLights = activeLights.length > 0 && opts.lightStrength > 0.02

  // ================= 1. GROUND CONTACT SHADOW (SHIFTS SMOOTHLY OPPOSITE LIGHT) =================
  let domX = -0.3
  if (hasPageLights) {
    let sx = 0
    let sw = 0
    for (const l of activeLights) {
      sx += l.dx * l.intensity
      sw += l.intensity
    }
    if (sw > 0.01) domX = clamp((sx / sw) * 0.6 - 0.15, -0.8, 0.8)
  }

  const shCx = (22.0 - domX * 2.2) * scalePx
  const shCy = 56.5 * scalePx
  const shRx = 9.4 * scalePx
  const shRy = 2.15 * scalePx
  ctx.save()
  ctx.fillStyle = opts.dark ? 'rgba(4,6,15,0.46)' : 'rgba(28,34,62,0.16)'
  ctx.beginPath()
  ctx.ellipse(shCx, shCy, shRx, shRy, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = opts.dark ? 'rgba(4,6,15,0.34)' : 'rgba(28,34,62,0.12)'
  ctx.beginPath()
  ctx.ellipse(shCx, shCy, shRx * 0.62, shRy * 0.58, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // ================= 2. RASTERIZE CHUNKY 24PX PIXEL TAIL =================
  const moodEnergy = opts.mood === 'spark' ? 1.25 : opts.mood === 'happy' ? 1.05 : 0.75
  const tailBalls = buildTailBalls(opts.time, moodEnergy, opts.gazeX)

  const tailCanvas = getScratch('tail')
  const tCtx = tailCanvas.getContext('2d')!
  const tImg = tCtx.createImageData(W, H)
  const tData = tImg.data
  const tMask = new Uint8Array(W * H)
  const tBand = new Int8Array(W * H).fill(-1)
  const tNx = new Float32Array(W * H)
  const tNy = new Float32Array(W * H)

  for (let y = 30; y < H - 3; y++) {
    for (let x = 5; x < W - 5; x++) {
      const bx = (x + 0.5 - HEAD_CX) * UNIT
      const by = (y + 0.5 - HEAD_CY) * UNIT
      const hit = sampleTailTube(tailBalls, bx, by)
      if (!hit) continue

      const tx = -bx
      const ty = -by
      const tz = -hit.z
      const far = Math.hypot(tx, ty, tz) || 1
      const facing = hit.nx * (tx / far) + hit.ny * (ty / far) + hit.nz * (tz / far)
      const ao = clamp(facing * 1.15 + 0.16) * Math.min(1, (124 / far) ** 2) * 0.92

      const shaded = shadeBasePixel(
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
        hasPageLights,
      )
      const idx = y * W + x
      tMask[idx] = 1
      tBand[idx] = shaded.band
      tNx[idx] = hit.nx
      tNy[idx] = hit.ny
      const o = idx * 4
      tData[o] = shaded.rgb[0]
      tData[o + 1] = shaded.rgb[1]
      tData[o + 2] = shaded.rgb[2]
      tData[o + 3] = 255
    }
  }

  // ================= 3. RASTERIZE CHUNKY 24PX PIXEL HEAD (LOCKED CONSTANT CENTER!) =================
  const headCanvas = getScratch('head')
  const hCtx = headCanvas.getContext('2d')!
  const hImg = hCtx.createImageData(W, H)
  const hData = hImg.data
  const hMask = new Uint8Array(W * H)
  const hBand = new Int8Array(W * H).fill(-1)
  const hNx = new Float32Array(W * H)
  const hNy = new Float32Array(W * H)

  for (let y = Math.floor(HEAD_CY - HEAD_R - 1); y <= Math.ceil(HEAD_CY + HEAD_R + 1); y++) {
    for (let x = Math.floor(HEAD_CX - HEAD_R - 1); x <= Math.ceil(HEAD_CX + HEAD_R + 1); x++) {
      const nx = (x + 0.5 - HEAD_CX) / HEAD_R
      const ny = (y + 0.5 - HEAD_CY) / HEAD_R
      const r2 = nx * nx + ny * ny
      if (r2 >= 1) continue
      const nz = Math.sqrt(1 - r2)
      const ao = clamp((ny - 0.74) / 0.26) * 0.22

      const shaded = shadeBasePixel(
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
        hasPageLights,
      )
      const idx = y * W + x
      hMask[idx] = 2
      hBand[idx] = shaded.band
      hNx[idx] = nx
      hNy[idx] = ny
      const o = idx * 4
      hData[o] = shaded.rgb[0]
      hData[o + 1] = shaded.rgb[1]
      hData[o + 2] = shaded.rgb[2]
      hData[o + 3] = 255
    }
  }

  // ================= 4. STAMP ICONIC CHUNKY PIXEL FACE (STABLE HYSTERESIS GAZE!) =================
  const setHeadPx = (x: number, y: number, c: RGB) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return
    const o = (y * W + x) * 4
    hData[o] = c[0]
    hData[o + 1] = c[1]
    hData[o + 2] = c[2]
    hData[o + 3] = 255
  }

  const blinkCycle = opts.time % 4.3
  const isBlinking = blinkCycle > 4.14
  const eyeY = Math.round(HEAD_CY - 1) + opts.gazeStepY
  const leftEyeX = Math.round(HEAD_CX - 4) + opts.gazeStepX
  const rightEyeX = Math.round(HEAD_CX + 4) + opts.gazeStepX

  const onHead = (x: number, y: number) =>
    x >= 2 && y >= 2 && x < W - 2 && y < H - 2 && hMask[y * W + x] === 2

  // Rosy 2x1 pixel cheeks tucked neatly under outer eye corners
  const drawCheek = (cx: number, cy: number) => {
    for (let dx = 0; dx <= 1; dx++) {
      const px = cx + dx
      if (!onHead(px, cy)) continue
      const b = hBand[cy * W + px]!
      setHeadPx(px, cy, b >= 2 ? skin.blushLit : skin.blushShadow)
    }
  }
  drawCheek(leftEyeX - 3, eyeY + 2)
  drawCheek(rightEyeX + 2, eyeY + 2)

  // Chunky expressive 3x4 pixel eyes with crisp 1px white specular catchlight
  const drawEye = (cx: number, cy: number) => {
    if (isBlinking || (opts.mood === 'happy' && blinkCycle > 3.95)) {
      const happyArch = opts.mood === 'happy' || opts.mood === 'spark'
      for (let dx = -1; dx <= 1; dx++) {
        const dy = happyArch ? (Math.abs(dx) === 1 ? 1 : 0) : Math.abs(dx) === 1 ? -1 : 0
        if (onHead(cx + dx, cy + dy)) setHeadPx(cx + dx, cy + dy, skin.eye)
      }
      return
    }

    const eh = opts.mood === 'spark' || opts.mood === 'curious' ? 5 : 4
    const x0 = cx - 1
    const y0 = cy - Math.floor(eh / 2)

    for (let dy = 0; dy < eh; dy++) {
      for (let dx = 0; dx < 3; dx++) {
        if (eh >= 5 && (dy === 0 || dy === eh - 1) && (dx === 0 || dx === 2)) continue
        const px = x0 + dx
        const py = y0 + dy
        if (!onHead(px, py)) continue
        const isIris = dy === eh - 1 && dx === 1
        setHeadPx(px, py, isIris ? skin.iris : skin.eye)
      }
    }

    if (onHead(x0, y0)) setHeadPx(x0, y0, skin.glint)
    if (opts.mood === 'spark' && onHead(x0 + 2, y0 + eh - 2)) {
      setHeadPx(x0 + 2, y0 + eh - 2, skin.glint)
    }
  }

  drawEye(leftEyeX, eyeY)
  drawEye(rightEyeX, eyeY)

  // Clean chunky pixel mouth
  const mouthCx = Math.round(HEAD_CX) + opts.gazeStepX
  const mouthY = eyeY + 3

  if (opts.mood === 'curious') {
    for (const [dx, dy] of [
      [0, 0],
      [-1, 1],
      [1, 1],
      [0, 2],
    ] as const) {
      if (onHead(mouthCx + dx, mouthY + dy)) setHeadPx(mouthCx + dx, mouthY + dy, skin.mouth)
    }
    if (onHead(mouthCx, mouthY + 1)) setHeadPx(mouthCx, mouthY + 1, skin.inside)
  } else if (opts.mood === 'happy' || opts.mood === 'spark') {
    for (let dx = -2; dx <= 2; dx++) {
      if (onHead(mouthCx + dx, mouthY)) setHeadPx(mouthCx + dx, mouthY, skin.mouth)
    }
    for (let dx = -1; dx <= 1; dx++) {
      if (onHead(mouthCx + dx, mouthY + 1)) {
        setHeadPx(mouthCx + dx, mouthY + 1, dx === 0 ? skin.tongue : skin.inside)
      }
    }
  } else {
    for (const [dx, dy] of [
      [-2, 0],
      [-1, 1],
      [0, 1],
      [1, 1],
      [2, 0],
    ] as const) {
      if (onHead(mouthCx + dx, mouthY + dy)) setHeadPx(mouthCx + dx, mouthY + dy, skin.mouth)
    }
  }

  // ================= 5. EDGE FINISH & CONTINUOUS RIM LIGHTING =================
  if (opts.edge === 'smooth') {
    // Dilate body pixel colors outward by 2 rings so smooth contour clipping never leaves a gap!
    dilateColors(tData, tMask, 1, W, H, 2)
    dilateColors(hData, hMask, 2, W, H, 2)
    tCtx.putImageData(tImg, 0, 0)
    hCtx.putImageData(hImg, 0, 0)

    const tailPts = buildSmoothTailContour(tailBalls)

    // --- Draw Tail: crisp chunky pixel interior clipped to smooth comma contour + continuous rim ---
    ctx.save()
    traceSmoothPolygon(ctx, tailPts, scalePx)
    ctx.clip()
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(tailCanvas, 0, 0, outW, outH)
    ctx.restore()
    paintSmoothRimOverlay(ctx, tailPts, scalePx, skin, activeLights, opts.lightStrength, opts.dark)

    // --- Draw Head: crisp chunky pixel interior clipped to exact smooth sphere + continuous rim ---
    ctx.save()
    traceSmoothPolygon(ctx, HEAD_CIRCLE_PTS, scalePx)
    ctx.clip()
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(headCanvas, 0, 0, outW, outH)
    ctx.restore()
    paintSmoothRimOverlay(
      ctx,
      HEAD_CIRCLE_PTS,
      scalePx,
      skin,
      activeLights,
      opts.lightStrength,
      opts.dark,
    )
  } else {
    // --- Pure Pixel Edge Mode: continuous unbroken perimeter rim with smooth angular taper! ---
    const applyPixelRimAndOutline = (
      rgba: Uint8ClampedArray,
      mask: Uint8Array,
      bandMap: Int8Array,
      nxMap: Float32Array,
      nyMap: Float32Array,
      targetVal: number,
    ) => {
      // 1) Connected inner perimeter ring (every body pixel touching empty space!)
      for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
          const idx = y * W + x
          if (mask[idx] !== targetVal) continue
          const isEdge =
            mask[idx - 1] !== targetVal ||
            mask[idx + 1] !== targetVal ||
            mask[idx - W] !== targetVal ||
            mask[idx + W] !== targetVal
          if (!isEdge) continue

          const rim = evalContinuousRim(nxMap[idx]!, nyMap[idx]!, activeLights, opts.lightStrength, opts.dark)
          if (!rim || rim.alpha < 0.08) continue
          const o = idx * 4
          const cur: RGB = [rgba[o]!, rgba[o + 1]!, rgba[o + 2]!]
          const blended = mixRgb(cur, rim.rgb, clamp(rim.alpha * 0.85, 0, 0.85))
          rgba[o] = blended[0]
          rgba[o + 1] = blended[1]
          rgba[o + 2] = blended[2]
        }
      }

      // 2) Crisp 1px outer selective outline that smoothly catches the rim colour (never smothering it!)
      for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
          const idx = y * W + x
          if (mask[idx] === targetVal) continue
          let bestBand = -1
          let anx = 0
          let any = 0
          let hits = 0
          for (const ni of [idx - 1, idx + 1, idx - W, idx + W]) {
            if (mask[ni] === targetVal) {
              if (bandMap[ni]! > bestBand) bestBand = bandMap[ni]!
              anx += nxMap[ni]!
              any += nyMap[ni]!
              hits++
            }
          }
          if (!hits) continue
          const al = Math.hypot(anx, any) || 1
          let outRgb =
            bestBand >= 3 ? skin.outlineLit : bestBand >= 2 ? skin.outlineMid : skin.outlineDark
          const rim = evalContinuousRim(anx / al, any / al, activeLights, opts.lightStrength, opts.dark)
          if (rim && rim.alpha > 0.08) {
            outRgb = mixRgb(outRgb, rim.rgb, clamp(rim.alpha * 0.65, 0, 0.68))
          }
          const o = idx * 4
          rgba[o] = outRgb[0]
          rgba[o + 1] = outRgb[1]
          rgba[o + 2] = outRgb[2]
          rgba[o + 3] = 255
        }
      }
    }

    applyPixelRimAndOutline(tData, tMask, tBand, tNx, tNy, 1)
    applyPixelRimAndOutline(hData, hMask, hBand, hNx, hNy, 2)
    tCtx.putImageData(tImg, 0, 0)
    hCtx.putImageData(hImg, 0, 0)

    ctx.imageSmoothingEnabled = false
    ctx.drawImage(tailCanvas, 0, 0, outW, outH)
    ctx.drawImage(headCanvas, 0, 0, outW, outH)
  }
}
