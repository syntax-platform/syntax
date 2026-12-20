import { buildPixelPalette, mixRgb, type PixelPalette, type RGB, type SyntaxHue } from '../../pixelCards/palette'
import { clamp, PixelStage, type V3 } from '../../pixelCards/stage'

/*
 * TRIAL (trial/page-heads): the pixel worlds behind a page's name and the pixel icon on its tile, drawn with the course
 * pictures' own stage: the studio wall and floor, one key light from the upper left, chunky extruded bodies with a lit
 * top and a shaded side, glossy spheres, a dithered glow, a cast shadow and the selective outline. Two versions of each
 * so they can be compared. Never kept as is.
 */

export type HeadScene = 'library' | 'settings' | 'news'
export type HeadVersion = 'a' | 'b'

export const HEAD_HUE: Record<HeadScene, SyntaxHue> = { library: 'violet', settings: 'blue', news: 'amber' }

/** CSS pixels to one art pixel: 3 on a tall band, 2 on a short one, so every band is about 60 art pixels tall. */
export function headPx(cssHeight: number): number {
  return cssHeight >= 150 ? 3 : 2
}

const WHITE: RGB = [255, 255, 255]

function n3(x: number, y: number, z: number): V3 {
  const l = Math.hypot(x, y, z) || 1
  return [x / l, y / l, z / l]
}

function hash(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

function P(hue: SyntaxHue, dark: boolean): PixelPalette {
  return buildPixelPalette(hue, dark)
}

/**
 * Any flat shape given as a test, extruded up and to the right like the covers' boxes: the side and top slices first,
 * then the front face with a one pixel bevel wherever the shape ends.
 */
function extrude(
  s: PixelStage,
  inside: (x: number, y: number) => boolean,
  box: [number, number, number, number],
  depth: number,
  ramp: readonly RGB[],
  z: number,
  opts?: { rim?: RGB; glossy?: boolean; mat?: number; face?: (x: number, y: number) => RGB | null },
): void {
  const [x0, y0, x1, y1] = box.map(Math.round) as [number, number, number, number]
  const mat = opts?.mat ?? 1
  for (let d = depth; d >= 1; d--) {
    const ox = d
    const oy = -Math.round(d * 0.75)
    for (let y = y0 + oy; y <= y1 + oy; y++) {
      for (let x = x0 + ox; x <= x1 + ox; x++) {
        if (!inside(x - ox, y - oy)) continue
        const top = !inside(x - ox, y - oy - 1)
        const n = top ? n3(-0.25, -0.92, 0.35) : n3(0.82, 0.38, 0.32)
        const { color, level } = s.shadeRamp(x, y, n, ramp, { ao: top ? 0 : 0.28, dither: 0.04 })
        s.plot3D(x, y, z - d * 0.5, color, level, mat)
      }
    }
  }
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!inside(x, y)) continue
      let nx = 0
      let ny = 0
      if (!inside(x - 1, y)) nx -= 0.55
      if (!inside(x + 1, y)) nx += 0.55
      if (!inside(x, y - 1)) ny -= 0.65
      if (!inside(x, y + 1)) ny += 0.55
      nx += ((x - (x0 + x1) / 2) / Math.max(1, x1 - x0)) * 0.22
      ny += ((y - (y0 + y1) / 2) / Math.max(1, y1 - y0)) * 0.22
      const own = opts?.face?.(x, y)
      if (own) {
        s.plot3D(x, y, z, own, 4, mat)
        continue
      }
      const { color, level } = s.shadeRamp(x, y, n3(nx, ny, 0.92), ramp, {
        ao: 0.04,
        glossy: opts?.glossy && ny < 0 && nx <= 0,
        rimColor: opts?.rim,
        dither: 0.22,
      })
      s.plot3D(x, y, z, color, level, mat)
    }
  }
}

/** A rectangle turned about its centre, for a leaning book or a lifted lid. */
function turned(cx: number, cy: number, w: number, h: number, angle: number) {
  const c = Math.cos(angle)
  const sn = Math.sin(angle)
  const r = Math.hypot(w, h) / 2 + 1
  return {
    inside: (x: number, y: number) => {
      const dx = x - cx
      const dy = y - cy
      const lx = dx * c + dy * sn
      const ly = -dx * sn + dy * c
      return Math.abs(lx) <= w / 2 && Math.abs(ly) <= h / 2
    },
    box: [cx - r, cy - r, cx + r, cy + r] as [number, number, number, number],
  }
}

function gearTest(cx: number, cy: number, R: number, teeth: number, phase: number, holes: number) {
  const tooth = Math.max(2, R * 0.27)
  const hub = R * 0.22
  return (x: number, y: number) => {
    const dx = x - cx
    const dy = y - cy
    const r = Math.hypot(dx, dy)
    if (r < hub) return false
    const a = (Math.atan2(dy, dx) / (Math.PI * 2)) * teeth + phase
    const f = a - Math.floor(a)
    const edge = f < 0.4 ? R : f < 0.5 ? R - tooth * ((f - 0.4) / 0.1) : f < 0.9 ? R - tooth : R - tooth * (1 - (f - 0.9) / 0.1)
    if (r > edge) return false
    if (holes > 0) {
      for (let i = 0; i < holes; i++) {
        const ha = (i / holes) * Math.PI * 2 + phase
        const hx = cx + Math.cos(ha) * R * 0.52
        const hy = cy + Math.sin(ha) * R * 0.52
        if (Math.hypot(x - hx, y - hy) < R * 0.17) return false
      }
    }
    return true
  }
}

