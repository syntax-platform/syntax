import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import {
  getChannelLabel,
  logChannelStartup,
  resetChannelLogForTest,
} from '../core/channel'
import { channelOf } from '../core/channelRule'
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
    expect(channelOf('dev', 'syntax.org')).toBe('dev')
    expect(channelOf('beta', 'syntax.org')).toBe('beta')
    expect(channelOf('stable', 'localhost')).toBe('stable')
    expect(channelOf('local', 'syntax.org')).toBe('local')

    expect(channelOf('', 'localhost')).toBe('local')
    expect(channelOf('', 'dev.syntax.org')).toBe('dev')
    expect(channelOf('', 'beta.syntax.org')).toBe('beta')
    expect(channelOf('', 'syntax.org')).toBe('stable')

    expect(getChannelLabel('dev')).toBe('Dev')
    expect(getChannelLabel('local')).toBe('Dev')
    expect(getChannelLabel('beta')).toBe('Beta')
    expect(getChannelLabel('stable')).toBeNull()
  })

  it('says so when the build names an unknown channel, and tells the channel from the host', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(console, 'info').mockImplementation(() => {})
    vi.stubEnv('VITE_SYNTAX_CHANNEL', 'nightly')
    expect(channelOf('nightly', 'syntax.org')).toBe('stable')
    logChannelStartup()
    vi.unstubAllEnvs()
    expect(JSON.parse(String(warnSpy.mock.calls[0]?.[0]))).toMatchObject({ area: 'channel', event: 'channel.unknown_env' })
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
  it('recognizes /maker/:id routes as Maker instead of Not Here', () => {
    const { hook } = memoryLocation({ path: '/maker/dev' })
    render(<SiteWithCourses channelOverride="dev" routerHook={hook} />)

    expect(screen.queryByTestId('page-not-here')).toBeNull()
    expect(document.title).toContain('Maker')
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

})
