import { buildPixelPalette, mixRgb, type PixelPalette, type RGB, type SyntaxHue } from '../../pixelCards/palette'
import { bayer, clamp, PixelStage, type V3 } from '../../pixelCards/stage'

/*
 * TRIAL (trial/page-heads): the pixel worlds behind a page's name and the pixel icon on its tile, drawn with the course
 * pictures' own stage: the studio wall and floor, one key light from the upper left, chunky extruded bodies with a lit
 * top and a shaded side, glossy spheres, a dithered glow, a cast shadow and the selective outline. Two versions of each
 * so they can be compared. Never kept as is.
 */

export type HeadScene = 'library' | 'settings' | 'news'
export type HeadVersion = 'a' | 'b' | 'c'

export const HEAD_HUE: Record<HeadScene, SyntaxHue> = { library: 'violet', settings: 'blue', news: 'teal' }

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
 * The wooden surface everything stands on: it fills the whole width and goes back into the picture, its boards drawing
 * together toward one point above the main thing, with a thick lit front edge along the bottom. Returns a way to ask for
 * the line at a share of its depth, 0 at the back and 1 at the front.
 */
function surface(s: PixelStage, vx: number, dark: boolean): (depth: number) => number {
  const o = dark ? OAK_NIGHT : OAK_DAY
  const back = Math.round(s.h * 0.62)
  const front = s.h - 5
  const put = (x: number, y: number, i: number) => s.plot3D(x, y, 1, o[clamp(i, 0, 7)]!, clamp(i, 0, 7), 1)
  const board = 30
  for (let y = back; y < front; y++) {
    const u = (y - back) / (front - back)
    const scale = 0.55 + 0.45 * u
    for (let x = 0; x < s.w; x++) {
      const X = (x - vx) / scale + 4000 + board / 2
      const n = Math.floor(X / board)
      const next = Math.floor(((x + 1 - vx) / scale + 4000 + board / 2) / board)
      let i = hash(n * 3) > 0.5 ? 6 : 5
      // Grain: thin streaks running with the board, each only part of its length.
      const g = Math.floor(X / 3.4)
      const from = hash(g * 7) * 0.8
      if (hash(g * 5) < 0.34 - Math.min(0.26, Math.abs(x - vx) / 500) && u > from && u < from + 0.4) i -= 1
      // One board end in some boards.
      const end = hash(n * 11)
      if (end > 0.45 && Math.abs(u - end) < 0.5 / (front - back)) i = 3
      if (next !== n) i = 3
      put(x, y, i)
    }
  }
  // The wall's shade along the back, then the front edge: a bright lip, the face, and the dark where it turns under.
  for (let x = 0; x < s.w; x++) {
    put(x, back, 2)
    if (bayer(x, back + 1) < 0.6) s.blendBgPixel(x, back + 1, o[1]!, 0.45)
    if (bayer(x, back + 2) < 0.3) s.blendBgPixel(x, back + 2, o[1]!, 0.4)
    put(x, front, 7)
    put(x, front + 1, 5)
    put(x, front + 2, 4)
    put(x, front + 3, 3)
    put(x, front + 4, 1)
  }
  return (depth) => Math.round(back + depth * (front - back))
}

/** A soft shadow on the wood under something resting on it. */
function woodShadow(s: PixelStage, cx: number, cy: number, rx: number, ry: number) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry)
      if (d < 1 && (1 - d * d) * 0.9 > bayer(x, y) * 0.9) s.blendBgPixel(x, y, [40, 20, 10], 0.28)
    }
  }
}

