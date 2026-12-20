import { buildPixelPalette, mixRgb, type PixelPalette, type RGB, type SyntaxHue } from '../../pixelCards/palette'
import { bayer, clamp, PixelStage, type V3 } from '../../pixelCards/stage'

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
  const tooth = clamp(R * 0.27, 2, 4)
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

/** Stars drawn by hand, pixel by pixel: a formula gives lumpy stars at these sizes. */
const STARS: Record<number, readonly string[]> = {
  5: ['..X..', '.XXX.', 'XXXXX', '.XXX.', 'X...X'],
  7: ['...X...', '..XXX..', 'XXXXXXX', '.XXXXX.', '..XXX..', '.XX.XX.', '.X...X.'],
  9: ['....X....', '...XXX...', '...XXX...', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '..XXXXX..', '.XXX.XXX.', '.XX...XX.'],
  11: [
    '.....X.....',
    '....XXX....',
    '....XXX....',
    '...XXXXX...',
    'XXXXXXXXXXX',
    '.XXXXXXXXX.',
    '..XXXXXXX..',
    '...XXXXX...',
    '..XXXXXXX..',
    '..XXX.XXX..',
    '.XX.....XX.',
  ],
}

/** A hand drawn star, lit from the upper left: a highlight, a lit half, a shaded half and its outline. */
function spriteStar(s: PixelStage, cx: number, cy: number, size: 5 | 7 | 9 | 11, ramp: readonly RGB[], z: number) {
  const rows = STARS[size]!
  const half = (size - 1) / 2
  const top = ramp.length - 1
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      if (rows[j]![i] !== 'X') continue
      const u = (i - half) / half + (j - half) / half
      const idx = u < -0.75 ? top : u < -0.1 ? top - 1 : u < 0.6 ? top - 2 : Math.max(0, top - 3)
      const x = Math.round(cx) - half + i
      const y = Math.round(cy) - half + j
      // One bright pixel near the top left of the body.
      const shine = size >= 9 && i === half - 1 && j === Math.round(half * 0.9)
      s.plot3D(x, y, z, shine ? WHITE : ramp[idx]!, shine ? 7 : Math.round((idx / top) * 7), 1)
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
  /** Art pixels from the left that the page's tile stands over at the foot of the band: nothing stands there. */
  clear: number
}

function base(s: PixelStage, hue: SyntaxHue, dark: boolean): { pal: PixelPalette; floor: number } {
  const pal = P(hue, dark)
  const floor = s.h - 9
  s.drawStudioBackdrop(pal, floor)
  return { pal, floor }
}

/* ---------- Library ---------- */

/** A soft pool of light on the wall around the hero, washing the room behind it so the hero stands clear. */
function pool(s: PixelStage, cx: number, cy: number, rx: number, ry: number, c: RGB, strength: number) {
  for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(s.h, cy + ry); y++) {
    for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(s.w, cx + rx); x++) {
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry)
      if (d >= 1) continue
      const k = (1 - d) * strength
      // Three steps, dithered between, like the covers' spotlight.
      const step = k > 0.5 ? 0.62 : k > 0.25 ? 0.4 : k > 0.08 ? 0.2 : 0
      const next = k > 0.5 ? 0.62 : k > 0.25 ? 0.62 : k > 0.08 ? 0.4 : 0.2
      const frac = k > 0.5 ? 0 : k > 0.25 ? (k - 0.25) / 0.25 : k > 0.08 ? (k - 0.08) / 0.17 : k / 0.08
      const a = frac > bayer(x, y) ? next : step
      if (a > 0) s.blendBgPixel(x, y, c, a)
    }
  }
}


/**
 * A tall bookcase across the whole back wall, quiet in the wall's own colours, so the room reads as a library and the
 * lit book in front stands out from it. Drawn on the wall, behind everything.
 */
function bookcase(s: PixelStage, pal: PixelPalette, floor: number, dark: boolean) {
  const shelfY = [Math.round(floor * 0.46), floor - 1]
  const deep = mixRgb(pal.wallDeep, [0, 0, 0], dark ? 0.35 : 0.22)
  const plankLit = mixRgb(pal.wallMid, [255, 255, 255], dark ? 0.06 : 0.14)
  const tints: RGB[] = [
    mixRgb(pal.wallDeep, [255, 120, 160], 0.1),
    mixRgb(pal.wallDeep, [120, 200, 255], 0.1),
    mixRgb(pal.wallDeep, [255, 210, 120], 0.1),
    mixRgb(pal.wallMid, pal.wallDeep, 0.5),
    mixRgb(pal.wallDeep, [140, 255, 200], 0.08),
  ]
  // The back of the case, a little deeper than the wall.
  for (let y = 0; y < floor; y++) for (let x = 0; x < s.w; x++) s.blendBgPixel(x, y, deep, 0.32)
  let top = 1
  for (const sy of shelfY) {
    let x = 1
    let i = Math.round(sy * 7)
    while (x < s.w - 2) {
      const bw = 3 + Math.floor(hash(i) * 3)
      const bh = Math.round((sy - top - 2) * (0.6 + hash(i + 50) * 0.4))
      if (hash(i + 90) < 0.12) {
        x += bw + 2
        i++
        continue
      }
      const c = tints[i % tints.length]!
      for (let y = sy - bh; y < sy; y++) {
        for (let bx = x; bx < x + bw; bx++) {
          const edge = bx === x ? 0.1 : bx === x + bw - 1 ? -0.12 : 0
          const band = y === sy - bh + 2 || y === sy - 3
          s.setBgPixel(bx, y, band ? mixRgb(c, pal.gold[1]!, 0.25) : edge > 0 ? mixRgb(c, [255, 255, 255], 0.06) : edge < 0 ? mixRgb(c, [0, 0, 0], 0.18) : c)
        }
      }
      x += bw
      i++
    }
    // The plank: a lit top edge over a dark front.
    for (let x = 0; x < s.w; x++) {
      s.setBgPixel(x, sy, plankLit)
      s.setBgPixel(x, sy + 1, deep)
    }
    top = sy + 2
  }
}



/** Honey oak, from its lit edge to the dark under the top: our own colours, a little quieter by night. */
const OAK_DAY: readonly RGB[] = [[74, 42, 28], [106, 62, 38], [142, 86, 50], [170, 106, 62], [190, 124, 72], [208, 142, 86], [226, 162, 102], [246, 198, 142]]
const OAK_NIGHT: readonly RGB[] = [[56, 33, 26], [82, 49, 33], [112, 69, 43], [136, 86, 53], [156, 102, 63], [176, 118, 76], [196, 136, 88], [224, 172, 120]]

/**
 * An oak top seen from a little above: a plane going back into the room, narrowing a touch with distance, made of three
 * planks with their seams, butt joints, grain and a knot, and a thick rounded front edge catching the light on its lip.
 * Returns how deep it goes and how much narrower its back edge is.
 */
