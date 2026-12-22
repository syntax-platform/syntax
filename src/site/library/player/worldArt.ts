import { buildPixelPalette, mixRgb, type PixelPalette, type RGB, type SyntaxHue } from '../../pixelCards/palette'
import { renderPixelScene, type SceneId } from '../../pixelCards/scenes'
import { PixelStage, STAGE_H, STAGE_W } from '../../pixelCards/stage'

/** CSS pixels to one art pixel, as in Home's pictures, so a world is made of the same squares as the one you came from. */
export const ART_PX = 4

const BLACK: RGB = [8, 9, 18]
const WHITE: RGB = [255, 255, 255]
/** The light at the foot of every day, whatever its course's colour, as over Home. */
const DAWN: RGB = [255, 222, 196]
/** What the air of a day adds to any colour. */
const AIR: RGB = [150, 200, 255]
const STONE: RGB = [128, 134, 156]
const BARK: readonly RGB[] = [[52, 30, 28], [92, 54, 40], [136, 86, 56], [176, 122, 80], [212, 164, 116]]

function hash(n: number): number {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return v - Math.floor(v)
}

export function seedOf(id: string): number {
  let seed = 7
  for (let i = 0; i < id.length; i++) seed = (seed * 31 + id.charCodeAt(i)) % 9973
  return seed
}

function show(canvas: HTMLCanvasElement, stage: PixelStage) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  canvas.width = stage.w
  canvas.height = stage.h
  stage.blit(ctx, ctx.createImageData(stage.w, stage.h))
}

export interface WorldView {
  width: number
  height: number
  /** Where the ground's highest point is, and how large the world is, in CSS pixels. */
  rim: number
  radius: number
  /** The course's thing, which stands on the rim. */
  object: { width: number; height: number }
}

/** The colours between the stops. */
function tones(stops: readonly RGB[], count: number): RGB[] {
  return Array.from({ length: count }, (_, i) => {
    const at = (i / (count - 1)) * (stops.length - 1)
    const low = Math.min(stops.length - 2, Math.floor(at))
    return mixRgb(stops[low]!, stops[low + 1]!, at - low)
  })
}

/** A hill in one colour with light along its edge, its top at `top(x)`. */
function drawHill(s: PixelStage, top: (x: number) => number, face: RGB, edge: RGB) {
  for (let x = 0; x < s.w; x++) {
    const from = Math.round(top(x))
    for (let y = Math.max(0, from); y < s.h; y++) s.setBgPixel(x, y, y === from ? edge : face)
  }
}

/** The sky over a world: its course's colour going to light over the ground, a great sun or moon behind its thing, and hills. */
export function paintSky(canvas: HTMLCanvasElement, view: WorldView, hue: SyntaxHue, dark: boolean, seed: number): void {
  const w = Math.ceil(view.width / ART_PX)
  const h = Math.ceil(view.height / ART_PX)
  const s = new PixelStage(w, h)
  const pal = buildPixelPalette(hue, dark)
  const rim = Math.round(view.rim / ART_PX)
  const deep = mixRgb(pal.ramp[2], [24, 26, 72], 0.3)
  const shades = tones(
    dark
      ? [[10, 11, 26], mixRgb(deep, [12, 13, 32], 0.66), mixRgb(deep, [18, 19, 48], 0.32), mixRgb(pal.ramp[3], [44, 38, 92], 0.4)]
      : [mixRgb(pal.ramp[3], [38, 72, 150], 0.3), mixRgb(pal.ramp[4], AIR, 0.42), mixRgb(mixRgb(pal.ramp[5], AIR, 0.4), WHITE, 0.5), mixRgb(DAWN, WHITE, 0.45), DAWN],
    rim,
  )
  for (let y = 0; y < h; y++) {
    const shade = shades[Math.min(rim - 1, y)]!
    for (let x = 0; x < w; x++) s.setBgPixel(x, y, shade)
  }
  if (dark) {
    for (let i = 0; i < Math.round((w * rim) / 210); i++) {
      const x = hash(seed + i) * w
      const y = hash(seed + i + 101) * rim * 0.86
      const bright = hash(seed + i + 33)
      s.blendBgPixel(x, y, WHITE, 0.24 + bright * 0.6)
      if (bright > 0.93) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) s.blendBgPixel(x + dx, y + dy, WHITE, 0.34)
    }
  }
  // The great light stands on the ground behind the course's thing, so the thing is always seen against it.
  const size = Math.round(Math.min(view.object.height * 0.56, view.width * 0.42) / ART_PX)
  const middle = rim - Math.round(size * 0.78)
  for (let y = -size - 6; y <= size + 6; y++) {
    for (let x = -size - 6; x <= size + 6; x++) {
      const far = Math.hypot(x, y)
      if (far <= size) s.blendBgPixel(w / 2 + x, middle + y, dark ? pal.ramp[6] : WHITE, dark ? 0.13 : 0.5)
      else if (far <= size + 5) s.blendBgPixel(w / 2 + x, middle + y, dark ? pal.ramp[6] : WHITE, dark ? 0.05 : 0.2)
    }
  }
  if (!dark) {
    for (const [i, side] of [-1, 1, -1, 1].entries()) {
      const cx = Math.round(w / 2 + side * (size + 12 + hash(seed + i * 9) * Math.max(6, w / 2 - size - 20)))
      const cy = Math.round(rim * (0.36 + i * 0.09))
      const wide = 7 + Math.floor(hash(seed + i * 13) * 6)
      for (const [dx, dy, half] of [[0, 0, wide], [-1, -1, wide - 2], [2, -2, wide * 0.6], [3, -3, wide * 0.36], [3, -4, wide * 0.2]] as const) {
        for (let x = -Math.round(half); x <= half; x++) s.blendBgPixel(cx + dx + x, cy + dy, WHITE, dy === 0 ? 0.5 : 0.86)
      }
    }
  }
  const bend = (x: number, flat: number) => ((x - w / 2) * (x - w / 2)) / ((view.radius / ART_PX) * flat)
  const light = shades.at(-1)!
  const far = mixRgb(light, pal.ramp[dark ? 1 : 4], dark ? 0.42 : 0.42)
  const near = mixRgb(light, pal.ramp[dark ? 1 : 3], dark ? 0.68 : 0.62)
  drawHill(s, x => rim - 13 + bend(x, 6) + Math.sin(x * 0.045 + seed) * 6 + Math.sin(x * 0.11 + seed * 2) * 2.4, far, mixRgb(far, WHITE, dark ? 0.1 : 0.34))
  drawHill(s, x => rim - 5 + bend(x, 3) + Math.sin(x * 0.06 + seed * 3) * 4 + Math.sin(x * 0.15 + seed) * 1.6, near, mixRgb(near, WHITE, dark ? 0.12 : 0.34))
  show(canvas, s)
}