/** A desk lamp: a round foot, two arms with a brass joint, and a shade. Lit, it bends over aim; off, it stands tall. */
function deskLamp(s: PixelStage, fx: number, foot: number, high: number, on: boolean, dark: boolean, aim: [number, number]) {
  const gold = P('violet', dark).gold
  const iv = P('violet', dark).ivory
  const shade = P('teal', dark).ramp.slice(0, 6)
  const warm: RGB = [255, 214, 140]
  const ex = fx + 7
  const ey = foot - Math.round(high * 0.52)
  const jx = on ? fx - 13 : fx - 3
  const jy = foot - high
  const ax = on ? aim[0] : jx - 8
  const ay = on ? aim[1] : jy + 11
  const len = Math.hypot(ax - jx, ay - jy)
  const dx = (ax - jx) / len
  const dy = (ay - jy) / len
  const Ls = 11
  const mx = jx + dx * Ls
  const my = jy + dy * Ls
  woodShadow(s, fx + 2, foot, 11, 2.4)
  for (let y = -3; y <= 3; y++) {
    for (let x = -9; x <= 9; x++) {
      const d = Math.hypot(x / 9, y / 3)
      if (d > 1) continue
      s.plot3D(fx + x, foot - 2 + y, 30, shade[y < 0 && x < 3 ? 5 : d > 0.8 && y > 0 ? 1 : 3]!, 4, 1)
    }
  }
  s.drawTubeLine(fx, foot - 3, ex, ey, 1.4, iv, 34, { glossy: true })
  s.drawTubeLine(ex, ey, jx + 2, jy, 1.4, iv, 34, { glossy: true })
  s.drawSphere3D(ex, ey, 36, 2.3, gold, { glossy: true })
  if (on) {
    const reach = 46
    for (let y = Math.max(0, Math.floor(my - 14)); y < s.h - 5; y++) {
      for (let x = Math.max(0, Math.floor(mx - 52)); x < Math.min(s.w, mx + 52); x++) {
        const u = (x - mx) * dx + (y - my) * dy
        if (u <= 0 || u > reach) continue
        const v = Math.abs((x - mx) * dy - (y - my) * dx)
        const half = 6 + u * 0.62
        if (v > half) continue
        const k = (1 - (v / half) ** 2) * (1 - u / reach)
        if (s.mask[y * s.w + x]! > 0) s.blendBgPixel(x, y, warm, k * 0.34, true)
        else s.blendBgPixel(x, y, warm, (Math.floor(k * 4 + bayer(x, y)) / 4) * 0.42, true)
      }
    }
  }
  const inShade = (x: number, y: number) => {
    const u = (x - jx) * dx + (y - jy) * dy
    if (u < -1.5 || u > Ls) return false
    return Math.abs((x - jx) * dy - (y - jy) * dx) <= 2.6 + (5.2 * Math.max(0, u)) / Ls
  }
  extrude(s, inShade, [jx - 16, jy - 16, jx + 16, jy + 16], 1, shade, 44, {
    glossy: true,
    face: (x, y) => ((x - jx) * dx + (y - jy) * dy > Ls - 1.4 ? (on ? gold[4]! : iv[2]!) : null),
  })
  if (on) s.drawGlow(mx, my, 9, warm, 0.8)
}

/** A plant in a clay pot: pointed leaves fanning out, each with a paler vein. */
function plant(s: PixelStage, px: number, foot: number, dark: boolean, z: number) {
  const leaf = P('emerald', dark).ramp.slice(0, 5)
  const pot = P('coral', dark).ramp.slice(0, 5)
  woodShadow(s, px + 2, foot, 10, 2)
  // The pot narrows to its foot, with a rim.
  const inPot = (x: number, y: number) => y <= foot && y > foot - 11 && Math.abs(x - px) <= 4.5 + (foot - y) * 0.22
  extrude(s, inPot, [px - 9, foot - 11, px + 9, foot], 1, pot, z, {})
  s.drawBevelBox3D(px - 8, foot - 13, 17, 4, 1, -1, z + 1, pot, { radius: 1 })
  const leaves: [number, number, number][] = [[-1.2, 14, 2.3], [1.15, 14, 2.3], [-0.62, 18, 2.6], [0.58, 17, 2.6], [-0.02, 20, 2.7]]
  leaves.forEach(([ang, long, wide], order) => {
    const ux = Math.sin(ang)
    const uy = -Math.cos(ang)
    const by = foot - 12
    const along = (x: number, y: number) => [(x - px) * ux + (y - by) * uy, -(x - px) * uy + (y - by) * ux] as const
    const inside = (x: number, y: number) => {
      const [u, v] = along(x, y)
      return u >= 0 && u <= long && Math.abs(v) <= wide * Math.sin(Math.PI * Math.min(1, (u / long) * 0.9 + 0.12)) + 0.2
    }
    extrude(s, inside, [px - 20, by - 22, px + 20, by], 0, leaf, z + 2 + order, {
      face: (x, y) => {
        const [u, v] = along(x, y)
        return Math.abs(v) < 0.5 && u > 1 && u < long - 3 ? leaf[4]! : v > 0.5 ? leaf[2]! : null
      },
    })
  })
}

/** A mug with tea in it and its steam. */
function mug(s: PixelStage, x0: number, foot: number, ramp: readonly RGB[], z: number) {
  const W = 12
  const H = 12
  const cx = x0 + W / 2 - 0.5
  woodShadow(s, cx + 3, foot, 10, 2.2)
  s.drawRing3D(x0 + W + 1, foot - 6, z - 1, 2, 4, 1, 0, ramp)
  for (let x = 0; x < W; x++) {
    const nx = (x - (W - 1) / 2) / (W / 2)
    const drop = Math.round(Math.sqrt(1 - nx * nx) * 1.8)
    const i = x < 2 ? 3 : x < 5 ? ramp.length - 1 : x < 9 ? ramp.length - 2 : 1
    for (let y = foot - H; y <= foot - 2 + drop; y++) s.plot3D(x0 + x, y, z, ramp[i]!, 4, 1)
  }
  for (let y = -2; y <= 2; y++) {
    for (let x = -6; x <= 6; x++) {
      const d = Math.hypot(x / 6.2, y / 2.3)
      if (d > 1) continue
      s.plot3D(cx + x, foot - H + y, z + 1, d > 0.72 ? ramp[ramp.length - 1]! : y < 0 ? [96, 52, 34] : [140, 82, 50], 5, 1)
    }
  }
  for (let k = 0; k < 2; k++) {
    for (let j = 0; j < 12; j++) s.blendBgPixel(cx - 2 + k * 4 + Math.round(Math.sin(j * 0.6 + k * 1.6) * 1.4), foot - H - 4 - j, WHITE, 0.42 * (1 - j / 12))
  }
}

