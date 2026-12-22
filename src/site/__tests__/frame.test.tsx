import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import {
  getChannelLabel,
  logChannelStartup,
  resetChannelLogForTest,
  resolveChannel,
} from '../core/channel'
import { SyntaxMark } from '../components/SyntaxMark'
import {
  DEFAULT_SETTINGS_ORIGIN,
  nextSettingsOrigin,
  parseSiteRoute,
} from '../frame/routeState'
import { SiteWithCourses } from './testCourses'
import { add, defineMod, registerMod, resetPartsRegistry } from '../slots/registry'
import { Slot } from '../slots/Part'

function mockMatchMedia(overrides?: { dark?: boolean; phone?: boolean; reducedMotion?: boolean }) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches:
        query.includes('prefers-color-scheme: dark')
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
  window.scrollTo = vi.fn()
  resetPartsRegistry()
  resetChannelLogForTest()
})

afterEach(() => {
  cleanup()
  resetPartsRegistry()
  vi.restoreAllMocks()
})

describe('channel resolution and structured logging', () => {
  it('resolves env channel values and hostname fallbacks accurately', () => {
    expect(resolveChannel({ envChannel: 'dev', hostname: 'syntax.org' }).channel).toBe('dev')
    expect(resolveChannel({ envChannel: 'beta', hostname: 'syntax.org' }).channel).toBe('beta')
    expect(resolveChannel({ envChannel: 'stable', hostname: 'localhost' }).channel).toBe('stable')
    expect(resolveChannel({ envChannel: 'local', hostname: 'syntax.org' }).channel).toBe('local')

    expect(resolveChannel({ envChannel: '', hostname: 'localhost' }).channel).toBe('local')
    expect(resolveChannel({ envChannel: '', hostname: 'dev.syntax.org' }).channel).toBe('dev')
    expect(resolveChannel({ envChannel: '', hostname: 'beta.syntax.org' }).channel).toBe('beta')
    expect(resolveChannel({ envChannel: '', hostname: 'syntax.org' }).channel).toBe('stable')

    expect(getChannelLabel('dev')).toBe('Dev')
    expect(getChannelLabel('local')).toBe('Dev')
    expect(getChannelLabel('beta')).toBe('Beta')
    expect(getChannelLabel('stable')).toBeNull()
  })

  it('logs a structured JSON warning when VITE_SYNTAX_CHANNEL is unknown', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const res = resolveChannel({ envChannel: 'nightly', hostname: 'syntax.org' })
    expect(res.channel).toBe('stable')
    expect(warnSpy).toHaveBeenCalledTimes(1)
    const parsed = JSON.parse(String(warnSpy.mock.calls[0]?.[0]))
    expect(parsed.area).toBe('channel')
    expect(parsed.event).toBe('channel.unknown_env')
  })

  it('logs startup channel once as a structured JSON line', () => {
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {})
    logChannelStartup()
    logChannelStartup()
    expect(infoSpy).toHaveBeenCalledTimes(1)
    const parsed = JSON.parse(String(infoSpy.mock.calls[0]?.[0]))
    expect(parsed.area).toBe('channel')
    expect(parsed.event).toBe('channel.resolved')
  })
})

describe('SyntaxMark channel variants', () => {
  it('renders Dev with rainbow class and no semicolon on dev and local channels', () => {
    const { rerender } = render(<SyntaxMark channel="dev" onNavigate={vi.fn()} />)
    const devBadge = screen.getByTestId('channel-badge')
    expect(devBadge.textContent).toBe('Dev')
    expect(devBadge.className).toContain('sx-mark-rainbow')
    expect(screen.queryByText(';')).toBeNull()
    const mark = screen.getByTestId('syntax-mark')
    expect(mark.textContent).toBe('SyntaxDev')
    expect(mark.contains(devBadge)).toBe(true)

    rerender(<SyntaxMark channel="local" onNavigate={vi.fn()} />)
    expect(screen.getByTestId('channel-badge').textContent).toBe('Dev')
    expect(screen.getByTestId('channel-badge').className).toContain('sx-mark-rainbow')
  })

  it('renders Beta with rainbow class and no semicolon on beta channel', () => {
    render(<SyntaxMark channel="beta" onNavigate={vi.fn()} />)
    const betaBadge = screen.getByTestId('channel-badge')
    expect(betaBadge.textContent).toBe('Beta')
    expect(betaBadge.className).toContain('sx-mark-rainbow')
    expect(screen.queryByText(';')).toBeNull()
    expect(screen.getByTestId('syntax-mark').textContent).toBe('SyntaxBeta')
  })

  it('renders plain Syntax mark without channel word or semicolon on stable channel', () => {
    render(<SyntaxMark channel="stable" onNavigate={vi.fn()} />)
    expect(screen.queryByTestId('channel-badge')).toBeNull()
    expect(screen.queryByText(';')).toBeNull()
    expect(screen.getByTestId('syntax-mark').textContent).toBe('Syntax')
  })
})

