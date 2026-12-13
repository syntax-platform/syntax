import { useEffect, useRef } from 'react'
import type { CourseHue, EmblemKind, PixelSceneKind } from './data'

type RGB = [number, number, number]

interface HueColors {
  bg: RGB
  md: RGB
  ln: RGB
  hi: RGB
  dk: RGB
}

const LIGHT_HUES: Record<CourseHue, HueColors> = {
  blue:    { bg: [232, 239, 255], md: [199, 216, 255], ln: [38, 86, 232],  hi: [255, 255, 255], dk: [22, 46, 130] },
  violet:  { bg: [239, 234, 253], md: [216, 200, 251], ln: [108, 60, 229], hi: [255, 255, 255], dk: [56, 28, 128] },
  amber:   { bg: [251, 241, 216], md: [239, 217, 159], ln: [156, 107, 9],  hi: [255, 252, 240], dk: [92, 60, 4] },
  rose:    { bg: [253, 233, 238], md: [248, 198, 210], ln: [202, 42, 86],  hi: [255, 255, 255], dk: [115, 20, 48] },
  green:   { bg: [227, 245, 233], md: [188, 228, 202], ln: [23, 127, 70],  hi: [255, 255, 255], dk: [12, 72, 38] },
  teal:    { bg: [223, 244, 243], md: [178, 226, 224], ln: [12, 126, 122], hi: [255, 255, 255], dk: [8, 72, 70] },
  indigo:  { bg: [234, 234, 253], md: [201, 203, 249], ln: [67, 72, 214],  hi: [255, 255, 255], dk: [34, 38, 124] },
  emerald: { bg: [226, 245, 238], md: [184, 228, 212], ln: [17, 124, 91],  hi: [255, 255, 255], dk: [10, 72, 52] },
  sky:     { bg: [228, 242, 254], md: [189, 221, 250], ln: [20, 110, 194], hi: [255, 255, 255], dk: [12, 60, 114] },
  orange:  { bg: [253, 238, 217], md: [247, 210, 163], ln: [190, 91, 8],   hi: [255, 252, 245], dk: [108, 48, 4] },
  coral:   { bg: [252, 235, 230], md: [246, 202, 189], ln: [200, 68, 38],  hi: [255, 255, 255], dk: [116, 34, 18] },
  plum:    { bg: [244, 234, 248], md: [223, 198, 236], ln: [134, 50, 174], hi: [255, 255, 255], dk: [72, 24, 98] },
}

const DARK_HUES: Record<CourseHue, HueColors> = {
  blue:    { bg: [21, 32, 56],  md: [36, 57, 104],  ln: [127, 166, 255], hi: [225, 238, 255], dk: [11, 18, 34] },
  violet:  { bg: [32, 25, 54],  md: [57, 43, 102],  ln: [183, 153, 255], hi: [238, 228, 255], dk: [16, 12, 30] },
  amber:   { bg: [41, 34, 17],  md: [84, 67, 26],   ln: [232, 195, 91],  hi: [255, 242, 196], dk: [22, 17, 8] },
  rose:    { bg: [45, 22, 29],  md: [89, 36, 52],   ln: [255, 138, 168], hi: [255, 222, 232], dk: [24, 10, 15] },
  green:   { bg: [19, 40, 29],  md: [33, 82, 57],   ln: [99, 215, 153],  hi: [210, 250, 226], dk: [10, 22, 15] },
  teal:    { bg: [16, 39, 39],  md: [28, 77, 76],   ln: [84, 212, 204],  hi: [204, 248, 244], dk: [8, 21, 22] },
  indigo:  { bg: [26, 28, 57],  md: [46, 50, 106],  ln: [145, 151, 255], hi: [226, 228, 255], dk: [14, 15, 34] },
  emerald: { bg: [17, 40, 34],  md: [29, 81, 66],   ln: [92, 214, 177],  hi: [212, 250, 236], dk: [9, 22, 18] },
  sky:     { bg: [18, 35, 54],  md: [30, 66, 102],  ln: [109, 192, 255], hi: [218, 240, 255], dk: [10, 19, 32] },
  orange:  { bg: [44, 30, 16],  md: [90, 58, 24],   ln: [244, 168, 93],  hi: [255, 232, 204], dk: [24, 15, 8] },
  coral:   { bg: [46, 25, 21],  md: [92, 46, 37],   ln: [255, 148, 122], hi: [255, 226, 216], dk: [25, 12, 10] },
  plum:    { bg: [39, 25, 48],  md: [75, 43, 94],   ln: [214, 148, 245], hi: [244, 222, 255], dk: [20, 12, 26] },
}