/** A: a reading desk, close up: two fat books under a lamp, a plant behind them, a mug in front. */
function libraryOpenBook(s: PixelStage, dark: boolean, f: HeadFrame) {
  const { pal } = base(s, 'violet', dark)
  bookcase(s, pal, Math.round(s.h * 0.62), dark)
  const cx = Math.round(clamp(s.w * f.focus, f.clear + 34, s.w - 56))
  pool(s, cx, s.h * 0.4, 92, 40, pal.wallLit, 0.8)
  const at = surface(s, cx, dark)
  const foot = at(0.5)
  if (cx - 68 > f.clear) plant(s, cx - 54, at(0.3), dark, 8)
  const stack: [number, number, number, SyntaxHue][] = [[-32, 58, 11, 'blue'], [-28, 50, 10, 'rose']]
  let y = foot
  woodShadow(s, cx + 1, foot, 38, 3)
  stack.forEach(([dx, w, h, hue], i) => {
    y -= h
    const ramp = P(hue, dark).ramp
    drawBook(s, cx + dx, y, w, h, ramp, pal.ivory, pal.gold, 14 + i, { lying: true, depth: 6, deep: true })
    for (let t = 0; t < 18; t++) if (t % 5 !== 4) s.plot3D(cx + dx + Math.round(w / 2) - 9 + t, y + Math.floor(h / 2), 15 + i, pal.gold[3]!, 5, 3)
  })
  deskLamp(s, cx + 43, at(0.42), Math.min(39, at(0.42) - 5), dark, dark, [cx + 4, y + 2])
  if (cx - 46 > f.clear) mug(s, cx - 46, at(0.82), pal.ivory, 60)
  s.applySelOut(pal)
}

/** B: a long row of books on the same wood, one of them gold, a globe at its end. */
function libraryShelf(s: PixelStage, dark: boolean, f: HeadFrame) {
  const { pal } = base(s, 'violet', dark)
  bookcase(s, pal, Math.round(s.h * 0.62), dark)
  const wide = s.w - f.clear > 190
  const books: { w: number; h: number; hue: SyntaxHue; label?: boolean }[] = [
    ...(wide ? ([{ w: 9, h: 30, hue: 'emerald' }, { w: 11, h: 36, hue: 'plum', label: true }] as const) : []),
    { w: 8, h: 29, hue: 'rose' },
    { w: 12, h: 38, hue: 'blue', label: true },
    { w: 8, h: 32, hue: 'teal' },
    { w: 13, h: 42, hue: 'amber', label: true },
    { w: 10, h: 34, hue: 'sky' },
    { w: 8, h: 29, hue: 'coral' },
    ...(wide ? ([{ w: 11, h: 37, hue: 'indigo', label: true }, { w: 9, h: 31, hue: 'teal' }] as const) : []),
  ]
  const total = books.reduce((n, b) => n + b.w, 0)
  const whole = total + 44
  const cx = Math.round(clamp(s.w * f.focus, f.clear + whole / 2 + 2, Math.max(f.clear + whole / 2 + 2, s.w - whole / 2 - 2)))
  pool(s, cx, s.h * 0.4, 96, 42, pal.wallLit, 0.85)
  const at = surface(s, cx, dark)
  const foot = at(0.5)
  let x = Math.round(cx - whole / 2)
  woodShadow(s, x + total / 2 + 6, foot, total / 2 + 12, 3)
  for (const b of books) {
    const gold = b.hue === 'amber'
    const h = Math.min(b.h, foot - 7)
    if (gold) s.drawGlow(x + b.w / 2, foot - h + 4, 22, dark ? [255, 200, 90] : [255, 236, 170], 0.6)
    const ramp = gold ? [pal.gold[0]!, ...pal.gold, pal.gold[4]!] : P(b.hue, dark).ramp
    drawBook(s, x, foot - h, b.w, h, ramp, pal.ivory, gold ? pal.ivory : pal.gold, gold ? 22 : 12, { label: b.label, deep: !gold })
    x += b.w
  }
  drawBook(s, x + 1, foot - 28, 8, 28, P('rose', dark).ramp, pal.ivory, pal.gold, 11, { lean: 0.28, label: true, deep: true })

  // The globe: a ball in a brass arm on a round foot.
  const gx = x + 32
  const gf = at(0.6)
  const gy = gf - 18
  woodShadow(s, gx + 2, gf, 10, 2.2)
  for (let yy = -2; yy <= 2; yy++) for (let xx = -7; xx <= 7; xx++) if (Math.hypot(xx / 7, yy / 2.4) <= 1) s.plot3D(gx + xx, gf - 2 + yy, 24, pal.gold[yy < 0 ? 3 : 1]!, 4, 1)
  s.drawTubeLine(gx, gf - 3, gx, gf - 7, 1.2, pal.gold, 25, {})
  const sea = P('blue', dark).ramp
  const land = P('emerald', dark).ramp
  const map = ['......##.......', '....######..#..', '...#######.###.', '..########.###.', '...######...###', '....###.....##.', '.....##........', '......##....#..', '.....####...##.', '.....####..###.', '......###..##..', '......##...#...', '......#........']
  for (let yy = -9; yy <= 9; yy++) {
    for (let xx = -9; xx <= 9; xx++) {
      const d = Math.hypot(xx, yy)
      if (d > 9.2) continue
      const light = clamp(0.62 - (xx + yy) / 26 - (d > 7.6 ? 0.18 : 0), 0, 1)
      const green = map[yy + 6]?.[xx + 7] === '#'
      const ramp = green ? land : sea
      s.plot3D(gx + xx, gy + yy, 30, ramp[clamp(Math.floor(light * 5 + bayer(xx + 20, yy + 20) * 0.7), 1, 5)]!, 4, 1)
    }
  }
  for (const [xx, yy] of [[-4, -5], [-3, -6], [-5, -4], [-4, -6]] as const) s.plot3D(gx + xx, gy + yy, 31, WHITE, 7, 1)
  for (let t = -1.35; t < 1.6; t += 0.05) {
    for (const r of [10.6, 11.4]) s.plot3D(Math.round(gx + Math.cos(t) * r), Math.round(gy + Math.sin(t) * r), 28, pal.gold[t < 0 ? 4 : r > 11 ? 1 : 2]!, 5, 1)
  }
  s.applySelOut(pal)
}

