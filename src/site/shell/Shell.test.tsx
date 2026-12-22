import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { hasWindowToItself } from './Shell'
import { homeFit, keyTowards, placeHomeKeys } from './homeKeys'
import { resetShellHomeForTest, ShellHome } from './ShellHome'

afterEach(resetShellHomeForTest)

describe('Home in the full-screen Syntax', () => {
  it('deals the keys out from the S, which lead to their places, and Escape puts them back', () => {
    const onNavigate = vi.fn()
    render(<ShellHome open signedIn onNavigate={onNavigate} />)
    const logo = screen.getByTestId('shell-home-logo')
    expect(logo.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(logo)
    expect(logo.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(screen.getByTestId('shell-home-create'))
    expect(onNavigate).toHaveBeenLastCalledWith('/create')
    // The S again puts the keys away, and is alone on the screen.
    fireEvent.click(logo)
    expect(onNavigate).toHaveBeenCalledTimes(1)
    expect(logo.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(logo)
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(logo.getAttribute('aria-expanded')).toBe('false')
  })

  it('leaves for another place and comes back without breaking', () => {
    const { rerender } = render(<ShellHome open signedIn onNavigate={vi.fn()} />)
    rerender(<ShellHome open={false} signedIn onNavigate={vi.fn()} />)
    rerender(<ShellHome open signedIn onNavigate={vi.fn()} />)
    expect(screen.getByTestId('shell-home-logo')).toBeTruthy()
  })
})

describe('where the keys go', () => {
  it.each([[1440, 900], [1920, 1080], [1024, 700], [390, 844]])('keeps every key on a %i by %i screen', (width, height) => {
    const { logo, library, lead, places, recent } = placeHomeKeys(width, height, 2, 3)
    const boxes = [logo, library, lead, ...places, ...recent]
    for (const box of boxes) {
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.x + box.w).toBeLessThanOrEqual(width)
      expect(box.y + box.h).toBeLessThanOrEqual(height)
    }
  })

  it.each([[1440, 900], [1920, 1080], [1024, 700], [390, 844], [390, 660], [430, 932]])(
    'puts the Library under the middle of a %i by %i screen, where the S was',
    (width, height) => {
      for (const courses of [0, 1, 3]) {
        const { library } = placeHomeKeys(width, height, 2, courses)
        expect(library.x).toBeLessThan(width / 2)
        expect(library.x + library.w).toBeGreaterThan(width / 2)
        expect(library.y).toBeLessThan(height / 2)
        expect(library.y + library.h).toBeGreaterThan(height / 2)
      }
    },
  )

  it.each([[390, 844, 1], [1440, 900, 1], [2880, 1800, 2], [2560, 900, 1]])('fits a %i by %i screen without going past its shorter side', (width, height, fit) => {
    expect(homeFit(width, height)).toBe(fit)
  })

  it('moves to the key the arrow points at', () => {
    const boxes = [0, 100, 200].map(x => ({ x, y: 0, w: 80, h: 80 }))
    expect(keyTowards(boxes, 0, 'right')).toBe(1)
    expect(keyTowards(boxes, 2, 'left')).toBe(1)
  })
})

describe('what has the window to itself', () => {
  it('is a lesson, never the Library', () => {
    expect(hasWindowToItself({ area: 'lesson', cleanPath: '/lesson/a/b' } as Parameters<typeof hasWindowToItself>[0])).toBe(true)
    expect(hasWindowToItself({ area: 'main', cleanPath: '/library' } as Parameters<typeof hasWindowToItself>[0])).toBe(false)
  })
})
