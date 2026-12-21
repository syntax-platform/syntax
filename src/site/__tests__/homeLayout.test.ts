import { describe, expect, it } from 'vitest'
import { clampLine, DEFAULT_LAYOUT, gridOf, linesOf, readLayout, sequenceOf, swap, swapOnPhone, welcomeFills, type HomeCard, type HomeLayout } from '../home/homeLayout'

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
  it('reads a saved layout only when it names every card once, and keeps only cards it knows as put away', () => {
    const kept: HomeLayout = { order: ['progress', 'welcome', 'lessons', 'lead'], column: 'right', row: 'top', hidden: ['welcome', 'lead'], sizes: { row: 0.4 } }
    expect(readLayout(stored({ ...kept, hidden: ['welcome', 'lead', 'school'] }))).toEqual(kept)
    // A size that is not a number is left out, and one past the end of its line is brought back to it.
    expect(readLayout(stored({ ...kept, sizes: { column: 'wide', row: 0.4, split: 9 } })).sizes).toEqual({ row: 0.4, split: 0.7 })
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

  it('gives the wide cards\' room to the rest when they are put away, and leaves no hole when all are', () => {
    expect(gridOf({ ...DEFAULT_LAYOUT, hidden: ['lead'] }).areas).toBe("'welcome welcome' 'progress progress' 'lessons lessons'")
    expect(gridOf({ ...DEFAULT_LAYOUT, hidden: ['lessons'] })).toMatchObject({ areas: "'welcome lead' 'progress lead'", rows: 'auto minmax(0, 1fr)' })
    expect(gridOf({ ...DEFAULT_LAYOUT, hidden: ['welcome', 'progress', 'lead'] })).toMatchObject({ areas: "'lessons lessons'", rows: 'minmax(0, 1fr)' })
    expect(gridOf({ ...DEFAULT_LAYOUT, hidden: [...DEFAULT_LAYOUT.order] }).areas).toBe("'. .'")
  })

  it('gives a pulled line its size, and keeps the Board\'s own for every other', () => {
    expect(gridOf(DEFAULT_LAYOUT)).toMatchObject({ columns: 'var(--home-column) minmax(0, 1fr)', rows: 'auto minmax(0, 1fr) var(--home-row)' })
    const pulled = gridOf({ ...DEFAULT_LAYOUT, sizes: { column: 0.4, split: 0.6 } })
    expect(pulled.columns).toBe('max(var(--home-column-least), 40.00%) minmax(0, 1fr)')
    expect(pulled.rows).toBe('minmax(var(--home-welcome-least), 60.00fr) minmax(var(--home-progress-least), 40.00fr) var(--home-row)')
    expect(clampLine('column', 0.9)).toBe(0.5)
    expect(clampLine('column', 0)).toBe(0.22)
  })

  it('has a line between every two cards that are out, and none beside one put away', () => {
    const lines = (hidden: HomeCard[]) => linesOf({ ...DEFAULT_LAYOUT, hidden }).map(place => place.line)
    expect(lines([])).toEqual(['row', 'column', 'split'])
    expect(lines(['welcome'])).toEqual(['row', 'column'])
    expect(lines(['welcome', 'progress'])).toEqual(['row'])
    expect(lines(['lead'])).toEqual(['row', 'split'])
    expect(lines(['lessons'])).toEqual(['column', 'split'])
  })

  it('the greeting grows only when it was given more room than its words need', () => {
    expect(welcomeFills(DEFAULT_LAYOUT)).toBe(false)
    expect(welcomeFills({ ...DEFAULT_LAYOUT, sizes: { split: 0.5 } })).toBe(true)
    expect(welcomeFills({ ...DEFAULT_LAYOUT, hidden: ['progress'] })).toBe(true)
    expect(welcomeFills({ ...DEFAULT_LAYOUT, hidden: ['welcome'] })).toBe(false)
  })
})