function starTest(cx: number, cy: number, R: number, inner: number, spin: number) {
  const pts: [number, number][] = []
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + spin + (i * Math.PI) / 5
    const r = i % 2 ? inner : R
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r])
  }
  return (x: number, y: number) => {
    let inside = false
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i]!
      const [xj, yj] = pts[j]!
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
    }
    return inside
  }
}

/**
 * A real book, standing or lying: a rounded spine lit from the left with raised bands and a label, the block of pages
 * showing on the top (standing) or the right side (lying), and the cover board's edge around them. lean shears it.
 */
function drawBook(
  s: PixelStage,
  x: number,
  y: number,
  w: number,
  h: number,
  ramp: readonly RGB[],
  pages: readonly RGB[],
  trim: readonly RGB[],
  z: number,
  opts?: { lying?: boolean; lean?: number; depth?: number; label?: boolean; bands?: boolean; deep?: boolean },
): void {
  const depth = opts?.depth ?? 4
  const lean = opts?.lean ?? 0
  const lying = !!opts?.lying
  const shift = (py: number) => Math.round((y + h - 1 - py) * lean)
  // The middle of the ramp only: a book is a strong colour, its light comes from the bands and the one gloss.
  const r0 = ramp.slice(opts?.deep ? 0 : 1, opts?.deep ? 5 : 6)
  // Top and side, back to front.
  for (let d = depth; d >= 1; d--) {
    const ox = d
    const oy = -Math.round(d * 0.75)
    for (let py = y; py < y + h; py++) {
      for (let px = x; px < x + w; px++) {
        const sx = px + ox + shift(py)
        const sy = py + oy
        const topRow = py === y
        const rightCol = px === x + w - 1
        if (!topRow && !rightCol) continue
        const coverEdge = d === depth || d === 1
        let c: RGB
        let lvl: number
        if (topRow && !rightCol) {
          // Standing: the top is the page block between the two boards. Lying: the top is the cover.
          if (!lying && !coverEdge && px > x && px < x + w - 1) {
            c = d % 2 ? pages[3]! : pages[4]!
            lvl = 6
          } else {
            const t = s.shadeRamp(sx, sy, n3(-0.2, -0.9, 0.4), r0, { dither: 0.1 })
            c = t.color
            lvl = t.level
          }
        } else {
          // The right side: the cover board standing, the page block lying.
          if (lying && !coverEdge && py > y && py < y + h - 1) {
            c = (py - y) % 2 ? pages[2]! : pages[3]!
            lvl = 4
          } else {
            c = r0[1]!
            lvl = 2
          }
        }
        s.plot3D(sx, sy, z - d * 0.5, c, lvl, 1)
      }
    }
  }
  // The spine, rounded: lit on the left, falling into shade on the right.
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      const across = lying ? (py - (y + h / 2)) / (h / 2) : (px - (x + w / 2 - 0.5)) / (w / 2)
      const nx = lying ? -0.15 : across * 0.85
      const ny = lying ? across * 0.85 : -0.1
      const nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny))
      const sx = px + shift(py)
      let { color, level } = s.shadeRamp(sx, py, n3(nx, ny, nz), r0, { dither: 0.3, glossy: !lying && across < -0.3 && across > -0.7 && py < y + 4 })
      const along = lying ? px - x : py - y
      const span = lying ? w : h
      if (opts?.bands !== false && span > 10) {
        for (const at of [3, span - 5]) {
          if (along === at) [color, level] = [trim[3]!, 6]
          if (along === at + 1) [color, level] = [trim[1]!, 3]
        }
      }
      if (opts?.label && !lying && span > 22) {
        const ly0 = Math.round(h * 0.3)
        const inLabel = along >= ly0 && along < ly0 + 6 && px > x + 1 && px < x + w - 2
        if (inLabel) {
          const edge = along === ly0 || along === ly0 + 5
          color = edge ? trim[1]! : along === ly0 + 3 && px > x + 2 && px < x + w - 3 ? trim[1]! : pages[4]!
          level = edge ? 3 : 6
        }
      }
      s.plot3D(sx, py, z, color, level, 1)
    }
  }
}

/**
 * A big hardback standing with its cover to us: the back board, the block of pages showing on the top and the right,
 * the front board with a rounded hinge, gold corners, a gold framed emblem and a ribbon hanging out of the pages.
 */
