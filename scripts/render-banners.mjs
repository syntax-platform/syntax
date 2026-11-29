// Renders the README banners from code on an exact pixel grid: SYNTAX in a
// bold block font with pixel Sema as the semicolon, inside a window frame on
// a soft grid. Letters, head and comma share one 3D build: a solid face
// extruded backward in a blue layer and then a green layer.
//
// Run: node scripts/render-banners.mjs
// Output: app/public/assets/syntax-pixel-banner-{light,dark}.png (still)
//         app/public/assets/syntax-pixel-banner-{light,dark}-animated.png (APNG)
import '../packages/pixel-sema/scripts/register-ts.mjs'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { encodeIndexedApng, scaleIndices } from './lib/indexed-png.mjs'
import { IndexedCanvas, textWidth } from './lib/pixel-canvas.mjs'
const { C, ORIGIN_X, PALETTES, PixelSemaEngine } = await import('../packages/pixel-sema/src/core.ts')

/** Depth of the letters, matching the rest depth of pixel Sema. */
const DEPTH = 3

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(root, 'app', 'public', 'assets')

const W = 360 // logical width; written at SCALE
const SCALE = 4
const CELL = 10 // background grid spacing

const THEMES = {
  light: {
    window: '#f8f9fc',
    grid: '#e4e8f1',
    border: '#c3cada',
    bar: '#eef0f6',
    barLine: '#d5dae6',
    shadow: '#161b2e1f',
    muted: '#9aa3bd',
    axis: '#4f5876',
    cursorFill: '#ffffff',
    cursorLine: '#161b2e',
  },
  dark: {
    window: '#10131c',
    grid: '#1b2030',
    border: '#2e3548',
    bar: '#171b27',
    barLine: '#262c3c',
    shadow: '#00000066',
    muted: '#5d6680',
    axis: '#9aa3bd',
    cursorFill: '#f4f6fc',
    cursorLine: '#0b0e18',
  },
}

/** Ink, highlight and depth colors come from the Sema palette so they match exactly. */
function ink(theme) {
  const p = PALETTES[theme]
  return { face: p[C.comma], top: p[C.commaHi], near: p[C.depthNear], far: p[C.depthFar] }
}

/* --------------------------------------------------------------- font */

const CAP = 34 // cap height
const STEM = 9 // vertical stroke
const BAR = 8 // horizontal stroke
const TRACKING = 5

/** Rectangle with optional 45 degree chamfers per corner, as a polygon. */
function rect(x, y, w, h, c = {}) {
  const { tl = 0, tr = 0, br = 0, bl = 0 } = c
  return [
    [x + tl, y],
    [x + w - tr, y],
    [x + w, y + tr],
    [x + w, y + h - br],
    [x + w - br, y + h],
    [x + bl, y + h],
    [x, y + h - bl],
    [x, y + tl],
  ]
}

function insidePolygon(poly, px, py) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Rasterizes a union of polygons by pixel centers: clean 1:1 and 2:1 stairs. */
function glyph(width, polys) {
  const rows = []
  for (let y = 0; y < CAP; y++) {
    const row = new Array(width).fill(0)
    for (let x = 0; x < width; x++) if (polys.some((p) => insidePolygon(p, x + 0.5, y + 0.5))) row[x] = 1
    rows.push(row)
  }
  // Soften every remaining square outer corner by one pixel.
  const at = (x, y) => (rows[y] && rows[y][x]) || 0
  const cut = []
  for (let y = 0; y < CAP; y++) {
    for (let x = 0; x < width; x++) {
      if (!rows[y][x]) continue
      const n = at(x, y - 1)
      const s = at(x, y + 1)
      const e = at(x + 1, y)
      const w = at(x - 1, y)
      if ((!n && !w && s && e) || (!n && !e && s && w) || (!s && !w && n && e) || (!s && !e && n && w)) cut.push([x, y])
    }
  }
  for (const [x, y] of cut) rows[y][x] = 0
  return { width, rows }
}

