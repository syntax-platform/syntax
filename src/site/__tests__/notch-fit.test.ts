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

describe('split corner notches (top-right and top-left)', () => {
  it('builds tangent-continuous corner cutouts that mirror across a shared gap', () => {
    const left = buildNotchedIslandPath({
      width: 520,
      height: 400,
      notchSize: 360,
      notchGap: 24,
      notchAlign: 'top-right',
      notchOffset: 12,
    })
    const right = buildNotchedIslandPath({
      width: 520,
      height: 400,
      notchSize: 360,
      notchGap: 24,
      notchAlign: 'top-left',
      notchOffset: 12,
    })

    expect(left.hasNotch).toBe(true)
    expect(right.hasNotch).toBe(true)
    expect(left.notchRadius).toBe(204)
    expect(right.notchRadius).toBe(204)
    expect(left.cx).toBeCloseTo(531, 1)
    expect(right.cx).toBeCloseTo(-11, 1)
    expect(left.path).toContain('A 204 204 0 0 0')
    expect(right.path).toContain('A 204 204 0 0 0')
  })

  it('falls back to a plain rounded rectangle when a split tab is too small for the corner notch', () => {
    const tooNarrow = buildNotchedIslandPath({
      width: 180,
      height: 400,
      notchSize: 360,
      notchGap: 24,
      notchAlign: 'top-right',
      notchOffset: 12,
    })
    const tooShort = buildNotchedIslandPath({
      width: 520,
      height: 180,
      notchSize: 360,
      notchGap: 24,
      notchAlign: 'top-left',
      notchOffset: 12,
    })

    expect(tooNarrow.hasNotch).toBe(false)
    expect(tooShort.hasNotch).toBe(false)
    expect(tooNarrow.path).toContain('Z')
    expect(tooShort.path).toContain('Z')
  })
})