/** How wide the ground is drawn: the whole of the world down to the foot of the screen, so it can leave as a round thing. */
export function groundWidth(view: WorldView): number {
  const deep = Math.min(view.radius, view.height - view.rim + 40)
  return Math.ceil((2 * Math.sqrt(view.radius ** 2 - (view.radius - deep) ** 2)) / ART_PX / 2) * 2 * ART_PX
}

/** The ground: bare stone at first, and the course's colour spreading through it as its lessons are finished. */
export function paintGround(canvas: HTMLCanvasElement, view: WorldView, hue: SyntaxHue, dark: boolean, grown: number): void {
  const w = groundWidth(view) / ART_PX
  const h = Math.ceil((view.height - view.rim) / ART_PX) + 12
  const s = new PixelStage(w, h)
  const pal = buildPixelPalette(hue, dark)
  const alive = grown === 0 ? 0 : 0.42 + grown * 0.58
  const earth = (stone: number, at: number) => mixRgb(mixRgb(mixRgb(STONE, BLACK, stone), pal.ramp[at]!, 0.16 + alive * 0.84), [14, 15, 34], dark ? 0.4 : 0)
  const lip = mixRgb(mixRgb(mixRgb(STONE, WHITE, 0.4), pal.ramp[5], 0.16 + alive * 0.84), [14, 15, 34], dark ? 0.2 : 0)
  const shades = tones([earth(0.18, 3), earth(0.3, 2), earth(0.46, 1)], 48)
  const r = view.radius / ART_PX
  for (let x = 0; x < w; x++) {
    const dx = x + 0.5 - w / 2
    const top = r - Math.sqrt(Math.max(0, r * r - dx * dx)) + 2
    for (let y = Math.max(0, Math.round(top)); y < h; y++) {
      const deep = y - top
      s.setBgPixel(x, y, deep < 1.5 ? lip : shades[Math.min(shades.length - 1, Math.floor(deep))]!)
    }
  }
  show(canvas, s)
}

const feet = new Map<SceneId, number>()

/** Where a course's thing ends at its foot, as a part of its picture's height, so each one can stand on the ground. */
export function footOf(scene: SceneId, hue: SyntaxHue): number {
  const known = feet.get(scene)
  if (known !== undefined) return known
  const s = new PixelStage()
  s.bare = true
  renderPixelScene(s, scene, buildPixelPalette(hue, false), 1.2, { finished: false, pointerX: null })
  let foot = STAGE_H
  for (; foot > STAGE_H / 2; foot--) {
    let solid = 0
    for (let x = 0; x < STAGE_W; x++) if (s.pixels[((foot - 1) * STAGE_W + x) * 4 + 3] === 255) solid++
    if (solid > 3) break
  }
  feet.set(scene, foot / STAGE_H)
  return foot / STAGE_H
}

