import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import { useRef } from 'react'
import { heroShrinkProgress, HERO_SHRINK_SPAN, useHeroShrink } from '../profile/useHeroShrink'

/** P4: the hero's size follows scroll smoothly, both ways, from scroll position alone. */

function Hero() {
  const ref = useRef<HTMLElement | null>(null)
  useHeroShrink(ref)
  return <header ref={ref} data-testid="hero" />
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 })
})

describe('hero shrink', () => {
  it('is a pure, continuous function of scroll position: the same going down and coming back up', () => {
    const span = 500
    let last = -1
    for (let y = 0; y <= 600; y += 1) {
      const p = heroShrinkProgress(y, span)
      expect(p).toBeGreaterThanOrEqual(last)
      // Never a step: one pixel of scroll moves it at most one pixel's share.
      if (last >= 0) expect(p - last).toBeLessThanOrEqual(1 / span + 1e-12)
      last = p
    }
    expect(heroShrinkProgress(250, span)).toBe(heroShrinkProgress(250, span))
    expect(heroShrinkProgress(-40, span)).toBe(0)
    expect(heroShrinkProgress(9999, span)).toBe(1)
    expect(heroShrinkProgress(Number.NaN, span)).toBe(0)
  })

  // The stylesheet half (profile.css, data-hero-shrink='timeline') is proven in a
  // real browser: scratch/p4/scroll.mjs samples the drawn scale every frame.
  it('where scroll timelines exist, CSS runs it on the compositor: no scroll listener at all', () => {
    vi.stubGlobal('CSS', { supports: (q: string) => q.includes('animation-timeline') })
    const add = vi.spyOn(document, 'addEventListener')
    const { getByTestId } = render(<Hero />)
    const hero = getByTestId('hero')
    expect(hero.dataset.heroShrink).toBe('timeline')
    expect(add.mock.calls.some(([type]) => type === 'scroll')).toBe(false)
    expect(hero.style.getPropertyValue('--sx-hero-span')).toMatch(/px$/)
  })

  it('elsewhere a scroll writes the progress without reading layout (N41)', () => {
    vi.stubGlobal('CSS', { supports: () => false })
    const heightGet = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(400)
    // Runs the frame at once; returns 0, as if it had already run.
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => {
      cb(0)
      return 0
    })
    const { getByTestId } = render(<Hero />)
    const hero = getByTestId('hero')
    expect(hero.dataset.heroShrink).toBe('script')
    const span = Math.round(400 * HERO_SHRINK_SPAN)
    const reads = heightGet.mock.calls.length
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    for (const y of [0, span / 2, span, span / 4, 0]) {
      Object.defineProperty(window, 'scrollY', { configurable: true, value: y })
      act(() => {
        document.dispatchEvent(new Event('scroll'))
      })
      expect(Number(hero.style.getPropertyValue('--sx-hero-shrink'))).toBeCloseTo(heroShrinkProgress(y, span), 3)
    }
    expect(heightGet.mock.calls.length).toBe(reads)
    expect(rect).not.toHaveBeenCalled()
    expect(raf).toHaveBeenCalled()
  })
})
