import { buildPixelPalette, mixRgb, type RGB } from '../../../src/site/pixelCards/palette'
import { bayer, PixelStage } from '../../../src/site/pixelCards/stage'
import { goldStar, hash, outline, sky, stars } from '../../../src/site/welcome/signInScenes'
import { frontUp, hillUp, SCENES, type Shape } from './world'

/** The app's landscape by day and by night, and two other worlds. */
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

/** What the ground turns into further down. The page under the landscape uses the same two colours (Under.astro). */
const DEEP: Record<'day' | 'night', RGB> = { day: [16, 46, 50], night: [9, 7, 24] }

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
    sky: [[62, 26, 40], [104, 42, 46], [158, 72, 54], [212, 120, 78], [246, 180, 124]],
    grid: [[255, 220, 190], 0.07],
    far: [170, 82, 62],
    hill: [140, 56, 46],
    hillLip: [226, 128, 88],
    near: [68, 26, 30],
    nearLip: [196, 92, 66],
  },
}

export const topColour = (look: Look) => `rgb(${PAINT[look].sky[0]!.join(' ')})`

/** The top of the sky's colours; above it the first colour goes on, so the picture can stand in a window of any height. */
const SKY_TOP = 240
const SKY_FOOT = 78

export function drawLand(look: Look, shape: Shape): PixelStage {
  const scene = SCENES[shape]
  const { w, h } = scene
  const mid = w / 2
  const s = new PixelStage(w, h)
  const paint = PAINT[look]
  const pal = buildPixelPalette('violet', look !== 'day')
  const y = (up: number) => h - Math.round(up)
  const wide = shape === 'wide'

  for (let row = 0; row <= y(SKY_TOP); row++) for (let x = 0; x < w; x++) s.setBgPixel(x, row, paint.sky[0]!)
  sky(s, y(SKY_TOP), y(SKY_FOOT), paint.sky)
  const [grid, faint] = paint.grid
  for (let up = SKY_FOOT; up < h; up += 10) for (let x = 0; x < w; x += 2) s.blendBgPixel(x, y(up), grid, faint)
  for (let x = mid % 10; x < w; x += 10) for (let row = 0; row < y(SKY_FOOT); row += 2) s.blendBgPixel(x, row, grid, faint)

  const orb = wide ? { x: mid + 120, y: y(131), r: 17 } : { x: mid + 30, y: y(155), r: 13 }
  if (look === 'day') {
    s.drawGlow(orb.x, orb.y, orb.r * 4, [255, 236, 170], 0.7)
    s.drawSphere3D(orb.x, orb.y, 0, orb.r, pal.gold, { glossy: false })
  } else {
    if (look !== 'mars') stars(s, 1.4, wide ? 420 : 150, y(SKY_FOOT + 6), [255, 246, 220], (x, row) => Math.hypot(x - orb.x, row - orb.y) > orb.r + 3)
    if (look === 'night') {
      s.drawGlow(orb.x, orb.y, orb.r * 3, [120, 110, 220], 0.5)
      s.drawSphere3D(orb.x, orb.y, 0, orb.r, pal.ivory, { glossy: false, rimColor: WHITE })
    } else if (look === 'moon') {
      // The Earth, hanging where the Moon hangs at home.
      const sea: RGB[] = [[14, 30, 92], [24, 60, 160], [44, 104, 214], [96, 158, 244], [190, 224, 255]]
      const ground: RGB[] = [[18, 60, 50], [34, 104, 70], [70, 156, 90], [140, 204, 120], [220, 240, 190]]
      s.drawGlow(orb.x, orb.y, orb.r * 2.4, [70, 120, 255], 0.5)
      s.drawSphere3D(orb.x, orb.y, 0, orb.r, sea, { glossy: true, rimColor: [200, 226, 255] })
      const cover = new PixelStage(w, h)
      cover.drawSphere3D(orb.x, orb.y, 0, orb.r, ground, { glossy: false })
      for (let dy = -orb.r; dy <= orb.r; dy++)
        for (let dx = -orb.r; dx <= orb.r; dx++) {
          const [px, py] = [Math.round(orb.x + dx), Math.round(orb.y + dy)]
          if (px < 0 || px >= w || Math.hypot(dx, dy) > orb.r - 0.5) continue
          const [u, v] = [dx / orb.r, dy / orb.r]
          const lands = Math.sin(u * 4.1 + 1) * Math.cos(v * 3.3 - u * 1.4) + Math.sin(u * 9 - v * 7) * 0.32
          const at = (py * w + px) * 4
          if (lands > 0.5) s.setBgPixel(px, py, [cover.pixels[at]!, cover.pixels[at + 1]!, cover.pixels[at + 2]!])
          else if (Math.sin(v * 9 + u * 2.6) > 0.86) s.setBgPixel(px, py, [226, 240, 255])
        }
    } else {
      s.drawGlow(orb.x, orb.y, orb.r * 3, [255, 224, 180], 0.55)
      s.drawSphere3D(orb.x, orb.y, 0, orb.r * 0.55, [[255, 214, 160], [255, 232, 190], [255, 246, 222]], { glossy: false })
    }
    outline(s, true)
  }
  // Nothing passes behind the sun: what is drawn from here on stands in front of it.
  s.clear()

  const fill = (top: (x: number) => number, colour: RGB, lip: RGB | null, shade?: RGB) => {
    for (let x = 0; x < w; x++) {
      const from = y(top(x - mid))
      for (let row = from; row < h; row++) {
        const deep = (row - from - 6) / 34
        s.setBgPixel(x, row, shade && deep > bayer(x, row) ? shade : colour)
      }
      if (lip) s.setBgPixel(x, from, lip)
    }
  }
  fill(x => 92 + Math.sin(x * 0.05 + 1.3) * 5 + Math.sin(x * 0.115 + 2.6) * 2, paint.far, null)
  fill(x => hillUp(scene, x), paint.hill, paint.hillLip, mixRgb(paint.hill, paint.near, 0.35))
  if (look === 'moon' || look === 'mars') craters(s, wide, y, x => hillUp(scene, x - mid), mixRgb(paint.hill, paint.near, 0.5), paint.hillLip)
  fill(x => frontUp(scene, x), mixRgb(paint.near, paint.nearLip, 0.1), paint.nearLip, paint.near)
  // The foot is one flat colour, which the next part of the page goes on from.
  for (let row = h - 4; row < h; row++) for (let x = 0; x < w; x++) s.setBgPixel(x, row, paint.near)
  if (look === 'day' || look === 'night') grass(s, w, x => y(frontUp(scene, x - mid)), look === 'night')

  slingshot(s, mid + scene.seat, y(frontUp(scene, scene.seat)), look === 'day')
  outline(s, look !== 'day')
  return s
}

