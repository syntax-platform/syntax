import { buildPixelPalette, type RGB } from '../../../src/site/pixelCards/palette'
import { PixelStage } from '../../../src/site/pixelCards/stage'
import { goldStar, outline } from '../../../src/site/welcome/signInScenes'

/** The picture of the slingshot, and how far up in it the ground is. */
export const SLINGSHOT = { w: 44, h: 40, foot: 6 }

/** Its two arms reach up to either side of the star, `HOLD` above the ground. */
export function drawSlingshot(): PixelStage {
  const s = new PixelStage(SLINGSHOT.w, SLINGSHOT.h)
  const [x, foot] = [SLINGSHOT.w / 2, SLINGSHOT.h - SLINGSHOT.foot]
  const wood: RGB[] = [[84, 40, 36], [138, 74, 48], [196, 118, 72], [238, 178, 112]]
  for (let up = -3; up <= 9; up++) for (let dx = -2; dx <= 2; dx++) s.plot3D(x + dx, foot - up, 20, wood[[3, 2, 1, 1, 0][dx + 2]!]!, 3, 2)
  for (const side of [-1, 1])
    for (let i = 0; i <= 17; i++) {
      const out = Math.round(Math.min(13, 1 + i * 1.5))
      for (const dx of [-1, 0, 1, 2]) s.plot3D(x + side * out + dx, foot - 9 - i, 20, wood[Math.max(0, (side < 0 ? 3 : 2) - Math.max(0, dx))]!, 3, 2)
    }
  outline(s, true)
  return s
}

export const STAR = 28

/** The star alone, in a square a little bigger than itself. */
export function drawStar(): PixelStage {
  const s = new PixelStage(STAR, STAR)
  goldStar(s, (STAR - 1) / 2, (STAR - 1) / 2, 13, Math.PI * 0.3, buildPixelPalette('violet', false).gold, 0)
  // It looks where it wants to go.
  for (const x of [10, 16])
    for (let dy = 0; dy < 5; dy++)
      for (let dx = 0; dx < 5; dx++) {
        if (dx % 4 === 0 && dy % 4 === 0) continue
        s.plot3D(x + dx, 11 + dy, 9, dx > 1 && dx < 4 && dy > 0 && dy < 3 ? [44, 22, 66] : [255, 255, 255], 5, 2)
      }
  outline(s, true)
  return s
}
