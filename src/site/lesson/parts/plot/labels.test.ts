import { expect, it } from 'vitest'
import { around, placeLabels, type Label } from './labels'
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