function drawHardback(
  s: PixelStage,
  x: number,
  y: number,
  w: number,
  h: number,
  ramp: readonly RGB[],
  pages: readonly RGB[],
  gold: readonly RGB[],
  ribbon: readonly RGB[],
  z: number,
  depth: number,
  emblem: (cx: number, cy: number, z: number) => void,
  deep = false,
): void {
  const r0 = ramp.slice(deep ? 0 : 1, deep ? 5 : 6)
  const rounded = (px: number, py: number, ox: number, oy: number, ww: number, hh: number, r: number) => {
    const lx = px - ox
    const ly = py - oy
    if (lx < 0 || ly < 0 || lx >= ww || ly >= hh) return false
    const cx = lx < r ? r : lx > ww - 1 - r ? ww - 1 - r : lx
    const cy = ly < r ? r : ly > hh - 1 - r ? hh - 1 - r : ly
    return Math.hypot(lx - cx, ly - cy) <= r + 0.35
  }
  for (let d = depth; d >= 1; d--) {
    const ox = x + d
    const oy = y - Math.round(d * 0.75)
    const back = d === depth
    for (let py = oy - 1; py < oy + h + 1; py++) {
      for (let px = ox - 1; px < ox + w + 1; px++) {
        if (back) {
          if (!rounded(px, py, ox, oy, w, h, 2)) continue
          s.plot3D(px, py, z - d, r0[0]!, 1, 1)
          continue
        }
        // The pages stand a pixel inside the boards.
        if (!rounded(px, py, ox, oy + 1, w - 1, h - 2, 0)) continue
        const onTop = py === oy + 1
        const c = onTop ? (d % 2 ? pages[4]! : pages[3]!) : (py - oy) % 2 ? pages[3]! : pages[2]!
        s.plot3D(px, py, z - d, c, onTop ? 6 : 4, 1)
      }
    }
  }
  // The front board.
  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      if (!rounded(px, py, x, y, w, h, 2)) continue
      const hinge = px - x
      let nx = ((px - (x + w / 2)) / w) * 0.3
      let ny = ((py - (y + h / 2)) / h) * 0.3
      if (hinge < 4) nx = -0.8 + hinge * 0.32
      if (py === y) ny -= 0.6
      if (px === x + w - 1) nx += 0.5
      if (py === y + h - 1) ny += 0.5
      let { color, level } = s.shadeRamp(px, py, n3(nx, ny, 0.9), r0, { dither: 0.25, glossy: hinge === 1 && py < y + h * 0.35 })
      if (hinge === 4) [color, level] = [r0[0]!, 1]
      // Gold corners on the open edge.
      const cx0 = x + w - 1 - px
      if ((py - y) + cx0 < 6 || (y + h - 1 - py) + cx0 < 6) {
        const t = s.shadeRamp(px, py, n3(0.2, -0.5, 0.85), gold, { glossy: true })
        ;[color, level] = [t.color, t.level]
      }
      s.plot3D(px, py, z, color, level, 1)
    }
  }
  // A frame of gold around the emblem.
  const ex = x + 4 + Math.round((w - 4) / 2)
  const ey = y + Math.round(h * 0.42)
  const fr = Math.round(Math.min(w - 10, h) * 0.32)
  for (let py = ey - fr - 1; py <= ey + fr + 1; py++) {
    for (let px = ex - fr - 1; px <= ex + fr + 1; px++) {
      const edge = Math.max(Math.abs(px - ex), Math.abs(py - ey))
      if (edge === fr + 1) s.plot3D(px, py, z + 1, py <= ey - fr || px <= ex - fr ? gold[3]! : gold[1]!, 5, 3)
      else if (edge === fr) s.plot3D(px, py, z + 1, py <= ey - fr + 1 || px <= ex - fr + 1 ? gold[1]! : gold[3]!, 4, 3)
    }
  }
  emblem(ex, ey, z + 4)
  // Two lines of the title under it.
  for (const [ly, lw] of [[ey + fr + 4, fr * 2], [ey + fr + 6, Math.round(fr * 1.3)]] as const) {
    for (let px = ex - Math.round(lw / 2); px < ex + Math.round(lw / 2); px++) s.plot3D(px, ly, z + 1, gold[3]!, 5, 3)
  }
  // The ribbon hanging out of the foot of the pages.
  for (let py = y + h - 2; py < y + h + 5; py++) {
    for (let px = x + w - 9; px < x + w - 6; px++) {
      if (py === y + h + 4 && px === x + w - 8) continue
      const t = s.shadeRamp(px, py, n3(px === x + w - 9 ? -0.5 : 0.2, 0, 0.85), ribbon, {})
      s.plot3D(px, py, z + 2, t.color, t.level, 1)
    }
  }
}

/** A floating course tile: a chunky rounded square in its hue with a small gold mark on its face. */
function courseTile(s: PixelStage, x: number, y: number, size: number, hue: SyntaxHue, dark: boolean, z: number, mark: number) {
  const p = P(hue, dark)
  const sz = Math.round(size)
  const e = Math.max(1, Math.round(size / 5))
  s.drawBevelBox3D(x, y, sz, sz, e, -e, z, p.ramp, { radius: Math.max(1, Math.round(size / 4)), rimColor: WHITE })
  const cx = x + sz / 2 - 0.5
  const cy = y + sz / 2 - 0.5
  if (mark % 3 === 0) s.drawSphere3D(cx, cy, z + 6, Math.max(1.2, size * 0.2), p.gold, { glossy: true })
  else if (mark % 3 === 1) s.drawTubeLine(cx - size * 0.22, cy + size * 0.12, cx + size * 0.22, cy - size * 0.12, Math.max(0.7, size * 0.08), p.ivory, z + 4, { glossy: true })
  else s.drawRing3D(cx, cy, z + 4, size * 0.12, size * 0.26, 1, 0, p.gold)
}

/** Motes of light across the whole band, fewer where the words sit. */
function motes(s: PixelStage, seed: number, colour: RGB, quietLeft: boolean) {
  const count = Math.round(s.w / 18)
  for (let i = 0; i < count; i++) {
    const x = hash(seed + i) * s.w
    const y = 4 + hash(seed + i * 7) * (s.h - 22)
    if (quietLeft && x < s.w * 0.4 && y > s.h * 0.4) continue
    if (hash(seed + i * 3) > 0.72) s.drawSparkle(x, y, 2, WHITE, colour)
    else s.drawGlow(x, y, 2.6, colour, 0.7)
  }
}

export interface HeadFrame {
  /** Where the focal object stands, as a share of the width. */
  focus: number
  /** The words sit on the lower left of the band, so keep it calm there. */
  quietLeft: boolean
}

