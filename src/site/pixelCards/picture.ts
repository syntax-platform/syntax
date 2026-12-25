import { buildPixelPalette, type SyntaxHue } from './palette'
import { renderPixelScene, type SceneId } from './scenes'
import type { Sculpted } from './sculpture'
import { PixelStage } from './stage'

/** Where the light comes from, -1 to 1 each way, or null when nobody is moving it. */
export type PixelLight = { x: number; y: number } | null

/** Everything a pixel picture is, in plain values, so the page and the painter's own thread draw exactly the same one. */
export type Picture = { w: number; h: number; dark: boolean; scene: SceneId | Sculpted; hue: SyntaxHue; foil?: boolean; bare?: boolean }

export interface Drawing {
  image: ImageData
  at: (sec: number, light?: PixelLight) => ImageData
}

/** A picture that can be drawn at any moment of its loop. It keeps its own stage, so what stands still is drawn once. */
export function drawing(picture: Picture): Drawing {
  const { w, h, dark } = picture
  const stage = new PixelStage(w, h)
  const image = new ImageData(w, h)
  const palette = buildPixelPalette(picture.hue, dark)
  return {
    image,
    at(sec, light = null) {
      stage.bare = picture.bare ?? false
      stage.setLightOffset(light?.x ?? 0, light?.y ?? 0, light !== null)
      renderPixelScene(stage, picture.scene, palette, sec, { finished: picture.foil, pointerX: light ? (light.x + 1) / 2 : null })
      image.data.set(stage.pixels)
      return image
    },
  }
}
