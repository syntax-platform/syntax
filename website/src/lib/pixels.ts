import sharp from 'sharp'
import type { PixelStage } from '../../../src/site/pixelCards/stage'

/** A picture's pixels, four numbers each. */
export interface Picture {
  data: Uint8Array
  width: number
  height: number
}

export async function picture(file: string): Promise<Picture> {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return { data, width: info.width, height: info.height }
}

export async function png(stage: PixelStage): Promise<Uint8Array<ArrayBuffer>> {
  const raw = { width: stage.w, height: stage.h, channels: 4 as const }
  return new Uint8Array(await sharp(Buffer.from(stage.pixels), { raw }).png({ palette: true, dither: 0, compressionLevel: 9, effort: 10 }).toBuffer())
}