function base(s: PixelStage, hue: SyntaxHue, dark: boolean): { pal: PixelPalette; floor: number } {
  const pal = P(hue, dark)
  const floor = s.h - 9
  s.drawStudioBackdrop(pal, floor)
  return { pal, floor }
}

/* ---------- Library ---------- */

/** A: an open book, its pages lifting, course tiles rising out of it in an arc. */
function libraryOpenBook(s: PixelStage, dark: boolean, f: HeadFrame) {
  const { pal, floor } = base(s, 'violet', dark)
  const cx = Math.round(clamp(s.w * f.focus, 50, s.w - 50))
  const by = floor + 1
  const W = 32
  const H = 42
  const x0 = cx - Math.round(W / 2) - 4
  s.drawCastShadow(cx + 4, by + 2, 34, 4.8, pal, 0.9)
  s.drawGlow(cx, by - 26, 40, dark ? [255, 214, 120] : [255, 244, 210], dark ? 0.55 : 0.6)
  const tile = P('sky', dark)
  drawHardback(s, x0, by - H, W, H, P('rose', dark).ramp, pal.ivory, pal.gold, P('teal', dark).ramp, 12, 7, (ex, ey, z) => {
    s.drawBevelBox3D(ex - 4, ey - 4, 9, 9, 1, -1, z, tile.ramp, { radius: 2, rimColor: WHITE })
    s.drawSphere3D(ex + 0.5, ey + 0.5, z + 4, 1.8, pal.gold, { glossy: true })
  }, dark)
  s.drawSparkle(x0 + W + 9, by - H - 6, 2, WHITE, pal.gold[3])
  // A small book lying on the left with a course tile resting on it, two more tiles floating up on the right.
  const lx = x0 - 34
  if (lx > 2) {
    s.drawCastShadow(lx + 13, by + 1, 16, 3, pal, 0.75)
    drawBook(s, lx, by - 7, 26, 7, P('teal', dark).ramp, pal.ivory, pal.gold, 10, { lying: true, deep: dark })
    courseTile(s, lx + 7, by - 21, 11, 'amber', dark, 24, 0)
  }
  const rx = x0 + W + 18
  if (rx + 12 < s.w) {
    s.drawGlow(rx + 6, by - 30, 10, P('emerald', dark).ramp[5]!, 0.35)
    courseTile(s, rx, by - 36, 12, 'emerald', dark, 26, 1)
    s.drawCastShadow(rx + 6, by + 1, 7, 1.8, pal, 0.5)
  }
  if (rx + 30 < s.w) courseTile(s, rx + 20, by - 22, 8, 'indigo', dark, 24, 2)
  motes(s, 11, dark ? [200, 170, 255] : [255, 255, 255], f.quietLeft)
  s.applySelOut(pal)
}

/** B: a shelf of chunky books of every size, one pulled out and glowing, a stack lying beside. */
function libraryShelf(s: PixelStage, dark: boolean, f: HeadFrame) {
  const { pal, floor } = base(s, 'violet', dark)
  const cx = Math.round(clamp(s.w * f.focus, 44, s.w - 44))
  const by = floor + 1
  const books: { w: number; h: number; hue: SyntaxHue; label?: boolean }[] = [
    { w: 9, h: 33, hue: 'rose' },
    { w: 12, h: 40, hue: 'blue', label: true },
    { w: 8, h: 30, hue: 'teal' },
    { w: 13, h: 44, hue: 'amber', label: true },
    { w: 10, h: 36, hue: 'sky' },
    { w: 8, h: 31, hue: 'emerald' },
    { w: 11, h: 39, hue: 'plum', label: true },
  ]
  const total = books.reduce((a, b) => a + b.w, 0) + 14
  let x = cx - Math.round(total / 2)
  s.drawCastShadow(cx + 4, by + 1, total / 2 + 16, 4.6, pal, 0.9)
  const glowAt = 3
  books.forEach((b, i) => {
    const pulled = i === glowAt
    const y = by - b.h + (pulled ? 1 : 0)
    if (pulled) s.drawGlow(x + b.w / 2, y + b.h / 2, 34, dark ? [255, 200, 90] : [255, 236, 170], dark ? 0.65 : 0.75)
    const ramp = pulled ? [...pal.gold.slice(0, 1), ...pal.gold, pal.gold[4]!] : P(b.hue, dark).ramp
    drawBook(s, x, y, b.w, b.h, ramp, pal.ivory, pulled ? pal.ivory : pal.gold, pulled ? 22 : 8 + (i % 2), { label: b.label || pulled, deep: dark && !pulled })
    if (pulled) {
      s.drawSparkle(x + b.w + 6, y - 4, 2, WHITE, pal.gold[3])
      s.drawSparkle(x - 3, y + 8, 1, WHITE, pal.gold[3])
    }
    x += b.w
  })
  // One book leaning on the end of the row.
  drawBook(s, x + 1, by - 34, 10, 34, P('coral', dark).ramp, pal.ivory, pal.gold, 9, { lean: 0.32, label: true, deep: dark })
  // A stack lying on the floor before the row, a tile resting on it.
  const left = cx - Math.round(total / 2) - 36
  if (left > 2) {
    s.drawCastShadow(left + 15, by + 1, 19, 3.2, pal, 0.75)
    drawBook(s, left, by - 8, 30, 8, P('sky', dark).ramp, pal.ivory, pal.gold, 12, { lying: true, deep: dark })
    drawBook(s, left + 3, by - 15, 25, 7, P('rose', dark).ramp, pal.ivory, pal.gold, 13, { lying: true, deep: dark })
    courseTile(s, left + 8, by - 30, 11, 'emerald', dark, 26, 0)
  }
  motes(s, 23, dark ? [200, 170, 255] : [255, 255, 255], f.quietLeft)
  s.applySelOut(pal)
}

