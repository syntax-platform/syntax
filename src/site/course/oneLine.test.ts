import { describe, expect, it } from 'vitest'
import { oneLine } from './oneLine'

describe('A description in one line', () => {
  it('is its first sentence when that is short', () => {
    expect(oneLine('Find the slope of a line. Then use it on a hill.')).toBe('Find the slope of a line.')
    expect(oneLine('Pi is about 3.14 here.')).toBe('Pi is about 3.14 here.')
  })
  it('ends at a pause, and never in the middle of a thought that has one', () => {
    expect(oneLine('See why a boat of steel floats and a nail sinks, then work out how much cargo a ship can take before it goes under.')).toBe('See why a boat of steel floats and a nail sinks.')
  })
  it('stops at a word when there is no pause', () => {
    const line = oneLine('word '.repeat(40))
    expect(line.length).toBeLessThanOrEqual(87)
    expect(line).toMatch(/word\.\.\.$/)
  })
  it('says nothing for nothing', () => expect(oneLine('  ')).toBe(''))
})
