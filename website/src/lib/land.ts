import { buildPixelPalette, mixRgb, type RGB } from '../../../src/site/pixelCards/palette'
import { bayer, PixelStage } from '../../../src/site/pixelCards/stage'
import { goldStar, hash, outline, sky, stars } from '../../../src/site/welcome/signInScenes'
import type { Picture } from './pixels'
import { frontUp, hillUp, SCENES, type Shape } from './world'

/** The app's landscape by day and by night, and the two worlds the page travels to. */
export type Look = 'day' | 'night' | 'moon' | 'mars'

interface Paint {
  sky: readonly RGB[]
  grid: [RGB, number]
  far: RGB
  hill: RGB
  hillLip: RGB
  near: RGB
  nearLip: RGB
}

const WHITE: RGB = [255, 255, 255]

/** What is behind everything below the hill (site.css has it too). */
const SPACE: RGB = [8, 8, 24]

const PAINT: Record<Look, Paint> = {
  day: {
    sky: [[66, 116, 226], [98, 150, 242], [150, 188, 250], [218, 210, 240], [255, 204, 168]],
    grid: [WHITE, 0.14],
    far: [150, 176, 226],
    hill: [96, 164, 150],
    hillLip: [150, 210, 170],
    near: [38, 98, 82],
    nearLip: [168, 226, 160],
  },
  night: {
    sky: [[14, 12, 42], [26, 20, 72], [52, 32, 108], [112, 54, 126], [214, 98, 112]],
    grid: [[150, 140, 255], 0.08],
    far: [58, 38, 104],
    hill: [40, 28, 82],
    hillLip: [84, 62, 150],
    near: [22, 17, 48],
    nearLip: [110, 82, 190],
  },
  moon: {
    sky: [[5, 6, 14], [6, 7, 18], [8, 10, 24], [12, 15, 34], [20, 24, 48]],
    grid: [[150, 170, 255], 0.05],
    far: [52, 57, 82],
    hill: [104, 110, 134],
    hillLip: [188, 194, 212],
    near: [44, 47, 62],
    nearLip: [150, 156, 178],
  },
  mars: {
    sky: [SPACE, [40, 18, 38], [98, 38, 48], [178, 82, 58], [244, 172, 116]],
    grid: [[255, 220, 190], 0.07],
    far: [170, 82, 62],
    hill: [140, 56, 46],
    hillLip: [226, 128, 88],
    near: [68, 26, 30],
    nearLip: [196, 92, 66],
  },
}

/** The top of the sky's colours; above it the first colour goes on, so the picture can stand in a window of any height. */
const SKY_TOP = 240
const SKY_FOOT = 78