describe('Slot isolation primitive', () => {
  it('isolates a throwing entry in frame.bar.end without taking down sibling entries or the page', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    function BrokenAddition(): never {
      throw new Error('boom from broken extension')
    }
    function HealthyAddition() {
      return <span data-testid="healthy-slot-item">Healthy item</span>
    }

    registerMod(
      defineMod({
        id: 'broken-widget',
        name: 'Broken counter',
        contributions: [add('frame.bar.end@1', BrokenAddition, { order: 1 })],
      }),
    )
    registerMod(
      defineMod({
        id: 'healthy-widget',
        name: 'Healthy widget',
        contributions: [add('frame.bar.end@1', HealthyAddition, { order: 2 })],
      }),
    )

    const { hook } = memoryLocation({ path: '/' })
    render(<SiteWithCourses channelOverride="dev" routerHook={hook} />)

    // Frame and Home still render normally
    expect(screen.getByTestId('page-home')).toBeTruthy()
    expect(screen.getByTestId('desktop-bar')).toBeTruthy()

    // Broken entry is auto-disabled and named in ModStatusBar while healthy sibling still renders
    expect(screen.getByTestId('mod-fault-broken-widget').textContent).toContain('Broken counter')
    expect(screen.getAllByTestId('healthy-slot-item').length).toBeGreaterThan(0)

    // Structured JSON log emitted with scope "mods"
    const jsonErrorCall = errSpy.mock.calls.find(call => {
      try {
        const parsed = JSON.parse(String(call[0]))
        return parsed.area === 'mods' && parsed.event === 'mod.render_crash'
      } catch {
        return false
      }
    })
    expect(jsonErrorCall).toBeTruthy()
  })

  it('renders null when a slot has no registered entries', () => {
    const { container } = render(<Slot id="home.after-lead@1" model={{}} />)
    expect(container.firstChild).toBeNull()
  })
})

