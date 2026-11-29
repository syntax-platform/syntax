import type { BotFrame, SemaExpressionName } from '@syntax/sema'
import { commaFacing, projectComma, type CommaPose } from './comma.ts'
import { BLUSH, CHECK, FACE_DECOR, SPARKLES, SWEAT, TEAR, eyeSprite } from './features.ts'
import { LEGEND, createFrame, setPx, spriteWidth, type PixelFrame, type Sprite } from './grid.ts'
import { frontNormal, readEye, type EyeReading } from './head3d.ts'
import { C } from './palette.ts'
import { hash01 } from './random.ts'
import { Mask } from './raster.ts'
import { flattenPath, type Pt } from './svg-path.ts'

/**
 * Turns one bloub frame into pixel art. Bloub decides everything that moves:
 * head turn, eye shapes, blinks, mood morphs, body morphs, decor and the
 * semicolon choreography. This module only decides how it looks in pixels:
 * a white face with a soft outline and rim light, cute eyes riding on the
 * head sphere, and a block comma, with the head and comma extruded backward
 * in a blue layer and a green layer like the SYNTAX letters.
 *
 * Pure: the same frame and options always give the same pixels.
 */

/** Head radius in grid pixels; the engine runs bloub at this scale. */
export const R = 12
export const GRID_W = 44
export const GRID_H = 58
/** Grid position of the head center. */
export const ORIGIN_X = 22
export const ORIGIN_Y = 20
const CHIN = R * 0.94
const GROUND_Y = 53
/** Extrusion: oblique base direction, parallax from the turn, and length. */
const OBLIQUE = 0.75
const PARALLAX = 1.25
const DEPTH = 4
/** Pixel styling of bloub's eyes: wider, a touch taller, set further apart. */
const EYE_SCALE_W = 2.45
const EYE_SCALE_H = 1.1
const EYE_SPREAD = 1.4

export interface RenderOptions {
  expression: SemaExpressionName
  /** Clock in seconds, for twinkles and sparkles. */
  time: number
  seed?: number
  /** Squash and stretch around the chin (1 is none). */
  squashX?: number
  squashY?: number
  /** Whole rig offset in grid pixels (bobs and hops). */
  offsetY?: number
  /** Comma pose in bloub units, or null to hide the comma. */
  comma: CommaPose | null
  /** Replace the mouth (talking). */
  mouth?: Sprite | null
  shadow?: boolean
  props?: boolean
}

type Transform = (p: Pt) => Pt

function sweep(frame: PixelFrame, m: Mask, dx: number, dy: number): void {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))))
  for (let s = steps; s >= 1; s--) {
    const ox = Math.round((dx * s) / steps)
    const oy = Math.round((dy * s) / steps)
    const slot = s <= Math.ceil(steps / 2) ? C.depthNear : C.depthFar
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.data[y * m.w + x]) setPx(frame, x + ox, y + oy, slot)
  }
}

function depthOffset(facingX: number, facingY: number): { x: number; y: number } {
  const clamp = (v: number) => Math.max(-0.9, Math.min(1.4, v))
  return { x: clamp(OBLIQUE - facingX * PARALLAX) * DEPTH, y: clamp(OBLIQUE - facingY * PARALLAX) * DEPTH }
}

function stamp(frame: PixelFrame, sprite: Sprite, cx: number, cy: number, stencil: Mask | null, legend: Record<string, number> = {}): void {
  const w = spriteWidth(sprite)
  const x0 = Math.round(cx - w / 2)
  const y0 = Math.round(cy - sprite.length / 2)
  sprite.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const ch = row[i]!
      if (ch === '.') continue
      const x = x0 + i
      const y = y0 + j
      if (stencil && !stencil.has(x, y)) continue
      const slot = legend[ch] ?? LEGEND[ch]
      if (slot !== undefined) setPx(frame, x, y, slot)
    }
  })
}