function oakTop(s: PixelStage, dl: number, dr: number, by: number, dark: boolean): { D: number; backInset: number } {
  const o = dark ? OAK_NIGHT : OAK_DAY
  const D = Math.max(8, Math.round(s.h * 0.16))
  const backInset = Math.round(D * 0.6)
  const mid = (dl + dr) / 2
  const put = (x: number, y: number, i: number, z: number) => s.plot3D(x, y, z, o[i]!, i, 1)
  // The top: three planks from the front to the back, each its own shade, joined end to end at a different place.
  const plankOf = (k: number) => (k < D / 3 ? 0 : k < (2 * D) / 3 ? 1 : 2)
  const joints = [dl + (dr - dl) * 0.62, dl + (dr - dl) * 0.27, dl + (dr - dl) * 0.81]
  const knot = { x: dl + (dr - dl) * 0.18, k: Math.round(D * 0.5) }
  for (let k = 0; k < D; k++) {
    const y = by - 1 - k
    const t = k / (D - 1)
    const inset = Math.round(t * backInset)
    const narrow = 1 - (2 * t * backInset) / (dr - dl)
    const plank = plankOf(k)
    const seam = k > 0 && plankOf(k - 1) !== plank
    const joint = Math.round(mid + (joints[plank]! - mid) * narrow)
    for (let x = dl + inset; x <= dr - inset; x++) {
      let i = plank === 1 ? 5 : plank === 2 ? 5 : 6
      // Long grain streaks running along the plank, a few to every other row.
      if (k % 2 === 1) {
        for (let n = 0; n < 4; n++) {
          const g = dl + hash(y * 31 + n * 7) * (dr - dl)
          if (x >= g && x < g + 6 + hash(y * 17 + n) * 18) i -= 1
        }
      }
      // A knot, with its grain bending round it.
      const kx = (x - (mid + (knot.x - mid) * narrow)) / 2.4
      const kd = Math.hypot(kx, k - knot.k)
      if (kd < 0.75) i = 3
      else if (kd < 1.6) i = 4
      if (plank === 2 && (x + k) % 2 === 0) i = Math.min(i, 5)
      if (seam) i = 3
      if (x === joint && !seam) i = 4
      if (x === joint + 1 && !seam) i = Math.min(7, i + 1)
      if (k === D - 1) i = 4
      if (x === dl + inset) i = 7
      if (x === dr - inset) i = 4
      put(x, y, Math.max(0, Math.min(7, i)), 4)
    }
  }

  // The thick front edge, rounded: a bright lip, the face, and the dark line where it turns under.
  for (let x = dl; x <= dr; x++) {
    const end = x === dr
    put(x, by, end ? 5 : 7, 5)
    put(x, by + 1, end ? 3 : 5, 5)
    put(x, by + 2, end ? 3 : 4, 5)
    put(x, by + 3, end ? 1 : 2, 5)
  }
  return { D, backInset }
}

/**
 * A table: the oak top, and under it an apron with a drawer and a brass knob, and four shaped legs with brass feet, the
 * back two further away so their feet stand higher on the floor. Returns the line things rest on.
 */
function table(s: PixelStage, pal: PixelPalette, dl: number, dr: number, by: number, dark: boolean, drawerAt: number): number {
  const o = dark ? OAK_NIGHT : OAK_DAY
  const { D, backInset } = oakTop(s, dl, dr, by, dark)
  const footFront = s.h - 3
  const footBack = s.h - 7
  const mid = (dl + dr) / 2
  const put = (x: number, y: number, i: number, z: number) => s.plot3D(x, y, z, o[i]!, i, 1)
  s.drawCastShadow(mid + 3, s.h - 4, (dr - dl) / 2 + 5, 3.4, pal, 0.85)

  // The back legs, deep in the shade under the top.
  for (const lx of [dl + backInset + 3, dr - backInset - 6]) {
    for (let y = by + 4; y <= footBack; y++) for (let x = lx; x < lx + 3; x++) put(x, y, x === lx ? 2 : 1, 2)
  }

  // The apron, set back in the shade of the top, with a drawer: a raised front and a brass knob.
  const ay0 = by + 4
  const ay1 = by + 7
  for (let y = ay0; y <= ay1; y++) for (let x = dl + 3; x <= dr - 3; x++) put(x, y, y === ay0 ? 1 : y === ay1 ? 2 : 3, 3)
  const dw = Math.round(Math.min(34, (dr - dl) * 0.3))
  const dx0 = Math.round(clamp(drawerAt - dw / 2, dl + 8, dr - 8 - dw))
  for (let y = ay0 + 1; y <= ay1 - 1; y++) {
    for (let x = dx0; x < dx0 + dw; x++) {
      const i = y === ay0 + 1 || x === dx0 ? 5 : y === ay1 - 1 || x === dx0 + dw - 1 ? 2 : 4
      put(x, y, i, 3.5)
    }
  }
  s.drawSphere3D(dx0 + dw / 2 - 0.5, (ay0 + ay1) / 2, 6, 1.3, pal.gold, { glossy: true, specColor: WHITE })

  // The front legs: lit on the left, a little narrower toward the floor, standing in brass feet.
  for (const lx of [dl + 1, dr - 5]) {
    for (let y = ay0; y <= footFront; y++) {
      const taper = y > ay0 + (footFront - ay0) * 0.55 ? 1 : 0
      const foot = y >= footFront - 1
      for (let x = lx; x < lx + 4 - taper; x++) {
        const c = x - lx
        if (foot) {
          s.plot3D(x, y, 5.5, pal.gold[c === 0 ? 4 : c === 1 ? 3 : 1]!, 5, 1)
          continue
        }
        put(x, y, c === 0 ? 7 : c === 1 ? 5 : c === 2 ? 4 : 2, 5)
      }
    }
  }
  return by - Math.round(D * 0.45)
}

/** A soft shadow on the table top under something resting on it. */
function tableShadow(s: PixelStage, cx: number, cy: number, rx: number, ry: number) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry)
      if (d < 1 && (1 - d * d) * 0.9 > bayer(x, y) * 0.9) s.blendBgPixel(x, y, [40, 20, 10], 0.28)
    }
  }
}

