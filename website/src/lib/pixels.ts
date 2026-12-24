import sharp from 'sharp'
import type { PixelStage } from '../../../src/site/pixelCards/stage'

export async function png(stage: PixelStage): Promise<Uint8Array<ArrayBuffer>> {
  const raw = { width: stage.w, height: stage.h, channels: 4 as const }
  return new Uint8Array(await sharp(Buffer.from(stage.pixels), { raw }).png({ palette: true, dither: 0, compressionLevel: 9, effort: 10 }).toBuffer())
}
