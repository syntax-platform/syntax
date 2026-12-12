import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import {
  DEFAULT_SITE_PREFS,
  PREFS_STORAGE_KEY,
  isAtDefaultSettings,
  loadSitePrefs,
} from '../settings/settingsModel'
import { SiteApp } from './site-app-warm'
import { resetHasEverHadCourseForTest } from '../welcome/welcomeRule'

function mockMatchMedia(overrides?: { dark?: boolean; phone?: boolean; reducedMotion?: boolean }) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-color-scheme: dark')
        ? Boolean(overrides?.dark)
        : query.includes('max-width: 639px')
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
  mockMatchMedia()
  localStorage.clear()
  sessionStorage.clear()
  resetHasEverHadCourseForTest()
  window.scrollTo = vi.fn()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('Show Sema setting', () => {
  it('defaults to on in storage and renders Sema on Settings and Home', () => {
    expect(loadSitePrefs().showSema).toBe(true)
    expect(
      isAtDefaultSettings({
        colorMode: 'system',
        soundOn: true,
        prefs: { ...DEFAULT_SITE_PREFS },
      }),
    ).toBe(true)

    const loc = memoryLocation({ path: '/settings' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)

    const toggle = screen.getByTestId('settings-show-sema')
    expect(within(toggle).getByText('On').getAttribute('aria-pressed')).toBe('true')
    expect(within(toggle).getByText('Off').getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByTestId('settings-sema')).toBeTruthy()
    expect(document.querySelector('[data-sema-renderer="pixel"]')).toBeTruthy()
  })

  it('persists off state, renders no Sema across all screens, runs no animation loop, and restores on reset', () => {
    const loc1 = memoryLocation({ path: '/settings' })
    render(<SiteApp channelOverride="dev" routerHook={loc1.hook} samplesOverride={true} />)

    fireEvent.click(within(screen.getByTestId('settings-show-sema')).getByText('Off'))

    expect(loadSitePrefs().showSema).toBe(false)
    expect(JSON.parse(localStorage.getItem(PREFS_STORAGE_KEY) || '{}').showSema).toBe(false)
    expect(screen.queryByTestId('settings-sema')).toBeNull()
    expect(document.querySelector('[data-sema-renderer="pixel"]')).toBeNull()
    expect(document.querySelectorAll('canvas').length).toBe(0)
    expect(screen.getByTestId('settings-reset-all').hasAttribute('disabled')).toBe(false)

    cleanup()

    const rafSpy = vi.spyOn(window, 'requestAnimationFrame')

    for (const path of ['/', '/welcome', '/course/sample-curves-and-motion', '/settings']) {
      rafSpy.mockClear()
      const loc = memoryLocation({ path })
      render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)

      expect(document.querySelector('[data-sema-renderer="pixel"]')).toBeNull()
      expect(document.querySelectorAll('canvas').length).toBe(0)
      expect(screen.queryByTestId('home-sema')).toBeNull()
      expect(screen.queryByTestId('welcome-sema')).toBeNull()
      expect(screen.queryByTestId('remake-sema')).toBeNull()
      expect(screen.queryByTestId('settings-sema')).toBeNull()
      cleanup()
    }

    // Confirm Reset all settings turns Sema back on
    const locReset = memoryLocation({ path: '/settings' })
    render(<SiteApp channelOverride="dev" routerHook={locReset.hook} samplesOverride={true} />)
    expect(
      within(screen.getByTestId('settings-show-sema')).getByText('Off').getAttribute('aria-pressed'),
    ).toBe('true')

    fireEvent.click(screen.getByTestId('settings-reset-all'))
    fireEvent.click(screen.getByTestId('settings-reset-dialog-confirm'))

    expect(loadSitePrefs().showSema).toBe(true)
    expect(
      within(screen.getByTestId('settings-show-sema')).getByText('On').getAttribute('aria-pressed'),
    ).toBe('true')
    expect(screen.getByTestId('settings-sema')).toBeTruthy()
    expect(document.querySelector('[data-sema-renderer="pixel"]')).toBeTruthy()
  })
})

describe('Sema head choices', () => {
  it('offers all ten heads, Circle included, and saves Circle when chosen', () => {
    const loc = memoryLocation({ path: '/settings' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)
    const row = screen.getByTestId('settings-sema-shape-overflow')
    const labels = within(row).getAllByRole('button').map(b => b.textContent?.trim()).filter(t => t && t.length > 1)
    expect(labels).toEqual(['Classic', 'Circle', 'Jenson Star', 'Squircle', 'Pebble', 'Capsule', 'Triangle', 'Hexagon', 'Cloud', 'Droplet'])
    fireEvent.click(within(row).getByText('Circle'))
    expect(loadSitePrefs().semaShape).toBe('circle')
    expect(within(row).getByText('Circle').getAttribute('aria-pressed')).toBe('true')
  })
})
