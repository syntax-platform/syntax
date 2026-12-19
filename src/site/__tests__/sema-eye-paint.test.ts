import { describe, expect, it } from 'vitest'
import { eyeSprite, inkEyes, type Cell } from '../sema/pixel/faceSprites'

/** A pair of eyes of the given sizes, and where the white and the violet landed in each. */
function paint(...sizes: [number, number][]) {
  const eyes = inkEyes(sizes.map(([w, h]) => eyeSprite(w, h)))
  const of = (ink: string) => eyes.map(cells => cells.filter(c => c[2] === ink).map(([x, y]): Cell => [x, y]))
  return { has: (eye: number, x: number, y: number) => eyes[eye]!.some(c => c[0] === x && c[1] === y), white: of('glint'), iris: of('iris') }
}

describe('the colours of an eye', () => {
  it('has one shine at most, and nothing but dark eye on its outline, at every size', () => {
    for (let w = 2; w <= 10; w++) for (let h = 2; h <= 14; h++) {
      const { has, white, iris } = paint([w, h], [w, h])
      for (const cells of white) {
        const rows = new Set(cells.map(c => c[1])), columns = new Set(cells.map(c => c[0]))
        expect([0, 1, 4], `${w}x${h}`).toContain(cells.length)
        expect(Math.max(rows.size, columns.size), `${w}x${h}`).toBeLessThanOrEqual(2)
      }
      for (const eye of [0, 1]) for (const [x, y] of [...white[eye]!, ...iris[eye]!]) {
        for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) expect(has(eye, x + i!, y + j!), `${w}x${h}`).toBe(true)
      }
    }
  })

  it('is never empty once it is three pixels wide and tall, and solid dark at two', () => {
    expect(paint([2, 6], [2, 6]).white.flat()).toEqual([])
    for (const size of [[3, 4], [3, 5], [4, 3], [5, 3], [5, 4]] as [number, number][]) for (const white of paint(size, size).white) expect(white, `${size}`).toHaveLength(1)
  })

  it('shines in both eyes or in neither', () => {
    expect(paint([4, 8], [2, 6]).white.flat()).toEqual([])
    expect(paint([4, 8], [4, 3]).white.map(w => w.length)).toEqual([1, 1])
  })
})
