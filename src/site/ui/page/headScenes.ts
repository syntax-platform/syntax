import { buildPixelPalette, mixRgb, type RGB, type SyntaxHue } from '../../pixelCards/palette'
import { bayer, PixelStage } from '../../pixelCards/stage'

/*
 * TRIAL (trial/page-heads): the small pixel worlds behind a page's name, drawn in the course pictures' own style: one
 * light from the upper left, hue-shifted ramps, a drafting grid on a deep wall. The things stand on the right, so the
 * name has calm ground on the left.
 */

export type HeadScene = 'library' | 'settings'

/** CSS pixels to one art pixel. */
export const HEAD_PX = 4

export function headPalette(hue: SyntaxHue, dark: boolean) {
  return buildPixelPalette(hue, dark)
}

function wall(s: PixelStage, hue: SyntaxHue, dark: boolean, floor: number): void {
  const pal = buildPixelPalette(hue, dark)
  for (let y = 0; y < s.h; y++) {
    const f = y / Math.max(1, floor)
    for (let x = 0; x < s.w; x++) {
      // Lit from the upper left: lighter there, deeper to the lower right.
      const light = 1 - Math.min(1, (x / s.w) * 0.55 + f * 0.6)
      const c = y < floor ? (light > 0.5 + (bayer(x, y) - 0.5) * 0.25 ? pal.wallLit : light > 0.18 + (bayer(x, y) - 0.5) * 0.25 ? pal.wallMid : pal.wallDeep) : y === floor ? pal.floorLit : pal.floorMid
      s.setBgPixel(x, y, c)
      if (y < floor && (x % 8 === 0 || y % 8 === 0)) s.blendBgPixel(x, y, pal.gridLine, x % 32 === 0 || y % 32 === 0 ? 0.5 : 0.28)
    }
  }
}

function drawLibrary(s: PixelStage, dark: boolean): void {
  const floor = s.h - 7
  wall(s, 'violet', dark, floor)
  const pal = buildPixelPalette('violet', dark)
  const amber = buildPixelPalette('amber', dark)
  const left = Math.round(s.w * 0.52)
  const right = s.w - 10
  s.drawGlow((left + right) / 2, floor * 0.55, (right - left) * 0.55, dark ? [150, 110, 255] : [255, 236, 255], dark ? 0.35 : 0.45)
  // The shelf the books stand on.
  s.drawBevelBox3D(left - 4, floor - 3, right - left + 8, 3, 2, 2, 2, amber.ramp, { radius: 1 })
  const hues: SyntaxHue[] = ['rose', 'amber', 'green', 'sky', 'teal', 'coral', 'indigo', 'emerald', 'orange', 'plum', 'blue']
  const top = Math.max(4, Math.round(floor * 0.18))
  let x = left
  let i = 0
  while (x < right - 8) {
    if (i === 4) {
      // A course tile standing face out among the books.
      const tile = buildPixelPalette('blue', dark)
      const th = Math.round((floor - 3 - top) * 0.8)
      s.drawBevelBox3D(x + 1, floor - 3 - th, th, th, 2, 2, 12, tile.ramp, { radius: 3 })
      s.drawSphere3D(x + 1 + th / 2, floor - 3 - th / 2, 40, Math.max(2, th * 0.22), amber.gold, { glossy: true })
      x += th + 5
      i++
      continue
    }
    const book = buildPixelPalette(hues[i % hues.length]!, dark)
    const bw = 4 + ((i * 7) % 3)
    const bh = Math.round((floor - 3 - top) * (0.62 + ((i * 37) % 10) / 26))
    s.drawBevelBox3D(x, floor - 3 - bh, bw, bh, 2, 2, 4 + i, book.ramp, { radius: 1 })
    for (let bx = x + 1; bx < x + bw - 1; bx++) {
      s.plot3D(bx, floor - 3 - bh + 3, 30 + i, book.gold[3]!, 4, 3)
      s.plot3D(bx, floor - 6, 30 + i, book.gold[2]!, 4, 3)
    }
    x += bw + 1
    i++
  }
  s.drawSparkle(left - 6, top + 2, 2, amber.gold[4]!, amber.gold[2]!)
  s.drawSparkle(right - 2, top, 2, pal.ivory[4]!, pal.ivory[2]!)
  s.applySelOut(pal)
}

function drawSettings(s: PixelStage, dark: boolean): void {
  const floor = s.h - 7
  wall(s, 'blue', dark, floor)
  const pal = buildPixelPalette('blue', dark)
  const amber = buildPixelPalette('amber', dark)
  const r = Math.max(4, Math.round(floor * 0.16))
  const x0 = Math.round(s.w * 0.55)
  const x1 = s.w - 3 * r - 12
  s.drawGlow((x0 + s.w) / 2, floor * 0.5, (s.w - x0) * 0.55, dark ? [110, 150, 255] : [235, 245, 255], dark ? 0.35 : 0.45)
  // Three sliders, each set to its own place.
  const rows = [0.28, 0.52, 0.76].map(f => Math.round(floor * f))
  const at = [0.72, 0.3, 0.52]
  rows.forEach((y, i) => {
    s.drawTubeLine(x0, y, x1, y, 1.5, pal.ivory, 4)
    const kx = Math.round(x0 + (x1 - x0) * at[i]!)
    s.drawTubeLine(x0, y, kx, y, 1.6, amber.gold, 6)
    s.drawSphere3D(kx, y, 20, Math.max(2.5, r * 0.55), pal.ivory, { glossy: true })
  })
  // A dial beside them, its mark turned to the right.
  const cx = s.w - r - 8
  const cy = Math.round(floor * 0.52)
  s.drawSphere3D(cx, cy, 10, r * 1.25, pal.ramp, { glossy: true })
  s.drawSphere3D(cx + r * 0.5, cy - r * 0.5, 30, Math.max(1.5, r * 0.3), amber.gold, { glossy: true })
  s.drawSparkle(x0 - 6, Math.round(floor * 0.2), 2, amber.gold[4]!, amber.gold[2]!)
  s.applySelOut(pal)
}

const DRAW: Record<HeadScene, (s: PixelStage, dark: boolean) => void> = { library: drawLibrary, settings: drawSettings }

export function renderHeadScene(s: PixelStage, scene: HeadScene, dark: boolean): void {
  s.clear()
  s.oy = 0
  DRAW[scene](s, dark)
}

/** The scene's deep ground and the lighter wall, for the plate around the picture. */
export function headColours(hue: SyntaxHue, dark: boolean): { deep: string; mid: string; lit: string } {
  const pal = buildPixelPalette(hue, dark)
  const css = (c: RGB) => `rgb(${c[0]} ${c[1]} ${c[2]})`
  return { deep: css(mixRgb(pal.wallDeep, [0, 0, 0], 0.2)), mid: css(pal.wallMid), lit: css(pal.wallLit) }
}
