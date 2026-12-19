import { describe, expect, it } from 'vitest'
import { Art } from '../sema/pixel/art'
import { eyeSprite, paintEyes } from '../sema/pixel/renderer'
import { SKINS } from '../sema/pixel/shade'

const skin = SKINS.blueberry!

/** Paints a pair of eyes of the given sizes side by side and returns where the white and the purple landed. */
function paint(...sizes: [number, number][]) {
  const art = new Art(40, 20)
  const eyes = sizes.map(([w, h], i) => eyeSprite(w, h).cells.map(([x, y]) => [x + 2 + i * 18, y + 2] as [number, number]))
  paintEyes(art, eyes, skin)
  const at = (x: number, y: number) => art.cells[y * art.w + x]
  const of = (colour: string) => eyes.map(cells => cells.filter(([x, y]) => at(x, y) === colour))
  return { at, white: of(skin.glint), iris: of(skin.iris) }
}

describe('the colours of an eye', () => {
  it('has one shine at most, and nothing but dark eye on its outline, at every size', () => {
    for (let w = 2; w <= 10; w++) for (let h = 2; h <= 14; h++) {
      const { at, white, iris } = paint([w, h], [w, h])
      for (const cells of white) {
        const rows = new Set(cells.map(c => c[1])), columns = new Set(cells.map(c => c[0]))
        expect([0, 1, 4], `${w}x${h}`).toContain(cells.length)
        expect(Math.max(rows.size, columns.size), `${w}x${h}`).toBeLessThanOrEqual(2)
      }
      for (const [x, y] of [...white, ...iris].flat()) {
        for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) expect(at(x + i!, y + j!), `${w}x${h}`).toBeTruthy()
      }
    }
  })

  it('leaves small eyes solid dark', () => {
    for (const size of [[2, 6], [3, 3], [3, 4]] as [number, number][]) expect(paint(size, size).white.flat()).toEqual([])
  })

  it('shines in both upright eyes or in neither, and a squinted eye does not count', () => {
    expect(paint([4, 8], [2, 6]).white.flat()).toEqual([])
    expect(paint([4, 8], [4, 2]).white[0]).toHaveLength(1)
  })
})