/** A: an open book, its pages lifting, course tiles rising out of it in an arc. */
function libraryOpenBook(s: PixelStage, dark: boolean, f: HeadFrame) {
  const { pal, floor } = base(s, 'violet', dark)
  bookcase(s, pal, floor, dark)
  const cx = Math.round(clamp(s.w * f.focus, f.clear + 44, s.w - 50))
  // A wooden table the whole scene stands on, its top going back into the room.
  const by = s.h - Math.round(s.h * 0.31)
  const dl = Math.max(cx - 76, f.clear + 2)
  const dr = Math.min(cx + 62, s.w - 3)
  const warm: RGB = dark ? [255, 214, 140] : [255, 244, 205]
  const iv = pal.ivory
  pool(s, cx, by - 22, 66, 36, pal.wallLit, 0.85)
  const rest = table(s, pal, dl, dr, by, dark, cx - 8)
  tableShadow(s, cx + 2, rest, 36, 2.4)

  // Two fat books, each a little out of line with the next.
  const stack: [number, number, number, SyntaxHue][] = [
    [-31, 60, 9, 'blue'],
    [-27, 52, 8, 'rose'],
  ]
  let y = rest
  stack.forEach(([dx, w, h, hue], i) => {
    y -= h
    drawBook(s, cx + dx, y, w, h, P(hue, dark).ramp, iv, pal.gold, 8 + i, { lying: true, depth: 6, deep: dark })
    // A title stamped in gold along the middle of each spine.
    if (h >= 8) for (let t = 0; t < Math.round(w * 0.3); t++) s.plot3D(cx + dx + Math.round(w * 0.35) + t, y + Math.floor(h / 2), 8 + i + 0.5, t % 4 === 3 ? P(hue, dark).ramp[2]! : pal.gold[3]!, 5, 3)
  })
  // A ribbon bookmark hanging out of the middle book.
  const rib = P('amber', dark).ramp
  for (let t = 0; t < 8; t++) {
    const rx = cx + 14 + (t > 5 ? 1 : 0)
    const ry = rest - 13 + t
    s.plot3D(rx, ry, 14, t % 3 === 0 ? rib[5]! : rib[3]!, 5, 1)
    s.plot3D(rx + 1, ry, 14, rib[2]!, 3, 1)
  }
  // A mug on top of the stack, still steaming.
  const mx = cx - 16
  const mug = P('rose', dark).ramp.slice(0, dark ? 5 : 6)
  s.drawBevelBox3D(mx, y - 9, 8, 9, 2, -2, 16, mug, { radius: 1, rimColor: WHITE })
  for (let i = 1; i < 8; i++) s.plot3D(mx + i + 1, y - 10, 16.5, i % 2 ? [92, 54, 36] : [120, 74, 48], 2, 1)
  s.drawRing3D(mx + 9.5, y - 5, 15, 1.3, 3, 1, 0, mug)
  for (let k = 0; k < 2; k++) {
    for (let j = 0; j < 9; j++) {
      const sx = mx + 3 + k * 3 + Math.round(Math.sin(j * 0.9 + k * 2) * 1.2)
      const sy = y - 12 - j
      if ((j + k) % 2 === 0) s.blendBgPixel(sx, sy, WHITE, 0.5 * (1 - j / 9))
    }
  }

  // The lamp: a heavy foot on the floor, two arms meeting at a gold joint, and a shade at the top tipped down at
  // the books, its light pouring out of its mouth along the way it points.
  const fx = cx + 42
  const lamp = P('teal', dark).ramp.slice(0, 6)
  // By night the lamp is on and bent over the books; by day it is off and parked standing tall, its head tipped down.
  const on = dark
  const high = Math.min(on ? 38 : 36, rest - 7)
  const jx = on ? cx + 28 : fx - 2
  const jy = rest - high
  tableShadow(s, fx + 2, rest, 9, 1.6)
  s.drawBevelBox3D(fx - 6, rest - 3, 13, 4, 2, -2, 10, lamp, { radius: 2, rimColor: WHITE })
  s.drawTubeLine(fx, rest - 3, fx + 5, rest - Math.round(high * 0.6), 1.3, iv, 12, { glossy: true })
  s.drawTubeLine(fx + 5, rest - Math.round(high * 0.6), jx + 2, jy - 1, 1.3, iv, 12, { glossy: true })
  s.drawSphere3D(fx + 5, rest - Math.round(high * 0.6), 14, 2, pal.gold, { glossy: true })
  // Where the shade points: the middle of the top book.
  const aimX = on ? cx + 8 : jx - 7
  const aimY = on ? y + 2 : jy + 9
  const len = Math.hypot(aimX - jx, aimY - jy)
  const dx = (aimX - jx) / len
  const dy = (aimY - jy) / len
  const Ls = 10
  const mxp = jx + dx * Ls
  const myp = jy + dy * Ls
  // The light first, so it falls on the books, the mug and the floor, then the shade over it.
  if (on) for (let py = Math.max(0, Math.floor(myp - 12)); py < by + 3; py++) {
    for (let px = Math.floor(mxp - 50); px < mxp + 50; px++) {
      const rx = px - mxp
      const ry = py - myp
      const u = rx * dx + ry * dy
      if (u <= 0 || u > 44) continue
      const v = Math.abs(rx * dy - ry * dx)
      const halfW = 4 + u * 0.75
      if (v > halfW) continue
      const k = (1 - v / halfW) * (1 - u / 44) * 1.3
      const onThing = px >= 0 && px < s.w && py >= 0 && py < s.h && s.mask[py * s.w + px]! > 0
      if (onThing) s.blendBgPixel(px, py, warm, Math.min(0.4, k * 0.4), true)
      else if (k > bayer(px, py) * 0.45) s.blendBgPixel(px, py, warm, Math.min(0.5, k * 0.6), true)
    }
  }
  const shadeIn = (x: number, yy: number) => {
    const rx = x - jx
    const ry = yy - jy
    const u = rx * dx + ry * dy
    if (u < -1 || u > Ls) return false
    const v = Math.abs(rx * dy - ry * dx)
    return v <= 2.5 + (4.5 * Math.max(0, u)) / Ls
  }
  extrude(s, shadeIn, [jx - 14, jy - 14, jx + 14, jy + 14], 2, lamp, 22, {
    rim: WHITE,
    glossy: true,
    // The lip of the shade, lit from the bulb inside it.
    face: (x, yy) => ((x - jx) * dx + (yy - jy) * dy > Ls - 1.2 ? (on ? pal.gold[4]! : iv[2]!) : null),
  })
  if (on) {
    s.drawGlow(mxp, myp, 10, warm, 0.95)
    s.drawSphere3D(mxp - dx * 1.2, myp - dy * 1.2, 24, 1.8, pal.gold, { glossy: true, specColor: WHITE })
  }
  // A little plant on the left, for life: pointed leaves fanning out of a terracotta pot.
  const px = cx - 56
  if (px - 7 > dl) {
    const leaf = P('emerald', dark).ramp.slice(0, 5)
    const pot = P('coral', dark).ramp.slice(0, 6)
    tableShadow(s, px + 1, rest, 7, 1.5)
    s.drawBevelBox3D(px - 4, rest - 8, 9, 8, 2, -2, 10, pot, { radius: 1 })
    s.drawBevelBox3D(px - 5, rest - 10, 11, 3, 2, -2, 11, pot, { radius: 1, rimColor: WHITE })
    const leaves: [number, number, number, number][] = [
      // angle from straight up, length, width, depth order
      [-1.15, 10, 1.8, 0],
      [1.1, 10, 1.8, 0],
      [-0.55, 13, 2, 1],
      [0.5, 12, 2, 1],
      [0, 15, 2.1, 2],
    ]
    leaves.forEach(([ang, len, wid, order]) => {
      const bx = px + 0.5
      const byy = rest - 10
      const ux = Math.sin(ang)
      const uy = -Math.cos(ang)
      const inside = (x: number, yy: number) => {
        const rx = x - bx
        const ry = yy - byy
        const u = rx * ux + ry * uy
        const v = rx * -uy + ry * ux
        if (u < 0 || u > len) return false
        // Widest a little past the middle, pointed at the tip.
        const t = u / len
        return Math.abs(v) <= wid * Math.sin(Math.PI * Math.min(1, t * 1.1)) + 0.2
      }
      const ex = bx + ux * len
      const ey = byy + uy * len
      extrude(s, inside, [Math.min(bx, ex) - 4, Math.min(byy, ey) - 4, Math.max(bx, ex) + 4, Math.max(byy, ey) + 2], 0, leaf, 12 + order, {
        // A paler vein down the middle of each leaf.
        face: (x, yy) => {
          const rx = x - bx
          const ry = yy - byy
          const u = rx * ux + ry * uy
          const v = rx * -uy + ry * ux
          return Math.abs(v) < 0.5 && u > 1 && u < len - 2 ? leaf[4]! : null
        },
      })
    })
  }
  motes(s, 11, dark ? [220, 190, 255] : [255, 255, 255], f.quietLeft)
  s.applySelOut(pal)
}

/** A low oak cabinet with three doors, its top a plane like the table's. Returns the line things rest on. */
function cabinet(s: PixelStage, pal: PixelPalette, dl: number, dr: number, by: number, dark: boolean): number {
  const o = dark ? OAK_NIGHT : OAK_DAY
  const put = (x: number, y: number, i: number, z: number) => s.plot3D(x, y, z, o[i]!, i, 1)
  const foot = s.h - 4
  s.drawCastShadow((dl + dr) / 2 + 3, foot, (dr - dl) / 2 + 5, 3.2, pal, 0.9)
  const { D } = oakTop(s, dl, dr, by, dark)
  const l = dl + 3
  const r = dr - 3
  for (let y = by + 4; y <= foot; y++) for (let x = l; x <= r; x++) put(x, y, y === by + 4 ? 1 : x === l ? 6 : x === r ? 2 : y >= foot - 1 ? 2 : 4, 3)
  const doors = 3
  const dw = (r - l - 2) / doors
  for (let d = 0; d < doors; d++) {
    const x0 = Math.round(l + 2 + d * dw)
    const x1 = Math.round(l + (d + 1) * dw) - 1
    for (let y = by + 6; y <= foot - 2; y++) {
      for (let x = x0; x <= x1; x++) {
        const edge = y === by + 6 || x === x0 ? 6 : y === foot - 2 || x === x1 ? 2 : 5
        const inner = x > x0 + 2 && x < x1 - 2 && y > by + 7 && y < foot - 3
        put(x, y, inner ? (y === by + 8 || x === x0 + 3 ? 3 : 4) : edge, 3.5)
      }
    }
    const kx = d === 0 ? x1 - 1 : x0 + 1
    s.plot3D(kx, by + 9, 6, pal.gold[4]!, 7, 3)
    s.plot3D(kx, by + 10, 6, pal.gold[2]!, 4, 3)
  }
  return by - Math.round(D * 0.4)
}

