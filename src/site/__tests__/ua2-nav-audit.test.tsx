import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryLocation } from 'wouter/memory-location'
import { SiteApp } from './site-app-warm'
import { SiteMenu } from '../frame/SiteMenu'
import { DEFAULT_SETTINGS_ORIGIN, nextSettingsOrigin, parseSiteRoute } from '../frame/routeState'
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

async function flushFrame() {
  await act(async () => {
    await new Promise(resolve => requestAnimationFrame(() => resolve(null)))
  })
}

beforeEach(() => {
  mockMatchMedia({ phone: true })
  window.scrollTo = vi.fn()
  resetPartsRegistry()
})

afterEach(() => {
  cleanup()
  resetPartsRegistry()
  vi.restoreAllMocks()
})

describe('UA2 navigation, keyboard, menu, and timing audit fixes', () => {
  it('marks Profile in the Dock on Settings, Extensions, and Add when no tab led there (map 5)', () => {
    for (const path of ['/settings', '/settings/extensions', '/add']) {
      cleanup()
      const { hook } = memoryLocation({ path })
      render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

      const dock = screen.getByTestId('phone-bottom-bar')
      expect(within(dock).getByTestId('phone-active-pill').getAttribute('data-pill-index')).toBe('2')
      for (const link of within(dock).getAllByRole('link')) {
        expect(link.getAttribute('aria-current')).toBeNull()
        const isProfile = link.getAttribute('data-nav-tab') === 'profile'
        expect(link.getAttribute('data-active')).toBe(isProfile ? 'true' : null)
      }
    }
  })

  it('keeps the Library tab marked when Add is reached from the Library, and marks Profile when the Menu led there', async () => {
    const { hook, navigate } = memoryLocation({ path: '/library', record: true })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)
    act(() => navigate('/add'))
    const dock = screen.getByTestId('phone-bottom-bar')
    await waitFor(() => {
      expect(dock.querySelector('[data-nav-tab="library"]')?.getAttribute('data-active')).toBe('true')
    })

    act(() => navigate('/library'))
    const phoneBar = screen.getByTestId('phone-top-bar')
    fireEvent.click(within(phoneBar).getByTestId('site-menu-trigger'))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Settings' }))
    await waitFor(() => {
      expect(dock.querySelector('[data-nav-tab="profile"]')?.getAttribute('data-active')).toBe('true')
    })
    expect(within(phoneBar).getByRole('button', { name: 'Back to Library' })).toBeTruthy()
  })

  it('shows the back arrow then the screen name on Settings and Extensions, and the search on Add (map 5)', () => {
    for (const path of ['/settings', '/settings/extensions', '/add']) {
      cleanup()
      const { hook } = memoryLocation({ path })
      render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

      const phoneBar = screen.getByTestId('phone-top-bar')
      if (path === '/add') {
        expect(phoneBar.querySelector('.sx-phone-top-title')).toBeNull()
        expect(phoneBar.querySelector('input[type="search"]')).toBeTruthy()
      } else {
        expect(phoneBar.querySelector('.sx-phone-top-title')?.textContent).toBe(
          path === '/settings' ? 'Settings' : 'Courses and Tools',
        )
        expect(phoneBar.querySelector('input[type="search"]')).toBeNull()
      }
      const backBtn = within(phoneBar).getByRole('button', { name: /^Back to / })
      expect(backBtn.classList.contains('sx-icon-btn')).toBe(true)
      const arrowSvg = backBtn.querySelector('svg')
      expect(arrowSvg?.getAttribute('width')).toBe('18')
      expect(arrowSvg?.getAttribute('height')).toBe('18')
    }
  })

  it('puts Add search in the phone top bar, in place of the screen name', () => {
    expect(parseSiteRoute('/add').showSearchInPhoneTop).toBe(false)
    const { hook } = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

    const phoneBar = screen.getByTestId('phone-top-bar')
    expect(within(phoneBar).queryByTestId('phone-search-trigger')).toBeNull()
    expect(phoneBar.querySelector('.sx-phone-top-title')).toBeNull()
    const input = phoneBar.querySelector('input[type="search"]') as HTMLInputElement
    expect(input.placeholder).toBe('Search courses and tools')
    expect(screen.queryByTestId('add-search-row')).toBeNull()
  })

  it('uses ui/menu, ui/action IconButton, Match device capsule, and shared Switch in SiteMenu (C14, C39, C40, C67)', async () => {
    const onColorMode = vi.fn()
    render(
      <SiteMenu
        colorMode="system"
        onColorMode={onColorMode}
        soundOn={false}
        onSound={vi.fn()}
        showSema={true}
        onShowSema={vi.fn()}
        onNavigate={vi.fn()}
        path="/"
        placement="phone"
      />,
    )

    const trigger = screen.getByTestId('site-menu-trigger')
    expect(trigger.classList.contains('sx-icon-btn')).toBe(true)

    fireEvent.click(trigger)
    await flushFrame()

    const panel = screen.getByTestId('site-menu-dropdown')
    expect(panel.classList.contains('sx-menu-panel')).toBe(true)
    expect(panel.getAttribute('data-sx-portal')).toBe('true')

    const matchDevice = within(panel).getByRole('menuitemradio', { name: 'Match device' })
    expect(matchDevice.getAttribute('aria-checked')).toBe('true')
    expect(within(panel).queryByRole('menuitemradio', { name: 'Auto' })).toBeNull()

    // ArrowLeft/ArrowRight move within the Appearance switch row
    matchDevice.focus()
    fireEvent.keyDown(matchDevice, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(within(panel).getByRole('menuitemradio', { name: 'Light' }))

    // Sounds uses the same On/Off capsule as Settings, not a coloured toggle (rule 1)
    const soundRow = within(panel).getByTestId('site-menu-sound')
    expect(soundRow.querySelector('.sx-switch')).toBeNull()
    expect(soundRow.querySelector('.sx-capsule')).toBeTruthy()
    expect(within(soundRow).getByTestId('site-menu-sound-off').getAttribute('aria-checked')).toBe('true')
  })

  it('applies sx-page-enter consistently on initial load as well as navigation (C59)', () => {
    const { hook } = memoryLocation({ path: '/' })
    const { container } = render(
      <SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />,
    )

    const homePane = container.querySelector('[data-keepalive-tab="home"]') as HTMLElement
    expect(homePane.className).toContain('sx-page-enter')
  })

  it('uses an 18px back arrow and ui/action Button in DesktopBar settings nav (C47)', () => {
    mockMatchMedia({ phone: false })
    const { hook } = memoryLocation({ path: '/settings' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

    const backBtn = screen.getByTestId('settings-back-bubble')
    expect(backBtn.classList.contains('sx-action-btn')).toBe(true)
    const arrowSvg = backBtn.querySelector('svg')
    expect(arrowSvg?.getAttribute('width')).toBe('18')
    expect(arrowSvg?.getAttribute('height')).toBe('18')
  })

  it('preserves reference equality in nextSettingsOrigin when unchanged (C60)', () => {
    const home = nextSettingsOrigin(DEFAULT_SETTINGS_ORIGIN, parseSiteRoute('/'))
    expect(home.phoneTab).toBe('home')
    expect(nextSettingsOrigin(home, parseSiteRoute('/'))).toBe(home)
  })
})
