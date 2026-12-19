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
  it('keeps the phone tab bar on Settings, Courses and Add, and the section list marks where you are', () => {
    for (const [path, label] of [['/settings', 'General'], ['/settings/extensions', 'Courses'], ['/add', 'Courses']] as const) {
      cleanup()
      const { hook } = memoryLocation({ path })
      render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

      // One way to move between sections: the page's own list, never a second dock.
      const dock = screen.getByTestId('phone-bottom-bar')
      expect(within(dock).queryByTestId('phone-settings-dock')).toBeNull()
      expect(dock.querySelector('[data-nav-tab="home"]')).toBeTruthy()
      const sections = within(screen.getByTestId('settings-sections'))
      expect(sections.getByRole('button', { name: label, hidden: true }).getAttribute('aria-pressed')).toBe('true')
    }
  })

  it('opening Settings from the Menu on the Library opens General and goes Back to Library', async () => {
    const { hook, navigate } = memoryLocation({ path: '/library', record: true })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)
    act(() => navigate('/library'))
    const phoneBar = screen.getByTestId('phone-top-bar')
    fireEvent.click(within(phoneBar).getByTestId('site-menu-trigger'))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Settings' }))
    await waitFor(() => {
      const sections = within(screen.getByTestId('settings-sections'))
      expect(sections.getByRole('button', { name: 'General' }).getAttribute('aria-pressed')).toBe('true')
    })
    expect(within(phoneBar).getByRole('button', { name: 'Back to Library' })).toBeTruthy()
  })

  it('shows the back arrow then the screen name on Settings and Courses, and the search on Add (map 5)', () => {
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
          path === '/settings' ? 'Settings' : 'Courses',
        )
        expect(phoneBar.querySelector('input[type="search"]')).toBeNull()
      }
      // On Add the Add sheet is open, so the frame behind it is hidden from the reader.
      const backBtn = within(phoneBar).getByRole('button', { name: /^Back to /, hidden: true })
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

  it('on a desk the tabs are the centred switch, as on Profile, each one an address (C47)', () => {
    mockMatchMedia({ phone: false })
    const { hook, history } = memoryLocation({ path: '/settings', record: true })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

    // The bar keeps no settings nav of its own; the page's switch is the one way between tabs.
    expect(screen.queryByTestId('settings-back-bubble')).toBeNull()
    const tabs = within(screen.getByTestId('settings-sections'))
    expect(tabs.getAllByRole('button').map(b => b.textContent)).toEqual(['General', 'Courses', 'Community'])
    fireEvent.click(tabs.getByRole('button', { name: 'Courses' }))
    expect(history?.at(-1)).toBe('/settings/courses')
  })

  it('preserves reference equality in nextSettingsOrigin when unchanged (C60)', () => {
    const home = nextSettingsOrigin(DEFAULT_SETTINGS_ORIGIN, parseSiteRoute('/'))
    expect(home.phoneTab).toBe('home')
    expect(nextSettingsOrigin(home, parseSiteRoute('/'))).toBe(home)
  })
})