/* ---------- Settings ---------- */

/** A workshop wall: a board of pegs with quiet tools hanging on it, in the wall's own colours, behind everything. */
function pegboard(s: PixelStage, pal: PixelPalette, floor: number, dark: boolean, cx: number, keep: number) {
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
  // Hung in one even row, the same distance out on each side of what stands in the middle.
  for (let n = 0; n < 24; n++) {
    const side = n % 2 ? 1 : -1
    const tx = Math.round(cx + side * (keep + 18 + Math.floor(n / 2) * 34))
    if (tx < 16 || tx > s.w - 16) continue
    const shape = shapes[(Math.floor(n / 2) * 2 + (n % 2)) % shapes.length]!
    const top = 5
    for (let y = 0; y < 34; y++) {
      for (let x = -15; x <= 15; x++) {
        if (!shape(x, y) || top + y >= floor - 3) continue
        s.setBgPixel(tx + x, top + y, shape(x - 1, y) && shape(x, y - 1) ? tool : edge)
      }
    }
  }
}

/** A: a workbench: the control box with its screen, dials and switch thrown on, wired to a bulb it lights. */
function settingsBoard(s: PixelStage, dark: boolean, f: HeadFrame) {
  const { pal } = base(s, 'blue', dark)
  const back = Math.round(s.h * 0.62)
  // The box and its bulb are one group, so the group is what sits in the middle.
  const cx = Math.round(clamp(s.w * f.focus, f.clear + 62, s.w - 62))
  pegboard(s, pal, back, dark, cx, 60)
  pool(s, cx, s.h * 0.4, 92, 40, pal.wallLit, 0.9)
  const at = surface(s, cx, dark)
  const rest = at(0.52)
  const W = 72
  const H = Math.min(37, rest - 8)
  const x0 = cx - 58
  const y0 = rest - H
  woodShadow(s, x0 + W / 2 + 5, rest, W / 2 + 8, 3)
  s.drawBevelBox3D(x0 + 7, rest - 3, 8, 4, 1, -1, 11, pal.ramp.slice(0, 3), { radius: 1 })
  s.drawBevelBox3D(x0 + W - 15, rest - 3, 8, 4, 1, -1, 11, pal.ramp.slice(0, 3), { radius: 1 })
  s.drawBevelBox3D(x0, y0, W, H - 2, 6, -5, 12, pal.ivory, { radius: 4 })

  // The screen: sunk into the box, dark glass, one clean gold wave.
  const scr = P('indigo', dark).ramp
  const sh = H - 13
  for (let y = 0; y <= sh; y++) {
    for (let x = 0; x <= 32; x++) {
      const rim = y === 0 || x === 0 ? pal.ivory[0]! : y === sh || x === 32 ? WHITE : null
      const line = x % 8 === 0 || (y - Math.floor(sh / 2)) % 6 === 0
      s.plot3D(x0 + 5 + x, y0 + 5 + y, 16, rim ?? (line ? mixRgb(scr[0]!, scr[2]!, 0.5) : scr[0]!), rim ? 5 : 1, 1)
    }
  }
  let last = 0
  for (let i = 0; i <= 27; i++) {
    const wy = y0 + 5 + Math.round(sh / 2 + Math.sin((i / 27) * Math.PI * 4) * (sh / 2 - 4))
    const from = i ? Math.min(last, wy) : wy
    const to = i ? Math.max(last, wy) : wy
    for (let y = from; y <= to; y++) s.plot3D(x0 + 8 + i, y, 18, pal.gold[4]!, 7, 3)
    last = wy
  }
  // Two dials: a flat cap with a lit top edge on a dark seat, and its white mark.
  const dial = (kx: number, ky: number, ramp: readonly RGB[], mx: number, my: number) => {
    for (let y = -7; y <= 7; y++) {
      for (let x = -7; x <= 7; x++) {
        const d = Math.hypot(x, y)
        if (d > 7.2) continue
        if (d > 5.6) s.plot3D(kx + x, ky + y, 16, pal.ivory[y > 1 ? 2 : 0]!, 2, 1)
        else s.plot3D(kx + x, ky + y, 18, ramp[d > 4.4 ? (x + y < 0 ? 4 : 1) : 3]!, 4, 1)
      }
    }
    for (let t = 1; t <= 4; t++) s.plot3D(kx + Math.round(mx * t), ky + Math.round(my * t), 20, WHITE, 7, 3)
  }
  dial(x0 + 46, y0 + 11, pal.gold, -0.7, -0.7)
  dial(x0 + 62, y0 + 11, P('rose', dark).ramp.slice(0, 5), 0.7, -0.7)
  // The switch, thrown on, and its lamp.
  const on = P('emerald', dark).ramp
  const wy = y0 + H - 14
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 17; x++) {
      const ex = Math.max(0, 3.5 - x, x - 12.5)
      if (Math.hypot(ex, y - 3.5) > 4.1) continue
      s.plot3D(x0 + 40 + x, wy + y, 16, on[y === 0 ? 1 : 3]!, 3, 1)
      if (Math.hypot(x - 12.5, y - 3.5) < 3.1) s.plot3D(x0 + 40 + x, wy + y, 17, y > 5 ? pal.ivory[2]! : WHITE, 6, 1)
    }
  }
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.hypot(x, y) < 2.4) s.plot3D(x0 + 64 + x, wy + 3 + y, 16, on[x + y < 0 ? 6 : 4]!, 6, 1)

  // The bulb it lights, standing in its holder, the wire lying across the wood to it.
  const bx = cx + 45
  const bf = at(0.6)
  const bulb = bf - 23
  const wire = P('coral', dark).ramp.slice(0, 5)
  let px = x0 + W + 4
  let py = rest - 4
  for (let i = 1; i <= 14; i++) {
    const t = i / 14
    const nx = x0 + W + 4 + t * (bx - 5 - x0 - W - 4)
    const ny = rest - 4 + t * (bf - rest + 2) + Math.sin(t * Math.PI) * 6
    s.drawTubeLine(px, py, nx, ny, 0.8, wire, 20, {})
    px = nx
    py = ny
  }
  const lit: RGB = dark ? [255, 214, 120] : [255, 240, 180]
  woodShadow(s, bx + 2, bf, 11, 2.2)
  s.drawGlow(bx, bulb, dark ? 30 : 19, lit, dark ? 0.9 : 0.75)
  s.drawBevelBox3D(bx - 7, bf - 5, 15, 5, 2, -2, 22, P('teal', dark).ramp.slice(0, 5), { radius: 1 })
  for (let y = 0; y < 6; y++) for (let x = -3; x <= 3; x++) s.plot3D(bx + x, bf - 12 + y, 25, pal.ivory[y % 2 ? 1 : x < 0 ? 4 : 3]!, y % 2 ? 2 : 5, 1)
  for (let y = -9; y <= 11; y++) {
    const r = y <= 3 ? Math.sqrt(Math.max(0, 81 - y * y)) : 8.5 - (y - 3) * 0.68
    for (let x = -9; x <= 9; x++) {
      if (Math.abs(x) > r) continue
      const d = Math.hypot(x, y)
      const c = d < 4.6 ? WHITE : x < -3 && y < -2 && d > 5.6 && d < 7.2 ? WHITE : pal.gold[d > 7.8 ? 2 : d > 6 ? 3 : 4]!
      s.plot3D(bx + x, bulb + y, 26, c, 6, 1)
    }
  }
  for (const [x, y] of [[-3, 6], [-3, 5], [-3, 4], [-2, 3], [-1, 2], [0, 3], [1, 2], [2, 3], [3, 4], [3, 5], [3, 6]] as const) s.plot3D(bx + x, bulb + y - 1, 27, pal.gold[1]!, 5, 3)
  s.applySelOut(pal)
}