/** Head face: lavender rim shading, a lit rim on the upper left, soft outline. */
function paintHead(frame: PixelFrame, head: Mask, cx: number, cy: number, rx: number, ry: number): Mask {
  const stencil = new Mask(head.w, head.h)
  const lx = -0.64
  const ly = -0.77
  for (let y = 0; y < head.h; y++) {
    for (let x = 0; x < head.w; x++) {
      if (!head.has(x, y)) continue
      const u = (x + 0.5 - cx) / rx
      const v = (y + 0.5 - cy) / ry
      const p = Math.pow(Math.pow(Math.abs(u), 2.7) + Math.pow(Math.abs(v), 2.7), 1 / 2.7)
      const facing = (u * lx + v * ly) / Math.max(p, 0.001)
      if (head.isEdge(x, y)) {
        const openUpLeft = !head.has(x - 1, y) || !head.has(x, y - 1)
        setPx(frame, x, y, openUpLeft && facing > 0.45 ? C.outlineLit : C.outline)
        continue
      }
      stencil.set(x, y)
      let slot: number = C.face
      if (p > 0.7) {
        if (facing > 0.5) slot = C.faceHi
        else if (facing < -0.35) slot = p > 0.86 ? C.faceDeep : C.faceShade
      }
      setPx(frame, x, y, slot)
    }
  }
  // A small glint on the upper left of the head sells the round volume.
  const gx = Math.round(cx - rx * 0.56)
  const gy = Math.round(cy - ry * 0.58)
  for (const [ox, oy] of [
    [0, 0],
    [1, 0],
    [0, 1],
  ] as const) {
    if (stencil.has(gx + ox, gy + oy)) setPx(frame, gx + ox, gy + oy, C.white)
  }
  return stencil
}

function paintComma(frame: PixelFrame, m: Mask): void {
  for (let y = 0; y < m.h; y++) {
    for (let x = 0; x < m.w; x++) {
      if (!m.has(x, y)) continue
      setPx(frame, x, y, !m.has(x, y - 1) && m.has(x, y + 1) ? C.commaHi : C.comma)
    }
  }
}

function sparkle(frame: PixelFrame, time: number, seed: number, cx: number, cy: number): void {
  const bucket = Math.floor(time / 4.6)
  const age = time - bucket * 4.6 - (0.5 + hash01(seed, bucket, 1) * 3)
  if (age < 0 || age > 0.55) return
  const spots: [number, number][] = [
    [-15, -12],
    [16, -13],
    [-18, -3],
    [18, -4],
  ]
  const [sx, sy] = spots[Math.floor(hash01(seed, bucket, 2) * spots.length)]!
  const f = age < 0.1 ? 0 : age < 0.22 ? 1 : age < 0.4 ? 2 : 1
  stamp(frame, SPARKLES[f]!, cx + sx, cy + sy, null, { O: C.ink })
}

