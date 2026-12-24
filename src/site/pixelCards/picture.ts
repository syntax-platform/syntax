import { renderSignInScene, type SignInSceneId } from '../welcome/signInScenes'
import { buildPixelPalette, type SyntaxHue } from './palette'
import { renderPixelScene, type SceneId } from './scenes'
import { PixelStage } from './stage'

/** Where the light comes from, -1 to 1 each way, or null when nobody is moving it. */
export type PixelLight = { x: number; y: number } | null

/** Everything a pixel picture is, in plain values, so the page and the painter's own thread draw exactly the same one. */
export type Picture = { w: number; h: number; dark: boolean } & (
  | { kind: 'scene'; scene: SceneId; hue: SyntaxHue; foil?: boolean; bare?: boolean }
  | { kind: 'land'; scene: SignInSceneId }
)

export interface Drawing {
  image: ImageData
  at: (sec: number, light?: PixelLight) => ImageData
}

/** A picture that can be drawn at any moment of its loop. It keeps its own stage, so what stands still is drawn once. */
export function drawing(picture: Picture): Drawing {
  const { w, h, dark } = picture
  const stage = new PixelStage(w, h)
  const image = new ImageData(w, h)
  const palette = picture.kind === 'scene' ? buildPixelPalette(picture.hue, dark) : null
  return {
    image,
    at(sec, light = null) {
      if (picture.kind === 'scene') {
        stage.bare = picture.bare ?? false
        stage.setLightOffset(light?.x ?? 0, light?.y ?? 0, light !== null)
        renderPixelScene(stage, picture.scene, palette!, sec, { finished: picture.foil, pointerX: light ? (light.x + 1) / 2 : null })
      } else renderSignInScene(stage, picture.scene, sec, dark)
      image.data.set(stage.pixels)
      return image
    },
  }
}