/* ---------- Settings ---------- */

/** A: a chunky control board with two knobs, a switch, sliders, lights and a small screen. */
function settingsBoard(s: PixelStage, dark: boolean, f: HeadFrame) {
  const { pal, floor } = base(s, 'blue', dark)
  const cx = Math.round(clamp(s.w * f.focus, 50, s.w - 50))
  const by = floor + 1
  const W = 78
  const H = 38
  const x0 = Math.round(cx - W / 2) - 8
  const y0 = by - H
  s.drawCastShadow(cx, by + 2, W / 2 + 10, 5, pal, 0.9)
  s.drawGlow(cx - 8, y0 + 8, 46, dark ? [140, 190, 255] : [235, 246, 255], dark ? 0.5 : 0.55)
  s.drawBevelBox3D(x0, y0, W, H, 6, -4, 8, pal.ivory, { radius: 5, rimColor: WHITE })
  s.drawBevelBox3D(x0 + 6, by - 1, 8, 3, 1, -1, 7, pal.ramp, { radius: 1 })
  s.drawBevelBox3D(x0 + W - 14, by - 1, 8, 3, 1, -1, 7, pal.ramp, { radius: 1 })
  // A screen with a gold wave.
  const scr = P('indigo', dark)
  s.drawBevelBox3D(x0 + 6, y0 + 6, 30, 26, 0, 0, 10, scr.ramp.slice(0, 3), { radius: 3 })
  s.drawGlow(x0 + 21, y0 + 19, 16, pal.gold[2]!, 0.45)
  for (let i = 0; i < 26; i++) {
    const wx = x0 + 8 + i
    const wy = y0 + 19 + Math.round(Math.sin(i * 0.5) * 6)
    s.plot3D(wx, wy, 12, pal.gold[4]!, 7, 2)
    s.plot3D(wx, wy + 1, 12, pal.gold[2]!, 5, 2)
  }
  // Two big knobs, their marks turned.
  const knob = (kx: number, ky: number, r: number, ramp: readonly RGB[], turn: number) => {
    s.drawSphere3D(kx + 0.5, ky + 1, 11, r + 2, pal.ivory.slice(0, 3), {})
    s.drawSphere3D(kx, ky, 14, r, ramp, { glossy: true, rimColor: WHITE })
    s.drawTubeLine(kx, ky, kx + Math.cos(turn) * (r - 1.5), ky + Math.sin(turn) * (r - 1.5), 1, pal.ivory, 24, { glossy: true })
  }
  knob(x0 + 49, y0 + 12, 7, pal.gold, -2.3)
  knob(x0 + 67, y0 + 12, 6, P('rose', dark).ramp, -0.6)
  // A big switch, thrown on, its light lit.
  const on = P('emerald', dark)
  s.drawBevelBox3D(x0 + 42, y0 + 25, 18, 8, 1, -1, 11, pal.ramp.slice(0, 4), { radius: 4 })
  s.drawGlow(x0 + 56, y0 + 29, 7, on.ramp[6]!, 0.6)
  s.drawSphere3D(x0 + 56, y0 + 29, 16, 3.6, on.ramp, { glossy: true, rimColor: WHITE })
  s.drawGlow(x0 + 68, y0 + 29, 6, P('amber', dark).ramp[6]!, 0.7)
  s.drawSphere3D(x0 + 68, y0 + 29, 14, 2.4, pal.gold, { glossy: true })
  // A cable off the side to a glowing bulb.
  const bx = Math.min(s.w - 10, x0 + W + 40)
  const px = (t: number) => x0 + W + 4 + t * (bx - x0 - W - 4)
  const py = (t: number) => by - 4 + Math.sin(t * Math.PI) * 3 - t * t * 24
  for (let i = 0; i < 14; i++) s.drawTubeLine(px(i / 14), py(i / 14), px((i + 1) / 14), py((i + 1) / 14), 1.5, pal.ramp, 6, { glossy: true })
  s.drawGlow(bx, by - 33, 16, pal.gold[3]!, 0.8)
  s.drawBevelBox3D(bx - 3, by - 29, 6, 4, 1, -1, 16, pal.ivory, { radius: 1 })
  s.drawSphere3D(bx, by - 33, 18, 5, pal.gold, { glossy: true })
  s.drawSparkle(bx + 8, by - 40, 2, WHITE, pal.gold[3])
  motes(s, 37, dark ? [150, 190, 255] : [255, 255, 255], f.quietLeft)
  s.applySelOut(pal)
}

