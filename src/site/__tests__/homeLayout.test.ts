import { describe, expect, it } from 'vitest'
import { DEFAULT_LAYOUT, gridOf, readLayout, sequenceOf, swap, swapOnPhone, type HomeCard, type HomeLayout } from '../home/homeLayout'

const stored = (value: unknown) => ({ getItem: () => JSON.stringify(value) })
const CARDS: HomeCard[] = ['welcome', 'progress', 'lead', 'lessons']
const PAIRS = CARDS.flatMap(a => CARDS.filter(b => b !== a).map(b => [a, b] as const))

/** Every layout any run of swaps can reach. */
function reach(step: typeof swap, pairs = PAIRS): HomeLayout[] {
  const seen = new Map([[JSON.stringify(DEFAULT_LAYOUT), DEFAULT_LAYOUT]])
  for (const layout of seen.values())
    for (const [a, b] of pairs) {
      const next = step(layout, a, b)
      seen.set(JSON.stringify(next), next)
    }
  return [...seen.values()]
}

describe('the Board layout (homeLayout.ts)', () => {
  it('reads a saved layout only when it names every card once, and keeps only cards that may be put away', () => {
    const kept: HomeLayout = { order: ['progress', 'welcome', 'lessons', 'lead'], column: 'right', row: 'top', hidden: ['welcome'] }
    expect(readLayout(stored({ ...kept, hidden: ['welcome', 'lead'] }))).toEqual(kept)
    expect(readLayout(stored({ order: ['lead', 'lead', 'progress', 'lessons'] }))).toEqual(DEFAULT_LAYOUT)
    expect(readLayout({ getItem: () => '{not json' })).toEqual(DEFAULT_LAYOUT)
    expect(readLayout({ getItem: () => null })).toEqual(DEFAULT_LAYOUT)
  })

  it('takes an older layout with a wide card in the column, and puts every card where it fits', () => {
    expect(readLayout(stored({ order: ['lead', 'progress', 'welcome', 'lessons'], hidden: [] }))).toEqual({
      ...DEFAULT_LAYOUT,
      order: ['progress', 'welcome', 'lead', 'lessons'],
    })
  })

  it('never puts a wide card in the column, whatever is swapped', () => {
    const layouts = reach(swap)
    expect(layouts).toHaveLength(16)
    for (const { order } of layouts) expect([...order.slice(0, 2)].sort()).toEqual(['progress', 'welcome'])
  })

  it('swaps like with like, or changes the sides or the rows over, and a second swap puts it back', () => {
    expect(swap(DEFAULT_LAYOUT, 'lead', 'lessons').order).toEqual(['welcome', 'progress', 'lessons', 'lead'])
    expect(swap(DEFAULT_LAYOUT, 'welcome', 'lead').column).toBe('right')
    expect(swap(DEFAULT_LAYOUT, 'lessons', 'progress').row).toBe('top')
    expect(swap(DEFAULT_LAYOUT, 'welcome', 'welcome')).toBe(DEFAULT_LAYOUT)
    for (const [a, b] of PAIRS) expect(swap(swap(DEFAULT_LAYOUT, a, b), a, b)).toEqual(DEFAULT_LAYOUT)
  })

  it('on a phone any two cards trade places exactly', () => {
    const seen = (layout: HomeLayout) => sequenceOf(layout).filter(card => card !== 'progress')
    const pairs = PAIRS.filter(pair => !pair.includes('progress'))
    for (const layout of reach(swapOnPhone, pairs))
      for (const [a, b] of pairs)
        expect(seen(swapOnPhone(layout, a, b))).toEqual(seen(layout).map(card => (card === a ? b : card === b ? a : card)))
  })

  it("gives a put-away card's room to its neighbour in the column", () => {
    expect(gridOf(DEFAULT_LAYOUT).areas).toBe("'welcome lead' 'progress lead' 'lessons lessons'")
    expect(gridOf({ ...DEFAULT_LAYOUT, hidden: ['welcome'] }).areas).toBe("'progress lead' 'progress lead' 'lessons lessons'")
    expect(gridOf({ ...DEFAULT_LAYOUT, hidden: ['welcome', 'progress'] }).areas).toBe("'lead lead' 'lead lead' 'lessons lessons'")
    expect(gridOf({ ...DEFAULT_LAYOUT, column: 'right', row: 'top' }).areas).toBe("'lessons lessons' 'lead welcome' 'lead progress'")
  })
})