const MID = (CAP - BAR) / 2 // top of the S middle bar
const GLYPHS = {
  S: glyph(26, [
    rect(0, 0, 26, BAR, { tl: 6, tr: 2 }),
    rect(0, 0, STEM, MID + BAR, { tl: 6, bl: 3 }),
    rect(0, MID, 26, BAR, { tr: 6, bl: 3 }),
    rect(26 - STEM, MID, STEM, CAP - MID, { tr: 6, br: 6 }),
    rect(0, CAP - BAR, 26, BAR, { br: 6, bl: 2 }),
  ]),
  Y: glyph(27, [
    [[0, 0], [STEM, 0], [STEM + 8, 16], [8, 16]],
    [[27 - STEM, 0], [27, 0], [19, 16], [10, 16]],
    rect(9, 14, STEM, CAP - 14),
  ]),
  N: glyph(28, [
    rect(0, 0, STEM, CAP),
    rect(28 - STEM, 0, STEM, CAP),
    [[0, 0], [10, 0], [27, CAP], [17, CAP]],
  ]),
  T: glyph(27, [rect(0, 0, 27, BAR), rect(9, 0, STEM, CAP)]),
  A: glyph(28, [
    rect(0, 0, 28, BAR, { tl: 8, tr: 8 }),
    rect(0, 0, STEM, CAP, { tl: 8 }),
    rect(28 - STEM, 0, STEM, CAP, { tr: 8 }),
    rect(STEM, 17, 28 - STEM * 2, 7),
  ]),
  X: glyph(26, [
    [[0, 0], [STEM, 0], [26, CAP], [26 - STEM, CAP]],
    [[26 - STEM, 0], [26, 0], [STEM, CAP], [0, CAP]],
  ]),
}
const WORD = 'SYNTAX'
const WORD_W = [...WORD].reduce((sum, ch) => sum + GLYPHS[ch].width, 0) + TRACKING * (WORD.length - 1)

/* ---------------------------------------------------------- sprites */

const DOT = ['.###.', '#####', '#####', '#####', '.###.']
const SPARKLES = [['i'], ['.i.', 'iwi', '.i.'], ['..i..', '.iwi.', 'iwwwi', '.iwi.', '..i..']]
const CURSOR = [
  'O.........',
  'OO........',
  'OwO.......',
  'OwwO......',
  'OwwwO.....',
  'OwwwwO....',
  'OwwwwwO...',
  'OwwwwwwO..',
  'OwwwwOOOO.',
  'OwOwwO....',
  'OO.OwwO...',
  'O..OwwO...',
  '....OwwO..',
  '....OOO...',
]

function sprite(canvas, rows, x, y, colors) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const c = colors[row[i]]
      if (c) canvas.set(x + i, y + j, c)
    }
  })
}

/* ---------------------------------------------------------- drawing */

/** Extruded block text: depth layers far to near, then the face with a lit top edge. */
function drawWord(canvas, theme, x, baseline) {
  const k = ink(theme)
  const top = baseline - CAP + 1
  const pixels = []
  let gx = x
  for (const ch of WORD) {
    const g = GLYPHS[ch]
    g.rows.forEach((row, j) => row.forEach((v, i) => v && pixels.push([gx + i, top + j, !g.rows[j - 1]?.[i]])))
    gx += g.width + TRACKING
  }
  for (let s = DEPTH; s >= 1; s--) {
    const color = s <= Math.ceil(DEPTH / 2) ? k.near : k.far
    for (const [px, py] of pixels) canvas.set(px + s, py + s, color)
  }
  for (const [px, py, isTop] of pixels) canvas.set(px, py, isTop ? k.top : k.face)
}

/**
 * Pixel Sema comes from the original bloub engine through @syntax/pixel-sema.
 * The engine is stateful (springs, morphs), so each pass steps it forward in
 * time at 30 frames per second and reads the frame for the banner time.
 */
const SEMA_LOOK_REST = { x: -0.35, y: -0.15 } // glancing back at the wordmark
class SemaClock {
  constructor() {
    this.engine = new PixelSemaEngine({ seed: 7 })
    this.t = 0
    this.frame = null
  }
  at(time, look) {
    this.engine.setLookTarget(look)
    while (this.t <= time + 1e-9) {
      this.frame = this.engine.frame(this.t, { shadow: false, props: false })
      this.t += 1 / 30
    }
    return this.frame
  }
}