/** B: three big cogs turning together on the workshop wall, their feet behind the bench, an oil can before them. */
function settingsCogs(s: PixelStage, dark: boolean, f: HeadFrame) {
  const { pal } = base(s, 'blue', dark)
  const back = Math.round(s.h * 0.62)
  const cx = Math.round(clamp(s.w * f.focus, f.clear + 62, s.w - 62))
  pegboard(s, pal, back, dark, cx, 64)
  pool(s, cx, s.h * 0.36, 96, 42, pal.wallLit, 0.95)
  const TAU = Math.PI * 2
  const T = 5
  const cog = (x: number, y: number, R: number, teeth: number, phase: number, ramp: readonly RGB[], z: number) => {
    const L = ramp.length
    const inside = (u: number, v: number) => {
      const d = Math.hypot(u - x, v - y)
      if (d <= R - T) return true
      if (d > R) return false
      const q = (Math.atan2(v - y, u - x) / TAU) * teeth + phase
      const off = Math.abs(q - Math.round(q))
      return off < 0.29 - (0.1 * (d - R + T)) / T
    }
    for (let v = Math.floor(y - R); v <= y + R + 3; v++) {
      for (let u = Math.floor(x - R); u <= x + R + 3; u++) {
        if (!inside(u, v)) {
          // Its thickness, seen below and to the right.
          if (inside(u - 1, v - 1) || inside(u - 2, v - 2)) s.plot3D(u, v, z - 2, ramp[1]!, 1, 1)
          continue
        }
        const d = Math.hypot(u - x, v - y)
        const up = u - x + (v - y) < 0
        let i = L - 2
        if (!inside(u - 1, v) || !inside(u, v - 1)) i = L - 1
        else if (!inside(u + 1, v) || !inside(u, v + 1)) i = L - 3
        // The sunk web between the rim and the hub, five round holes in the bigger ones.
        const rim = R - T - 3
        const hub = R * 0.3
        if (R > 13 && d < rim && d > hub) {
          i = d > rim - 1.1 ? (up ? 1 : L - 1) : L - 3
          if (R > 18) {
            for (let k = 0; k < 5; k++) {
              const a = (k / 5) * TAU + phase
              const hr = (rim + hub) / 2
              const e = Math.hypot(u - x - Math.cos(a) * hr, v - y - Math.sin(a) * hr)
              if (e < (rim - hub) * 0.32) i = 0
            }
          }
        } else if (d <= hub) i = d > hub - 1.1 ? (up ? L - 1 : 1) : L - 2
        s.plot3D(u, v, z, ramp[clamp(i, 0, L - 1)]!, clamp(i, 0, 7), 1)
      }
    }
    for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) if (Math.hypot(u, v) < 2.5) s.plot3D(Math.round(x) + u, Math.round(y) + v, z + 1, ramp[u + v < 0 ? 1 : 2]!, 2, 1)
  }
  // Set so that where one has a tooth toward its neighbour, the neighbour has a gap.
  const join = (from: readonly [number, number], R: number, r: number, a: number) => [from[0] + Math.cos(a) * (R + r - T + 0.5), from[1] + Math.sin(a) * (R + r - T + 0.5)] as const
  const k = s.h / 70
  const [R1, R2, R3] = [24 * k, 16 * k, 14 * k]
  const c1 = [cx - 4, Math.round(s.h * 0.49)] as const
  const n1 = 14
  const a2 = -0.24
  const c2 = join(c1, R1, R2, a2)
  const p1 = -(a2 / TAU) * n1
  const a3 = Math.PI + 0.16
  const c3 = join(c1, R1, R3, a3)
  const meet = (a: number, n: number) => {
    const here = (a / TAU) * n1 + p1
    return -((a + Math.PI) / TAU) * n + 0.5 - (here - Math.round(here))
  }
  cog(c3[0], c3[1], R3, 8, meet(a3, 8), P('rose', dark).ramp.slice(0, 6), 6)
  cog(c2[0], c2[1], R2, 10, meet(a2, 10), pal.gold, 6)
  cog(c1[0], c1[1], R1, n1, p1, pal.ivory, 6)
  // The bench stands in front of them.
  const keep = s.depth
  for (let y = back; y < s.h; y++) for (let x = 0; x < s.w; x++) keep[y * s.w + x] = -999
  const at = surface(s, cx, dark)
  const ox = cx + 60
  const foot = at(0.62)
  const oil = P('teal', dark).ramp.slice(0, 6)
  woodShadow(s, ox + 3, foot, 13, 2.6)
  for (let y = 0; y < 15; y++) {
    const half = y < 10 ? 8 : 8 - (y - 9) * 1.3
    for (let x = -8; x <= 8; x++) {
      if (Math.abs(x) > half) continue
      const drop = y === 0 ? Math.round(Math.sqrt(Math.max(0, 1 - (x / 8.5) ** 2)) * 1.6) : 0
      for (let d = 0; d <= drop; d++) s.plot3D(ox + x, foot - 1 - y + d, 40, y === 9 ? pal.gold[x < 0 ? 4 : 2]! : oil[x < -5 ? 4 : x < -2 ? 5 : x < 4 ? 3 : 1]!, 4, 1)
    }
  }
  s.drawTubeLine(ox, foot - 15, ox + 13, foot - 25, 1, pal.gold, 40, { glossy: true })
  // A spanner lying on the bench on the other side.
  const sx = cx - 46
  const sf = at(0.7)
  woodShadow(s, sx + 14, sf + 1, 19, 1.8)
  for (let y = -4; y <= 4; y++) {
    for (let x = -4; x <= 34; x++) {
      const bar = x > 2 && x < 28 && Math.abs(y) <= 1
      const open = Math.hypot(x - 29, y * 1.5) < 5.4 && !(x > 29 && Math.abs(y) < 1.4)
      const eye = Math.hypot(x, y * 1.5) < 4.6 && Math.hypot(x, y * 1.5) > 2
      if (bar || open || eye) s.plot3D(sx + x, sf + y - 1, 40, pal.ivory[y < 0 ? 4 : y === 0 ? 3 : 1]!, 5, 1)
    }
  }
  s.applySelOut(pal)
}