function craters(s: PixelStage, wide: boolean, y: (up: number) => number, top: (x: number) => number, dark: RGB, lit: RGB): void {
  for (let i = 0; i < (wide ? 26 : 9); i++) {
    const cx = Math.floor(hash(i + 11) * s.w)
    const cy = y(top(cx) - 9 - hash(i + 51) * 34)
    const r = 3 + hash(i + 91) * 7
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

/** The ground under the landscape, from its foot down to the dark, with a few stones in it. It repeats sideways. */
export function drawSoil(look: 'day' | 'night'): PixelStage {
  const [w, h] = [240, 120]
  const s = new PixelStage(w, h)
  const [top, low] = [PAINT[look].near, DEEP[look]]
  const mids = [0, 0.34, 0.67, 1].map(t => mixRgb(top, low, t))
  const wave = (x: number, turns: number, turn: number) => Math.sin((x / w) * Math.PI * 2 * turns + turn)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const deep = y / (h / 3.8) + wave(x, 1, 0.6) * 0.16 + wave(x, 3, 2) * 0.06 - 0.35
      const step = Math.max(0, Math.min(2.99, deep))
      const [band, past] = [Math.floor(step), step % 1]
      s.setBgPixel(x, y, mids[band + (past > 0.72 && (past - 0.72) / 0.28 > bayer(x, y) ? 1 : 0)]!)
    }
  for (let y = h - 3; y < h; y++) for (let x = 0; x < w; x++) s.setBgPixel(x, y, low)
  for (let i = 0; i < 11; i++) {
    const [cx, cy, r] = [8 + Math.floor(hash(i + 7) * (w - 16)), 14 + Math.floor(hash(i + 77) * 44), 2.4 + hash(i + 177) * 3]
    for (let dy = -6; dy <= 6; dy++)
      for (let dx = -7; dx <= 7; dx++) {
        const d = Math.hypot(dx / (r * 1.35), dy / r)
        if (d < 1) s.setBgPixel(cx + dx, cy + dy, mixRgb(PAINT[look].near, dy < 1 ? PAINT[look].nearLip : low, d > 0.62 && dy < 0 ? 0.4 : dy < 1 ? 0.2 : 0.55))
      }
  }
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
