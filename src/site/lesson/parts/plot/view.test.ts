import { describe, expect, it } from 'vitest'
import { pathOf, viewOf } from './view'

const points = (path: string) => [...path.matchAll(/[ML](\S+) ([^ML]+)/g)].map(([, x, y]) => [Number(x), Number(y)] as const)
const sampled = (at: (x: number) => number, to = 220) => Array.from({ length: to + 1 }, (_, i) => [i, at(i)] as [number, number])

/** How far the drawn line is from a sample, straight up or down. */
function off(path: string, [x, y]: readonly [number, number]): number {
  const kept = points(path)
  const i = Math.max(1, kept.findIndex(([at]) => at >= x))
  const [ax, ay] = kept[i - 1]!, [bx, by] = kept[i]!
  return Math.abs(ay + ((by - ay) * (x - ax)) / (bx - ax) - y)
}

describe('A curve as a path', () => {
  it('is two points for a straight line', () => {
    expect(points(pathOf(sampled(x => 3 * x - 7)))).toEqual([[0, -7], [220, 653]])
  })

  it('passes every sample of a bend closer than an eye can see, with far fewer points', () => {
    const wave = sampled(x => 40 * Math.sin(x / 40))
    const path = pathOf(wave)
    expect(points(path).length).toBeLessThan(120)
    for (const sample of wave) expect(off(path, sample)).toBeLessThan(0.05)
  })

  it('keeps a corner and a step straight up', () => {
    expect(points(pathOf([[0, 0], [1, 1], [2, 2], [3, 1], [4, 0]]))).toEqual([[0, 0], [2, 2], [4, 0]])
    expect(points(pathOf([[0, 0], [1, 0], [1, 5], [2, 5]]))).toEqual([[0, 0], [1, 0], [1, 5], [2, 5]])
  })

  it('gives a figure on a low screen the room that its axes leave free', () => {
    const [x, y, sheet] = [{ min: 0, max: 15 }, { min: 0, max: 11 }, { width: 351, height: 176 }]
    const [usual, low] = [viewOf(x, y, sheet), viewOf(x, y, sheet, true, {}, true, 28)]
    expect(low.scale[0]).toBeGreaterThan(usual.scale[0] * 1.05)
    expect(sheet.height - low.bottom).toBeGreaterThanOrEqual(28)
  })
})