/* ---------- What's New ---------- */

/** A: a present opening, its lid lifted, a star rising and bright pieces flying out across the band. */
function newsGift(s: PixelStage, dark: boolean, f: HeadFrame) {
  const { pal, floor } = base(s, 'teal', dark)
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

  // The burst: stars on three widening arcs out of the box, evenly spread and smaller as they go, with bits of paper
  // between them. Everything lies on a line out of the opening, so it reads as one burst.
  const fits = (x: number, y: number, r: number) =>
    x - r > 1 && x + r < s.w - 2 && y - r > 1 && y + r < by - 2 && !(x - r < f.clear + 2 && y + r > s.h * 0.62) && !(f.quietLeft && !f.clear && x < s.w * 0.4 && y > s.h * 0.6)
  const tall = oy - 8
  const arcs: { rx: number; ry: number; at: number[]; size: 5 | 7 | 9 | 11 }[] = [
    { rx: 46, ry: tall * 0.86, at: [12, 40, 140, 168], size: 11 },
    { rx: 84, ry: tall, at: [6, 28, 48, 132, 152, 174], size: 9 },
    { rx: 130, ry: tall, at: [14, 34, 146, 166], size: 7 },
    { rx: 172, ry: tall, at: [5, 24, 156, 175], size: 5 },
  ]
  const hues: (SyntaxHue | 'gold')[] = ['gold', 'rose', 'gold', 'violet', 'sky', 'gold']
  let n = 0
  for (const { rx, ry, at, size } of arcs) {
    for (const deg of at) {
      const r = (deg / 180) * Math.PI
      const x = Math.round(ox + Math.cos(r) * rx)
      const y = Math.round(oy - Math.sin(r) * ry)
      const hue = hues[n++ % hues.length]!
      if (!fits(x, y, (size - 1) / 2)) continue
      const ramp = hue === 'gold' ? pal.gold : P(hue, dark).ramp.slice(1, 6)
      spriteStar(s, x, y, size, ramp, 30 + n * 0.1)
    }
  }
  const bits: SyntaxHue[] = ['rose', 'amber', 'sky', 'violet', 'emerald']
  for (let i = 0; i < 26; i++) {
    const left = i % 2 === 0
    const far = 0.3 + 0.7 * ((i >> 1) / 13)
    const r = ((left ? 180 - (10 + hash(i + 500) * 56) : 10 + hash(i + 500) * 56) / 180) * Math.PI
    const x = Math.round(ox + Math.cos(r) * 165 * far)
    const y = Math.round(oy - Math.sin(r) * tall * Math.min(1, far * 1.5))
    let free = fits(x, y, 2)
    for (let v = -4; v <= 4 && free; v++) for (let u = -4; u <= 4; u++) if (s.mask[(y + v) * s.w + x + u]! > 0) free = false
    if (!free) continue
    // Paper turned to point away from the box.
    const ramp = P(bits[i % bits.length]!, dark).ramp
    for (let k = 0; k < 3; k++) s.plot3D(x + (left ? -k : k), y - (Math.abs(x - ox) < 60 ? k : k >> 1), 24, ramp[k ? 4 : 5]!, 5, 1)
  }
  s.applySelOut(pal)
}