/** `clouds` are the night's clouds of stars, on black (THIRD-PARTY-NOTICES.md, Deep-Fold). */
export function drawLand(look: Look, shape: Shape, clouds: Picture): PixelStage {
  const scene = SCENES[shape]
  const { w, h } = scene
  const mid = w / 2
  const s = new PixelStage(w, h)
  const paint = PAINT[look]
  const pal = buildPixelPalette('violet', look !== 'day')
  const y = (up: number) => h - Math.round(up)
  const wide = shape === 'wide'

  if (look !== 'moon') {
    for (let row = 0; row <= y(SKY_TOP); row++) for (let x = 0; x < w; x++) s.setBgPixel(x, row, paint.sky[0]!)
    sky(s, y(SKY_TOP), y(SKY_FOOT), paint.sky)
    const [grid, faint] = paint.grid
    for (let up = SKY_FOOT; up < h; up += 10) for (let x = 0; x < w; x += 2) s.blendBgPixel(x, y(up), grid, faint)
    for (let x = mid % 10; x < w; x += 10) for (let row = 0; row < y(SKY_FOOT); row += 2) s.blendBgPixel(x, row, grid, faint)

    if (look === 'night') {
      for (let row = 0; row < clouds.height; row++) {
        const strong = Math.min(1, (y(96) - row) / 90)
        if (strong <= 0) break
        for (let x = 0; x < w; x++) {
          const at = (row * clouds.width + x + (clouds.width - w) / 2) * 4
          const [red, green, blue] = [clouds.data[at]!, clouds.data[at + 1]!, clouds.data[at + 2]!]
          if (red + green + blue > 60 && strong > bayer(x, row)) s.blendBgPixel(x, row, [red, green, blue], 0.86)
        }
      }
    }
    const orb = wide ? { x: mid + 120, y: y(131), r: 17 } : { x: mid + 30, y: y(155), r: 13 }
    if (look === 'day') {
      s.drawGlow(orb.x, orb.y, orb.r * 4, [255, 236, 170], 0.7)
      s.drawSphere3D(orb.x, orb.y, 0, orb.r, pal.gold, { glossy: false })
    } else {
      stars(s, 1.4, wide ? 420 : 150, y(SKY_FOOT + 6), [255, 246, 220], (x, row) => Math.hypot(x - orb.x, row - orb.y) > orb.r + 3)
      if (look === 'night') {
        s.drawGlow(orb.x, orb.y, orb.r * 3, [120, 110, 220], 0.5)
        s.drawSphere3D(orb.x, orb.y, 0, orb.r, pal.ivory, { glossy: false, rimColor: WHITE })
      } else {
        s.drawGlow(orb.x, orb.y, orb.r * 3, [255, 224, 180], 0.55)
        s.drawSphere3D(orb.x, orb.y, 0, orb.r * 0.55, [[255, 214, 160], [255, 232, 190], [255, 246, 222]], { glossy: false })
      }
      outline(s, true)
    }
  }
  // Nothing passes behind the sun: what is drawn from here on stands in front of it.
  s.clear()

  const fill = (top: (x: number) => number, colour: RGB, lip: RGB | null, shade?: RGB, over = 34) => {
    for (let x = 0; x < w; x++) {
      const from = y(top(x - mid))
      for (let row = from; row < h; row++) {
        const deep = (row - from - over * 0.18) / over
        s.setBgPixel(x, row, shade && deep > bayer(x, row) ? shade : colour)
      }
      if (lip) s.setBgPixel(x, from, lip)
    }
  }
  fill(x => 92 + Math.sin(x * 0.05 + 1.3) * 5 + Math.sin(x * 0.115 + 2.6) * 2, paint.far, null)
  fill(x => hillUp(scene, x), paint.hill, paint.hillLip, mixRgb(paint.hill, paint.near, 0.35))
  // Words lie on the middle of both hills on a computer, so it is smooth there.
  if (look === 'moon' || look === 'mars') craters(s, wide, !wide ? 0 : look === 'mars' ? 125 : 78, y, x => hillUp(scene, x - mid), mixRgb(paint.hill, paint.near, 0.5), paint.hillLip)
  fill(x => frontUp(scene, x), mixRgb(paint.near, paint.nearLip, 0.1), paint.nearLip, paint.near, 11)
  // The foot is one flat colour, which the next part of the page goes on from.
  for (let row = h - 4; row < h; row++) for (let x = 0; x < w; x++) s.setBgPixel(x, row, paint.near)
  if (look === 'day' || look === 'night') grass(s, w, x => y(frontUp(scene, x - mid)), look === 'night')

  if (look === 'day' || look === 'night') slingshot(s, mid + scene.seat, y(frontUp(scene, scene.seat)), look === 'day')
  outline(s, look !== 'day')
  return s
}

