// Pixel work for the Syntax course card mockups.
//
// paintMosaic: one frame of the arrival. A stepped mosaic in soft tints of the course colour,
// cleared in an ordered (Bayer) pattern by a front that sweeps from left to right. The blocks get
// finer as the front moves (16, 8, 4, 2 pixels), and the front itself is a thin line of brighter
// pixels, so the page sharpens into place instead of being covered by noise.
//
// runPixelizeIn: plays that arrival over a container, with the page's words rising in beneath.
// Reduced motion: a short crossfade, no pixels.
//
// paintCover: a course's small pixel picture, drawn at 32 by 24 and shown large and crisp.

const BAYER = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
]
const bayer = (x, y) => (BAYER[y & 7][x & 7] + 0.5) / 64

function token(name, fallback) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

function rgb(hex) {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h
  const n = parseInt(full, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function mix(a, b, t) {
  const x = rgb(a)
  const y = rgb(b)
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`
}

/** Shade a hex colour: t above 0 mixes towards white, below 0 towards black. */
function shade(hex, t) {
  return t >= 0 ? mix(hex, '#ffffff', t) : mix(hex, '#000000', -t)
}

const isDark = () => document.documentElement.dataset.theme === 'dark'

// The block size steps down as the front crosses the page.
const cellFor = p => (p < 0.3 ? 24 : p < 0.58 ? 12 : p < 0.82 ? 6 : 3)

export function paintMosaic(canvas, { progress = 0, width, height, accent, surface } = {}) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const w = Math.max(1, Math.round(width ?? canvas.clientWidth))
  const h = Math.max(1, Math.round(height ?? canvas.clientHeight))
  const ink = accent || token('--sx-accent', '#1d55ee')
  const ground = surface || token('--sx-bg', '#ffffff')
  const dark = isDark()
  const tints = dark
    ? [mix(ground, ink, 0.08), mix(ground, ink, 0.15), mix(ground, ink, 0.26)]
    : [mix(ground, ink, 0.05), mix(ground, ink, 0.1), mix(ground, ink, 0.18)]
  const edge = mix(ground, ink, dark ? 0.72 : 0.62)

  // Small things get small blocks, so a page picture in the strip still reads as pixels, not as a few squares.
  const cell = Math.max(2, Math.round(cellFor(progress) * Math.min(1, Math.max(0.25, w / 520))))
  const cols = Math.ceil(w / cell)
  const rows = Math.ceil(h / cell)
  if (canvas.width !== cols || canvas.height !== rows) {
    canvas.width = cols
    canvas.height = rows
  }
  ctx.clearRect(0, 0, cols, rows)

  // The front runs a little past both ends so the first and last frames are whole.
  const front = -0.08 + progress * 1.16
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const u = (x + 0.5) / cols
      const v = (y + 0.5) / rows
      const d = bayer(x, y)
      // Mostly position, a little dither: the front is one stepped band, not scattered noise.
      const reveal = (u * 0.86 + v * 0.14) * 0.88 + d * 0.12
      if (reveal < front) continue
      const ahead = reveal - front
      ctx.fillStyle = ahead < 0.035 ? edge : ahead < 0.09 ? tints[2] : ahead < 0.16 ? tints[1] : tints[0]
      ctx.fillRect(x, y, 1, 1)
    }
  }
}

const ease = t => 1 - Math.pow(1 - t, 3)

export function runPixelizeIn(container, { durationMs = 900, onDone } = {}) {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const words = container.querySelector('[data-arrive]') || container
  if (reduced) {
    words.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' })
    setTimeout(() => onDone?.(), 150)
    return
  }
  const canvas = document.createElement('canvas')
  canvas.className = 'mosaic'
  canvas.setAttribute('aria-hidden', 'true')
  container.appendChild(canvas)
  const { width, height } = container.getBoundingClientRect()
  words.animate(
    [
      { opacity: 0, transform: 'translateY(6px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ],
    { duration: durationMs * 0.7, delay: durationMs * 0.12, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'backwards' },
  )
  const start = performance.now()
  const frame = now => {
    const t = Math.min(1, (now - start) / durationMs)
    paintMosaic(canvas, { progress: ease(t), width, height })
    if (t < 1) requestAnimationFrame(frame)
    else {
      canvas.remove()
      onDone?.()
    }
  }
  paintMosaic(canvas, { progress: 0, width, height })
  requestAnimationFrame(frame)
}

/** Paint a frozen frame into every canvas marked data-mosaic (its value is the progress, 0 to 1). */
export function paintFrozenMosaics(root = document) {
  root.querySelectorAll('canvas[data-mosaic]').forEach(canvas => {
    const box = canvas.getBoundingClientRect()
    paintMosaic(canvas, { progress: Number(canvas.dataset.mosaic) || 0, width: box.width, height: box.height })
  })
}

// ---- Course covers ----

const HUES = {
  blue: { light: '#2656e8', dark: '#7fa6ff' },
  violet: { light: '#6c3ce5', dark: '#b799ff' },
  amber: { light: '#b57b08', dark: '#e8c35b' },
  teal: { light: '#0c7e7a', dark: '#54d4cc' },
  coral: { light: '#c84426', dark: '#ff947a' },
  green: { light: '#177f46', dark: '#63d799' },
}

export function hueHex(hue) {
  const h = HUES[hue] || HUES.blue
  return isDark() ? h.dark : h.light
}

const SCENES = {
  // A dusk sky in steps, a pale sun, two rolling waves.
  waves(px, c) {
    for (let y = 0; y < 24; y++) for (let x = 0; x < 32; x++) px(x, y, c.sky[Math.min(3, y >> 2)])
    for (let y = 3; y <= 9; y++) for (let x = 20; x <= 27; x++) if ((x - 23.5) ** 2 + (y - 6) ** 2 <= 10) px(x, y, c.sun)
    for (let x = 0; x < 32; x++) {
      const top = 13 + Math.round(Math.sin(x / 2.6) * 1.6)
      for (let y = top; y < 24; y++) px(x, y, y === top ? c.crest : c.sea)
      const low = 18 + Math.round(Math.sin(x / 2.1 + 2) * 1.3)
      for (let y = low; y < 24; y++) px(x, y, y === low ? c.sea : c.deep)
    }
  },
  // Stepped hills under a sun: the slope of a line.
  hills(px, c) {
    for (let y = 0; y < 24; y++) for (let x = 0; x < 32; x++) px(x, y, c.sky[Math.min(3, y >> 2)])
    for (let y = 2; y <= 7; y++) for (let x = 4; x <= 9; x++) if ((x - 6.5) ** 2 + (y - 4.5) ** 2 <= 7) px(x, y, c.sun)
    for (let x = 0; x < 32; x++) {
      const top = 21 - Math.floor(x / 4) * 2
      for (let y = Math.max(5, top); y < 24; y++) px(x, y, y === Math.max(5, top) ? c.crest : c.sea)
    }
    for (let x = 0; x < 32; x++) for (let y = 21; y < 24; y++) px(x, y, c.deep)
  },
  // Bars climbing in thirds: fractions.
  bars(px, c) {
    for (let y = 0; y < 24; y++) for (let x = 0; x < 32; x++) px(x, y, c.sky[Math.min(3, y >> 2)])
    const heights = [6, 10, 14, 18]
    heights.forEach((bh, i) => {
      const x0 = 3 + i * 7
      for (let x = x0; x < x0 + 5; x++) for (let y = 22 - bh; y < 22; y++) px(x, y, y === 22 - bh ? c.crest : c.sea)
    })
    for (let x = 0; x < 32; x++) for (let y = 22; y < 24; y++) px(x, y, c.deep)
  },
  // A ringed planet and a few stars.
  orbit(px, c) {
    for (let y = 0; y < 24; y++) for (let x = 0; x < 32; x++) px(x, y, c.night[Math.min(3, y >> 2)])
    ;[[4, 4], [27, 3], [7, 19], [24, 20], [14, 2], [29, 13]].forEach(([x, y]) => px(x, y, c.sun))
    for (let y = 5; y <= 18; y++) for (let x = 9; x <= 22; x++) {
      const d = (x - 15.5) ** 2 + (y - 11.5) ** 2
      if (d <= 38) px(x, y, d > 26 ? c.sea : y < 10 ? c.crest : c.sea)
    }
    for (let x = 5; x <= 26; x++) {
      const y = Math.round(11.5 + (x - 15.5) * 0.28)
      const behind = (x - 15.5) ** 2 + (y - 11.5) ** 2 <= 38 && x > 11 && x < 20
      if (!behind) px(x, y, c.sun)
    }
  },
}

export function paintCover(canvas, scene = 'waves', hue = 'blue') {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  canvas.width = 32
  canvas.height = 24
  const base = hueHex(hue)
  const dark = isDark()
  const c = dark
    ? {
        sky: [shade(base, -0.62), shade(base, -0.55), shade(base, -0.47), shade(base, -0.38)],
        night: [shade(base, -0.78), shade(base, -0.74), shade(base, -0.7), shade(base, -0.66)],
        sun: shade(base, 0.7),
        crest: shade(base, 0.25),
        sea: shade(base, -0.05),
        deep: shade(base, -0.3),
      }
    : {
        sky: [shade(base, 0.86), shade(base, 0.8), shade(base, 0.73), shade(base, 0.65)],
        night: [shade(base, -0.55), shade(base, -0.5), shade(base, -0.45), shade(base, -0.4)],
        sun: shade(base, 0.94),
        crest: shade(base, 0.35),
        sea: base,
        deep: shade(base, -0.25),
      }
  const px = (x, y, color) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, 1, 1)
  }
  ;(SCENES[scene] || SCENES.waves)(px, c)
}

export function paintCovers(root = document) {
  root.querySelectorAll('canvas[data-scene]').forEach(canvas => paintCover(canvas, canvas.dataset.scene, canvas.dataset.hue))
}