/** B: a telescope on a hill, looking up at a big gold star shooting across the sky. */
function newsStar(s: PixelStage, dark: boolean, f: HeadFrame) {
  const { pal } = base(s, 'teal', dark)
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
  const starY = Math.round(s.h * 0.36)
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
  const R = Math.min(19, starY - 4)
  extrude(s, starTest(starX, starY, R, R * 0.5, -0.16), [starX - R, starY - R, starX + R, starY + R], 3, pal.gold, 16, { rim: WHITE, glossy: true })

  hill(far, farC, mixRgb(farC, WHITE, 0.16))
  hill(near, nearC, mixRgb(nearC, pal.gold[3]!, 0.35))

  // The telescope: a brass-bound tube on three oak legs, aimed at the star.
  const o = dark ? OAK_NIGHT : OAK_DAY
  const jx = cx - 30
  const ground = Math.round(near(jx)) + 2
  const jy = ground - 23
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
  const body = P('violet', dark).ramp.slice(0, 5)
  // Lengths of tube with square ends, lit along the top.
  const tube = (a: number, b: number, r: number, ramp: readonly RGB[], z: number) => {
    for (let y = Math.floor(jy - 34); y < jy + 20; y++) {
      for (let x = Math.floor(jx - 34); x < jx + 40; x++) {
        const u = (x - jx) * ux + (y - jy) * uy
        const v = -(x - jx) * uy + (y - jy) * ux
        if (u < a || u >= b || Math.abs(v) > r) continue
        const t = (v + r) / (2 * r)
        const i = t < 0.18 ? ramp.length - 2 : t < 0.42 ? ramp.length - 1 : t < 0.72 ? ramp.length - 3 : 1
        s.plot3D(x, y, z, ramp[clamp(i, 0, ramp.length - 1)]!, i, 1)
      }
    }
  }
  tube(-25, -21, 2, pal.ivory, 12)
  tube(-21, -8, 3, body, 13)
  tube(-8, 20, 4.8, body, 14)
  tube(-9, -6.5, 5.4, pal.gold, 17)
  tube(6, 8, 5.4, pal.gold, 17)
  tube(18, 22, 6.2, pal.gold, 17)
  s.drawSphere3D(jx, jy + 5, 22, 2.6, pal.gold, { glossy: true })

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
  s.applySelOut(pal)
}

