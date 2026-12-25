import { describe, expect, it } from 'vitest'
import { carried, DOWN, lies, slabAt } from './slab'
import { viewOf } from './view'

const view = viewOf({ min: -5, max: 5 }, { min: -5, max: 5 }, { width: 400, height: 400 })
const corners = [[1, 1], [1, 3], [4, 1]] as const
const at = (x: number, y: number) => `${view.sx(x).toFixed(2)} ${view.sy(y).toFixed(2)}`

describe('a piece on the paper', () => {
  it('has its near face exactly on its corners before and after every move', () => {
    expect(slabAt(view, corners, null, DOWN).front).toContain(at(4, 1))
    for (const [move, end] of [[{ slide: [-2, -3] }, at(2, -2)], [{ turn: 90 }, at(-1, 4)], [{ mirror: ['x', 0] }, at(-4, 1)], [{ mirror: ['y', 0] }, at(4, -1)]] as const) {
      expect(slabAt(view, corners, move as never, carried(0)).front).toContain(at(4, 1))
      expect(slabAt(view, corners, move as never, DOWN).front).toContain(end)
    }
  })

  it('never jumps on its way over a mirror', () => {
    const middle = (part: number) => { const n = slabAt(view, corners, { mirror: ['x', 0] }, carried(part)).front.match(/-?[\d.]+/g)!.map(Number); return [(n[0]! + n[2]! + n[4]!) / 3, (n[1]! + n[3]! + n[5]!) / 3] as const }
    for (let i = 0; i < 100; i++) {
      const [a, b] = [middle(i / 100), middle((i + 1) / 100)]
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(12)
    }
  })

  it('knows what lies under it', () => {
    expect(lies([1, 1], [[0, 0], [4, 0], [0, 4]])).toBe(true)
    expect(lies([3, 3], [[0, 0], [4, 0], [0, 4]])).toBe(false)
  })
})
