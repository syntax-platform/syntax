import { describe, expect, it } from 'vitest'
import { around, placeLabels, type Label, placeEvenly } from './labels'
import { drawShape } from './shapes'
import type { View } from './view'

it('keeps a rise off the name of the point it ends at', () => {
  const scale = 14, size = 17
  const view = { sx: (x: number) => 100 + x * scale, sy: (y: number) => 100 - y * scale, text: size } as unknown as View
  const shape = { shape: 'rise', at: [[0, 0], [4, -2]], measure: true } as unknown as Parameters<typeof drawShape>[2]
  const labels: Label[] = [{ id: 'Q', text: 'Q', size, spots: [around(156, 128, 24)[1]!] }, ...drawShape('s0', view, shape, shape, false).labels]
  const spots = placeLabels(labels, [], { x1: 0, x2: 360, y1: 0, y2: 260 }, new Map())
  const rise = spots['s0 rise']!
  expect(labels.some(({ text }) => text.startsWith('rise'))).toBe(true)
  expect(Math.abs(rise.y - spots.Q!.y) > size || rise.x > spots.Q!.x + size || rise.anchor === 'end').toBe(true)
})

it('says which labels had to lie over something, and only those', () => {
  const at = (id: string, x: number): Label => ({ id, text: id, size: 12, spots: [{ x, y: 50, anchor: 'middle' }] })
  const spots = placeLabels([at('clear', 40), at('on a point', 120), at('first', 200), at('second', 202)], [{ x: 120, y: 46, r: 4, weight: 20 }], { x1: 0, x2: 300, y1: 0, y2: 100 }, new Map())
  expect(Object.keys(spots).filter(id => spots[id]!.crowded)).toEqual(['on a point', 'second'])
})

it('moves a name off a point when there is room beside it', () => {
  const spots = placeLabels([{ id: 'Q', text: 'Q', size: 12, spots: around(100, 100, 15) }], [{ x: 100, y: 85, r: 4, weight: 20 }, { x: 115, y: 100, r: 4, weight: 20 }], { x1: 0, x2: 200, y1: 0, y2: 200 }, new Map())
  const { x, y } = spots.Q!
  expect(Math.hypot(x - 100, y - 85)).toBeGreaterThan(12)
  expect(Math.hypot(x - 115, y - 100)).toBeGreaterThan(12)
})

it('puts a rise inside its triangle where a line runs past the outside', () => {
  const scale = 36
  const view = { sx: (x: number) => 100 + x * scale, sy: (y: number) => 100 - y * scale, text: 15 } as unknown as View
  const shape = { shape: 'rise', at: [[0, 0], [4, -2]], measure: true } as unknown as Parameters<typeof drawShape>[2]
  const along = Array.from({ length: 40 }, (_, i) => ({ x: 100 + i * 0.1 * scale, y: 100 + i * 0.05 * scale, r: 4, weight: 6 }))
  const steep = Array.from({ length: 40 }, (_, i) => ({ x: 100 + (3 + i * 0.1) * scale, y: 100 - (2 * (3 + i * 0.1) - 10) * scale, r: 4, weight: 6 }))
  const { labels, blots } = drawShape('s0', view, shape, shape, false)
  const spots = placeLabels(labels, [...blots, ...along, ...steep], { x1: 0, x2: 400, y1: 0, y2: 400 }, new Map())
  expect(spots['s0 rise']!.anchor).toBe('end')
  expect(spots['s0 rise']!.crowded).toBe(false)
})

it('never puts a name nearer to another named point than to its own', () => {
  const [m, b] = [{ x: 100, y: 100 }, { x: 80, y: 84 }]
  const all = (named: boolean): Label[] => [
    { id: 'B', text: 'B', size: 12, ...(named ? { of: b } : {}), spots: around(b.x, b.y, 15) },
    { id: 'M', text: 'M', size: 12, ...(named ? { of: m } : {}), spots: [{ x: 74, y: 100, anchor: 'end' }, { x: 100, y: 115, anchor: 'middle', cost: 60 }] },
  ]
  const at = (named: boolean) => placeLabels(all(named), [], { x1: 0, x2: 200, y1: 0, y2: 200 }, new Map()).M!.x
  expect(at(false)).toBe(74)
  expect(at(true)).toBe(100)
})

it('knows where a right angle is marked, for a quiet graph only', () => {
  const view = { sx: (x: number) => 100 + x * 20, sy: (y: number) => 100 - y * 20, text: 12 } as unknown as View
  const shape = { shape: 'angle', of: ['A', 'B', 'C'], at: [[3, 0], [0, 0], [0, 3]] } as unknown as Parameters<typeof drawShape>[2]
  const { blots } = drawShape('s0', view, shape, shape, false)
  expect(blots).toHaveLength(1)
  expect(blots[0]).toMatchObject({ quiet: true })
  expect(blots[0]!.x).toBeGreaterThan(100)
  expect(blots[0]!.y).toBeLessThan(100)
})

it('moves the degrees of an angle off a number of an axis', () => {
  const at = (sparse: boolean) => {
    const view = { sx: (x: number) => 200 + x * 27, sy: (y: number) => 200 - y * 27, text: 13, sparse } as unknown as View
    const shape = { shape: 'angle', at: [[-3, 6], [1, -1], [0, -3]], measure: true } as unknown as Parameters<typeof drawShape>[2]
    const { labels } = drawShape('s0', view, shape, shape, true)
    const first = labels[0]!.spots[0]!
    const spot = placeLabels(labels, [{ x: first.x, y: first.y, r: 7, weight: 20 }], { x1: 0, x2: 400, y1: 0, y2: 400 }, new Map())['s0']!
    return Math.hypot(spot.x - first.x, spot.y - first.y)
  }
  expect(at(true)).toBeGreaterThan(13)
  expect(at(false)).toBeGreaterThan(13)
})

describe('Names that matter alike', () => {
  it('lets the one that can stand elsewhere give way, whichever came first', () => {
    const free = { id: 'free', text: 'free', size: 12, spots: [{ x: 50, y: 20, anchor: 'middle' as const }, { x: 50, y: 80, anchor: 'middle' as const, cost: 2 }] }
    const bound = { id: 'bound', text: 'bound', size: 12, spots: [{ x: 50, y: 20, anchor: 'middle' as const }] }
    const edge = { x1: 0, x2: 100, y1: 0, y2: 100 }
    const placed = placeEvenly([free, bound], 2, [], edge, new Map())
    expect(placed['bound']!.crowded).toBe(false)
    expect(placed['free']!.y).toBe(80)
  })
})