/** C: a big gold star in a ring, small stars drifting across the band. */
function newsRing(s: PixelStage, dark: boolean, f: HeadFrame) {
  const { pal, floor } = base(s, 'teal', dark)
  const cx = Math.round(clamp(s.w * f.focus, 40, s.w - 40))
  const by = floor + 1
  const cy = by - 27
  s.drawCastShadow(cx + 4, by + 2, 22, 4, pal, 0.85)
  s.drawGlow(cx, cy, 42, dark ? [255, 220, 130] : [255, 250, 225], 0.8)
  const ring = P('violet', dark)
  s.drawRing3D(cx, cy + 1, 15, 27, 34, 0.3, -0.16, ring.ramp.slice(0, 5))
  extrude(s, starTest(cx, cy, 23, 10, 0.1), [cx - 23, cy - 23, cx + 23, cy + 23], 5, pal.gold, 16, { rim: WHITE, glossy: true })
  // Two small planets riding the ring.
  s.drawSphere3D(cx - 30, cy + 6, 24, 3, P('sky', dark).ramp, { glossy: true })
  s.drawSphere3D(cx + 29, cy - 5, 6, 2.4, P('rose', dark).ramp, { glossy: true })
  const count = Math.round(s.w / 30)
  for (let i = 0; i < count; i++) {
    const px = 6 + ((i + 0.25 + hash(200 + i) * 0.5) / count) * (s.w - 12)
    const py = 6 + hash(220 + i * 3) * (s.h * 0.5)
    if (Math.abs(px - cx) < 46) continue
    if (f.quietLeft && px < s.w * 0.4 && py > s.h * 0.4) continue
    const size = hash(240 + i) > 0.5 ? 9 : 7
    const hue: SyntaxHue = i % 3 === 0 ? 'rose' : i % 3 === 1 ? 'sky' : 'amber'
    const ramp = hue === 'amber' ? pal.gold : P(hue, dark).ramp.slice(2)
    s.drawGlow(px, py, size * 1.3, ramp[2]!, 0.35)
    spriteStar(s, px, py, size as 7 | 9, ramp, 12)
  }
  s.applySelOut(pal)
}

const SCENES: Record<HeadScene, Record<HeadVersion, (s: PixelStage, dark: boolean, f: HeadFrame) => void>> = {
  library: { a: libraryOpenBook, b: libraryShelf, c: libraryOpenBook },
  settings: { a: settingsBoard, b: settingsCogs, c: settingsBoard },
  news: { a: newsGift, b: newsStar, c: newsRing },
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
  const pal = iconBase(s, 'teal', dark, room)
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
  const pal = iconBase(s, 'teal', dark, room)
  s.drawCastShadow(14, 24, 9, 2, pal, 0.8)
  s.drawGlow(13.5, 13, 13, WHITE, 0.45)
  extrude(s, starTest(13, 13, 11.5, 5, 0.08), [1, 1, 25, 25], 2, pal.gold, 10, { rim: WHITE, glossy: true })
  s.drawSparkle(24, 4, 1, WHITE, pal.gold[3])
  s.drawSparkle(3, 21, 1, WHITE, pal.gold[3])
  s.applySelOut(pal)
}

const ICONS: Record<HeadScene, Record<HeadVersion, (s: PixelStage, dark: boolean, room: boolean) => void>> = {
  library: { a: iconBooks, b: iconOpenBook, c: iconBooks },
  settings: { a: iconCog, b: iconPanel, c: iconCog },
  news: { a: iconGift, b: iconStar, c: iconStar },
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
