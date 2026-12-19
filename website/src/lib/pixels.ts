import { deflateSync } from 'node:zlib'
import { buildPixelPalette, type SyntaxHue } from '../../../src/site/pixelCards/palette'
import { renderPixelScene, type SceneId } from '../../../src/site/pixelCards/scenes'
import { PixelStage } from '../../../src/site/pixelCards/stage'

/** The moment of its loop every scene is at its fullest, as the app's still pictures use (PixelSceneCanvas.tsx). */
const STILL_AT = 1.2

/** One of the app's own pixel scenes as a PNG, drawn by the same code the Library draws it with. */
export function scenePng(scene: SceneId, hue: SyntaxHue, dark: boolean): Buffer {
  const stage = new PixelStage()
  renderPixelScene(stage, scene, buildPixelPalette(hue, dark), STILL_AT)
  return png(stage.w, stage.h, stage.pixels)
}

function png(w: number, h: number, rgba: Uint8ClampedArray): Buffer {
  // Each row starts with filter byte 0 (none).
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0
    Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1)
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(w, 0)
  header.writeUInt32BE(h, 4)
  header.set([8, 6, 0, 0, 0], 8) // 8 bits, RGBA, default compression, filter and no interlace
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(bytes: Buffer): number {
  let c = 0xffffffff
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
