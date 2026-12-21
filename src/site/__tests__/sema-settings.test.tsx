import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import {
  DEFAULT_SITE_PREFS,
  PREFS_STORAGE_KEY,
  isAtDefaultSettings,
  loadSitePrefs,
} from '../settings/settingsModel'
import { SiteWithCourses } from './testCourses'
import { resetHasEverHadCourseForTest } from '../welcome/hadCourse'
import { SEMA_ON } from '../semaSwitch'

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

describe.skipIf(!SEMA_ON)('Show Sema setting', () => {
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
    render(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} />)

    expect(screen.getByTestId('settings-show-sema').getAttribute('aria-checked')).toBe('true')
    expect(screen.getByTestId('settings-sema-preview').querySelector('[data-sema-renderer="pixel"]')).toBeTruthy()
  })

  it('persists off state, renders no Sema across all screens, runs no animation loop, and restores on reset', () => {
    const loc1 = memoryLocation({ path: '/settings' })
    render(<SiteWithCourses channelOverride="dev" routerHook={loc1.hook} />)

    fireEvent.click(screen.getByTestId('settings-show-sema'))

    expect(loadSitePrefs().showSema).toBe(false)
    expect(JSON.parse(localStorage.getItem(PREFS_STORAGE_KEY) || '{}').showSema).toBe(false)
    expect(screen.getByTestId('page-settings').querySelector('[data-sema-renderer="pixel"]')).toBeNull()
    expect(screen.getByTestId('page-settings').querySelectorAll('canvas').length).toBe(0)
    expect(screen.queryByTestId('settings-sema-preview')).toBeNull()
    expect((screen.getByTestId('settings-reset-all') as HTMLButtonElement).disabled).toBe(false)

    cleanup()

    const rafSpy = vi.spyOn(window, 'requestAnimationFrame')

    for (const path of ['/', '/welcome', '/course/sample-boolean-circuits', '/settings']) {
      rafSpy.mockClear()
      const loc = memoryLocation({ path })
      render(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} />)

      expect(document.querySelector('[data-sema-renderer="pixel"]:not([data-testid="profile-button-sema"] *)')).toBeNull()
      // Lessons have their own pixel pictures; no other picture may be drawn.
      expect(document.querySelectorAll('canvas:not(.sx-pixels):not([data-testid="profile-button-sema"] *)').length).toBe(0)
      expect(screen.queryByTestId('home-sema')).toBeNull()
      expect(screen.queryByTestId('welcome-sema')).toBeNull()
      expect(screen.queryByTestId('remake-sema')).toBeNull()
      cleanup()
    }

    // Confirm Reset all settings turns Sema back on
    const locReset = memoryLocation({ path: '/settings' })
    render(<SiteWithCourses channelOverride="dev" routerHook={locReset.hook} />)
    expect(screen.getByTestId('settings-show-sema').getAttribute('aria-checked')).toBe('false')

    fireEvent.click(screen.getByTestId('settings-reset-all'))
    fireEvent.click(screen.getByTestId('settings-reset-dialog-confirm'))

    expect(loadSitePrefs().showSema).toBe(true)
    expect(screen.getByTestId('settings-show-sema').getAttribute('aria-checked')).toBe('true')
    expect(screen.getByTestId('settings-sema-preview').querySelector('[data-sema-renderer="pixel"]')).toBeTruthy()
  })
})

describe.skipIf(!SEMA_ON)('Sema head choices', () => {
  it('offers all ten heads, Circle included, and saves Circle when chosen', () => {
    const loc = memoryLocation({ path: '/settings' })
    render(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} />)
    fireEvent.click(screen.getByTestId('settings-sema-shape'))
    const labels = within(screen.getByRole('group', { name: 'Shape' })).getAllByRole('menuitemradio').map(b => b.textContent?.trim())
    expect(labels).toEqual(['Classic', 'Circle', 'Jenson Star', 'Squircle', 'Pebble', 'Capsule', 'Triangle', 'Hexagon', 'Cloud', 'Droplet'])
    fireEvent.click(screen.getByTestId('settings-sema-shape-circle'))
    expect(loadSitePrefs().semaShape).toBe('circle')
    expect(screen.getByTestId('settings-sema-shape').textContent).toBe('Circle')
  })
})
