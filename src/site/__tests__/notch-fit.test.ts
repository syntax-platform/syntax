import { describe, expect, it } from 'vitest'
import { buildNotchedIslandPath, maxNotchSizeForWidth } from '../ui/island'

describe('maxNotchSizeForWidth', () => {
  it('returns the largest notch that still draws, for phone and desk widths', () => {
    for (const width of [300, 328, 343, 358, 398, 520, 700]) {
      for (const gap of [10, 18, 24]) {
        const size = maxNotchSizeForWidth(width, gap)
        const fits = buildNotchedIslandPath({ width, height: 600, notchSize: size, notchGap: gap })
        const tooBig = buildNotchedIslandPath({ width, height: 600, notchSize: size + 4, notchGap: gap })
        expect(fits.hasNotch).toBe(true)
        expect(tooBig.hasNotch).toBe(false)
      }
    }
  })

  it('returns 0 for widths with no room', () => {
    expect(maxNotchSizeForWidth(0)).toBe(0)
    expect(maxNotchSizeForWidth(40, 10)).toBe(0)
  })
})
