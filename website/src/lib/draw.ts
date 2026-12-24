import { buildPixelPalette, type RGB } from '../../../src/site/pixelCards/palette'
import type { PixelStage } from '../../../src/site/pixelCards/stage'

export function hash(n: number): number {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return v - Math.floor(v)
}

/** A pixel star of five points, turning. */
export function goldStar(s: PixelStage, cx: number, cy: number, r: number, turn: number, gold: readonly RGB[], z: number): void {
  const wedge = (Math.PI * 2) / 5
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) {
    for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      const dx = x - cx
      const dy = y - cy
      const a = (((Math.atan2(dy, dx) - turn) % wedge) + wedge) % wedge
      const reach = r * (0.48 + 0.52 * Math.pow(Math.abs(Math.cos(a - wedge / 2)), 7))
      if (Math.hypot(dx, dy) > reach) continue
      const tone = dx + dy < -r * 0.3 ? 4 : dx + dy < r * 0.4 ? 3 : 2
      s.plot3D(x, y, z, gold[tone]!, 6, 3)
    }
  }
}

/** The dark line round every object. */
export function outline(s: PixelStage, dark: boolean): void {
  const pal = buildPixelPalette('indigo', dark)
  const { w, h, mask, shade } = s
  const line: [at: number, shade: number][] = []
  for (let y = 1; y < h - 1; y++) {
    const row = y * w
    for (let x = 1; x < w - 1; x++) {
      const i = row + x
      if (mask[i] !== 0) continue
      let best = -1
      for (const near of [i - 1, i + 1, i - w, i + w]) {
        const m = mask[near]!
        if (m !== 0 && m !== 4 && m !== 8) best = Math.max(best, shade[near]!)
      }
      if (best >= 0) line.push([i, best])
    }
  }
  const p = s.pixels
  const darkCol = pal.ramp[0]
  const midCol = pal.ramp[1]
  for (const [at, shade] of line) {
    const o = at * 4
    const c = shade >= 5 ? midCol : darkCol
    p[o] = c[0]
    p[o + 1] = c[1]
    p[o + 2] = c[2]
    p[o + 3] = 255
  }
}