/** A window in the wall with the weather of the hour: sun and cloud by day, a moon and stars by night. */
function windowPane(s: PixelStage, x0: number, y0: number, w: number, h: number, dark: boolean) {
  const o = dark ? OAK_NIGHT : OAK_DAY
  const high: RGB = dark ? [22, 26, 70] : [86, 170, 244]
  const low: RGB = dark ? [58, 52, 124] : [188, 230, 255]
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const frame = x < x0 + 2 || x >= x0 + w - 2 || y < y0 + 2 || y >= y0 + h - 2
      const bar = x === x0 + Math.floor(w / 2) || y === y0 + Math.floor(h * 0.45)
      if (frame || bar) {
        s.setBgPixel(x, y, o[frame && (x === x0 || y === y0) ? 6 : bar ? 4 : 3]!)
        continue
      }
      const t = (y - y0) / h
      s.setBgPixel(x, y, mixRgb(high, low, Math.round(clamp(t + (bayer(x, y) - 0.5) * 0.25, 0, 1) * 4) / 4))
    }
  }
  const glass = (x: number, y: number, c: RGB) => {
    if (x < x0 + 2 || x >= x0 + w - 2 || y < y0 + 2 || y >= y0 + h - 2) return
    if (x === x0 + Math.floor(w / 2) || y === y0 + Math.floor(h * 0.45)) return
    s.setBgPixel(x, y, c)
  }
  const disc = (cx: number, cy: number, r: number, c: RGB, bite?: [number, number]) => {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if (Math.hypot(x - cx, y - cy) > r) continue
        if (bite && Math.hypot(x - bite[0], y - bite[1]) < r) continue
        glass(x, y, c)
      }
    }
  }
  if (dark) {
    disc(x0 + w * 0.7, y0 + h * 0.26, 3.4, [255, 240, 196], [x0 + w * 0.7 + 2.2, y0 + h * 0.26 - 1.4])
    for (let i = 0; i < 9; i++) glass(x0 + 3 + Math.floor(hash(i + 300) * (w - 6)), y0 + 3 + Math.floor(hash(i + 330) * (h - 6)), i % 3 ? [170, 176, 232] : WHITE)
  } else {
    disc(x0 + w * 0.26, y0 + h * 0.24, 3.2, [255, 222, 110])
    disc(x0 + w * 0.6, y0 + h * 0.74, 3, WHITE)
    disc(x0 + w * 0.74, y0 + h * 0.69, 3.6, WHITE)
    disc(x0 + w * 0.88, y0 + h * 0.76, 2.6, WHITE)
  }
  // The sill: a lit board wider than the frame.
  for (let x = x0 - 2; x < x0 + w + 2; x++) {
    s.setBgPixel(x, y0 + h, o[7]!)
    s.setBgPixel(x, y0 + h + 1, o[4]!)
    s.setBgPixel(x, y0 + h + 2, o[1]!)
  }
}

/** B: a reading corner: a row of books on a low oak cabinet under a window, the gold one lit up, and a globe. */
function libraryShelf(s: PixelStage, dark: boolean, f: HeadFrame) {
  const { pal, floor } = base(s, 'violet', dark)
  bookcase(s, pal, floor, dark)
  const roomy = s.w - f.clear > 150
  const half = roomy ? 70 : 60
  const cx = Math.round(clamp(s.w * f.focus, f.clear + half + 2, Math.max(f.clear + half + 2, s.w - half - 3)))
  const dl = Math.max(cx - half, f.clear + 2)
  const dr = Math.min(cx + half, s.w - 3)
  const by = s.h - Math.round(s.h * 0.29)
  const light: RGB = dark ? [255, 214, 140] : [255, 246, 214]
  pool(s, cx, by - 18, half + 14, 40, pal.wallLit, 0.9)
  if (roomy) windowPane(s, dl + 6, 5, 30, by - 24, dark)
  const rest = cabinet(s, pal, dl, dr, by, dark)

  const books: { w: number; h: number; hue: SyntaxHue; label?: boolean }[] = [
    { w: 8, h: 25, hue: 'rose' },
    { w: 10, h: 30, hue: 'blue', label: true },
    { w: 7, h: 23, hue: 'teal' },
    { w: 11, h: 33, hue: 'amber', label: true },
    { w: 9, h: 27, hue: 'sky' },
    { w: 8, h: 24, hue: 'emerald' },
  ]
  const total = books.reduce((n, b) => n + b.w, 0)
  let x = roomy ? cx - 25 : dl + 9
  const start = x
  tableShadow(s, x + total / 2 + 5, rest, total / 2 + 12, 2.4)
  for (const b of books) {
    const gold = b.hue === 'amber'
    const y = rest - b.h
    if (gold) {
      const gx = x + b.w / 2
      s.drawGlow(gx, y + 4, 26, dark ? [255, 200, 90] : [255, 236, 170], dark ? 0.7 : 0.6)
      // Light rising out of the top of its pages.
      for (let ry = 0; ry < y; ry++) {
        const spread = 4 + (y - ry) * 0.6
        for (let rx = Math.round(gx - spread); rx <= gx + spread; rx++) {
          const k = (1 - Math.abs(rx - gx) / spread) * ((ry + 5) / (y + 5)) * 0.6
          if (k > bayer(rx, ry) * 0.45) s.blendBgPixel(rx, ry, light, Math.min(0.6, k), true)
        }
      }
      s.drawSparkle(gx + 9, y - 3, 2, WHITE, pal.gold[3])
      s.drawSparkle(gx - 8, y - 4, 1, WHITE, pal.gold[3])
    }
    const ramp = gold ? [pal.gold[0]!, ...pal.gold, pal.gold[4]!] : P(b.hue, dark).ramp
    drawBook(s, x, y, b.w, b.h, ramp, pal.ivory, gold ? pal.ivory : pal.gold, gold ? 22 : 9, { label: b.label, deep: dark && !gold })
    x += b.w
  }
  // The last one leans on the row.
  drawBook(s, x + 1, rest - 23, 8, 23, P('coral', dark).ramp, pal.ivory, pal.gold, 8, { lean: 0.3, label: true, deep: dark })

  // A globe in a brass arm on the right, or two books lying down on the left where there is room.
  const gx = dr - 17
  if (gx - 9 > x + 16) {
    tableShadow(s, gx + 1, rest, 8, 1.6)
    s.drawBevelBox3D(gx - 5, rest - 3, 11, 3, 2, -1, 10, pal.gold, { radius: 1 })
    s.drawTubeLine(gx, rest - 3, gx, rest - 7, 1, pal.gold, 10, { glossy: true })
    const gy = rest - 15
    s.drawSphere3D(gx, gy, 14, 7.5, P('blue', dark).ramp.slice(0, 6), { glossy: true })
    // Land: a few green shapes kept inside the ball.
    const land = P('emerald', dark).ramp
    const shape = ['..##...', '.####..', '..###..', '...#...', '...##..', '...##..', '...#...']
    shape.forEach((row, j) => [...row].forEach((c, i) => c === '#' && s.plot3D(gx - 5 + i, gy - 4 + j, 40, land[i < 3 ? 4 : 3]!, 4, 1)))
    for (const [lx, ly] of [[4, -3], [5, -2], [4, -2], [5, -1], [4, 3], [5, 3]] as const) s.plot3D(gx + lx, gy + ly, 40, land[2]!, 3, 1)
    for (let a = -1.9; a < 1.7; a += 0.08) s.plot3D(Math.round(gx + Math.cos(a) * 9.4), Math.round(gy + Math.sin(a) * 9.4), 18, pal.gold[a < -0.6 ? 4 : 2]!, 5, 1)
  }
  if (start - dl > 44) {
    tableShadow(s, start - 21, rest, 17, 1.8)
    drawBook(s, start - 37, rest - 6, 27, 6, P('sky', dark).ramp, pal.ivory, pal.gold, 10, { lying: true, deep: dark, depth: 4 })
    drawBook(s, start - 34, rest - 11, 22, 5, P('rose', dark).ramp, pal.ivory, pal.gold, 11, { lying: true, deep: dark, depth: 4 })
  }
  motes(s, 23, dark ? [220, 190, 255] : [255, 255, 255], f.quietLeft)
  s.applySelOut(pal)
}

