import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { channelScript } from '../channelSky/channelSky'
import {
  CHANNEL_PREFERENCE_KEY,
  channelTargetUrl,
  readChannelPreference,
  switchChannel,
  writeChannelPreference,
} from '../core/channelPreference'
import { groupOf } from '../core/storage/saved'
import { ErrorScreen } from '../components/ErrorScreen'
import { AboutSection } from '../settings/tabs/AboutSection'

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  document.cookie = 'syntax_channel=; Path=/; Max-Age=0'
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('channelPreference', () => {
  it('stays on this device', () => {
    expect([CHANNEL_PREFERENCE_KEY, 'syntax.channel-redirect-at'].map(groupOf)).toEqual(['device', 'device'])
  })

  it('maps app.<domain> and beta.<domain> with a loop-safe handoff and keeps the page', () => {
    expect(
      channelTargetUrl('beta', { currentHref: 'https://app.syntax1.one/settings/about' }),
    ).toBe('https://beta.syntax1.one/settings/about?channel=beta')

    expect(
      channelTargetUrl('stable', { currentHref: 'https://beta.syntax1.one/library?show=made#top' }),
    ).toBe('https://app.syntax1.one/library?show=made&channel=stable#top')

    expect(
      channelTargetUrl('stable', { currentHref: 'https://beta.syntax1.one/broken', keepPage: false }),
    ).toBe('https://app.syntax1.one/?channel=stable')
  })

  it('falls back to canonical syntax1.one origins from localhost', () => {
    expect(
      channelTargetUrl('beta', { currentHref: 'http://localhost:5189/settings' }),
    ).toBe('https://beta.syntax1.one/settings?channel=beta')
    expect(
      channelTargetUrl('stable', { currentHref: 'http://localhost:5189/settings' }),
    ).toBe('https://app.syntax1.one/settings?channel=stable')
  })

  it('persists preference and navigates cleanly on switchChannel', () => {
    const nav = vi.fn()
    writeChannelPreference('stable')
    expect(readChannelPreference()).toBe('stable')

    const dest = switchChannel('beta', { navigate: nav })
    expect(localStorage.getItem(CHANNEL_PREFERENCE_KEY)).toBe('beta')
    expect(readChannelPreference()).toBe('beta')
    expect(dest).toContain('?channel=beta')
    expect(nav).toHaveBeenCalledWith(dest)
  })
})

describe('pre-paint channel redirect script', () => {
  function runBootScript(opts: {
    setting?: string
    hostname: string
    pathname?: string
    search?: string
    hash?: string
    storedPref?: string | null
    cookie?: string
    lastRedirectAt?: string | null
  }) {
    const store = new Map<string, string>()
    if (opts.storedPref) store.set(CHANNEL_PREFERENCE_KEY, opts.storedPref)
    const session = new Map<string, string>()
    if (opts.lastRedirectAt) session.set('syntax.channel-redirect-at', opts.lastRedirectAt)

    const replacedUrls: string[] = []
    const historyReplaced: string[] = []
    let cookieVal = opts.cookie ?? ''

    const fakeLocation = {
      protocol: 'https:',
      hostname: opts.hostname,
      port: '',
      pathname: opts.pathname ?? '/',
      search: opts.search ?? '',
      hash: opts.hash ?? '',
      replace: (url: string) => replacedUrls.push(url),
    }
    const fakeDocument = {
      documentElement: { dataset: {} as Record<string, string> },
      querySelector: () => null,
      addEventListener: () => {},
      hidden: false,
      get cookie() {
        return cookieVal
      },
      set cookie(v: string) {
        cookieVal = v
      },
    }
    const fakeStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    }
    const fakeSession = {
      getItem: (k: string) => session.get(k) ?? null,
      setItem: (k: string, v: string) => session.set(k, v),
    }
    const fakeHistory = {
      replaceState: (_s: unknown, _t: string, url: string) => historyReplaced.push(url),
    }

    new Function(
      'location',
      'document',
      'getComputedStyle',
      'localStorage',
      'sessionStorage',
      'history',
      channelScript(opts.setting ?? ''),
    )(
      fakeLocation,
      fakeDocument,
      () => ({ getPropertyValue: () => '' }),
      fakeStorage,
      fakeSession,
      fakeHistory,
    )

    return {
      replacedUrls,
      historyReplaced,
      storedPref: store.get(CHANNEL_PREFERENCE_KEY) ?? null,
      cookieVal,
      channelAttr: fakeDocument.documentElement.dataset.channel ?? null,
    }
  }

  it('redirects app.syntax1.one straight to beta.syntax1.one when Beta is saved', () => {
    const res = runBootScript({
      setting: 'stable',
      hostname: 'app.syntax1.one',
      pathname: '/library',
      search: '?show=made',
      storedPref: 'beta',
    })
    expect(res.replacedUrls).toEqual(['https://beta.syntax1.one/library?show=made'])
  })

  it('redirects app.syntax1.one via shared subdomain cookie even when localStorage is empty', () => {
    const res = runBootScript({
      setting: 'stable',
      hostname: 'app.syntax1.one',
      pathname: '/settings',
      cookie: 'syntax_channel=beta',
    })
    expect(res.replacedUrls).toEqual(['https://beta.syntax1.one/settings'])
  })

  it('honours ?channel=stable handoff without looping, updates storage + cookie, and cleans URL', () => {
    const res = runBootScript({
      setting: 'stable',
      hostname: 'app.syntax1.one',
      search: '?channel=stable',
      pathname: '/settings',
      storedPref: 'beta',
      cookie: 'syntax_channel=beta',
    })
    expect(res.replacedUrls).toEqual([])
    expect(res.storedPref).toBe('stable')
    expect(res.cookieVal).toContain('syntax_channel=stable')
    expect(res.cookieVal).toContain('Domain=.syntax1.one')
    expect(res.historyReplaced).toEqual(['/settings'])
  })

  it('never redirects localhost or the landing domain syntax1.one', () => {
    const local = runBootScript({
      setting: 'local',
      hostname: 'localhost',
      storedPref: 'beta',
    })
    expect(local.replacedUrls).toEqual([])

    const landing = runBootScript({
      setting: 'stable',
      hostname: 'syntax1.one',
      storedPref: 'beta',
    })
    expect(landing.replacedUrls).toEqual([])
  })

  it('stops redirecting if the 4-second loop guard tripped', () => {
    const res = runBootScript({
      setting: 'stable',
      hostname: 'app.syntax1.one',
      storedPref: 'beta',
      lastRedirectAt: String(Date.now()),
    })
    expect(res.replacedUrls).toEqual([])
  })
})