describe('SiteApp navigation, pill movement, search shortcut, and lesson frame hiding', () => {
  it('moves the active pill to the pressed tab and updates settings origin cleanly', () => {
    const { hook } = memoryLocation({ path: '/' })
    render(<SiteWithCourses channelOverride="dev" routerHook={hook} />)

    const deskBar = screen.getByTestId('desktop-bar')
    const nav = deskBar.querySelector('nav.sx-capsule')!
    const homeTab = deskBar.querySelector('[data-nav-tab="home"]')!
    const libraryTab = deskBar.querySelector('[data-nav-tab="library"]')!

    expect(homeTab.getAttribute('aria-current')).toBe('page')
    expect(homeTab.getAttribute('data-active')).toBe('true')
    expect(libraryTab.getAttribute('data-active')).toBeNull()
    expect(nav.querySelector('[data-testid="active-tab-pill"]')).toBeTruthy()

    fireEvent.click(libraryTab)

    expect(screen.getByTestId('page-library')).toBeTruthy()
    expect(libraryTab.getAttribute('aria-current')).toBe('page')
    expect(libraryTab.getAttribute('data-active')).toBe('true')
    expect(homeTab.getAttribute('data-active')).toBeNull()
    expect(nav.querySelector('[data-testid="active-tab-pill"]')).toBeTruthy()
  })

  it.each([false, true])('keeps the tab indicator in sync with navigation history (phone: %s)', phone => {
    mockMatchMedia({ phone })
    const { hook, navigate } = memoryLocation({ path: '/library' })
    render(<SiteWithCourses channelOverride="dev" routerHook={hook} />)

    const bar = screen.getByTestId(phone ? 'phone-bottom-bar' : 'desktop-bar')
    const home = bar.querySelector<HTMLElement>('[data-nav-tab="home"]')!
    const library = bar.querySelector<HTMLElement>('[data-nav-tab="library"]')!

    fireEvent.click(home)
    expect(home.getAttribute('aria-current')).toBe('page')

    act(() => navigate('/library'))
    expect(library.getAttribute('aria-current')).toBe('page')
    expect(home.getAttribute('aria-current')).toBeNull()

    act(() => navigate('/'))
    expect(home.getAttribute('aria-current')).toBe('page')
    expect(library.getAttribute('aria-current')).toBeNull()
  })

  it.each([false, true])('honors the last of two tab presses before a render (phone: %s)', phone => {
    mockMatchMedia({ phone })
    const { hook, history } = memoryLocation({ path: '/library', record: true })
    render(<SiteWithCourses channelOverride="dev" routerHook={hook} />)

    const bar = screen.getByTestId(phone ? 'phone-bottom-bar' : 'desktop-bar')
    const home = bar.querySelector<HTMLElement>('[data-nav-tab="home"]')!
    const library = bar.querySelector<HTMLElement>('[data-nav-tab="library"]')!

    act(() => {
      home.click()
      library.click()
    })
    expect(history).toEqual(['/library', '/', '/library'])
    expect(library.getAttribute('aria-current')).toBe('page')
    expect(home.getAttribute('aria-current')).toBeNull()
    expect(window.scrollTo).not.toHaveBeenCalled()

    fireEvent.click(library)
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
    expect(history).toHaveLength(3)
  })

  it('opens and focuses the desktop search field on Ctrl+K and /', () => {
    const { hook } = memoryLocation({ path: '/' })
    render(<SiteWithCourses channelOverride="dev" routerHook={hook} />)

    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    const searchTrigger = deskBar.querySelector('[data-testid="desk-search-trigger"]') as HTMLButtonElement
    expect(document.activeElement).not.toBe(searchInput)
    expect(searchTrigger.getAttribute('aria-expanded')).toBe('false')

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(searchTrigger.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(searchInput)

    fireEvent.keyDown(searchInput, { key: 'Escape' })
    expect(searchTrigger.getAttribute('aria-expanded')).toBe('false')

    fireEvent.keyDown(window, { key: '/' })
    expect(searchTrigger.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(searchInput)
  })

  it('recognizes /maker/:id routes as Maker instead of Not Here', () => {
    const { hook } = memoryLocation({ path: '/maker/dev' })
    render(<SiteWithCourses channelOverride="dev" routerHook={hook} />)

    expect(screen.queryByTestId('page-not-here')).toBeNull()
    expect(document.title).toContain('Maker')
  })

  it('focuses the phone search input after opening it with Ctrl+K', () => {
    mockMatchMedia({ phone: true })
    const { hook } = memoryLocation({ path: '/library' })
    render(<SiteWithCourses channelOverride="dev" routerHook={hook} />)
    const bar = screen.getByTestId('phone-top-bar')
    expect(bar.querySelector('input[type="search"]')).toBeNull()

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    const input = bar.querySelector('input[type="search"]')
    expect(input).not.toBeNull()
    expect(document.activeElement).toBe(input)
  })

  it('hides the frame and phone bottom bar on a lesson route and shows the quiet remake page', () => {
    const { hook } = memoryLocation({
      path: '/course/sample-boolean-circuits/lesson/when-is-a-wire-on',
    })
    render(<SiteWithCourses channelOverride="dev" routerHook={hook} />)

    expect(screen.getByTestId('site-frame-fullscreen')).toBeTruthy()
    expect(screen.getByTestId('page-lesson-remake')).toBeTruthy()
    expect(screen.queryByTestId('desktop-bar')).toBeNull()
    // The phone bar stays mounted so it can slide away, hidden and out of reach (AGREED.md section 6)
    const dock = screen.getByTestId('phone-bottom-bar')
    expect(dock.getAttribute('data-hidden')).toBe('true')
    expect(dock.hasAttribute('inert')).toBe(true)
  })

  it('shows Not here page inside the frame for unknown routes', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { hook } = memoryLocation({ path: '/no-such-page' })
    render(<SiteWithCourses channelOverride="dev" routerHook={hook} />)

    expect(screen.getByTestId('desktop-bar')).toBeTruthy()
    expect(screen.getByTestId('page-not-here')).toBeTruthy()
    expect(screen.getByText("There's nothing at this address.")).toBeTruthy()
    expect(warnSpy).toHaveBeenCalled()
  })

  it('tracks settings origin without letting lessons overwrite it', () => {
    let origin = DEFAULT_SETTINGS_ORIGIN
    origin = nextSettingsOrigin(origin, parseSiteRoute('/library'))
    expect(origin).toEqual({ path: '/library', label: 'Library', phoneTab: 'library' })

    origin = nextSettingsOrigin(
      origin,
      parseSiteRoute('/course/curves-in-motion/lesson/when-is-a-wire-on'),
    )
    expect(origin.label).toBe('Library')

    origin = nextSettingsOrigin(origin, parseSiteRoute('/settings'))
    expect(origin.label).toBe('Library')

    origin = nextSettingsOrigin(origin, parseSiteRoute('/course/curves-in-motion'))
    expect(origin).toEqual({
      path: '/course/curves-in-motion',
      label: 'Curves In Motion',
      phoneTab: 'library',
    })
  })
})
