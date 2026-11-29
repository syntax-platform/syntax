// A tiny indexed pixel canvas for build scripts: exact pixels, a shared
// palette, a 3 by 5 label font and PNG output through indexed-png.mjs.
import { encodeIndexedPng, scaleIndices } from './indexed-png.mjs'

function parseHex(hex) {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length >= 8 ? parseInt(h.slice(6, 8), 16) : 255]
}

function blend(dst, src) {
  const a = src[3] / 255
  if (a >= 1) return src
  if (a <= 0) return dst
  const outA = a + (dst[3] / 255) * (1 - a)
  const mix = (i) => Math.round((src[i] * a + dst[i] * (dst[3] / 255) * (1 - a)) / (outA || 1))
  return [mix(0), mix(1), mix(2), Math.round(outA * 255)]
}

// 3x5 glyphs, rows top to bottom, `1` is ink.
const GLYPHS = {
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '010'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'],
  N: ['110', '101', '101', '101', '101'],
  O: ['010', '101', '101', '101', '010'],
  P: ['110', '101', '110', '100', '100'],
  Q: ['010', '101', '101', '110', '011'],
  R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '011'],
  V: ['101', '101', '101', '010', '010'],
  W: ['101', '101', '111', '111', '101'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
  0: ['111', '101', '101', '101', '111'],
  1: ['010', '110', '010', '010', '111'],
  2: ['110', '001', '010', '100', '111'],
  3: ['110', '001', '010', '001', '110'],
  4: ['101', '101', '111', '001', '001'],
  5: ['111', '100', '110', '001', '110'],
  6: ['011', '100', '110', '101', '010'],
  7: ['111', '001', '010', '010', '010'],
  8: ['010', '101', '010', '101', '010'],
  9: ['010', '101', '011', '001', '110'],
  ':': ['0', '1', '0', '1', '0'],
  '-': ['000', '000', '111', '000', '000'],
  '.': ['0', '0', '0', '0', '1'],
  '/': ['001', '001', '010', '100', '100'],
  ' ': ['00', '00', '00', '00', '00'],
}

export function textWidth(str) {
  let w = 0
  for (const ch of str.toUpperCase()) w += (GLYPHS[ch] ?? GLYPHS[' '])[0].length + 1
  return Math.max(0, w - 1)
}

export class IndexedCanvas {
  constructor(width, height, background = '#00000000') {
    this.width = width
    this.height = height
    this.palette = []
    this.lookup = new Map()
    this.indices = new Uint8Array(width * height)
    this.color(background)
  }

  /** Returns the palette index for a color, adding it if needed. */
  color(hex) {
    const rgba = Array.isArray(hex) ? hex : parseHex(hex)
    const key = rgba.join(',')
    let idx = this.lookup.get(key)
    if (idx === undefined) {
      idx = this.palette.length
      this.palette.push(rgba)
      this.lookup.set(key, idx)
    }
    return idx
  }

  set(x, y, hex) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return
    const src = Array.isArray(hex) ? hex : parseHex(hex)
    const i = y * this.width + x
    const out = src[3] === 255 ? src : blend(this.palette[this.indices[i]], src)
    this.indices[i] = this.color(out)
  }

  get(x, y) {
    return this.palette[this.indices[y * this.width + x]]
  }

  fillRect(x, y, w, h, hex) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, hex)
  }

  /** Draws a pixel Sema frame (slot indices) using a hex palette. */
  drawFrame(frame, x, y, paletteHex) {
    for (let j = 0; j < frame.height; j++) {
      for (let i = 0; i < frame.width; i++) {
        const slot = frame.pixels[j * frame.width + i]
        if (slot) this.set(x + i, y + j, paletteHex[slot])
      }
    }
  }

  text(str, x, y, hex) {
    let cx = x
    for (const ch of str.toUpperCase()) {
      const g = GLYPHS[ch] ?? GLYPHS[' ']
      g.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) if (row[i] === '1') this.set(cx + i, y + j, hex)
      })
      cx += g[0].length + 1
    }
  }

  snapshot() {
    return this.indices.slice()
  }

  toPng(scale = 1) {
    const indices = scale === 1 ? this.indices : scaleIndices(this.indices, this.width, this.height, scale)
    return encodeIndexedPng({ width: this.width * scale, height: this.height * scale, palette: this.palette, indices })
  }
}