export type Growth = 'tree' | 'pine' | 'bush' | 'flowers' | 'crystal' | 'flag'
const GROWN: readonly Growth[] = ['tree', 'flowers', 'pine', 'bush', 'crystal']

/** What grew beside a lesson: always the same for the same lesson, so a world is as you left it. */
export function growthAt(seed: number, index: number, side: number): Growth {
  return GROWN[Math.floor(hash(seed + index * 17 + side * 5) * GROWN.length)]!
}

export const GROWTH_SIZE = { w: 24, h: 28 }

/** One thing standing on the ground, its foot at the middle of the canvas's lowest row. */
export function paintGrowth(canvas: HTMLCanvasElement, kind: Growth, hue: SyntaxHue, dark: boolean): void {
  const { w, h } = GROWTH_SIZE
  const s = new PixelStage(w, h)
  s.bare = true
  s.clear()
  const pal = buildPixelPalette(hue, dark)
  const foot = h - 1
  const mid = w / 2
  const leaf: readonly RGB[] = [pal.ramp[1], pal.ramp[2], pal.ramp[3], pal.ramp[4], pal.ramp[5]]
  const trunk = (tall: number, wide = 1) => {
    for (let y = 0; y < tall; y++) for (let x = -wide; x <= wide; x++) s.plot3D(mid + x, foot - y, 0, BARK[x < 0 ? 3 : x > 0 ? 1 : 2]!, 3)
  }
  if (kind === 'tree') {
    trunk(9)
    s.drawSphere3D(mid - 4, foot - 12, 4, 5, leaf)
    s.drawSphere3D(mid + 4, foot - 12, 3, 5, leaf)
    s.drawSphere3D(mid, foot - 17, 6, 7, leaf)
  } else if (kind === 'pine') {
    trunk(5)
    for (let tier = 0; tier < 3; tier++) {
      const base = foot - 4 - tier * 6
      for (let y = 0; y < 9; y++) {
        const half = Math.round((8 - y) * (0.95 - tier * 0.14))
        for (let x = -half; x <= half; x++) s.plot3D(mid + x, base - y, 2 + tier, leaf[x < -half * 0.3 ? 4 : x < half * 0.4 ? 2 : 1]!, x < 0 ? 5 : 2)
      }
    }
  } else if (kind === 'bush') {
    s.drawSphere3D(mid - 5, foot - 3, 1, 4, leaf)
    s.drawSphere3D(mid + 4, foot - 3, 2, 4.5, leaf)
    s.drawSphere3D(mid, foot - 5, 3, 5.5, leaf)
    for (const [x, y] of [[-4, -5], [1, -8], [5, -4]] as const) s.plot3D(mid + x, foot + y, 20, pal.gold[3], 6)
  } else if (kind === 'flowers') {
    for (const [x, tall, tone] of [[-6, 7, pal.accent], [0, 11, pal.gold], [6, 6, pal.ivory]] as const) {
      for (let y = 0; y < tall; y++) s.plot3D(mid + x, foot - y, 0, leaf[1]!, 2)
      s.plot3D(mid + x + 1, foot - 2, 0, leaf[3]!, 3)
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]] as const) s.plot3D(mid + x + dx, foot - tall + dy, 2, tone[dy < 0 ? 4 : 3]!, 5)
      s.plot3D(mid + x, foot - tall, 3, tone[1]!, 5)
    }
  } else if (kind === 'crystal') {
    for (const [x, tall, half] of [[-5, 9, 2], [5, 7, 2], [0, 16, 3]] as const) {
      for (let y = 0; y < tall; y++) {
        const wide = y > tall - half - 1 ? tall - y - 1 : half
        for (let k = -wide; k <= wide; k++) s.plot3D(mid + x + k, foot - y, half, pal.accent[k < 0 ? 4 : k === 0 ? 3 : 2]!, k < 0 ? 6 : 3)
      }
    }
  } else {
    for (let y = 0; y < 22; y++) s.plot3D(mid - 5, foot - y, 0, pal.ivory[y % 7 === 6 ? 2 : 4], 4)
    for (let y = 0; y < 9; y++) {
      const reach = y < 5 ? 4 + y * 2 : 20 - y * 2
      for (let x = 1; x <= reach; x++) s.plot3D(mid - 5 + x, foot - 21 + y, 1, pal.gold[y < 4 ? 3 : 2], 5)
    }
  }
  s.applySelOut(pal as PixelPalette)
  show(canvas, s)
}
