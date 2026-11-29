// Minimal indexed color PNG and APNG encoder built on node:zlib.
// Pixel art has few colors, so 8 bit palette images stay tiny and exact.
import { deflateSync } from 'node:zlib'

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length)
  out.writeUInt32BE(data.length, 0)
  out.write(type, 4, 'ascii')
  Buffer.from(data).copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length)
  return out
}

function header(width, height) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 3 // indexed color
  return ihdr
}

function paletteChunks(palette) {
  if (palette.length > 256) throw new Error(`palette has ${palette.length} colors, the limit is 256`)
  const plte = Buffer.alloc(palette.length * 3)
  const trns = Buffer.alloc(palette.length)
  palette.forEach(([r, g, b, a], i) => {
    plte[i * 3] = r
    plte[i * 3 + 1] = g
    plte[i * 3 + 2] = b
    trns[i] = a
  })
  return [chunk('PLTE', plte), chunk('tRNS', trns)]
}

/** Packs a rectangle of indices into filtered scanlines and deflates them. */
function imageData(indices, width, rect) {
  const raw = Buffer.alloc(rect.h * (rect.w + 1))
  for (let y = 0; y < rect.h; y++) {
    const row = y * (rect.w + 1)
    raw[row] = 0
    for (let x = 0; x < rect.w; x++) raw[row + 1 + x] = indices[(rect.y + y) * width + rect.x + x]
  }
  return deflateSync(raw, { level: 9 })
}

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

/**
 * @param {{ width: number, height: number, palette: number[][], indices: Uint8Array }} img
 */
export function encodeIndexedPng(img) {
  const { width, height, palette, indices } = img
  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', header(width, height)),
    ...paletteChunks(palette),
    chunk('IDAT', imageData(indices, width, { x: 0, y: 0, w: width, h: height })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function diffRect(prev, next, width, height) {
  let x0 = width
  let y0 = height
  let x1 = -1
  let y1 = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      if (prev[i] !== next[i]) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
    }
  }
  if (x1 < 0) return { x: 0, y: 0, w: 1, h: 1 }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }
}

/**
 * Animated PNG. Frame 0 is the default image, so viewers without APNG
 * support show it as a normal still. Later frames only store the changed
 * rectangle.
 * @param {{ width: number, height: number, palette: number[][], frames: { indices: Uint8Array, delayMs: number }[], loops?: number }} anim
 */
export function encodeIndexedApng(anim) {
  const { width, height, palette, frames } = anim
  const parts = [SIGNATURE, chunk('IHDR', header(width, height))]
  const actl = Buffer.alloc(8)
  actl.writeUInt32BE(frames.length, 0)
  actl.writeUInt32BE(anim.loops ?? 0, 4)
  parts.push(chunk('acTL', actl), ...paletteChunks(palette))
  let seq = 0
  frames.forEach((frame, i) => {
    const rect = i === 0 ? { x: 0, y: 0, w: width, h: height } : diffRect(frames[i - 1].indices, frame.indices, width, height)
    const fctl = Buffer.alloc(26)
    fctl.writeUInt32BE(seq++, 0)
    fctl.writeUInt32BE(rect.w, 4)
    fctl.writeUInt32BE(rect.h, 8)
    fctl.writeUInt32BE(rect.x, 12)
    fctl.writeUInt32BE(rect.y, 16)
    fctl.writeUInt16BE(Math.round(frame.delayMs), 20)
    fctl.writeUInt16BE(1000, 22)
    fctl[24] = 0 // dispose: none
    fctl[25] = 0 // blend: source
    parts.push(chunk('fcTL', fctl))
    const data = imageData(frame.indices, width, rect)
    if (i === 0) parts.push(chunk('IDAT', data))
    else {
      const fdat = Buffer.alloc(4 + data.length)
      fdat.writeUInt32BE(seq++, 0)
      data.copy(fdat, 4)
      parts.push(chunk('fdAT', fdat))
    }
  })
  parts.push(chunk('IEND', Buffer.alloc(0)))
  return Buffer.concat(parts)
}

/** Scales an index buffer by an integer factor with nearest neighbor. */
export function scaleIndices(indices, width, height, k) {
  const out = new Uint8Array(width * k * height * k)
  const ow = width * k
  for (let y = 0; y < height * k; y++) {
    const sy = Math.floor(y / k)
    for (let x = 0; x < ow; x++) out[y * ow + x] = indices[sy * width + Math.floor(x / k)]
  }
  return out
}