/* ---------- Settings ---------- */

/** A workshop wall: a board of pegs with quiet tools hanging on it, in the wall's own colours, behind everything. */
function pegboard(s: PixelStage, pal: PixelPalette, floor: number, dark: boolean) {
  const hole = mixRgb(pal.wallDeep, [0, 0, 0], dark ? 0.3 : 0.12)
  const tool = mixRgb(pal.wallDeep, [0, 0, 0], dark ? 0.2 : 0.08)
  const edge = mixRgb(pal.wallMid, WHITE, dark ? 0.1 : 0.16)
  for (let y = 4; y < floor - 4; y += 5) for (let x = 3; x < s.w; x += 5) s.blendBgPixel(x, y, hole, 0.7)
  const shapes: ((x: number, y: number) => boolean)[] = [
    // A spanner.
    (x, y) => (Math.abs(x) <= 1.5 && y > 5 && y < 27) || (Math.hypot(x, y - 4) < 4.6 && !(Math.abs(x) < 1.6 && y < 4)) || (Math.hypot(x, y - 28) < 4 && Math.hypot(x, y - 28) > 1.4),
    // A hammer.
    (x, y) => (Math.abs(x) <= 1.2 && y >= 5 && y < 31) || (y >= 0 && y < 6 && x >= -6 && x <= 4) || (y >= 1 && y < 4 && x > 4 && x <= 8),
    // A set square.
    (x, y) => x >= -9 && x <= 9 && y >= 2 && y <= 22 && y >= 22 - (x + 9) * 1.1 && !(x > 0 && x < 6 && y > 12 && y < 19 && y > 25 - (x + 9) * 1.1),
    // A screwdriver.
    (x, y) => (Math.abs(x) <= 2.4 && y >= 0 && y < 11) || (Math.abs(x) <= 0.8 && y >= 11 && y < 29),
    // A saw.
    (x, y) => x >= -13 && x <= 13 && y >= 6 && y <= 15 - (x + 13) * 0.2 - (x % 2 === 0 ? 1 : 0) && !(x < -7 && x > -11 && y > 8 && y < 12),
  ]
  let i = 0
  for (let cx = 16; cx < s.w - 10; cx += 31, i++) {
    const shape = shapes[i % shapes.length]!
    const top = 5 + Math.round(hash(i + 400) * 5)
    for (let y = 0; y < 34; y++) {
      for (let x = -15; x <= 15; x++) {
        if (!shape(x, y) || top + y >= floor - 3) continue
        s.setBgPixel(cx + x, top + y, shape(x - 1, y) && shape(x, y - 1) ? tool : edge)
      }
    }
  }
}

/** A: a workbench: the control box with its screen, dials and switch thrown on, wired to a bulb it lights. */
function settingsBoard(s: PixelStage, dark: boolean, f: HeadFrame) {
  const { pal, floor } = base(s, 'blue', dark)
  pegboard(s, pal, floor, dark)
  const roomy = s.w > 150
  const half = Math.min(86, Math.floor(s.w / 2) - 4)
  const cx = Math.round(clamp(s.w * f.focus, half + 3, Math.max(half + 3, s.w - half - 4)))
  const by = s.h - Math.round(s.h * 0.29)
  const dl = cx - half
  const dr = cx + half
  pool(s, cx, by - 20, 84, 38, pal.wallLit, 0.9)
  const rest = table(s, pal, dl, dr, by, dark, cx + 4)
  const W = 70
  const H = 29
  const x0 = cx - (roomy ? 40 : 36)
  const y0 = rest - H
  tableShadow(s, x0 + W / 2 + 4, rest, W / 2 + 6, 2.2)
  s.drawBevelBox3D(x0 + 6, rest - 2, 7, 3, 1, -1, 7, pal.ramp.slice(0, 4), { radius: 1 })
  s.drawBevelBox3D(x0 + W - 13, rest - 2, 7, 3, 1, -1, 7, pal.ramp.slice(0, 4), { radius: 1 })
  s.drawBevelBox3D(x0, y0, W, H - 2, 6, -5, 8, pal.ivory, { radius: 4, rimColor: WHITE })

  // The screen: sunk into the box, dark glass, one clean gold wave.
  const scr = P('indigo', dark).ramp
  for (let y = y0 + 4; y <= y0 + 22; y++) {
    for (let x = x0 + 5; x <= x0 + 33; x++) {
      const rim = y === y0 + 4 || x === x0 + 5 ? pal.ivory[1]! : y === y0 + 22 || x === x0 + 33 ? WHITE : null
      const gridLine = (x - x0 - 5) % 7 === 0 || (y - y0 - 4) % 6 === 0
      s.plot3D(x, y, 12, rim ?? (gridLine ? mixRgb(scr[0]!, scr[2]!, 0.55) : scr[0]!), rim ? 5 : 1, 1)
    }
  }
  let last = 0
  for (let i = 0; i <= 25; i++) {
    const wy = y0 + 13 + Math.round(Math.sin(i * 0.49) * 5.4)
    const from = i ? Math.min(last, wy) : wy
    const to = i ? Math.max(last, wy) : wy
    for (let y = from; y <= to; y++) s.plot3D(x0 + 7 + i, y, 14, pal.gold[4]!, 7, 3)
    s.blendBgPixel(x0 + 7 + i, to + 1, pal.gold[2]!, 0.5)
    last = wy
  }
  // Two dials, each a cap on a dark seat, with its mark.
  const dial = (kx: number, ky: number, r: number, ramp: readonly RGB[], mx: number, my: number) => {
    for (let y = -r - 2; y <= r + 2; y++) for (let x = -r - 2; x <= r + 2; x++) if (Math.hypot(x, y) <= r + 1.4) s.plot3D(kx + x, ky + y, 11, pal.ivory[y > 0 ? 1 : 0]!, 2, 1)
    s.drawSphere3D(kx, ky, 14, r, ramp, { glossy: false })
    for (let t = 1; t < r; t++) s.plot3D(kx + Math.round(mx * t), ky + Math.round(my * t), 40, WHITE, 7, 3)
  }
  dial(x0 + 43, y0 + 9, 5, pal.gold.slice(0, 4), -0.7, -0.7)
  dial(x0 + 58, y0 + 9, 5, P('rose', dark).ramp.slice(0, 5), 0.7, -0.7)
  // The switch, thrown on, and its light.
  const on = P('emerald', dark).ramp
  for (let y = 0; y < 7; y++) {
    for (let x = 0; x < 16; x++) {
      if ((x === 0 || x === 15) && (y < 2 || y > 4)) continue
      if ((x === 1 || x === 14) && (y === 0 || y === 6)) continue
      s.plot3D(x0 + 37 + x, y0 + 17 + y, 12, y === 0 ? on[1]! : on[3]!, 3, 1)
    }
  }
  s.drawSphere3D(x0 + 49, y0 + 20, 16, 2.6, pal.ivory, { glossy: true })
  s.drawGlow(x0 + 60, y0 + 20, 5, on[5]!, 0.6)
  s.drawSphere3D(x0 + 60, y0 + 20, 14, 2, on.slice(2), { glossy: true })

  // The bulb in its holder at the end of the bench, the wire lying across the wood to it.
  const bx = dr - 16
  const bulb = rest - 17
  if (bx - 8 > x0 + W + 4) {
    const wire = P('rose', dark).ramp.slice(0, 5)
    let px = x0 + W + 4
    let py = rest - 5
    for (let i = 1; i <= 12; i++) {
      const t = i / 12
      const nx = x0 + W + 4 + t * (bx - 4 - x0 - W - 4)
      const ny = rest - 5 + t * 4 + Math.sin(t * Math.PI) * 3
      s.drawTubeLine(px, py, nx, ny, 0.9, wire, 9, {})
      px = nx
      py = ny
    }
    tableShadow(s, bx + 1, rest, 9, 1.7)
    const lit: RGB = dark ? [255, 214, 120] : [255, 240, 180]
    s.drawGlow(bx, bulb, dark ? 24 : 17, lit, dark ? 0.95 : 0.8)
    s.drawBevelBox3D(bx - 6, rest - 4, 13, 4, 2, -2, 10, P('teal', dark).ramp.slice(0, 5), { radius: 1, rimColor: WHITE })
    for (let y = 0; y < 5; y++) for (let x = -3; x <= 3; x++) s.plot3D(bx + x, rest - 9 + y, 12, pal.ivory[y % 2 ? 1 : x < 0 ? 4 : 3]!, y % 2 ? 2 : 5, 1)
    // Glass: a round top drawn in to a neck.
    for (let y = -7; y <= 8; y++) {
      const r = y <= 2 ? Math.sqrt(Math.max(0, 49 - y * y)) : 6.6 - (y - 2) * 0.6
      for (let x = -7; x <= 7; x++) {
        if (Math.abs(x) > r) continue
        const d = Math.hypot(x, y)
        const c = d < 3.4 ? WHITE : x < -2 && y < -2 && d > 4.4 && d < 6 ? WHITE : pal.gold[d > 6 ? 2 : d > 4.6 ? 3 : 4]!
        s.plot3D(bx + x, bulb + y, 14, c, 6, 1)
      }
    }
    for (const [x, y] of [[-2, 3], [-2, 2], [-1, 1], [0, 2], [1, 1], [2, 2], [2, 3]] as const) s.plot3D(bx + x, bulb + y, 15, pal.gold[1]!, 5, 3)
  }
  // A screwdriver left lying at the other end.
  if (x0 - dl > 36) {
    const hx = dl + 12
    tableShadow(s, hx + 11, rest, 14, 1.4)
    s.drawTubeLine(hx + 10, rest - 2, hx + 23, rest - 2, 0.8, pal.ivory, 10, { glossy: true })
    s.drawTubeLine(hx, rest - 2, hx + 9, rest - 2, 2.2, P('coral', dark).ramp.slice(0, 5), 11, { glossy: true })
  }
  motes(s, 37, dark ? [150, 190, 255] : [255, 255, 255], f.quietLeft)
  s.applySelOut(pal)
}

