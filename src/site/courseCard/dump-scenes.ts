import { mkdirSync, writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { SCENES } from './scenes/index.ts'

const OUT = 'C:/Users/thetj/syntax-next-planning/scratch/wave1/LIBRARY/round1'

function crc(buf: Buffer): Buffer {
  let c = ~0
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  const out = Buffer.alloc(4)
  out.writeUInt32BE(~c >>> 0)
  return out
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type), data])
  return Buffer.concat([len, body, crc(body)])
}

function png(w: number, h: number, rgba: Buffer): Buffer {
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) {
    const row = y * (w * 4 + 1)
    raw[row] = 0
    rgba.copy(raw, row + 1, y * w * 4, (y + 1) * w * 4)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function rgbaOf(palette: readonly string[], indices: Uint8Array, scale: number): Buffer {
  const w = 96 * scale
  const h = 72 * scale
  const buf = Buffer.alloc(w * h * 4)
  const rgb = palette.map(hex => [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ])
  for (let y = 0; y < 72; y++) {
    for (let x = 0; x < 96; x++) {
      const color = rgb[indices[y * 96 + x]] ?? [0, 0, 0]
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const o = ((y * scale + dy) * w + (x * scale + dx)) * 4
          buf[o] = color[0]
          buf[o + 1] = color[1]
          buf[o + 2] = color[2]
          buf[o + 3] = 255
        }
      }
    }
  }
  return buf
}

mkdirSync(OUT, { recursive: true })
for (const scene of SCENES) {
  for (const frame of [0, 3]) {
    const scale = 4
    const file = `${OUT}/${scene.id}-f${frame}.png`
    writeFileSync(file, png(96 * scale, 72 * scale, rgbaOf(scene.palette, scene.frames[frame], scale)))
  }
}
console.log('wrote', OUT)
