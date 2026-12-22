import sharp from 'sharp'
import { buildPixelPalette, type SyntaxHue } from '../../../src/site/pixelCards/palette'
import { renderPixelScene, type SceneId } from '../../../src/site/pixelCards/scenes'
import { PixelStage } from '../../../src/site/pixelCards/stage'

/** The moment of its loop every scene is at its fullest, as the app's still pictures use (PixelSceneCanvas.tsx). */
const STILL_AT = 1.2

/** One of the app's own course pictures, drawn by the same code the Library draws it with. */
export function courseStage(scene: SceneId, hue: SyntaxHue, dark: boolean): PixelStage {
  const stage = new PixelStage()
  renderPixelScene(stage, scene, buildPixelPalette(hue, dark), STILL_AT)
  return stage
}

export async function png(stage: PixelStage): Promise<Uint8Array<ArrayBuffer>> {
  const raw = { width: stage.w, height: stage.h, channels: 4 as const }
  return new Uint8Array(await sharp(Buffer.from(stage.pixels), { raw }).png({ palette: true, dither: 0, compressionLevel: 9, effort: 10 }).toBuffer())
}
