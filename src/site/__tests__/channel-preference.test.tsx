import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { channelScript } from '../channelSky/channelSky'
import {
  CHANNEL_PREFERENCE_KEY,
  OLDER_CHANNEL_PREFERENCE_KEY,
  channelTargetUrl,
  readChannelPreference,
  upgradeOlderChannelPreference,
  switchChannel,
  writeChannelPreference,
} from '../core/channelPreference'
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

  it('moves a Beta choice an earlier build saved under its older key until its cut-off, never over a newer choice', () => {
    const beforeCutOff = Date.parse('2027-01-20T12:00:00Z')
    localStorage.setItem(OLDER_CHANNEL_PREFERENCE_KEY, 'beta')
    upgradeOlderChannelPreference(beforeCutOff)
    expect(localStorage.getItem(OLDER_CHANNEL_PREFERENCE_KEY)).toBeNull()
    expect(readChannelPreference()).toBe('beta')

    writeChannelPreference('stable')
    localStorage.setItem(OLDER_CHANNEL_PREFERENCE_KEY, 'beta')
    upgradeOlderChannelPreference(beforeCutOff)
    expect(localStorage.getItem(OLDER_CHANNEL_PREFERENCE_KEY)).toBeNull()
    expect(readChannelPreference()).toBe('stable')
  })

  it('only deletes the older key from its cut-off, with nothing moved', () => {
    document.cookie = 'syntax_channel=; Path=/; Max-Age=0'
    localStorage.setItem(OLDER_CHANNEL_PREFERENCE_KEY, 'beta')
    upgradeOlderChannelPreference(Date.parse('2027-01-21T00:00:00Z'))
    expect(localStorage.getItem(OLDER_CHANNEL_PREFERENCE_KEY)).toBeNull()
    expect(localStorage.getItem(CHANNEL_PREFERENCE_KEY)).toBeNull()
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

describe('AboutSection in Settings -> General', () => {
  it('shows Stable look and switches to Beta when toggled', () => {
    const onNavigate = vi.fn()
    const onSwitchNavigate = vi.fn()
    render(<AboutSection channel="stable" onNavigate={onNavigate} onSwitchNavigate={onSwitchNavigate} />)

    expect(screen.getByTestId('about-channel-banner').getAttribute('data-channel')).toBe('stable')
    expect(screen.getByTestId('about-channel-pill').textContent).toContain('Stable')
    expect(screen.getByTestId('about-version-chip').textContent).toContain('v')

    fireEvent.click(screen.getByRole('button', { name: 'Beta' }))
    expect(localStorage.getItem(CHANNEL_PREFERENCE_KEY)).toBe('beta')
    expect(onSwitchNavigate).toHaveBeenCalledTimes(1)
    expect(onSwitchNavigate.mock.calls[0]?.[0]).toContain('?channel=beta')
  })

  it('shows Beta look and switches back to Stable when toggled', () => {
    const onNavigate = vi.fn()
    const onSwitchNavigate = vi.fn()
    render(<AboutSection channel="beta" onNavigate={onNavigate} onSwitchNavigate={onSwitchNavigate} />)

    expect(screen.getByTestId('about-channel-banner').getAttribute('data-channel')).toBe('beta')
    expect(screen.getByTestId('about-channel-pill').textContent).toContain('Beta')

    fireEvent.click(screen.getByRole('button', { name: 'Stable' }))
    expect(localStorage.getItem(CHANNEL_PREFERENCE_KEY)).toBe('stable')
    expect(onSwitchNavigate).toHaveBeenCalledTimes(1)
    expect(onSwitchNavigate.mock.calls[0]?.[0]).toContain('?channel=stable')
  })
})

describe('ErrorScreen Beta escape to Stable', () => {
  it('shows Switch to Stable on Beta and navigates to Stable with ?channel=stable', () => {
    const onSwitchToStable = vi.fn()
    render(
      <ErrorScreen
        heading="This screen didn't load"
        copy="Try loading this screen again."
        error={new Error('Beta experiment boom')}
        channel="beta"
        primaryLabel="Try Again"
        onPrimary={vi.fn()}
        onSwitchToStable={onSwitchToStable}
      />,
    )

    const escapeBtn = screen.getByTestId('switch-to-stable-button')
    expect(escapeBtn.textContent).toContain('Switch to Stable')
    fireEvent.click(escapeBtn)

    expect(localStorage.getItem(CHANNEL_PREFERENCE_KEY)).toBe('stable')
    expect(onSwitchToStable).toHaveBeenCalledTimes(1)
    expect(onSwitchToStable.mock.calls[0]?.[0]).toContain('?channel=stable')
  })

  it('does not show Switch to Stable on Stable or Dev', () => {
    const { rerender } = render(
      <ErrorScreen
        heading="This screen didn't load"
        error={new Error('Stable boom')}
        channel="stable"
        primaryLabel="Try Again"
        onPrimary={vi.fn()}
      />,
    )
    expect(screen.queryByTestId('switch-to-stable-button')).toBeNull()

    rerender(
      <ErrorScreen
        heading="This screen didn't load"
        error={new Error('Dev boom')}
        channel="dev"
        primaryLabel="Try Again"
        onPrimary={vi.fn()}
      />,
    )
    expect(screen.queryByTestId('switch-to-stable-button')).toBeNull()
  })
})
