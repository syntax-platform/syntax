import { expect, it } from 'vitest'
import { roadMapOf } from '@syntax-platform/course'
import { WORLDS, worldOf } from './worlds'

type Roads = [number, number][][]
const block: Roads = [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]], [[1, 0], [1, 2]]]
const skyOf = (roads: Roads, closed?: [[number, number], [number, number]][]) => worldOf(roadMapOf({ roads, closed })).sky

it('gives the same map the same world, however its roads are written down', () => {
  expect(skyOf(block)).toBe('star')
  expect(skyOf([...block].reverse().map(road => [...road].reverse()))).toBe('star')
})
it('never gives two rovers after each other in a lesson the same world', () => {
  const map = roadMapOf({ roads: block })
  const skies = [0, 1, 2, 3].map(before => worldOf(map, Array(before).fill(map)).sky)
  expect(skies).toEqual(['star', 'rings', 'star', 'rings'])
  expect(worldOf(map, [roadMapOf({ roads: [[[0, 0], [1, 0]]] }), map]).sky).toBe('rings')
})
it('uses every world', () => {
  const seen = new Set<string>()
  for (let x = 1; x <= 8; x++) for (let y = 1; y <= 6; y++) seen.add(skyOf([[[0, 0], [x, 0], [x, y]]]))
  expect([...seen].sort()).toEqual(WORLDS.map(world => world.sky).sort())
})