/** Renders one bloub frame as pixel art. */
export function renderBotFrame(bf: BotFrame, opts: RenderOptions): PixelFrame {
  const frame = createFrame(GRID_W, GRID_H)
  const sx = opts.squashX ?? 1
  const sy = opts.squashY ?? 1
  const oy = opts.offsetY ?? 0
  const T: Transform = (p) => ({ x: ORIGIN_X + p.x * sx, y: ORIGIN_Y + oy + CHIN + (p.y - CHIN) * sy })
  const showProps = opts.props !== false
  const pose = bf.pose3d
  const decor = FACE_DECOR[opts.expression] ?? FACE_DECOR.neutral

  // Ground shadow, smaller when Sema floats up.
  if (opts.shadow !== false) {
    const lift = Math.max(0, -oy - pose.offY * R)
    const w = Math.round(20 - lift * 1.5)
    if (w >= 6) {
      const x0 = ORIGIN_X - Math.floor(w / 2) + 1
      for (let i = 0; i < w; i++) setPx(frame, x0 + i, GROUND_Y + 1, C.shadow)
      for (let i = 2; i < w - 2; i++) setPx(frame, x0 + i, GROUND_Y, C.shadow)
    }
  }

  const drawDots = (behind: boolean) => {
    if (!showProps || bf.dotsBehind !== behind) return
    const m = new Mask(GRID_W, GRID_H)
    for (const d of bf.dots) {
      if (d.opacity < 0.4) continue
      const c = T({ x: d.x, y: d.y })
      m.fillDisc(c.x, c.y, Math.max(0.6, d.r * sx))
    }
    for (let i = 0; i < m.data.length; i++) if (m.data[i]) frame.pixels[i] = C.ink
  }
  const drawArcs = (part: 'back' | 'front') => {
    if (!showProps) return
    const m = new Mask(GRID_W, GRID_H)
    for (const a of bf.arcs) {
      if (a.opacity < 0.4) continue
      for (const sub of flattenPath(a[part])) m.strokePolyline(sub.pts.map(T), Math.max(1, a.width * sx))
    }
    const slot = part === 'front' ? C.depthNear : C.depthFar
    for (let i = 0; i < m.data.length; i++) if (m.data[i]) frame.pixels[i] = slot
  }

  drawDots(true)
  drawArcs('back')

  // Head silhouette straight from bloub's body path.
  const head = new Mask(GRID_W, GRID_H)
  const bodyOn = bf.bodyAlpha > 0.35
  if (bodyOn) {
    head.fillPolygons(flattenPath(bf.bodyPath, 4).map((s) => s.pts.map(T)))
    head.despeckle()
    if (bf.notch) {
      const c = T({ x: bf.notch.x, y: bf.notch.y })
      head.clearDisc(c.x, c.y, bf.notch.r * sx)
    }
  }

  // Comma, a block turned by bloub's semicolon rig.
  const comma = new Mask(GRID_W, GRID_H)
  if (opts.comma) {
    comma.fillPolygons([projectComma(opts.comma, R / 100).map((p) => T(p))])
    comma.despeckle()
  }

  const f = frontNormal(pose.yaw, pose.pitch, pose.roll)
  const headDepth = depthOffset(f[0], f[1])
  const face = opts.comma ? commaFacing(opts.comma) : { x: 0, y: 0 }
  const commaDepth = depthOffset(face.x, face.y)

  if (bodyOn) sweep(frame, head, headDepth.x, headDepth.y)
  if (opts.comma) {
    sweep(frame, comma, commaDepth.x, commaDepth.y)
    paintComma(frame, comma)
  }

  const center = T({ x: pose.offX * R, y: pose.offY * R })
  const rx = R * 1.08 * pose.sx * sx
  const ry = R * 0.94 * pose.sy * sy
  const stencil = bodyOn ? paintHead(frame, head, center.x, center.y, rx, ry) : null

  // Eyes ride bloub's head sphere; the face kit draws them.
  if (stencil) {
    const eyes = bf.eyes.map(readEye).filter((e): e is EyeReading => e !== null && e.alpha > 0.35)
    if (eyes.length > 0) {
      const midX = eyes.reduce((s, e) => s + e.x, 0) / eyes.length
      const midY = eyes.reduce((s, e) => s + e.y, 0) / eyes.length
      const twinkle = ((opts.time / 2.3) % 1) > 0.12
      const downX = eyes.reduce((s, e) => s + e.downX, 0) / eyes.length
      const downY = eyes.reduce((s, e) => s + e.downY, 0) / eyes.length
      const half = eyes.reduce((s, e) => s + (e.h * EYE_SCALE_H * sy) / 2, 0) / eyes.length
      for (const e of eyes) {
        const c = T({ x: midX + (e.x - midX) * EYE_SPREAD, y: e.y })
        const w = e.w * EYE_SCALE_W * e.across * sx
        const h = e.h * EYE_SCALE_H * e.open * sy
        stamp(frame, eyeSprite(w, h, e.tilt, twinkle, decor), c.x, c.y, stencil)
        if (decor.blush) {
          const out = Math.sign(e.x - midX) || 1
          const b = T({ x: midX + (e.x - midX) * EYE_SPREAD + out * 1.6 + e.downX * (half + 1.6), y: e.y + e.downY * (half + 1.6) })
          stamp(frame, BLUSH[decor.blush], b.x, b.y, stencil)
        }
        if (decor.extra === 'tear' && e.x < midX) {
          const t = T({ x: midX + (e.x - midX) * EYE_SPREAD - 1, y: e.y + half + 2 })
          stamp(frame, TEAR, t.x, t.y + (Math.floor(opts.time * 3) % 3), null)
        }
      }
      if (eyes.length === 2) {
        const mouth = opts.mouth ?? decor.mouth
        const m = T({ x: midX + downX * (half + 1.2), y: midY + downY * (half + 1.2) })
        stamp(frame, mouth, m.x, m.y, stencil)
      }
      if (decor.extra === 'sweat' && showProps) stamp(frame, SWEAT, center.x + rx + 1, center.y - ry + 2, null)
    }
    if (bf.checkDraw > 0.01) {
      const shown = CHECK.map((row) => row.slice(0, Math.round(row.length * Math.min(1, bf.checkDraw))))
      stamp(frame, shown, center.x, center.y, stencil)
    }
  }

  if (bf.notif && showProps) {
    const c = T({ x: bf.notif.x, y: bf.notif.y })
    const m = new Mask(GRID_W, GRID_H).fillDisc(c.x, c.y, Math.max(1.5, bf.notif.r * sx))
    for (let i = 0; i < m.data.length; i++) if (m.data[i]) frame.pixels[i] = C.notif
    setPx(frame, Math.round(c.x - 1), Math.round(c.y - 1), C.white)
  }

  drawDots(false)
  drawArcs('front')
  if (showProps && bf.baseBody) sparkle(frame, opts.time, opts.seed ?? 7, center.x, center.y)
  return frame
}
