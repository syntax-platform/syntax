import type { PixelPalette, RGB } from './palette'
import type { PixelStage } from './stage'

/** A course's own picture: "sculpted:guillotine-in-red" (packages/course/src/pictures.ts says which there are). */
export type Sculpted = `sculpted:${string}`
export const isSculpted = (scene: string): scene is Sculpted => scene.startsWith('sculpted:')

/** As wide and as high as a shape is kept (scripts/shapes.mjs): a bit for each pixel, standing on the lower edge. */
const SHAPE = 52
type Shape = Uint8Array

const shapes = new Map<string, Shape>()
const parts = (scene: Sculpted) => /^sculpted:(.+)-in-([a-z]+)$/.exec(scene)?.slice(1) ?? ['', '']

/** Whether it can be drawn now. */
export const shapeHere = (scene: Sculpted) => shapes.has(parts(scene)[0]!)

/** Gets its shape, for a picture that is on the page. It rejects when there is none, or no way to get it. */
export async function getShape(scene: Sculpted): Promise<void> {
  const name = parts(scene)[0]!
  const { files } = await import('./shapeFiles')
  const text = await files[`./shapes/${[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 256}.txt`]?.()
  const kept = text?.split('\n').find(line => line.startsWith(`${name} `))
  if (!kept) throw new Error(`No shape called ${name}`)
  shapes.set(name, shapeOf(kept.slice(name.length + 1)))
}

/** Eight bits to a byte, as text. */
function shapeOf(kept: string): Shape {
  const bytes = atob(kept)
  const bits = new Uint8Array(SHAPE * SHAPE)
  for (let i = 0; i < bits.length; i++) bits[i] = (bytes.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1
  return bits
}

type Ramp = readonly [RGB, RGB, RGB, RGB, RGB]
/** What it is made of, from its shadow to its shine. White and gold are the drawn scenes' own. */
const STUFF: Record<string, Ramp> = {
  red: [[104, 16, 40], [168, 30, 56], [226, 58, 78], [255, 124, 128], [255, 216, 212]],
  green: [[14, 70, 58], [24, 116, 74], [58, 172, 88], [140, 220, 112], [232, 252, 190]],
  blue: [[24, 40, 116], [38, 78, 184], [66, 132, 236], [132, 190, 255], [222, 242, 255]],
  brown: [[72, 34, 28], [122, 64, 40], [176, 106, 62], [222, 160, 102], [255, 226, 180]],
}

/**
 * Sculpts a flat drawing: thick, lit from the upper left like the drawn scenes, its lines raised and what lies between
 * them sunk and darker. It stands on the stage's floor with its shadow.
 */
export function drawSculpture(s: PixelStage, pal: PixelPalette, scene: Sculpted): void {
  const [name, stuff] = parts(scene) as [string, string]
  const bits = shapes.get(name)
  if (!bits) return
  s.drawStudioBackdrop(pal, 57)
  const raised = STUFF[stuff] ?? (stuff === 'gold' ? pal.gold : pal.ivory)
  const sunk: Ramp = [raised[0], raised[0], raised[1], raised[1], raised[2]]
  const X = Math.round((s.w - SHAPE) / 2) - 1
  const Y = 10
  const DEEP = 4

  // Outside is what can be reached from the edge without crossing a line; the rest is the thing itself.
  const wide = SHAPE + 2
  const outside = new Uint8Array(wide * wide)
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < SHAPE && y < SHAPE && bits[y * SHAPE + x] === 1
  const todo = [0]
  outside[0] = 1
  const reach = (x: number, y: number) => {
    const at = y * wide + x
    if (x < 0 || y < 0 || x >= wide || y >= wide || outside[at] || on(x - 1, y - 1)) return
    outside[at] = 1
    todo.push(at)
  }
  while (todo.length) {
    const at = todo.pop()!, x = at % wide, y = (at / wide) | 0
    reach(x + 1, y); reach(x - 1, y); reach(x, y + 1); reach(x, y - 1)
  }
  const within = (x: number, y: number) => x >= 0 && y >= 0 && x < SHAPE && y < SHAPE && !outside[(y + 1) * wide + x + 1]
  const between = (x: number, y: number) => within(x, y) && !on(x, y)

  let left = SHAPE, right = 0
  for (let i = 0; i < bits.length; i++) if (bits[i]) { left = Math.min(left, i % SHAPE); right = Math.max(right, i % SHAPE) }
  s.drawCastShadow(X + (left + right) / 2 + 3, Y + SHAPE, (right - left) / 2 + 3, 4.6, pal, 0.85)

  for (let deep = DEEP; deep >= 1; deep--)
    for (let y = 0; y < SHAPE; y++)
      for (let x = 0; x < SHAPE; x++) {
        if (!within(x, y) || (within(x - 1, y) && within(x + 1, y) && within(x, y - 1) && within(x, y + 1))) continue
        const top = !within(x, y - 1)
        const px = X + x + deep, py = Y + y - Math.round(deep * 0.6)
        const { color, level } = s.shadeRamp(px, py, top ? [-0.2, -0.9, 0.35] : [0.8, 0.4, 0.3], raised, { ao: top ? 0 : 0.3, dither: 0.2 })
        s.plot3D(px, py, 10 - deep * 0.5, color, level, 1)
      }

  /** How many pixels it goes on this way, up to four: an edge is where that is few. */
  const goesOn = (x: number, y: number, is: (x: number, y: number) => boolean) => {
    for (let r = 1; r < 4; r++) if (!is(x + r, y) || !is(x - r, y) || !is(x, y + r) || !is(x, y - r)) return r
    return 4
  }
  for (let y = 0; y < SHAPE; y++)
    for (let x = 0; x < SHAPE; x++) {
      if (!within(x, y)) continue
      const up = on(x, y)
      const is = up ? on : between
      const slope = up ? 0.3 : -0.12
      const nx = (goesOn(x - 1, y, is) - goesOn(x + 1, y, is)) * slope + (x / SHAPE - 0.5) * 0.5
      const ny = (goesOn(x, y - 1, is) - goesOn(x, y + 1, is)) * slope + (y / SHAPE - 0.5) * 0.5
      const n = Math.hypot(nx, ny, 1)
      const { color, level } = s.shadeRamp(X + x, Y + y, [nx / n, ny / n, 1 / n], up ? raised : sunk, { ao: up ? 0 : 0.1, glossy: up, dither: 0.2 })
      s.plot3D(X + x, Y + y, 12, color, level, 1)
    }
}
