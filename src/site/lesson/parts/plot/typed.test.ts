import { describe, expect, it } from 'vitest'
import { mixed, type Typed } from './typed'

const side = (long: number): Typed => ({ curves: {}, shapes: [[[1, 0], [1 + long, 0]]] })

describe('what is typed under a graph', () => {
  it('goes from what was drawn to what is typed now', () => {
    expect(mixed(side(2), side(10), 0.5).shapes).toEqual([[[1, 0], [7, 0]]])
    expect(mixed({ curves: { f: x => x }, shapes: [] }, { curves: { f: x => 3 * x }, shapes: [] }, 0.5).curves.f!(4)).toBe(8)
  })

  it('grows out of its first place when nothing was there', () => {
    expect(mixed({ curves: {}, shapes: [] }, side(10), 0.5).shapes).toEqual([[[1, 0], [6, 0]]])
  })

  it('ends as what is typed', () => {
    const now = side(10)
    expect(mixed(side(2), now, 1)).toBe(now)
  })
})
