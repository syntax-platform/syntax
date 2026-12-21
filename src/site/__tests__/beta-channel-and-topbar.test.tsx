import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import {
  BETA_APP_ORIGIN,
  PREFERRED_CHANNEL_KEY,
  STABLE_APP_ORIGIN,
  buildChannelUrl,
  getPreferredChannel,
  handleChannelStartupRedirect,
  setPreferredChannel,
  switchChannel,
} from '../core/channel'
import { groupOf } from '../core/storage/saved'
import { ErrorScreen } from '../components/ErrorScreen'
import { DesktopBar } from '../frame/DesktopBar'
import { parseSiteRoute } from '../frame/routeState'

describe('Beta channel switcher, startup redirect, ErrorScreen, and top bar', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('registers the preferred channel key in saved.ts under device', () => {
    expect(groupOf(PREFERRED_CHANNEL_KEY)).toBe('device')
  })

  it('stores and clears the preferred channel', () => {
    expect(getPreferredChannel()).toBe('stable')
    expect(setPreferredChannel('beta')).toBe(true)
    expect(getPreferredChannel()).toBe('beta')
    expect(setPreferredChannel('stable')).toBe(true)
    expect(getPreferredChannel()).toBe('stable')
  })

  it('builds Beta and Stable URLs preserving path and hash when requested', () => {
    expect(
      buildChannelUrl('beta', { pathname: '/', search: '?foo=1', hash: '#/library' }),
    ).toBe(`${BETA_APP_ORIGIN}/?foo=1#/library`)

    expect(
      buildChannelUrl(
        'stable',
        { pathname: '/', search: '?foo=1', hash: '#/settings' },
        { forceStableParam: true },
      ),
    ).toBe(`${STABLE_APP_ORIGIN}/?foo=1&channel=stable#/settings`)

    expect(
      buildChannelUrl(
        'stable',
        { pathname: '/broken', search: '?a=1', hash: '#/crash' },
        { forceStableParam: true, preservePath: false },
      ),
    ).toBe(`${STABLE_APP_ORIGIN}/?channel=stable`)
  })

  it('redirects app.syntax1.one to beta.syntax1.one on startup when Beta is preferred', () => {
    setPreferredChannel('beta')
    const replace = vi.fn()
    const replaceState = vi.fn()

    const result = handleChannelStartupRedirect({
      location: {
        hostname: 'app.syntax1.one',
        pathname: '/',
        search: '',
        hash: '#/library',
        replace,
      },
      history: { replaceState },
    })

    expect(result).toEqual({ action: 'redirect', url: `${BETA_APP_ORIGIN}/#/library` })
    expect(replace).toHaveBeenCalledWith(`${BETA_APP_ORIGIN}/#/library`)
    expect(replaceState).not.toHaveBeenCalled()
  })

  it('clears Beta preference and strips ?channel=stable without redirecting', () => {
    setPreferredChannel('beta')
    const replace = vi.fn()
    const replaceState = vi.fn()

    const result = handleChannelStartupRedirect({
      location: {
        hostname: 'app.syntax1.one',
        pathname: '/',
        search: '?channel=stable&tab=home',
        hash: '#/settings',
        replace,
      },
      history: { replaceState },
    })

    expect(result).toEqual({ action: 'cleared-param' })
    expect(getPreferredChannel()).toBe('stable')
    expect(replace).not.toHaveBeenCalled()
    expect(replaceState).toHaveBeenCalledWith(null, '', '/?tab=home#/settings')
  })

  it('switchChannel updates preference and navigates to the target origin', () => {
    const navigate = vi.fn()
    const betaUrl = switchChannel('beta', { navigate })
    expect(getPreferredChannel()).toBe('beta')
    expect(betaUrl.startsWith(BETA_APP_ORIGIN)).toBe(true)
    expect(navigate).toHaveBeenCalledWith(betaUrl)

    const stableUrl = switchChannel('stable', { fromError: true, navigate })
    expect(getPreferredChannel()).toBe('stable')
    expect(stableUrl).toBe(`${STABLE_APP_ORIGIN}/?channel=stable`)
    expect(navigate).toHaveBeenCalledWith(`${STABLE_APP_ORIGIN}/?channel=stable`)
  })

  it('shows Switch to Stable on ErrorScreen in Beta and hides it on Stable', () => {
    const { rerender } = render(
      <ErrorScreen
        heading="Syntax couldn't load"
        copy="Your saved courses and settings are still on this device."
        error={new Error('boom')}
        channel="stable"
        primaryLabel="Try Again"
        onPrimary={() => {}}
        secondaryLabel="Reload"
        onSecondary={() => {}}
      />,
    )

    expect(screen.queryByTestId('switch-to-stable-button')).toBeNull()

    rerender(
      <ErrorScreen
        heading="Syntax couldn't load"
        copy="Your saved courses and settings are still on this device."
        error={new Error('boom')}
        channel="beta"
        primaryLabel="Try Again"
        onPrimary={() => {}}
        secondaryLabel="Reload"
        onSecondary={() => {}}
      />,
    )

    const btn = screen.getByTestId('switch-to-stable-button')
    expect(btn.textContent).toBe('Switch to Stable')
    setPreferredChannel('beta')
    // jsdom does not implement navigation; verify clicking clears the Beta preference.
    fireEvent.click(btn)
    expect(getPreferredChannel()).toBe('stable')
  })

  it('does not render the AI activity button in DesktopBar', () => {
    const route = parseSiteRoute('/', id => id, false)
    render(
      <DesktopBar
        route={route}
        searchRef={{ current: null }}
        searchValue=""
        onSearchChange={() => {}}
        onNavigate={() => {}}
        onTabScrollTop={() => {}}
        account={null}
        channel="stable"
        logoTargetPath="/"
      />,
    )

    expect(screen.queryByTestId('ai-activity-button')).toBeNull()
  })
})
