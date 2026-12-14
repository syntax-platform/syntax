import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { SiteApp } from './site-app-warm'
import { resetPartsRegistry } from '../slots/registry'

function mockMatchMedia(overrides?: { phone?: boolean; reducedMotion?: boolean }) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('max-width: 639px')
        ? Boolean(overrides?.phone)
        : query.includes('prefers-reduced-motion: reduce')
          ? Boolean(overrides?.reducedMotion)
          : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

beforeEach(() => {
  mockMatchMedia({ phone: true })
  window.scrollTo = vi.fn()
  Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true })
  resetPartsRegistry()
})

afterEach(() => {
  cleanup()
  resetPartsRegistry()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('Phone tab switching: compositor pill, keep-alive, scroll memory, idle pre-mount', () => {
  it('moves the Dock pill by tab index on the compositor and updates active state immediately', () => {
    const { hook } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

    const dock = screen.getByTestId('phone-bottom-bar')
    const pill = within(dock).getByTestId('phone-active-pill')
    expect(pill.getAttribute('data-pill-index')).toBe('0')
    expect(pill.style.getPropertyValue('--sx-pill-index')).toBe('0')

    fireEvent.click(within(dock).getByRole('link', { name: 'Library' }))
    expect(pill.getAttribute('data-pill-index')).toBe('1')
    expect(pill.style.getPropertyValue('--sx-pill-index')).toBe('1')
    expect(within(dock).getByRole('link', { name: 'Library' }).getAttribute('aria-current')).toBe('page')

    // Profile is in the phone top bar now (AGREED.md R2), so the Dock holds Home and Library only.
    expect(within(dock).queryByRole('link', { name: 'Profile' })).toBeNull()
    fireEvent.click(screen.getByTestId('phone-profile-button'))
    expect(screen.getByTestId('phone-profile-button').getAttribute('aria-current')).toBe('page')
    expect(within(dock).queryByTestId('phone-active-pill')).toBeNull()
  })

  it('keeps Home, Library and Profile mounted once visited, hiding inactive panes with hidden + inert', async () => {
    const { hook } = memoryLocation({ path: '/' })
    const { container } = render(
      <SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />,
    )

    const homeNodeBefore = screen.getByTestId('page-home')
    const dock = screen.getByTestId('phone-bottom-bar')

    // Switch Home -> Library
    fireEvent.click(within(dock).getByRole('link', { name: 'Library' }))

    const homePane = container.querySelector('[data-keepalive-tab="home"]') as HTMLElement
    const libraryPane = container.querySelector('[data-keepalive-tab="library"]') as HTMLElement
    expect(homePane).toBeTruthy()
    expect(libraryPane).toBeTruthy()
    expect(homePane.hidden).toBe(true)
    expect(homePane.hasAttribute('inert')).toBe(true)
    expect(libraryPane.hidden).toBe(false)
    expect(libraryPane.hasAttribute('inert')).toBe(false)
    expect(libraryPane.className).toContain('sx-page-enter')
    expect(libraryPane.style.getPropertyValue('--sx-page-dx')).toBe('14px')

    // Switch Library -> Home: same DOM instance (no remount), entrance from the left
    fireEvent.click(within(dock).getByRole('link', { name: 'Home' }))
    expect(homePane.hidden).toBe(false)
    expect(homePane.hasAttribute('inert')).toBe(false)
    expect(homePane.className).toContain('sx-page-enter')
    expect(homePane.style.getPropertyValue('--sx-page-dx')).toBe('-14px')
    expect(libraryPane.hidden).toBe(true)
    expect(libraryPane.className).not.toContain('sx-page-enter')
    expect(libraryPane.hasAttribute('inert')).toBe(true)
    expect(screen.getByTestId('page-home')).toBe(homeNodeBefore)

    // Switch Home -> Library return: the kept-alive tab plays the entrance again
    fireEvent.click(within(dock).getByRole('link', { name: 'Library' }))
    expect(libraryPane.hidden).toBe(false)
    expect(libraryPane.className).toContain('sx-page-enter')
  })

  it('remembers and restores scroll position per Dock tab, and resets on active tab re-tap', () => {
    const { hook } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)
    const dock = screen.getByTestId('phone-bottom-bar')
    const scrollSpy = vi.mocked(window.scrollTo)

    // Scroll Home to 240px
    Object.defineProperty(window, 'scrollY', { value: 240, writable: true, configurable: true })
    fireEvent.scroll(window)

    // Switch to Library -> scrolls to Library's saved 0
    fireEvent.click(within(dock).getByRole('link', { name: 'Library' }))
    expect(scrollSpy).toHaveBeenLastCalledWith({ top: 0 })

    // Scroll Library to 520px
    Object.defineProperty(window, 'scrollY', { value: 520, writable: true, configurable: true })
    fireEvent.scroll(window)

    // Switch back to Home -> restores Home's 240px
    fireEvent.click(within(dock).getByRole('link', { name: 'Home' }))
    expect(scrollSpy).toHaveBeenLastCalledWith({ top: 240 })

    // Re-tapping Home scrolls to top and resets Home's saved scroll
    fireEvent.click(within(dock).getByRole('link', { name: 'Home' }))
    expect(scrollSpy).toHaveBeenLastCalledWith({ top: 0, behavior: 'smooth' })

    // Switch to Library -> restores Library's 520px
    Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true })
    fireEvent.click(within(dock).getByRole('link', { name: 'Library' }))
    expect(scrollSpy).toHaveBeenLastCalledWith({ top: 520 })
  })

  it('pre-mounts Library hidden and inert on idle after Home settles', () => {
    vi.useFakeTimers()
    const { hook } = memoryLocation({ path: '/' })
    const { container } = render(
      <SiteApp
        channelOverride="dev"
        routerHook={hook}
        samplesOverride={true}
        preloadLibraryOnIdle={true}
      />,
    )

    // Initially Library is not mounted yet
    expect(container.querySelector('[data-keepalive-tab="library"]')).toBeNull()

    // After idle timer fires, Library is pre-mounted hidden + inert
    act(() => {
      vi.advanceTimersByTime(500)
    })

    const libraryPane = container.querySelector('[data-keepalive-tab="library"]') as HTMLElement
    expect(libraryPane).toBeTruthy()
    expect(libraryPane.hidden).toBe(true)
    expect(libraryPane.hasAttribute('inert')).toBe(true)
    expect(libraryPane.className).not.toContain('sx-page-enter')

    // Every visit to the pre-mounted tab plays the entrance
    const dock = screen.getByTestId('phone-bottom-bar')
    fireEvent.click(within(dock).getByRole('link', { name: 'Library' }))
    expect(libraryPane.hidden).toBe(false)
    expect(libraryPane.className).toContain('sx-page-enter')

    fireEvent.click(within(dock).getByRole('link', { name: 'Home' }))
    fireEvent.click(within(dock).getByRole('link', { name: 'Library' }))
    expect(libraryPane.className).toContain('sx-page-enter')
  })
})