/** For the still banner: the first moment after 1.5 s where the eyes are fully open. */
const STILL_T = (() => {
  const clock = new SemaClock()
  const eyes = (f) => f.pixels.filter((v) => v === C.eye || v === C.eyeLow || v === C.shine).length
  let best = { t: 1.5, n: -1 }
  for (let t = 1.5; t < 4; t += 1 / 30) {
    const n = eyes(clock.at(t, SEMA_LOOK_REST))
    if (n > best.n) best = { t, n }
  }
  return best.t
})()

/** Placement of the frame: comma tail bottom just under the baseline, head centered on headX. */
const SEMA_PLACE = (() => {
  const frame = new SemaClock().at(STILL_T, SEMA_LOOK_REST)
  let bottom = 0
  let top = frame.height
  for (let y = 0; y < frame.height; y++) {
    for (let x = 0; x < frame.width; x++) {
      const v = frame.pixels[y * frame.width + x]
      if (v === C.comma || v === C.commaHi) bottom = Math.max(bottom, y)
      if (v !== 0) top = Math.min(top, y)
    }
  }
  return { bottom, top }
})()
const COMMA_DESCENT = 4

function drawSema(canvas, theme, headX, baseline, frame) {
  canvas.drawFrame(frame, headX - ORIGIN_X, baseline + COMMA_DESCENT - SEMA_PLACE.bottom, PALETTES[theme])
}

/** Head top row relative to the baseline, for placing sparkles. */
const HEAD_TOP = COMMA_DESCENT - SEMA_PLACE.bottom + SEMA_PLACE.top

function drawSparkles(canvas, theme, headX, baseline, time) {
  const spots = [
    [-8, 6, 0.0],
    [11, 3, 0.55],
  ]
  for (const [dx, lift, offset] of spots) {
    const u = (((time / 2.4 + offset) % 1) + 1) % 1
    const f = u < 0.08 ? 0 : u < 0.16 ? 1 : u < 0.4 ? 2 : u < 0.48 ? 1 : u < 0.56 ? 0 : -1
    if (f < 0) continue
    const rows = SPARKLES[f]
    const half = Math.floor(rows.length / 2)
    sprite(canvas, rows, headX + dx - half, baseline + HEAD_TOP - lift - half, { i: ink(theme).face, w: '#ffffff' })
  }
}

/**
 * A plot that lives on the background grid: its axes are grid lines, its
 * ticks and points sit on grid crossings. Origin at (ox, oy).
 */
const PLOT_CELLS = 4
function drawPlot(canvas, theme, ox, oy, step) {
  const t = THEMES[theme]
  const k = ink(theme)
  const len = PLOT_CELLS * CELL
  for (let i = 0; i <= len + 2; i++) {
    canvas.set(ox, oy - i, t.axis)
    canvas.set(ox + i, oy, t.axis)
  }
  sprite(canvas, ['..i..', '.iii.', 'i.i.i'], ox - 2, oy - len - 5, { i: t.axis })
  sprite(canvas, ['i..', '.i.', 'iii', '.i.', 'i..'].map((r, j) => (j === 2 ? 'iii' : r)), ox + len + 1, oy - 2, { i: t.axis })
  for (let c = 1; c <= PLOT_CELLS; c++) {
    canvas.set(ox - 1, oy - c * CELL, t.axis)
    canvas.set(ox - 2, oy - c * CELL, t.axis)
    canvas.set(ox + c * CELL, oy + 1, t.axis)
    canvas.set(ox + c * CELL, oy + 2, t.axis)
  }
  // The line y = x passes exactly through the grid crossings.
  for (let i = 1; i < len; i++) canvas.set(ox + i, oy - i, k.near)
  for (let c = 1; c < PLOT_CELLS; c++) {
    const cx = ox + c * CELL
    const cy = oy - c * CELL
    sprite(canvas, ['.i.', 'iii', '.i.'], cx - 1, cy - 1, { i: k.face })
  }
  // A marker box sits on one crossing and hops between them.
  const c = 1 + (step % (PLOT_CELLS - 1))
  sprite(canvas, ['ggggggg', 'g.....g', 'g.....g', 'g.....g', 'g.....g', 'g.....g', 'ggggggg'], ox + c * CELL - 3, oy - c * CELL - 3, { g: k.far })
}

