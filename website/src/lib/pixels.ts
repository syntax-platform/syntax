import sharp from 'sharp'
import { buildPixelPalette, type SyntaxHue } from '../../../src/site/pixelCards/palette'
import { renderPixelScene, type SceneId } from '../../../src/site/pixelCards/scenes'
import { PixelStage } from '../../../src/site/pixelCards/stage'
import { STILL_AT } from './playing'

export async function png(stage: PixelStage): Promise<Uint8Array<ArrayBuffer>> {
  const raw = { width: stage.w, height: stage.h, channels: 4 as const }
  return new Uint8Array(await sharp(Buffer.from(stage.pixels), { raw }).png({ palette: true, dither: 0, compressionLevel: 9, effort: 10 }).toBuffer())
}

/** A course's picture as the Library draws it, held still. */
export function courseStage(scene: SceneId, hue: SyntaxHue, dark: boolean): PixelStage {
  const stage = new PixelStage()
  renderPixelScene(stage, scene, buildPixelPalette(hue, dark), STILL_AT)
  return stage
}
