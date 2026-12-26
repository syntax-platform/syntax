import { describe, expect, it } from 'vitest'
import { numbersOf } from './numbers'
import { smallFoot, viewOf } from './view'

const view = viewOf({ min: -2, max: 5 }, { min: -2, max: 8 }, { width: 390, height: 436 })
const at = (tracks: [number, number][][]) => new Map(numbersOf(view, tracks).map(one => [one.key, one]))
const line = (f: (x: number) => number) => [[-2, 5].map(x => [view.sx(x), view.sy(f(x))] as [number, number])]

describe('the numbers of the axes', () => {
  it('step over the axis where a line runs through them, and the rest stay', () => {
    const [home, now] = [at([]), at(line(x => 1.5 * x + 1))]
    expect(now.get('x-1')!.y).toBeLessThan(view.sy(0))
    expect(now.get('x-1')!.x).toBe(home.get('x-1')!.x)
    expect(now.get('x2')).toEqual(home.get('x2'))
  })

  it('never leave their own tick, also where a line lies over one on both sides of the axis', () => {
    const [home, flat] = [at([]), at(line(() => 3))]
    expect(flat.get('y3')).toEqual(home.get('y3'))
    expect(flat.get('y4')).toEqual(home.get('y4'))
    for (const one of numbersOf(view, line(x => 2 * x - 2), [{ x: view.sx(1), y: view.sy(0), r: 24 }]))
      expect(one[one.key[0] as 'x' | 'y']).toBe(home.get(one.key)![one.key[0] as 'x' | 'y'])
  })
})

it('writes the last number of each axis, and never two of the two axes side by side', () => {
  const phone = viewOf({ min: -1, max: 5 }, { min: -3, max: 8 }, { width: 390, height: 460 }, true, { x: true }, true)
  const keys = numbersOf(phone).map(one => one.key)
  expect(keys).toEqual(expect.arrayContaining(['x5', 'y8', 'y-1']))
  expect(keys).not.toContain('x-1')
})

it('keeps the numbers under a small paper where a curve has gone on below it', () => {
  const y = { min: 0, max: 200 }
  const view = { ...viewOf({ min: 0, max: 5 }, y, { width: 183, height: 144, text: 13 }, true, {}, false, smallFoot(y, { width: 183, height: 144, text: 13 })), small: true }
  const falling = [[view.sx(0), view.sy(50)], [view.sx(5), view.sy(-50)]] as const
  expect(numbersOf(view, [falling]).filter(one => one.key.startsWith('x')).map(one => one.text)).toEqual(['1', '2', '3', '4', '5'])
})

it('leaves a number out of a quiet graph where a line runs through both its places, and never on one that is counted by', () => {
  const quiet = { ...viewOf({ min: -2, max: 4 }, { min: -3, max: 3 }, { width: 374, height: 240, text: 13 }, 'always', {}, true), sparse: true }
  const { sx } = quiet, lines = [[[sx(2), 0], [sx(2), 240]]] as [number, number][][]
  const texts = (view: typeof quiet & { counted?: boolean }) => numbersOf(view, lines).filter(({ key }) => key[0] === 'x').map(({ text }) => text)
  expect(texts(quiet)).not.toContain('2')
  expect(texts({ ...quiet, counted: true })).toContain('2')
  expect(texts(quiet)).toContain('4')
})

it('keeps equal steps for an angle or a length, however tall its window is', () => {
  const tall = (even: true | 'always') => viewOf({ min: 0, max: 4 }, { min: 0, max: 9 }, { width: 374, height: 240 }, even, {}, true).scale
  expect(tall('always')[0]).toBe(tall('always')[1])
  expect(tall(true)[0]).not.toBe(tall(true)[1])
})