function drawWindow(canvas, theme, H, grid) {
  const t = THEMES[theme]
  const x1 = W - 2
  const y1 = H - 2
  for (let x = 3; x < W - 1; x++) canvas.set(x, H - 1, t.shadow)
  for (let y = 3; y < H - 1; y++) canvas.set(W - 1, y, t.shadow)
  for (let y = 0; y <= y1; y++) {
    for (let x = 0; x <= x1; x++) {
      if ((x === 0 || x === x1) && (y === 0 || y === y1)) continue
      const edge = x === 0 || x === x1 || y === 0 || y === y1
      canvas.set(x, y, edge ? t.border : t.window)
    }
  }
  canvas.fillRect(1, 1, x1 - 1, 11, t.bar)
  for (let x = 1; x < x1; x++) canvas.set(x, 12, t.barLine)
  sprite(canvas, DOT, 6, 4, { '#': '#ff5f57' })
  sprite(canvas, DOT, 14, 4, { '#': '#febc2e' })
  sprite(canvas, DOT, 22, 4, { '#': '#28c840' })
  for (const gx of grid.xs) for (let y = grid.top; y <= grid.bottom; y++) canvas.set(gx, y, t.grid)
  for (const gy of grid.ys) for (let x = grid.left; x <= grid.right; x++) canvas.set(x, gy, t.grid)
}

/* ----------------------------------------------------------- layout */

const SEMA_GAP = 8 // from the X face to the head face
const HEAD_HALF = 13 // half the width of the pixel Sema head

/** Positions relative to the plot origin (ox, baseline = oy), for a given plot gap. */
function relativeLayout(plotGap) {
  const wordX = PLOT_CELLS * CELL + plotGap
  const headX = wordX + WORD_W + SEMA_GAP + HEAD_HALF
  return { wordX, headX }
}

/** Symmetric grid lines inside [lo, hi]: equal partial cells at both ends. */
function symmetricLines(lo, hi) {
  const span = hi - lo
  const n = Math.floor(span / CELL)
  const margin = (span - n * CELL) / 2
  const start = lo + Math.floor(margin)
  const lines = []
  for (let p = start; p <= hi; p += CELL) lines.push(p)
  return lines
}

/** Measures the drawn content box relative to the plot origin. */
const measured = new Map()
function measure(plotGap) {
  if (measured.has(plotGap)) return measured.get(plotGap)
  const size = 600
  const o = 200
  const canvas = new IndexedCanvas(size, size)
  const { wordX, headX } = relativeLayout(plotGap)
  drawPlot(canvas, 'light', o, o, 0)
  drawWord(canvas, 'light', o + wordX, o)
  drawSema(canvas, 'light', o + headX, o, new SemaClock().at(STILL_T, SEMA_LOOK_REST))
  for (const time of [0.3, 1.6]) drawSparkles(canvas, 'light', o + headX, o, time)
  let minX = size
  let maxX = 0
  let minY = size
  let maxY = 0
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (canvas.get(x, y)[3] === 0) continue
      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x)
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y)
    }
  }
  const box = { minX: minX - o, maxX: maxX - o, minY: minY - o, maxY: maxY - o }
  measured.set(plotGap, box)
  return box
}

/**
 * Finds a plot gap and banner height where the content is centered in the
 * window within half a pixel and the plot axes land on grid lines.
 */
function solveLayout() {
  const left = 1
  const right = W - 3
  const xs = symmetricLines(left, right)
  for (let H = 168; H <= 220; H++) {
    const top = 13
    const bottom = H - 3
    const ys = symmetricLines(top, bottom)
    for (let plotGap = 12; plotGap <= 30; plotGap++) {
      const box = measure(plotGap)
      const ox = (left + right) / 2 - (box.minX + box.maxX) / 2
      const oy = (top + bottom) / 2 - (box.minY + box.maxY) / 2
      const gx = xs.find((p) => Math.abs(p - ox) <= 0.5)
      const gy = ys.find((p) => Math.abs(p - oy) <= 0.5)
      if (gx !== undefined && gy !== undefined) {
        return { H, plotGap, ox: gx, oy: gy, box, grid: { xs, ys, left, right, top, bottom } }
      }
    }
  }
  throw new Error('no centered, grid aligned layout found')
}

const L = solveLayout()
const H = L.H
const { wordX, headX } = relativeLayout(L.plotGap)