describe('Alpha', () => {
  const report = (channel: 'stable' | 'beta' | 'alpha' | 'dev', onLeaveAlpha = vi.fn()) => render(
    <ErrorScreen heading="This screen didn't load" error={new Error('boom')} channel={channel} primaryLabel="Try Again" onPrimary={vi.fn()} onLeaveAlpha={onLeaveAlpha} />)

  it('opens from the (i) with its list still open, and is never what opens next time', async () => {
    // A list that closes steps back in history, which cancels the page being opened.
    const openAtLeaving: boolean[] = []
    const go = vi.fn(() => { openAtLeaving.push(!!screen.queryByTestId('about-versions')) })
    render(<AboutSection channel="beta" onNavigate={vi.fn()} onSwitchNavigate={go} />)
    expect(screen.queryByTestId('use-alpha')).toBeNull()
    fireEvent.click(screen.getByTestId('about-info'))
    fireEvent.click(screen.getByTestId('use-beta'))
    expect(go).not.toHaveBeenCalled()
    fireEvent.click(screen.getByTestId('about-info'))
    fireEvent.click(screen.getByTestId('use-alpha'))
    await vi.waitFor(() => expect(go).toHaveBeenCalledWith('https://syntax-alpha.pages.dev/'), { timeout: 30_000 })
    expect(openAtLeaving).toEqual([true])
    expect(localStorage.getItem(CHANNEL_PREFERENCE_KEY)).toBeNull()
  })

  it('is left for the address used before', () => {
    const go = vi.fn()
    writeChannelPreference('beta')
    render(<AboutSection channel="alpha" onNavigate={vi.fn()} onSwitchNavigate={go} />)
    fireEvent.click(screen.getByTestId('about-info'))
    fireEvent.click(screen.getByTestId('use-beta'))
    expect(go.mock.calls[0]?.[0]).toBe('https://beta.syntax1.one/?channel=beta')
  })

  it('has a way out on a broken screen, and no other channel shows it', () => {
    const go = vi.fn()
    report('alpha', go)
    fireEvent.click(screen.getByTestId('leave-alpha-button'))
    expect(go.mock.calls[0]?.[0]).toBe('https://app.syntax1.one/?channel=stable')
    cleanup()
    for (const channel of ['stable', 'beta', 'dev'] as const) {
      report(channel)
      expect(screen.queryByTestId('leave-alpha-button')).toBeNull()
      cleanup()
    }
  })

  it('keeps the domain when it is left from its own address', () => {
    expect(channelTargetUrl('stable', { currentHref: 'https://syntax-alpha.pages.dev/library', keepPage: false })).toBe('https://app.syntax1.one/?channel=stable')
  })
})
