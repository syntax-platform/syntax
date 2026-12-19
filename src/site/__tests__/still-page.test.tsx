import { afterEach, describe, expect, it } from 'vitest'
import { act, render } from '@testing-library/react'
import { useStillPage } from '../frame/useStillPage'

function Page() {
  useStillPage()
  return null
}

const setHeights = (scroll: number, client: number) => {
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: scroll })
  Object.defineProperty(document.documentElement, 'clientHeight', { configurable: true, value: client })
}

afterEach(() => {
  setHeights(0, 0)
})

describe('a page with nothing to scroll stays still under a finger (N117)', () => {
  it('marks the page while it fits, and takes the mark off when it grows past the screen', () => {
    setHeights(714, 714)
    const { unmount } = render(<Page />)
    expect(document.documentElement.hasAttribute('data-fits')).toBe(true)

    setHeights(1249, 714)
    act(() => { window.dispatchEvent(new Event('resize')) })
    expect(document.documentElement.hasAttribute('data-fits')).toBe(false)

    unmount()
    expect(document.documentElement.hasAttribute('data-fits')).toBe(false)
  })

  it('takes the mark away when the frame goes', () => {
    setHeights(600, 714)
    const { unmount } = render(<Page />)
    expect(document.documentElement.hasAttribute('data-fits')).toBe(true)
    unmount()
    expect(document.documentElement.hasAttribute('data-fits')).toBe(false)
  })
})