/** B: a machine on the workbench: three cogs whose teeth really meet, on a backing plate, turned by a crank. */
function settingsCogs(s: PixelStage, dark: boolean, f: HeadFrame) {
  const { pal, floor } = base(s, 'blue', dark)
  pegboard(s, pal, floor, dark)
  const half = Math.min(80, Math.floor(s.w / 2) - 4)
  const cx = Math.round(clamp(s.w * f.focus, half + 3, Math.max(half + 3, s.w - half - 4)))
  const by = s.h - Math.round(s.h * 0.27)
  pool(s, cx, by - 20, 84, 38, pal.wallLit, 0.9)
  const rest = table(s, pal, cx - half, cx + half, by, dark, cx)
  const plate = P('indigo', dark).ramp.slice(0, 4)

  // The plate stands on the bench on a heavy foot, a rivet in each corner.
  const pw = 92
  const ph = Math.min(37, rest - 6)
  const px = cx - pw / 2 - 3
  const py = rest - ph
  tableShadow(s, cx + 2, rest, pw / 2 + 7, 2.2)
  s.drawBevelBox3D(px, py, pw, ph - 2, 4, -3, 6, plate, { radius: 4, rimColor: P('sky', dark).ramp[5]! })
  s.drawBevelBox3D(px - 3, rest - 4, pw + 6, 4, 4, -3, 7, pal.ivory, { radius: 1, rimColor: WHITE })
  for (const [rx, ry] of [[px + 3, py + 3], [px + pw - 4, py + 3], [px + 3, rest - 8], [px + pw - 4, rest - 8]] as const) {
    s.plot3D(rx, ry, 9, pal.gold[4]!, 7, 3)
    s.plot3D(rx + 1, ry, 9, pal.gold[2]!, 5, 3)
    s.plot3D(rx, ry + 1, 9, pal.gold[2]!, 5, 3)
    s.plot3D(rx + 1, ry + 1, 9, pal.gold[0]!, 2, 3)
  }

  const TAU = Math.PI * 2
  const tooth = (R: number) => clamp(R * 0.27, 2, 4)
  const gear = (x: number, y: number, R: number, teeth: number, phase: number, ramp: readonly RGB[], z: number, hub: readonly RGB[]) => {
    const inside = gearTest(x, y, R, teeth, phase, 0)
    const ring = (R - tooth(R)) * 0.66
    extrude(s, (u, v) => inside(u, v) || Math.hypot(u - x, v - y) < R * 0.3, [x - R, y - R, x + R, y + R], 2, ramp, z, {
      rim: WHITE,
      face: (u, v) => {
        const d = Math.hypot(u - x, v - y)
        // The web between the rim and the hub is sunk: dark along its top left, lit along its lower right.
        if (d < ring && d > R * 0.34) return ramp[Math.max(0, ramp.length - (d > ring - 1.2 && u + v < x + y ? 5 : 4))]!
        return null
      },
    })
    s.drawSphere3D(x, y, z + 6, Math.max(1.6, R * 0.2), hub, { glossy: true })
  }
  // Where one cog has a tooth toward its neighbour, the neighbour has a gap.
  const meet = (teeth: number, angle: number, at: number) => at - (angle / TAU) * teeth
  const R1 = Math.min(15, Math.floor((ph - 6) / 2))
  const R2 = R1 - 4
  const R3 = R1 - 6
  const c1 = [cx - 6, rest - 5 - R1] as const
  const a2 = -0.32
  const d2 = R1 + R2 - 3
  const c2 = [c1[0] + Math.cos(a2) * d2, c1[1] + Math.sin(a2) * d2] as const
  const a3 = Math.PI + 0.42
  const d3 = R1 + R3 - 2.6
  const c3 = [c1[0] + Math.cos(a3) * d3, c1[1] + Math.sin(a3) * d3] as const
  const n1 = 12
  const p1 = meet(n1, a2, 0.2)
  const toward3 = (a3 / TAU) * n1 + p1
  gear(c1[0], c1[1], R1, n1, p1, pal.ivory, 12, pal.gold)
  gear(c2[0], c2[1], R2, 9, meet(9, a2 + Math.PI, 0.7), pal.gold, 12, pal.ivory)
  gear(c3[0], c3[1], R3, 7, meet(7, a3 + Math.PI, 0.9 - (toward3 - Math.floor(toward3))), P('rose', dark).ramp.slice(0, 6), 12, pal.ivory)
  // The crank on the gold cog: an arm and a round red grip.
  const hx = c2[0] + 11
  const hy = c2[1] - 8
  s.drawTubeLine(c2[0], c2[1], hx, hy, 1.4, pal.ivory, 26, { glossy: true })
  s.drawSphere3D(hx, hy, 30, 3, P('coral', dark).ramp.slice(0, 6), { glossy: true, rimColor: WHITE })

  // An oil can at the left end, a nut and a spare cog at the right, where the bench has room.
  if (half > 70) {
    const ox = cx - half + 13
    const oil = P('teal', dark).ramp.slice(0, 5)
    tableShadow(s, ox + 1, rest, 8, 1.6)
    extrude(s, (x, y) => y <= rest && y > rest - 10 && Math.abs(x - ox) <= 2 + (y - (rest - 10)) * 0.42, [ox - 7, rest - 10, ox + 7, rest - 1], 1, oil, 12, { rim: WHITE })
    s.drawTubeLine(ox, rest - 10, ox + 7, rest - 19, 0.8, pal.gold, 12, { glossy: true })
    s.plot3D(ox + 8, rest - 17, 12, pal.gold[4]!, 6, 1)
    const nx = cx + half - 13
    tableShadow(s, nx + 1, rest, 8, 1.5)
    gear(nx, rest - 7, 7, 8, 0.3, P('sky', dark).ramp.slice(0, 6), 12, pal.gold)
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
  const W = 34
  const H = 20
  const x0 = cx - W / 2
  const box = P('rose', dark).ramp.slice(0, dark ? 5 : 6)
  const light: RGB = dark ? [255, 226, 150] : [255, 250, 222]
  // The open top of the box, where everything comes from.
  const ox = cx + 2
  const oy = by - H - 2

  // Light pouring up out of the box in a fan of soft rays.
  for (let y = 0; y < oy + 2; y++) {
    for (let x = 0; x < s.w; x++) {
      const dx = (x - ox) / 2.2
      const dy = (y - oy) / 0.75
      const d = Math.hypot(dx, dy)
      if (d < 2) continue
      const a = Math.atan2(dy, dx)
      if (a > -0.25 || a < -Math.PI + 0.25) continue
      const k = ((a + Math.PI) / Math.PI) * 9
      const off = Math.abs(k - Math.round(k))
      const long = Math.round(k) % 2 === 0
      const width = long ? 0.32 : 0.22
      if (off > width) continue
      const along = 1 - d / (long ? 70 : 46)
      if (along <= 0) continue
      const strength = (1 - off / width) * along * (long ? 0.7 : 0.5)
      if (strength > bayer(x, y) * 0.5) s.blendBgPixel(x, y, light, Math.min(0.65, strength), true)
    }
  }
  s.drawGlow(ox, oy, 24, light, 0.95)
  s.drawCastShadow(cx + 5, by + 2, 27, 4.6, pal, 0.9)

  // The box: deep rose, a gold ribbon down its front, glowing gold inside.
  s.drawBevelBox3D(x0, by - H, W, H, 5, -4, 10, box, { radius: 2, rimColor: WHITE })
  s.drawBevelBox3D(cx - 3, by - H, 7, H, 0, 0, 12, pal.gold, { radius: 0 })
  // Open: a rim of rose round the top, light inside it.
  for (let y = by - H - 3; y < by - H; y++) {
    const rise = by - H - y
    for (let x = x0 + rise + 2; x < x0 + W + rise - 2; x++) s.plot3D(x, y, 9.6, y === by - H - 2 ? WHITE : (x + y) % 2 ? pal.gold[4]! : pal.gold[3]!, 7, 1)
  }

  // The lid, blown up off the box and tipped: one end high, its top, ribbon and bow facing us.
  const L = W + 4
  const T = 7
  const D = 5
  const slope = -0.16
  const lx = x0 - 6
  const ly = by - H - 14
  const lift = (i: number) => Math.round(i * slope)
  const lidIn = (x: number, y: number) => {
    const i = x - lx
    if (i < 0 || i >= L) return false
    const r = y - ly - lift(i)
    return r >= 0 && r < T
  }
  const mid = Math.round(L / 2)
  const ribbon = (i: number) => Math.abs(i - mid) <= 3
  extrude(s, lidIn, [lx, ly + lift(L), lx + L, ly + T], D, box, 22, {
    rim: WHITE,
    glossy: true,
    face: (x, y) => (ribbon(x - lx) ? (x - lx === mid - 3 ? pal.gold[4]! : pal.gold[3]!) : null),
  })
  // The ribbon across the lid's top too.
  for (let d = 1; d <= D; d++) {
    for (let i = mid - 3; i <= mid + 3; i++) {
      s.plot3D(lx + i + d, ly + lift(i) - Math.round(d * 0.75), 22.2 - d * 0.5, d % 2 ? pal.gold[4]! : pal.gold[3]!, 6, 1)
    }
  }
  // The bow sitting on top of the lid.
  const bx = lx + mid + 3
  const byy = ly + lift(mid) - 5
  const bowRamp = pal.gold.slice(0, 4)
  s.drawRing3D(bx - 5, byy, 26, 1.8, 4.6, 0.7, -0.5 + slope, bowRamp)
  s.drawRing3D(bx + 5, byy - 2, 26, 1.8, 4.6, 0.7, 0.5 + slope, bowRamp)
  s.drawSphere3D(bx, byy + 1, 28, 2.6, bowRamp, { glossy: true })

  // A fountain: stars and confetti arcing up and out of the box, each with a fading trail along its arc.
  const arcTrail = (ex: number, ey: number, c: RGB) => {
    const cxp = ox + (ex - ox) * 0.35
    const cyp = Math.min(ey, oy) - 14
    for (let t = 0.4; t < 0.93; t += 0.025) {
      const u = 1 - t
      const px = u * u * ox + 2 * u * t * cxp + t * t * ex
      const py = u * u * oy + 2 * u * t * cyp + t * t * ey
      if ((t - 0.4) * 1.6 > bayer(Math.round(px), Math.round(py))) s.blendBgPixel(px, py, c, 0.55, true)
    }
  }
  const stars: [number, number, 5 | 7 | 9 | 11, SyntaxHue | 'gold'][] = [
    [40, -19, 11, 'gold'],
    [-36, -10, 9, 'rose'],
    [64, -4, 9, 'sky'],
    [-62, -2, 7, 'gold'],
    [84, -18, 7, 'emerald'],
    [-14, -26, 5, 'violet'],
    [-96, -16, 7, 'sky'],
    [118, -4, 5, 'gold'],
    [-128, -4, 5, 'rose'],
    [146, -20, 5, 'gold'],
  ]
  const confetti: [number, number, SyntaxHue][] = [
    [34, -4, 'teal'], [-46, -22, 'violet'], [66, -24, 'rose'], [-78, -14, 'emerald'], [98, 2, 'sky'],
    [-108, 4, 'amber'], [130, -22, 'violet'], [-146, -18, 'teal'], [-18, -14, 'sky'], [72, 4, 'amber'],
  ]
  const fits = (x: number, y: number, r: number) =>
    x - r > 1 && x + r < s.w - 2 && y - r > 1 && !(f.quietLeft && x < s.w * 0.4 && y > s.h * 0.45)
  confetti.forEach(([dx, dy, hue], i) => {
    const x = ox + dx
    const y = oy + dy
    if (!fits(x, y, 2)) return
    const ramp = P(hue, dark).ramp
    arcTrail(x, y, ramp[5]!)
    // A little strip of paper, turned one of four ways.
    const way = i % 4
    const cells = way === 0 ? [[0, 0], [1, 0], [2, 0]] : way === 1 ? [[0, 0], [0, 1], [0, 2]] : way === 2 ? [[0, 0], [1, 1], [2, 2]] : [[2, 0], [1, 1], [0, 2]]
    cells.forEach(([u, v], k) => s.plot3D(x + u!, y + v!, 24, k === 0 ? ramp[6]! : ramp[4]!, k === 0 ? 6 : 4, 1))
  })
  stars.forEach(([dx, dy, size, hue], i) => {
    const x = ox + dx
    const y = oy + dy
    if (!fits(x, y, (size - 1) / 2)) return
    const ramp = hue === 'gold' ? pal.gold : P(hue, dark).ramp.slice(2)
    arcTrail(x, y, ramp[ramp.length - 2]!)
    if (size >= 9) s.drawGlow(x, y, size * 1.4, ramp[ramp.length - 2]!, 0.45)
    spriteStar(s, x, y, size, ramp, 30 + i * 0.1)
  })
  s.drawSparkle(ox - 6, oy - 8, 2, WHITE, pal.gold[3])
  s.drawSparkle(ox + 36, oy - 22, 2, WHITE, pal.gold[3])
  s.drawSparkle(ox - 48, oy - 26, 1, WHITE, pal.gold[3])
  s.applySelOut(pal)
}

/** B: a telescope on a hill, looking up at a big gold star shooting across the sky. */
function newsStar(s: PixelStage, dark: boolean, f: HeadFrame) {
  const { pal } = base(s, 'amber', dark)
  const cx = Math.round(clamp(s.w * f.focus, f.clear + 50, s.w - 62))
  const sky = pal.wallDeep
  // Hills, the far one paler, over the whole width.
  const far = (x: number) => s.h - 11 - Math.sin(x * 0.034 + 1) * 4 - Math.sin(x * 0.08) * 1.5
  const near = (x: number) => s.h - 7 - 5 * Math.exp(-(((x - cx + 22) / 40) ** 2)) - Math.sin(x * 0.05) * 1.5
  const farC = mixRgb(sky, pal.wallLit, dark ? 0.35 : 0.45)
  const nearC = mixRgb(sky, [60, 20, 10], dark ? 0.45 : 0.35)
  const hill = (top: (x: number) => number, c: RGB, lit: RGB) => {
    for (let x = 0; x < s.w; x++) {
      const t = Math.round(top(x))
      for (let y = t; y < s.h; y++) s.setBgPixel(x, y, y === t ? lit : (y - t) / 14 > bayer(x, y) ? mixRgb(c, [0, 0, 0], 0.12) : c)
    }
  }
  const starX = cx + 34
  const starY = Math.round(s.h * 0.33)
  s.drawGlow(starX, starY, 40, dark ? [255, 220, 130] : [255, 250, 225], 0.85)

  // Its tail: three ribbons streaming back and up to the right, thinning out and breaking up.
  const tail = Math.min(96, s.w - starX - 4)
  const hot: RGB[] = [pal.gold[4]!, WHITE, P('coral', dark).ramp[4]!]
  for (let i = 6; i < tail; i++) {
    const u = i / tail
    for (let k = -1; k <= 1; k++) {
      const mid = starY - i * 0.16 + k * (4.6 - u * 2.4)
      const wide = (k === 0 ? 2.4 : 1.6) * (1 - u)
      for (let v = -Math.ceil(wide); v <= Math.ceil(wide); v++) {
        if (Math.abs(v) > wide || 1 - u * (k === 0 ? 0.9 : 1.15) < bayer(starX + i, Math.round(mid) + v)) continue
        s.blendBgPixel(starX + i, Math.round(mid) + v, hot[k + 1]!, 0.85)
      }
    }
  }
  const R = Math.min(15, starY - 4)
  extrude(s, starTest(starX, starY, R, R * 0.5, -0.16), [starX - R, starY - R, starX + R, starY + R], 3, pal.gold, 16, { rim: WHITE, glossy: true })

  hill(far, farC, mixRgb(farC, WHITE, 0.16))
  hill(near, nearC, mixRgb(nearC, pal.gold[3]!, 0.35))

  // The telescope: a brass-bound tube on three oak legs, aimed at the star.
  const o = dark ? OAK_NIGHT : OAK_DAY
  const jx = cx - 22
  const ground = Math.round(near(jx)) + 2
  const jy = ground - 20
  s.drawCastShadow(jx + 2, ground + 1, 16, 2, pal, 0.8)
  const legs: RGB[] = [o[1]!, o[3]!, o[4]!, o[5]!, o[6]!, o[7]!]
  s.drawTubeLine(jx, jy + 2, jx + 2, ground - 1, 0.9, legs.slice(0, 3), 6, {})
  s.drawTubeLine(jx, jy + 2, jx - 10, ground + 1, 1.1, legs, 8, {})
  s.drawTubeLine(jx, jy + 2, jx + 11, ground + 1, 1.1, legs, 8, {})
  s.drawTubeLine(jx - 5, jy + 12, jx + 6, jy + 12, 0.6, pal.gold, 7, {})
  const ang = Math.atan2(starY - jy, starX - jx)
  const ux = Math.cos(ang)
  const uy = Math.sin(ang)
  const at = (d: number): [number, number] => [jx + ux * d, jy + uy * d]
  const tube = (a: number, b: number, r: number, ramp: readonly RGB[], z: number) => s.drawTubeLine(...at(a), ...at(b), r, ramp, z, { glossy: true })
  const body = P('violet', dark).ramp.slice(0, 5)
  tube(-18, -13, 1.6, pal.ivory, 12)
  tube(-13, -4, 2.6, body, 13)
  tube(-4, 16, 3.8, body, 14)
  tube(-5, -3.6, 4.2, pal.gold, 17)
  tube(6, 7, 4.2, pal.gold, 17)
  tube(16, 18.5, 5, pal.gold, 17)
  s.drawSphere3D(jx, jy + 3, 22, 2.4, pal.gold, { glossy: true })

  // Quiet company for the big one: small stars of three sizes, clear of it and of the telescope.
  const count = Math.round(s.w / 26)
  for (let i = 0; i < count; i++) {
    const x = 5 + ((i + hash(200 + i) * 0.8) / count) * (s.w - 10)
    const y = 6 + hash(220 + i * 3) * (s.h * 0.5)
    if (x > jx - 26 && x < starX + tail * 0.75) continue
    if (f.quietLeft && x < s.w * 0.4 && y > s.h * 0.45) continue
    const size = ([5, 7, 5, 9] as const)[i % 4]!
    const ramp = i % 3 === 1 ? P('rose', dark).ramp.slice(2) : pal.gold
    s.drawGlow(x, y, size * 1.3, ramp[2]!, 0.35)
    spriteStar(s, x, y, size, ramp, 12)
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
  s.drawCastShadow(14, 24, 12, 2.2, pal, 0.8)
  drawBook(s, 3, 5, 7, 18, P('rose', dark).ramp, pal.ivory, pal.gold, 8, { depth: 3, deep: dark })
  drawBook(s, 10, 3, 7, 20, P('amber', dark).ramp, pal.ivory, pal.gold, 9, { depth: 3, deep: dark })
  drawBook(s, 18, 7, 6, 16, P('teal', dark).ramp, pal.ivory, pal.gold, 8, { depth: 3, lean: 0.3, deep: dark })
  s.drawSparkle(24, 3, 1, WHITE, pal.gold[3])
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
