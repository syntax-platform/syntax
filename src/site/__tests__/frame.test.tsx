import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import {
  getChannelLabel,
  logChannelStartup,
  resetChannelLogForTest,
} from '../core/channel'
import { channelOf } from '../core/channelRule'
import {
  parseSiteRoute,
} from '../frame/routeState'
import { SiteWithCourses } from './testCourses'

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
  resetChannelLogForTest()
})

afterEach(() => {
  cleanup()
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

describe('Pages inside the frame', () => {
  it('recognizes /maker/:id routes as Maker instead of Not Here', () => {
    const { hook } = memoryLocation({ path: '/maker/dev' })
    render(<SiteWithCourses channelOverride="dev" routerHook={hook} />)

    expect(screen.queryByTestId('page-not-here')).toBeNull()
    expect(document.title).toContain('Maker')
  })

  it('shows Not here page inside the frame for unknown routes', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { hook } = memoryLocation({ path: '/no-such-page' })
    render(<SiteWithCourses channelOverride="dev" routerHook={hook} />)

    expect(screen.getByTestId('shell-bar')).toBeTruthy()
    expect(screen.getByTestId('page-not-here')).toBeTruthy()
    expect(screen.getByText('Nothing Here')).toBeTruthy()
    expect(warnSpy).toHaveBeenCalled()
  })

})