/** B: big cogs turning together, one standing on the floor, two meshing above it. */
function settingsCogs(s: PixelStage, dark: boolean, f: HeadFrame) {
  const { pal, floor } = base(s, 'blue', dark)
  const cx = Math.round(clamp(s.w * f.focus, 50, s.w - 50))
  const by = floor + 1
  const R1 = 21
  const c1 = [cx - 6, by - R1 - 1] as const
  const R2 = 14
  const a2 = -0.3
  const d2 = R1 + R2 - 5
  const c2 = [c1[0] + Math.cos(a2) * d2, c1[1] + Math.sin(a2) * d2] as const
  const R3 = 10
  const a3 = Math.PI + 0.5
  const d3 = R1 + R3 - 4
  const c3 = [c1[0] + Math.cos(a3) * d3, c1[1] + Math.sin(a3) * d3] as const
  s.drawCastShadow(c1[0] + 4, by + 2, R1 + 12, 5, pal, 0.9)
  s.drawGlow(c1[0], c1[1], 44, dark ? [140, 190, 255] : [235, 246, 255], dark ? 0.5 : 0.55)
  s.drawGlow(c2[0], c2[1], 22, pal.gold[3]!, 0.45)
  const gear = (c: readonly [number, number], R: number, teeth: number, phase: number, depth: number, ramp: readonly RGB[], z: number, hub: readonly RGB[]) => {
    const inside = gearTest(c[0], c[1], R, teeth, phase, 0)
    const ring = R * 0.62
    extrude(s, inside, [c[0] - R, c[1] - R, c[0] + R, c[1] + R], depth, ramp, z, {
      rim: WHITE,
      glossy: true,
      // A pressed ring on the face, so it reads as a cog, not a flower.
      face: (x, y) => {
        const d = Math.hypot(x - c[0], y - c[1])
        if (Math.abs(d - ring) < 0.8) return ramp[Math.max(0, ramp.length - 4)]!
        if (Math.abs(d - ring - 1) < 0.6 && y > c[1] - ring) return ramp[ramp.length - 1]!
        return null
      },
    })
    s.drawSphere3D(c[0], c[1], z + 6, R * 0.24, hub, { glossy: true })
  }
  gear(c3, R3, 8, 0.1, 3, P('rose', dark).ramp, 8, pal.ivory)
  gear(c1, R1, 12, 0.25, 3, pal.ivory, 12, pal.gold)
  gear(c2, R2, 9, 0.6, 3, pal.gold, 16, pal.ivory)
  s.drawSparkle(c2[0] + R2 + 3, c2[1] - R2 + 2, 2, WHITE, pal.gold[3])
  // A spanner and a small cog lying on the floor beside them.
  const fx = c1[0] + R1 + 24
  if (fx < s.w - 12) {
    s.drawCastShadow(fx + 2, by + 1, 10, 2.6, pal, 0.7)
    gear([fx, by - 6], 7, 7, 0.3, 2, P('sky', dark).ramp, 10, pal.gold)
  }
  const sx = c1[0] - R1 - 30
  if (sx > 6) {
    // A nut lying on the floor.
    s.drawCastShadow(sx + 8, by + 1, 9, 2.2, pal, 0.7)
    const hex = (x: number, y: number) => {
      const dx = Math.abs(x - (sx + 8))
      const dy = Math.abs(y - (by - 4))
      return dx <= 6 && dy <= 3 && dx + dy * 0.9 <= 7.5 && !(dx <= 1.5 && dy <= 1)
    }
    extrude(s, hex, [sx + 1, by - 8, sx + 15, by], 2, pal.ivory, 10, { rim: WHITE, glossy: true })
  }
  motes(s, 41, dark ? [150, 190, 255] : [255, 255, 255], f.quietLeft)
  s.applySelOut(pal)
}

/* ---------- What's New ---------- */

/** A: a present opening, its lid lifted, a star rising and bright pieces flying out across the band. */
function newsGift(s: PixelStage, dark: boolean, f: HeadFrame) {
  const { pal, floor } = base(s, 'amber', dark)
  const cx = Math.round(clamp(s.w * f.focus, 44, s.w - 44))
  const by = floor + 1
  const box = { ramp: P('rose', dark).ramp.slice(0, dark ? 5 : 6) }
  s.drawCastShadow(cx + 5, by + 2, 30, 4.8, pal, 0.9)
  s.drawGlow(cx + 4, by - 36, 38, dark ? [255, 230, 160] : [255, 252, 230], 0.75)
  // Bright pieces flying out, all across the band.
  const hues: SyntaxHue[] = ['sky', 'emerald', 'violet', 'rose', 'teal', 'indigo']
  const count = Math.round(s.w / 22)
  for (let i = 0; i < count; i++) {
    const px = hash(70 + i) * (s.w - 8) + 2
    const py = 3 + hash(90 + i * 5) * (s.h - 24)
    if (Math.abs(px - cx) < 34 && py > by - 50) continue
    if (f.quietLeft && px < s.w * 0.4 && py > s.h * 0.4) continue
    const sz = 3 + Math.round(hash(110 + i) * 3)
    const t = turned(px, py, sz, sz, hash(130 + i) * 1.5)
    extrude(s, t.inside, t.box, 1, P(hues[i % hues.length]!, dark).ramp, 20 + i * 0.1, { rim: WHITE })
  }
  const W = 40
  const H = 24
  const x0 = cx - W / 2
  s.drawBevelBox3D(x0, by - H, W, H, 5, -4, 10, box.ramp, { radius: 2, rimColor: WHITE })
  s.drawBevelBox3D(cx - 3, by - H, 7, H, 0, 0, 12, pal.gold, { radius: 0 })
  // The lid, lifted off and hovering, tipped a little.
  const ly = by - H - 14
  s.drawBevelBox3D(x0 - 3, ly - 3, W + 6, 7, 5, -3, 16, box.ramp, { radius: 2, rimColor: WHITE })
  s.drawBevelBox3D(cx - 3, ly - 3, 7, 7, 0, 0, 18, pal.gold, { radius: 0 })
  // The bow: two loops and a knot.
  s.drawRing3D(cx - 6, ly - 7, 20, 1.8, 4.6, 0.75, -0.5, pal.gold)
  s.drawRing3D(cx + 5, ly - 7, 20, 1.8, 4.6, 0.75, 0.5, pal.gold)
  s.drawSphere3D(cx - 0.5, ly - 5, 24, 2.4, pal.gold, { glossy: true })
  // Light and a star coming out of the open box.
  s.drawGlow(cx + 2, by - H - 3, 18, WHITE, 0.7)
  const sy = by - H - 6
  extrude(s, starTest(cx + 24, sy - 8, 8, 3.6, 0.2), [cx + 15, sy - 17, cx + 33, sy + 1], 2, pal.gold, 24, { rim: WHITE, glossy: true })
  s.drawSparkle(cx + 36, sy - 16, 2, WHITE, pal.gold[3])
  s.drawSparkle(cx - 26, sy - 4, 2, WHITE, pal.gold[3])
  s.drawSparkle(cx + 12, sy - 2, 1, WHITE, pal.gold[3])
  motes(s, 53, dark ? [255, 220, 140] : [255, 255, 255], f.quietLeft)
  s.applySelOut(pal)
}