function mix(a: RGB, b: RGB, t: number): RGB {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ]
}

function cssRgb(c: RGB, alpha = 1): string {
  return alpha >= 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${alpha})`
}

function useReducedMotionPref(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/* --------------------------------------------------------------------------
   Shared gentle animation clock (~15 fps for authentic pixel art cadence)
   -------------------------------------------------------------------------- */
type ClockListener = (sec: number) => void
const clockListeners = new Set<ClockListener>()
let clockRaf = 0
let clockStart = 0
let lastTick = 0

function tickClock(now: number) {
  if (!clockStart) clockStart = now
  if (now - lastTick >= 66) {
    lastTick = now
    const sec = (now - clockStart) / 1000
    for (const fn of clockListeners) fn(sec)
  }
  if (clockListeners.size > 0) {
    clockRaf = requestAnimationFrame(tickClock)
  } else {
    clockRaf = 0
  }
}

function subscribePixelClock(fn: ClockListener): () => void {
  clockListeners.add(fn)
  if (!clockRaf && typeof requestAnimationFrame !== 'undefined') {
    clockRaf = requestAnimationFrame(tickClock)
  }
  return () => {
    clockListeners.delete(fn)
    if (clockListeners.size === 0 && clockRaf) {
      cancelAnimationFrame(clockRaf)
      clockRaf = 0
    }
  }
}

/* --------------------------------------------------------------------------
   1. PixelEmblem: Real 3D-shaded animated pixel art for School & Classes
   -------------------------------------------------------------------------- */
export function PixelEmblem({
  kind,
  size = 28,
  dark = false,
  className,
}: {
  kind: EmblemKind
  size?: number
  dark?: boolean
  className?: string
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false

    const gridW = kind === 'physics-orbit' ? 28 : 20
    const gridH = 20
    canvas.width = gridW
    canvas.height = gridH

    const px = (x: number, y: number, color: string) => {
      const ix = Math.round(x)
      const iy = Math.round(y)
      if (ix < 0 || iy < 0 || ix >= gridW || iy >= gridH) return
      ctx.fillStyle = color
      ctx.fillRect(ix, iy, 1, 1)
    }

    const draw = (t: number) => {
      ctx.clearRect(0, 0, gridW, gridH)

      if (kind === 'school-crest') {
        // Example Academy: Animated pixel shield/lantern with warm breathing star core
        const pal = dark ? DARK_HUES.indigo : LIGHT_HUES.indigo
        const gold = dark ? DARK_HUES.amber : LIGHT_HUES.amber
        const outline = cssRgb(dark ? pal.ln : pal.dk)
        const body = cssRgb(dark ? pal.md : pal.ln)
        const lit = cssRgb(mix(pal.ln, pal.hi, 0.45))
        const pulse = 0.5 + 0.5 * Math.sin(t * 2.4)
        const spark = cssRgb(mix(gold.ln, [255, 252, 230], 0.35 + 0.55 * pulse))

        // Crisp heraldic shield silhouette
        for (let y = 2; y <= 17; y++) {
          const half = y <= 10 ? 6 : Math.max(0, Math.round(6 - (y - 10) * 0.85))
          for (let x = 10 - half; x <= 9 + half; x++) {
            const isEdge =
              y === 2 ||
              x === 10 - half ||
              x === 9 + half ||
              (y >= 16 && Math.abs(x - 9.5) <= 1)
            if (isEdge) {
              px(x, y, outline)
            } else if (x < 9 && y < 10) {
              px(x, y, lit)
            } else {
              px(x, y, body)
            }
          }
        }
        // Subtle animated pixel compass star inside crest
        px(9, 9, spark)
        px(10, 9, spark)
        px(9, 10, spark)
        px(10, 10, spark)
        px(9, 7, spark)
        px(10, 12, spark)
        px(7, 9, spark)
        px(12, 10, spark)
        if (pulse > 0.55) {
          px(9, 6, cssRgb(gold.hi))
          px(10, 13, cssRgb(gold.hi))
        }
        return
      }

      if (kind === 'math-prism') {
        // Grade 10 Math: Rotating 3D-shaded pixel sphere with latitude bands & cobalt gleam
        const pal = dark ? DARK_HUES.blue : LIGHT_HUES.blue
        const cx = 9.5
        const cy = 9.5
        const r = 7.4
        const spin = t * 0.9

        for (let y = 0; y < gridH; y++) {
          for (let x = 0; x < gridW; x++) {
            const dx = (x - cx) / r
            const dy = (y - cy) / r
            const d2 = dx * dx + dy * dy
            if (d2 > 1.0) continue
            const dz = Math.sqrt(Math.max(0, 1 - d2))
            if (d2 > 0.78) {
              px(x, y, cssRgb(dark ? pal.dk : pal.dk))
              continue
            }
            // Directional light from top-left + rotating geometric grid latitude/longitude
            const light = Math.max(0, Math.min(1, -dx * 0.55 - dy * 0.55 + dz * 0.75))
            const lon = Math.atan2(dx, dz) + spin
            const band = Math.abs(Math.sin(lon * 2.5)) > 0.88 || Math.abs(dy) < 0.14
            let c: RGB
            if (light > 0.86) c = pal.hi
            else if (light > 0.62) c = band ? pal.hi : mix(pal.ln, pal.hi, 0.45)
            else if (light > 0.36) c = band ? mix(pal.ln, pal.hi, 0.35) : pal.ln
            else c = mix(pal.ln, pal.dk, 0.55)
            px(x, y, cssRgb(c))
          }
        }
        return
      }

      if (kind === 'physics-orbit') {
        // Physics and Waves: Rotating 3D-shaded pixel ringed planet in teal + luminous ring
        const pal = dark ? DARK_HUES.teal : LIGHT_HUES.teal
        const ringPal = dark ? DARK_HUES.violet : LIGHT_HUES.sky
        const cx = 13.5
        const cy = 9.5
        const r = 6.2
        const spin = t * 0.85

        // Back half of ring
        for (let a = Math.PI; a < Math.PI * 2; a += 0.08) {
          const rx = Math.cos(a) * 11.2
          const ry = Math.sin(a) * 3.4
          const tx = cx + rx * 0.92 - ry * 0.36
          const ty = cy + rx * 0.36 + ry * 0.92
          px(tx, ty, cssRgb(mix(ringPal.ln, pal.dk, 0.25)))
        }

        // Sphere
        for (let y = 0; y < gridH; y++) {
          for (let x = 0; x < gridW; x++) {
            const dx = (x - cx) / r
            const dy = (y - cy) / r
            const d2 = dx * dx + dy * dy
            if (d2 > 1.0) continue
            const dz = Math.sqrt(Math.max(0, 1 - d2))
            if (d2 > 0.78) {
              px(x, y, cssRgb(pal.dk))
              continue
            }
            const light = Math.max(0, Math.min(1, -dx * 0.55 - dy * 0.55 + dz * 0.75))
            const lon = Math.atan2(dx, dz) - spin
            const wave = Math.sin(dy * 5.2 + Math.sin(lon * 2) * 0.7) > 0.25
            let c: RGB
            if (light > 0.86) c = pal.hi
            else if (light > 0.58) c = wave ? mix(pal.ln, pal.hi, 0.55) : pal.ln
            else if (light > 0.32) c = wave ? pal.ln : mix(pal.ln, pal.md, 0.45)
            else c = mix(pal.ln, pal.dk, 0.6)
            px(x, y, cssRgb(c))
          }
        }

        // Front half of ring + tiny orbiting moon pixel
        for (let a = 0; a <= Math.PI; a += 0.08) {
          const rx = Math.cos(a) * 11.2
          const ry = Math.sin(a) * 3.4
          const tx = cx + rx * 0.92 - ry * 0.36
          const ty = cy + rx * 0.36 + ry * 0.92
          px(tx, ty, cssRgb(a > 0.7 && a < 2.2 ? pal.hi : ringPal.ln))
        }
        const moonA = t * 1.4
        const mrx = Math.cos(moonA) * 11.4
        const mry = Math.sin(moonA) * 3.5
        if (Math.sin(moonA) >= -0.2) {
          const mx = cx + mrx * 0.92 - mry * 0.36
          const my = cy + mrx * 0.36 + mry * 0.92
          px(mx, my, cssRgb(pal.hi))
          px(mx + 1, my, cssRgb(pal.hi))
        }
      }
    }

    draw(0)
    if (useReducedMotionPref()) return
    return subscribePixelClock(draw)
  }, [kind, dark])

  const width = kind === 'physics-orbit' ? Math.round(size * 1.4) : size

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={{
        width: `${width}px`,
        height: `${size}px`,
        imageRendering: 'pixelated',
        display: 'block',
        flexShrink: 0,
      }}
    />
  )
}

/* --------------------------------------------------------------------------
   2. PixelFinishedSeal: Crisp animated gleaming pixel star for finished cards
   -------------------------------------------------------------------------- */
export function PixelFinishedSeal({ hue, dark }: { hue: CourseHue; dark: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false
    canvas.width = 12
    canvas.height = 12

    const pal = (dark ? DARK_HUES : LIGHT_HUES)[hue]
    const draw = (t: number) => {
      ctx.clearRect(0, 0, 12, 12)
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.8)
      const core = cssRgb(pal.hi)
      const mid = cssRgb(mix(pal.ln, pal.hi, 0.55))
      const arm = pulse > 0.5 ? 4 : 3

      // 4-point gleaming pixel star
      ctx.fillStyle = mid
      for (let d = -arm; d <= arm; d++) {
        ctx.fillRect(6 + d, 6, 1, 1)
        ctx.fillRect(6, 6 + d, 1, 1)
      }
      ctx.fillStyle = core
      ctx.fillRect(5, 5, 3, 3)
      ctx.fillRect(6, 4, 1, 5)
      ctx.fillRect(4, 6, 5, 1)
    }

    draw(0)
    if (useReducedMotionPref()) return
    return subscribePixelClock(draw)
  }, [hue, dark])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        width: 18,
        height: 18,
        imageRendering: 'pixelated',
        display: 'block',
      }}
    />
  )
}

/* --------------------------------------------------------------------------
   3. PixelCoverScene: Calm, atmospheric 48x36 animated pixel-art album covers
   -------------------------------------------------------------------------- */
export function PixelCoverScene({
  scene,
  hue,
  dark,
  finished,
}: {
  scene: PixelSceneKind
  hue: CourseHue
  dark: boolean
  finished?: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false

    const W = 48
    const H = 36
    canvas.width = W
    canvas.height = H

    const pal = (dark ? DARK_HUES : LIGHT_HUES)[hue]
    const cBg = cssRgb(pal.bg)
    const cMd = cssRgb(pal.md)
    const cMdSoft = cssRgb(mix(pal.bg, pal.md, 0.55))
    const cLn = cssRgb(pal.ln)
    const cLnSoft = cssRgb(mix(pal.md, pal.ln, 0.5))
    const cHi = cssRgb(pal.hi)
    const cDk = cssRgb(pal.dk)

    const p = (x: number, y: number, color: string, w = 1, h = 1) => {
      const ix = Math.round(x)
      const iy = Math.round(y)
      if (ix + w <= 0 || iy + h <= 0 || ix >= W || iy >= H) return
      ctx.fillStyle = color
      ctx.fillRect(ix, iy, w, h)
    }

    const line = (x0: number, y0: number, x1: number, y1: number, color: string) => {
      let ix0 = Math.round(x0)
      let iy0 = Math.round(y0)
      const ix1 = Math.round(x1)
      const iy1 = Math.round(y1)
      const dx = Math.abs(ix1 - ix0)
      const dy = Math.abs(iy1 - iy0)
      const sx = ix0 < ix1 ? 1 : -1
      const sy = iy0 < iy1 ? 1 : -1
      let err = dx - dy
      for (let guard = 0; guard < 120; guard++) {
        p(ix0, iy0, color)
        if (ix0 === ix1 && iy0 === iy1) break
        const e2 = 2 * err
        if (e2 > -dy) {
          err -= dy
          ix0 += sx
        }
        if (e2 < dx) {
          err += dx
          iy0 += sy
        }
      }
    }

    const draw = (t: number) => {
      ctx.fillStyle = cBg
      ctx.fillRect(0, 0, W, H)

      // Subtle dithered horizon glow at top-left
      for (let y = 0; y < 12; y += 2) {
        for (let x = 0; x < 20 - y; x += 2) {
          if ((x + y) % 4 === 0) p(x, y, cssRgb(mix(pal.bg, pal.hi, dark ? 0.05 : 0.35)))
        }
      }

      switch (scene) {
        case 'slope': {
          // Crisp coordinate grid + slope triangle + calmly gliding point
          for (let x = 8; x <= 40; x += 8) line(x, 4, x, 30, cMdSoft)
          for (let y = 6; y <= 28; y += 7) line(6, y, 42, y, cMdSoft)
          // Filled rise-run triangle
          for (let x = 16; x <= 32; x++) {
            const topY = Math.round(25 - ((x - 16) / 16) * 14)
            for (let y = topY; y <= 25; y++) {
              if ((x + y) % 2 === 0) p(x, y, cMd)
            }
          }
          line(16, 25, 32, 25, cLnSoft)
          line(32, 25, 32, 11, cLnSoft)
          line(9, 31, 39, 5, cLn)
          line(9, 30, 39, 4, cLn)
          // Gliding point along the slope
          const u = 0.5 + 0.45 * Math.sin(t * 0.9)
          const gx = 12 + u * 24
          const gy = 28 - u * 21
          p(gx - 1, gy - 1, cDk, 3, 3)
          p(gx, gy, cHi, 1, 1)
          p(15, 24, cLn, 3, 3)
          p(16, 25, cBg, 1, 1)
          p(31, 10, cLn, 3, 3)
          break
        }

        case 'parabola': {
          // Axis + sweeping pixel parabola + breathing vertex spark
          line(24, 4, 24, 30, cMdSoft)
          line(6, 25, 42, 25, cMdSoft)
          const shift = Math.sin(t * 0.85) * 2.2
          for (let x = 9; x <= 39; x++) {
            const nx = (x - 24) / 14
            const y = 26 - nx * nx * (18 + shift)
            p(x, y, cLn)
            p(x, y + 1, cLn)
          }
          const vy = 26
          p(23, vy - 1, cDk, 3, 3)
          p(24, vy, cHi, 1, 1)
          // Floating symmetry points
          const sp = 6 + Math.round((0.5 + 0.5 * Math.sin(t * 1.1)) * 6)
          const ny = 26 - (sp / 14) * (sp / 14) * (18 + shift)
          p(24 - sp - 1, ny - 1, cMd, 3, 3)
          p(24 - sp, ny, cLn, 1, 1)
          p(24 + sp - 1, ny - 1, cMd, 3, 3)
          p(24 + sp, ny, cLn, 1, 1)
          break
        }

        case 'triangles': {
          // Perpendicular rotated squares / right-angle proof
          const breath = Math.sin(t * 1.0) * 1.5
          const ax = 15
          const ay = 26
          const bx = 33
          const by = 26
          const cx = 33
          const cy = Math.round(10 + breath)
          for (let y = cy; y <= by; y++) {
            const xStart = Math.round(ax + ((y - cy) / Math.max(1, by - cy)) * 0 + (1 - (y - cy) / Math.max(1, by - cy)) * (bx - ax))
            for (let x = xStart; x <= bx; x++) {
              p(x, y, cMd)
            }
          }
          line(ax, ay, bx, by, cLn)
          line(bx, by, cx, cy, cLn)
          line(ax, ay, cx, cy, cLn)
          // Right angle square marker
          p(bx - 4, by - 4, cLn, 4, 1)
          p(bx - 4, by - 4, cLn, 1, 4)
          // Glowing corner nodes
          p(ax - 1, ay - 1, cLn, 3, 3)
          p(ax, ay, cHi, 1, 1)
          p(cx - 1, cy - 1, cLn, 3, 3)
          p(cx, cy, cHi, 1, 1)
          break
        }

        case 'matrices': {
          // Calm 5x3 grid of tiles lighting up in diagonal wave
          const wave = t * 1.8
          for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 5; c++) {
              const x = 7 + c * 7
              const y = 7 + r * 7
              const v = Math.sin(wave - (r + c) * 0.75)
              const fill = v > 0.65 ? cLn : v > 0.15 ? cLnSoft : cMd
              p(x, y, fill, 5, 5)
              if (v > 0.65) {
                p(x + 1, y + 1, cHi, 1, 1)
              }
            }
          }
          break
        }

        case 'wave': {
          // Calm traveling pixel sine wave with floating crest dots
          line(4, 18, 44, 18, cMdSoft)
          for (let x = 5; x <= 43; x++) {
            const y2 = 18 + Math.sin(x * 0.24 - t * 1.4 + 0.8) * 7
            p(x, y2, cMd, 1, 2)
          }
          for (let x = 5; x <= 43; x++) {
            const y1 = 18 + Math.sin(x * 0.24 - t * 1.8) * 8.5
            p(x, y1, cLn, 1, 2)
            if (x % 10 === 4) {
              p(x - 1, y1 - 1, cHi, 2, 2)
            }
          }
          break
        }

        case 'orbit': {
          // Dotted elliptical orbit + shaded planet + orbiting moon
          const cx = 24
          const cy = 17
          for (let a = 0; a < Math.PI * 2; a += 0.28) {
            const ox = cx + Math.cos(a) * 16
            const oy = cy + Math.sin(a) * 7
            p(ox, oy, cMd)
          }
          // Planet body (shaded pixel circle)
          for (let dy = -5; dy <= 5; dy++) {
            for (let dx = -5; dx <= 5; dx++) {
              const d2 = dx * dx + dy * dy
              if (d2 > 26) continue
              if (d2 > 18) p(cx + dx, cy + dy, cDk)
              else if (dx + dy < -2) p(cx + dx, cy + dy, cHi)
              else if (dx + dy < 2) p(cx + dx, cy + dy, cLn)
              else p(cx + dx, cy + dy, cLnSoft)
            }
          }
          // Orbiting moon
          const ma = t * 1.25
          const mx = cx + Math.cos(ma) * 16
          const my = cy + Math.sin(ma) * 7
          p(mx - 1, my - 1, cLn, 3, 3)
          p(mx, my, cHi, 1, 1)
          break
        }

        case 'pendulum': {
          // Swinging pixel pendulum with dotted arc trail
          const px0 = 24
          const py0 = 5
          line(14, 5, 34, 5, cMd)
          for (let a = -0.65; a <= 0.65; a += 0.16) {
            p(px0 + Math.sin(a) * 19, py0 + Math.cos(a) * 19, cMd)
          }
          const ang = Math.sin(t * 1.8) * 0.62
          const bx = px0 + Math.sin(ang) * 19
          const by = py0 + Math.cos(ang) * 19
          line(px0, py0, bx, by, cLn)
          p(px0 - 1, py0 - 1, cLn, 3, 2)
          p(bx - 2, by - 2, cDk, 5, 5)
          p(bx - 1, by - 1, cLn, 3, 3)
          p(bx - 1, by - 1, cHi, 1, 1)
          break
        }

        case 'prism': {
          // Light ray entering shaded prism and splitting into gentle spectrum pixels
          const pulse = Math.sin(t * 2) * 1
          line(4, 20, 19, 17, cHi)
          line(4, 21, 19, 18, cLn)
          // Prism triangle
          for (let y = 8; y <= 26; y++) {
            const half = Math.round(((y - 8) / 18) * 9)
            for (let x = 24 - half; x <= 24 + half; x++) {
              const isEdge = y === 26 || x === 24 - half || x === 24 + half
              p(x, y, isEdge ? cLn : x < 24 ? cMd : cMdSoft)
            }
          }
          // Dispersed rays
          const rays = [
            dark ? '#ff8aa8' : '#e04f73',
            dark ? '#f4a85d' : '#d97b1c',
            dark ? '#63d799' : '#1d9a5c',
            dark ? '#7fa6ff' : '#3566eb',
          ]
          rays.forEach((col, i) => {
            line(28 + (i % 2), 16 + i, 44, 12 + i * 4 + Math.round(pulse * 0.5), col)
          })
          break
        }

        case 'circuits': {
          // Logic gate + traveling signal pulses
          line(6, 13, 18, 13, cLn)
          line(6, 22, 18, 22, cLn)
          line(32, 17, 43, 17, cLn)
          // Gate body
          p(18, 10, cMd, 10, 15)
          for (let dy = -7; dy <= 7; dy++) {
            const w = Math.round(Math.sqrt(Math.max(0, 49 - dy * dy)) * 0.7)
            p(28, 17 + dy, cMd, w, 1)
          }
          line(18, 10, 18, 25, cLn)
          line(18, 10, 27, 10, cLn)
          line(18, 25, 27, 25, cLn)
          // Moving signal pulse dots
          const s1 = 6 + ((Math.floor(t * 10) % 12))
          const s2 = 32 + ((Math.floor(t * 10 + 5) % 11))
          p(s1, 12, cHi, 2, 3)
          p(s2, 16, cHi, 2, 3)
          break
        }

        case 'dice': {
          // Two gently floating shaded pixel dice
          const bob = Math.round(Math.sin(t * 1.6) * 1.2)
          const drawDie = (x: number, y: number, filled: boolean, pips: [number, number][]) => {
            p(x, y, filled ? cLn : cBg, 13, 13)
            line(x, y, x + 12, y, cLn)
            line(x, y + 12, x + 12, y + 12, cLn)
            line(x, y, x, y + 12, cLn)
            line(x + 12, y, x + 12, y + 12, cLn)
            for (const [px1, py1] of pips) {
              p(x + px1, y + py1, filled ? cHi : cLn, 2, 2)
            }
          }
          drawDie(10, 11 + bob, false, [[3, 3], [6, 6], [9, 9]])
          drawDie(25, 13 - bob, true, [[3, 3], [8, 3], [3, 8], [8, 8]])
          break
        }

        case 'bars': {
          // Breathing pixel chart bars
          line(7, 28, 41, 28, cMd)
          const heights = [10, 16, 21, 14, 18]
          heights.forEach((base, i) => {
            const h = Math.round(base + Math.sin(t * 1.5 + i * 0.9) * 2.2)
            const x = 9 + i * 6
            p(x, 28 - h, i === 2 ? cLn : i % 2 === 1 ? cLnSoft : cMd, 4, h)
            if (i === 2) p(x + 1, 28 - h + 1, cHi, 1, 2)
          })
          break
        }

        case 'stars': {
          // Twinkling constellation / probability branches
          const pts: [number, number][] = [
            [24, 7],
            [14, 16],
            [34, 16],
            [9, 26],
            [19, 26],
            [29, 26],
            [39, 26],
          ]
          line(24, 7, 14, 16, cMd)
          line(24, 7, 34, 16, cLnSoft)
          line(14, 16, 9, 26, cMd)
          line(14, 16, 19, 26, cMd)
          line(34, 16, 29, 26, cLnSoft)
          line(34, 16, 39, 26, cMd)
          pts.forEach(([x, y], i) => {
            const lit = Math.sin(t * 2 + i * 1.3) > 0.3
            p(x - 1, y - 1, lit ? cLn : cLnSoft, 3, 3)
            if (lit) p(x, y, cHi, 1, 1)
          })
          break
        }
      }

      // Subtle floating pixel sparkles on finished (shiny!) covers
      if (finished) {
        const sparkles: [number, number, number][] = [
          [9, 7, 0],
          [38, 9, 1.8],
          [36, 24, 3.1],
          [12, 23, 4.4],
        ]
        for (const [sx, sy, ph] of sparkles) {
          const glow = Math.sin(t * 2.4 + ph)
          if (glow > 0.45) {
            p(sx, sy, cHi)
            if (glow > 0.78) {
              p(sx - 1, sy, cHi)
              p(sx + 1, sy, cHi)
              p(sx, sy - 1, cHi)
              p(sx, sy + 1, cHi)
            }
          }
        }
      }
    }

    draw(0)
    if (useReducedMotionPref()) return
    return subscribePixelClock(draw)
  }, [scene, hue, dark, finished])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pv-cover-canvas"
    />
  )
}
