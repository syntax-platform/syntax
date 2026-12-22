import { buildPixelPalette, mixRgb, type RGB } from '../../../src/site/pixelCards/palette'
import { bayer, PixelStage } from '../../../src/site/pixelCards/stage'
import { goldStar, hash, outline, sky, stars } from '../../../src/site/welcome/signInScenes'
import { groundUp, hillUp, knollUp, LANDS, SEAT_UP, type Shape } from './world'

/** The app's landscape by day and by night, and two others with the same ground, so only what pulls is different. */
export type Look = 'day' | 'night' | 'moon' | 'mars'
export type Thing = 'star' | 'ball' | 'anvil'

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

export const nearColour = (look: Look) => `rgb(${PAINT[look].near.join(' ')})`
export const topColour = (look: Look) => `rgb(${PAINT[look].sky[0]!.join(' ')})`

/** The top of the sky's colours; above it the first colour goes on, so the picture can stand in a window of any height. */
const SKY_TOP = 226
const SKY_FOOT = 80

export function drawLand(look: Look, shape: Shape): PixelStage {
  const land = LANDS[shape]
  const { w, h } = land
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

  const orb = wide ? { x: mid + 132, y: y(184), r: 16 } : { x: mid + 6, y: y(92), r: 10 }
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
  fill(x => 87 + Math.sin(x * 0.05 + 1.3) * 5 + Math.sin(x * 0.115 + 2.6) * 2, paint.far, null)
  fill(x => hillUp(land, x), paint.hill, paint.hillLip, mixRgb(paint.hill, paint.near, 0.35))
  if (look === 'moon' || look === 'mars') craters(s, wide, y, x => hillUp(land, x - mid), mixRgb(paint.hill, paint.near, 0.5), paint.hillLip)
  fill(x => knollUp(land, x), mixRgb(paint.near, paint.nearLip, 0.1), paint.nearLip, paint.near)
  // The foot is one flat colour, which the next part of the page goes on from.
  for (let row = h - 4; row < h; row++) for (let x = 0; x < w; x++) s.setBgPixel(x, row, paint.near)
  if (look === 'day' || look === 'night') grass(s, w, x => y(knollUp(land, x - mid)), look === 'night')

  flag(s, mid + land.flag, y(groundUp(land, land.flag)), pal)
  slingshot(s, mid + land.seat, y(SEAT_UP), look === 'day')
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

function flag(s: PixelStage, x: number, foot: number, pal: ReturnType<typeof buildPixelPalette>): void {
  for (let up = 0; up <= 19; up++) for (const dx of [0, 1]) s.plot3D(x + dx, foot - up, 10, pal.ivory[dx ? 1 : 3], 4, 2)
  for (let i = 0; i < 8; i++) for (let dx = 2; dx <= 11 - Math.abs(i - 3.5); dx++) s.plot3D(x + dx, foot - 19 + i, 10, pal.accent[i < 4 ? 3 : 2], 5, 2)
}

/** Its two arms reach up to either side of the star, `HOLD` above the ground. */
function slingshot(s: PixelStage, x: number, foot: number, day: boolean): void {
  const wood: RGB[] = day ? [[104, 58, 34], [156, 92, 50], [206, 136, 78]] : [[92, 52, 60], [142, 84, 82], [198, 132, 112]]
  for (let up = -2; up <= 5; up++) for (let dx = -1; dx <= 1; dx++) s.plot3D(x + dx, foot - up, 20, wood[1 - dx]!, 3, 2)
  for (const side of [-1, 1])
    for (let i = 0; i <= 10; i++) {
      const out = Math.round(Math.min(8, 1 + i * 1.5))
      for (const dx of [0, 1]) s.plot3D(x + side * out + dx, foot - 5 - i, 20, wood[side < 0 ? 2 - dx : 1 - dx]!, 3, 2)
    }
}

/** The order the pictures shade in, as a strip that goes from solid to nothing: each pixel four of the screen's. */
export function drawMelt(): PixelStage {
  const s = new PixelStage(16, 192)
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (y / s.h < bayer(x >> 2, y >> 2)) s.setBgPixel(x, y, WHITE)
  return s
}

const ANVIL = [
  '................',
  '.44444444444433.',
  '3333333333333332',
  '.222222222222221',
  '...22222222221..',
  '.....222221.....',
  '.....222221.....',
  '....22222221....',
  '..333333333332..',
  '..222222222221..',
]

export const THING_SIZE = 18

/** A thing to throw, alone on see-through ground, in a square a little bigger than itself. */
export function drawThing(thing: Thing): PixelStage {
  const s = new PixelStage(THING_SIZE, THING_SIZE)
  const pal = buildPixelPalette('violet', false)
  const c = (THING_SIZE - 1) / 2
  if (thing === 'star') goldStar(s, c, c, 8, Math.PI * 0.3, pal.gold, 0)
  else if (thing === 'ball') {
    const skin: RGB[] = [[126, 48, 22], [184, 78, 30], [230, 118, 46], [250, 160, 84], [255, 208, 150]]
    s.drawSphere3D(c, c, 0, 7, skin, { glossy: true })
    for (let y = 0; y < THING_SIZE; y++)
      for (let x = 0; x < THING_SIZE; x++) {
        const [dx, dy] = [x - c, y - c]
        if (Math.hypot(dx, dy) > 6.6) continue
        const seam = Math.abs(dx) < 0.6 || Math.abs(dy) < 0.6 || Math.abs(Math.hypot(Math.abs(dx) - 8.6, dy) - 5) < 0.55
        if (seam) s.plot3D(x, y, 50, [74, 30, 24], 2, 1)
      }
  } else {
    const iron: RGB[] = [[30, 32, 44], [54, 58, 76], [86, 92, 114], [128, 136, 160], [196, 204, 222]]
    ANVIL.forEach((row, y) => [...row].forEach((tone, x) => tone !== '.' && s.plot3D(x + 1, y + 4, 0, iron[Number(tone)]!, 3, 1)))
  }
  outline(s, true)
  return s
}