/** B: a big gold star in a ring, small stars drifting across the band. */
function newsStar(s: PixelStage, dark: boolean, f: HeadFrame) {
  const { pal, floor } = base(s, 'amber', dark)
  const cx = Math.round(clamp(s.w * f.focus, 40, s.w - 40))
  const by = floor + 1
  const cy = by - 27
  s.drawCastShadow(cx + 4, by + 2, 22, 4, pal, 0.85)
  s.drawGlow(cx, cy, 42, dark ? [255, 220, 130] : [255, 250, 225], 0.8)
  const ring = P('violet', dark)
  s.drawRing3D(cx, cy + 1, 15, 25, 30, 0.28, -0.16, ring.ramp)
  extrude(s, starTest(cx, cy, 23, 10, 0.1), [cx - 23, cy - 23, cx + 23, cy + 23], 5, pal.gold, 16, { rim: WHITE, glossy: true })
  // Two small planets riding the ring.
  s.drawSphere3D(cx - 27, cy + 5, 24, 3, P('sky', dark).ramp, { glossy: true })
  s.drawSphere3D(cx + 24, cy - 6, 6, 2.4, P('rose', dark).ramp, { glossy: true })
  s.drawSparkle(cx + 26, cy - 20, 2, WHITE, pal.gold[3])
  s.drawSparkle(cx - 24, cy - 16, 2, WHITE, pal.gold[3])
  const count = Math.round(s.w / 40)
  for (let i = 0; i < count; i++) {
    const px = hash(200 + i) * (s.w - 10) + 5
    const py = 6 + hash(220 + i * 3) * (s.h - 26)
    if (Math.abs(px - cx) < 38) continue
    if (f.quietLeft && px < s.w * 0.4 && py > s.h * 0.4) continue
    const r = 3.5 + hash(240 + i) * 3
    const hue: SyntaxHue = i % 3 === 0 ? 'rose' : i % 3 === 1 ? 'sky' : 'amber'
    const ramp = hue === 'amber' ? pal.gold : P(hue, dark).ramp
    s.drawGlow(px, py, r * 2, ramp[3]!, 0.35)
    extrude(s, starTest(px, py, r, r * 0.45, hash(260 + i)), [px - r, py - r, px + r, py + r], 1, ramp, 12, { rim: WHITE })
  }
  motes(s, 61, dark ? [255, 220, 140] : [255, 255, 255], f.quietLeft)
  s.applySelOut(pal)
}

const SCENES: Record<HeadScene, Record<HeadVersion, (s: PixelStage, dark: boolean, f: HeadFrame) => void>> = {
  library: { a: libraryOpenBook, b: libraryShelf },
  settings: { a: settingsBoard, b: settingsCogs },
  news: { a: newsGift, b: newsStar },
}

export function renderHeadScene(s: PixelStage, scene: HeadScene, dark: boolean, version: HeadVersion, frame: HeadFrame): void {
  s.clear()
  s.oy = 0
  SCENES[scene][version](s, dark, frame)
}

/* ---------- Icons: 28 art pixels square, a small cover of their own ---------- */

export const ICON_SIZE = 28

function iconBase(s: PixelStage, hue: SyntaxHue, dark: boolean, room: boolean) {
  const pal = P(hue, dark)
  s.bare = !room
  s.drawStudioBackdrop(pal, 21)
  return pal
}

function iconBooks(s: PixelStage, dark: boolean, room: boolean) {
  const pal = iconBase(s, 'violet', dark, room)
  s.drawCastShadow(14, 24, 12, 2.4, pal, 0.8)
  drawBook(s, 2, 17, 21, 6, P('blue', dark).ramp, pal.ivory, pal.gold, 6, { lying: true, depth: 3, deep: dark })
  drawBook(s, 4, 11, 18, 6, P('teal', dark).ramp, pal.ivory, pal.gold, 8, { lying: true, depth: 3, deep: dark })
  drawBook(s, 3, 5, 19, 6, P('rose', dark).ramp, pal.ivory, pal.gold, 10, { lying: true, depth: 3, deep: dark })
  s.drawSparkle(24, 3, 1, WHITE, pal.gold[3])
  s.applySelOut(pal)
}

function iconOpenBook(s: PixelStage, dark: boolean, room: boolean) {
  const pal = iconBase(s, 'violet', dark, room)
  s.drawCastShadow(13, 24, 11, 2.2, pal, 0.8)
  const tile = P('sky', dark)
  drawHardback(s, 4, 3, 16, 20, P('rose', dark).ramp, pal.ivory, pal.gold, P('teal', dark).ramp, 10, 4, (ex, ey, z) => {
    s.drawSphere3D(ex, ey, z, 2, tile.ramp, { glossy: true })
  }, dark)
  s.applySelOut(pal)
}