/** The underside of a world, round, with space below it: the foot of one place on the page and the top of the next. */
export function drawUnder(look: Look, shape: Shape): PixelStage {
  const [w, deep, half] = shape === 'wide' ? [900, 78, 268] : [360, 44, 96]
  const s = new PixelStage(w, deep + 10)
  const { near, nearLip } = PAINT[look]
  const dark = mixRgb(near, SPACE, 0.62)
  const air: RGB | null = look === 'day' ? [110, 170, 255] : look === 'night' ? [150, 96, 220] : null
  for (let x = 0; x < w; x++) {
    const out = (x - w / 2) / half
    const foot = Math.round(Math.max(5, deep * (1 - out * out)) + Math.sin(x * 0.11) * 1.4 + Math.sin(x * 0.041 + 2) * 1.6)
    for (let row = 0; row < foot; row++) s.setBgPixel(x, row, 1 - (foot - row) / 26 > bayer(x, row) ? dark : near)
    s.setBgPixel(x, foot, mixRgb(nearLip, SPACE, 0.45))
    if (air) for (let row = foot + 1; row < foot + 8 && row < s.h; row++) if (0.8 - (row - foot) / 9 > bayer(x, row)) s.setBgPixel(x, row, mixRgb(air, SPACE, 0.35 + (row - foot) / 14))
  }
  for (let i = 0; i < w / 9; i++) {
    const [cx, cy, r] = [Math.floor(hash(i + 700) * w), 4 + Math.floor(hash(i + 800) * (deep - 12)), 1.6 + hash(i + 900) * 3]
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -6; dx <= 6; dx++) {
        if (Math.hypot(dx / (r * 1.4), dy / r) >= 1 || cx + dx < 0 || cx + dx >= w || cy + dy < 0) continue
        const under = s.pixels[((cy + dy + 6) * w + cx + dx) * 4 + 3]!
        if (under) s.setBgPixel(cx + dx, cy + dy, mixRgb(near, nearLip, dy < -r * 0.2 ? 0.34 : 0.12))
      }
  }
  return s
}

function craters(s: PixelStage, wide: boolean, smooth: number, y: (up: number) => number, top: (x: number) => number, dark: RGB, lit: RGB): void {
  for (let i = 0; i < (wide ? 26 : 9); i++) {
    const cx = Math.floor(hash(i + 11) * s.w)
    const cy = y(top(cx) - 9 - hash(i + 51) * 34)
    const r = 3 + hash(i + 91) * 7
    if (Math.abs(cx - s.w / 2) < smooth + r) continue
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -Math.ceil(r); dx <= r; dx++) {
        const d = Math.hypot(dx / r, dy / (r * 0.34))
        if (d < 1) s.setBgPixel(cx + dx, cy + dy, dy > 0 && d > 0.6 ? lit : dark)
      }
  }
}

function grass(s: PixelStage, w: number, top: (x: number) => number, dark: boolean): void {
  const blade: RGB = dark ? [92, 70, 172] : [128, 200, 140]
  const bloom: RGB = dark ? [255, 220, 120] : [255, 240, 140]
  for (let i = 0; i < w / 5; i++) {
    const x = Math.floor(hash(i + 300) * w)
    const from = top(x)
    s.setBgPixel(x, from - 1, blade)
    if (i % 3 === 0) s.setBgPixel(x, from - 2, blade)
    if (i % 7 === 0) s.setBgPixel(x, from - 3, bloom)
  }
}

/** Its two arms reach up to either side of the star, `HOLD` above the ground. */
function slingshot(s: PixelStage, x: number, foot: number, day: boolean): void {
  const wood: RGB[] = day ? [[104, 58, 34], [156, 92, 50], [206, 136, 78], [238, 178, 112]] : [[92, 52, 60], [142, 84, 82], [198, 132, 112], [232, 176, 146]]
  for (let up = -3; up <= 9; up++) for (let dx = -2; dx <= 2; dx++) s.plot3D(x + dx, foot - up, 20, wood[[3, 2, 1, 1, 0][dx + 2]!]!, 3, 2)
  for (const side of [-1, 1])
    for (let i = 0; i <= 17; i++) {
      const out = Math.round(Math.min(13, 1 + i * 1.5))
      for (const dx of [-1, 0, 1, 2]) s.plot3D(x + side * out + dx, foot - 9 - i, 20, wood[Math.max(0, (side < 0 ? 3 : 2) - Math.max(0, dx))]!, 3, 2)
    }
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
