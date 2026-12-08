import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryLocation } from 'wouter/memory-location'
import { SiteApp } from '../SiteApp'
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
  it('leaves no Dock tab active on Settings, Extensions, and Add (phone)', () => {
    for (const path of ['/settings', '/settings/extensions', '/add']) {
      cleanup()
      const { hook } = memoryLocation({ path })
      render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

      const dock = screen.getByTestId('phone-bottom-bar')
      expect(within(dock).queryByTestId('phone-active-pill')).toBeNull()
      for (const link of within(dock).getAllByRole('link')) {
        expect(link.getAttribute('aria-current')).toBeNull()
        expect(link.getAttribute('data-active')).toBeNull()
      }
    }
  })

  it('omits the duplicate phone top-bar title on Settings, Extensions, and Add (C19)', () => {
    for (const path of ['/settings', '/settings/extensions', '/add']) {
      cleanup()
      const { hook } = memoryLocation({ path })
      render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

      const phoneBar = screen.getByTestId('phone-top-bar')
      expect(phoneBar.querySelector('.sx-phone-top-title')).toBeNull()
      const backBtn = within(phoneBar).getByRole('button', { name: /^Back to / })
      expect(backBtn.classList.contains('sx-icon-btn')).toBe(true)
      const arrowSvg = backBtn.querySelector('svg')
      expect(arrowSvg?.getAttribute('width')).toBe('18')
      expect(arrowSvg?.getAttribute('height')).toBe('18')
    }
  })

  it('hides the phone top-bar search icon on Add and sets showSearchInPhoneTop false', () => {
    expect(parseSiteRoute('/add').showSearchInPhoneTop).toBe(false)
    const { hook } = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

    const phoneBar = screen.getByTestId('phone-top-bar')
    expect(within(phoneBar).queryByTestId('phone-search-trigger')).toBeNull()
    expect(phoneBar.querySelector('input[type="search"]')).toBeNull()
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

    // Shared boolean switch markup with off-state track
    const soundRow = within(panel).getByTestId('site-menu-sound')
    expect(soundRow.querySelector('.sx-switch')).toBeTruthy()
    expect(soundRow.querySelector('.sx-switch-thumb')).toBeTruthy()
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
    const origin = nextSettingsOrigin(DEFAULT_SETTINGS_ORIGIN, parseSiteRoute('/'))
    expect(origin).toBe(DEFAULT_SETTINGS_ORIGIN)
  })
})
