import { describe, expect, it } from 'vitest'
import { DEFAULT_LAYOUT, areasOf, readLayout, swap } from '../home/homeLayout'

const stored = (value: unknown) => ({ getItem: () => JSON.stringify(value) })

describe('the Board layout (homeLayout.ts)', () => {
  it('reads a saved layout only when it names every card once, and keeps only cards that may be put away', () => {
    expect(readLayout(stored({ order: ['lead', 'welcome', 'progress', 'lessons'], hidden: ['welcome', 'lead'] }))).toEqual({
      order: ['lead', 'welcome', 'progress', 'lessons'],
      hidden: ['welcome'],
    })
    expect(readLayout(stored({ order: ['lead', 'lead', 'progress', 'lessons'] }))).toEqual(DEFAULT_LAYOUT)
    expect(readLayout({ getItem: () => '{not json' })).toEqual(DEFAULT_LAYOUT)
    expect(readLayout({ getItem: () => null })).toEqual(DEFAULT_LAYOUT)
  })

  it('swaps two cards and leaves the rest', () => {
    expect(swap(DEFAULT_LAYOUT, 'welcome', 'lead').order).toEqual(['lead', 'progress', 'welcome', 'lessons'])
    expect(swap(DEFAULT_LAYOUT, 'welcome', 'welcome')).toBe(DEFAULT_LAYOUT)
  })

  it('gives a put-away card\'s room to its neighbour in the left column', () => {
    expect(areasOf(DEFAULT_LAYOUT)).toBe("'w l' 'p l' 'n n'")
    expect(areasOf({ ...DEFAULT_LAYOUT, hidden: ['welcome'] })).toBe("'p l' 'p l' 'n n'")
    expect(areasOf({ ...DEFAULT_LAYOUT, hidden: ['progress'] })).toBe("'w l' 'w l' 'n n'")
    expect(areasOf({ ...DEFAULT_LAYOUT, hidden: ['welcome', 'progress'] })).toBe("'l l' 'l l' 'n n'")
  })
})