function courseTileIcon(s: PixelStage, x: number, y: number, size: number, hue: SyntaxHue, dark: boolean) {
  const p = P(hue, dark)
  s.drawBevelBox3D(x, y, size, size, 1, -1, 20, p.ramp, { radius: 2, rimColor: WHITE })
  s.drawSphere3D(x + size / 2 - 0.5, y + size / 2 - 0.5, 24, 1.3, p.gold, { glossy: true })
}

function iconCog(s: PixelStage, dark: boolean, room: boolean) {
  const pal = iconBase(s, 'blue', dark, room)
  s.drawCastShadow(14, 24, 10, 2.2, pal, 0.8)
  const c = [13, 13] as const
  extrude(s, gearTest(c[0], c[1], 11.5, 7, 0.1, 0), [1, 1, 25, 25], 3, pal.gold, 10, {
    rim: WHITE,
    glossy: true,
    face: (x, y) => (Math.abs(Math.hypot(x - c[0], y - c[1]) - 6.5) < 0.7 ? pal.gold[1]! : null),
  })
  s.drawSphere3D(c[0], c[1], 16, 3.4, pal.ivory, { glossy: true })
  s.drawSparkle(24, 3, 1, WHITE, pal.gold[3])
  s.applySelOut(pal)
}

function iconPanel(s: PixelStage, dark: boolean, room: boolean) {
  const pal = iconBase(s, 'blue', dark, room)
  s.drawCastShadow(14, 24, 12, 2.4, pal, 0.8)
  s.drawBevelBox3D(2, 7, 21, 15, 3, -2, 8, pal.ivory, { radius: 3, rimColor: WHITE })
  s.drawBevelBox3D(4, 9, 8, 11, 0, 0, 10, P('indigo', dark).ramp.slice(0, 3), { radius: 1 })
  for (let i = 0; i < 6; i++) s.plot3D(5 + i, 14 + Math.round(Math.sin(i * 1.1) * 2), 12, pal.gold[4]!, 7, 2)
  s.drawSphere3D(17.5, 12, 12, 3.4, pal.ivory.slice(0, 3), {})
  s.drawSphere3D(17, 11.5, 14, 2.8, pal.gold, { glossy: true })
  s.drawGlow(17, 18.5, 3.5, P('emerald', dark).ramp[6]!, 0.6)
  s.drawSphere3D(17, 18.5, 14, 1.6, P('emerald', dark).ramp, { glossy: true })
  s.applySelOut(pal)
}

function iconGift(s: PixelStage, dark: boolean, room: boolean) {
  const pal = iconBase(s, 'amber', dark, room)
  const box = { ramp: P('rose', dark).ramp.slice(0, dark ? 5 : 6) }
  s.drawCastShadow(14, 23, 11, 2.2, pal, 0.8)
  s.drawBevelBox3D(5, 12, 17, 10, 2, -2, 8, box.ramp, { radius: 1, rimColor: WHITE })
  s.drawBevelBox3D(12, 12, 3, 10, 0, 0, 10, pal.gold, { radius: 0 })
  s.drawBevelBox3D(3, 8, 21, 4, 2, -1, 11, box.ramp, { radius: 1, rimColor: WHITE })
  s.drawBevelBox3D(12, 8, 3, 4, 0, 0, 12, pal.gold, { radius: 0 })
  s.drawSphere3D(11, 6, 14, 2.1, pal.gold, { glossy: true })
  s.drawSphere3D(16, 6, 14, 2.1, pal.gold, { glossy: true })
  s.drawSparkle(23, 3, 1, WHITE, pal.gold[3])
  s.drawSparkle(4, 4, 1, WHITE, pal.gold[3])
  s.applySelOut(pal)
}

function iconStar(s: PixelStage, dark: boolean, room: boolean) {
  const pal = iconBase(s, 'amber', dark, room)
  s.drawCastShadow(14, 24, 9, 2, pal, 0.8)
  s.drawGlow(13.5, 13, 13, WHITE, 0.45)
  extrude(s, starTest(13, 13, 11.5, 5, 0.08), [1, 1, 25, 25], 2, pal.gold, 10, { rim: WHITE, glossy: true })
  s.drawSparkle(24, 4, 1, WHITE, pal.gold[3])
  s.drawSparkle(3, 21, 1, WHITE, pal.gold[3])
  s.applySelOut(pal)
}

const ICONS: Record<HeadScene, Record<HeadVersion, (s: PixelStage, dark: boolean, room: boolean) => void>> = {
  library: { a: iconBooks, b: iconOpenBook },
  settings: { a: iconCog, b: iconPanel },
  news: { a: iconGift, b: iconStar },
}

/** room: draw the little wall and floor behind it, so the tile is a small cover; without it the tile's colour shows. */
export function renderHeadIcon(s: PixelStage, scene: HeadScene, dark: boolean, version: HeadVersion, room: boolean): void {
  s.clear()
  s.oy = 0
  ICONS[scene][version](s, dark, room)
}

/** The scene's deep ground and the lighter wall, for the plate around the picture. */
export function headColours(hue: SyntaxHue, dark: boolean): { deep: string; mid: string; lit: string } {
  const pal = buildPixelPalette(hue, dark)
  const css = (c: RGB) => `rgb(${c[0]} ${c[1]} ${c[2]})`
  return { deep: css(mixRgb(pal.wallDeep, [0, 0, 0], 0.2)), mid: css(pal.wallMid), lit: css(pal.wallLit) }
}
