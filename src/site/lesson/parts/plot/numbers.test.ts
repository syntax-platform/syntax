import { describe, expect, it } from 'vitest'
import { numbersOf } from './numbers'
import { viewOf } from './view'

const view = viewOf({ min: -2, max: 5 }, { min: -2, max: 8 }, { width: 390, height: 436 })
const at = (tracks: [number, number][][]) => new Map(numbersOf(view, tracks).map(one => [one.key, one]))
const line = (f: (x: number) => number) => [[-2, 5].map(x => [view.sx(x), view.sy(f(x))] as [number, number])]

describe('the numbers of the axes', () => {
  it('step over the axis where a line runs through them, and the rest stay', () => {
    const [home, now] = [at([]), at(line(x => 1.5 * x + 1))]
    expect(now.get('x-1')!.y).toBeLessThan(view.sy(0))
    expect(now.get('x-1')!.x).toBe(home.get('x-1')!.x)
    expect(now.get('x2')).toEqual(home.get('x2'))
    expect([...now.values()].some(one => one.behind)).toBe(false)
  })
})

it('writes the last number of each axis, and never two of the two axes side by side', () => {
  const phone = viewOf({ min: -1, max: 5 }, { min: -3, max: 8 }, { width: 390, height: 460 }, true, { x: true }, true)
  const keys = numbersOf(phone).map(one => one.key)
  expect(keys).toEqual(expect.arrayContaining(['x5', 'y8', 'y-1']))
  expect(keys).not.toContain('x-1')
})