function check() {
  const box = L.box
  const lm = L.ox + box.minX - L.grid.left
  const rm = L.grid.right - (L.ox + box.maxX)
  const tm = L.oy + box.minY - L.grid.top
  const bm = L.grid.bottom - (L.oy + box.maxY)
  if (Math.abs(lm - rm) > 1 || Math.abs(tm - bm) > 1) throw new Error(`off center: ${lm} ${rm} ${tm} ${bm}`)
  if (!L.grid.xs.includes(L.ox) || !L.grid.ys.includes(L.oy)) throw new Error('plot axes are off the grid')
  if (PLOT_CELLS * CELL + 6 >= wordX) throw new Error('plot runs into the wordmark')
  if (headX - HEAD_HALF <= wordX + WORD_W + DEPTH) throw new Error('Sema overlaps the X')
  console.log(`layout: ${W}x${H}, margins left ${lm} right ${rm} top ${tm} bottom ${bm}, plot origin (${L.ox}, ${L.oy}) on the grid`)
}

/* ----------------------------------------------------------- render */

function render(canvas, theme, time, animated, clock) {
  const t = THEMES[theme]
  canvas.fillRect(0, 0, W, H, '#00000000')
  drawWindow(canvas, theme, H, L.grid)
  const step = animated ? Math.floor(time / 1.5) : 1
  drawPlot(canvas, theme, L.ox, L.oy, step)
  drawWord(canvas, theme, L.ox + wordX, L.oy)

  let look = SEMA_LOOK_REST
  let cursor = null
  if (animated) {
    // The cursor drifts below the wordmark and Sema keeps an eye on it.
    const a = (time / 6) * Math.PI * 2
    cursor = { x: Math.round(W / 2 + Math.cos(a) * 120), y: Math.round(L.oy + 16 + Math.sin(a * 2) * 4) }
    const hx = L.ox + headX
    const hy = L.oy - 24
    // A half nod is enough at this size; a full nod hides the face.
    look = { x: Math.max(-1, Math.min(1, (cursor.x - hx) / 70)), y: Math.max(-0.5, Math.min(0.5, (cursor.y - hy) / 30)) }
  }
  drawSema(canvas, theme, L.ox + headX, L.oy, clock.at(animated ? 1.5 + time : STILL_T, look))
  drawSparkles(canvas, theme, L.ox + headX, L.oy, animated ? time : 0.3)

  // Cursor position in plot units (one grid cell is one unit).
  const label = cursor ? `X:${((cursor.x - L.ox) / CELL).toFixed(1)} Y:${((L.oy - cursor.y) / CELL).toFixed(1)}` : 'X:0 Y:0'
  canvas.fillRect(W - 70, 3, 66, 7, t.bar)
  canvas.text(label, W - 7 - textWidth(label), 4, t.muted)
  if (cursor) sprite(canvas, CURSOR, cursor.x, cursor.y, { O: t.cursorLine, w: t.cursorFill })
}

check()

for (const theme of ['light', 'dark']) {
  const still = new IndexedCanvas(W, H)
  render(still, theme, 0, false, new SemaClock())
  const stillPath = join(OUT, `syntax-pixel-banner-${theme}.png`)
  writeFileSync(stillPath, still.toPng(SCALE))

  // One shared canvas so every frame uses the same palette.
  const canvas = new IndexedCanvas(W, H)
  const frames = []
  const clock = new SemaClock()
  const FRAME_MS = 100
  const DURATION = 6
  for (let i = 0; i < (DURATION * 1000) / FRAME_MS; i++) {
    render(canvas, theme, (i * FRAME_MS) / 1000, true, clock)
    frames.push(canvas.snapshot())
  }
  const apng = encodeIndexedApng({
    width: W * SCALE,
    height: H * SCALE,
    palette: canvas.palette,
    frames: frames.map((indices) => ({ indices: scaleIndices(indices, W, H, SCALE), delayMs: FRAME_MS })),
  })
  const animPath = join(OUT, `syntax-pixel-banner-${theme}-animated.png`)
  writeFileSync(animPath, apng)
  console.log(`${theme}: ${W * SCALE}x${H * SCALE}, ${frames.length} frames, ${(apng.length / 1024).toFixed(0)} KiB animated`)
}
