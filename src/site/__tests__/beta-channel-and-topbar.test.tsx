import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { CHANNEL_PREFERENCE_KEY, OLDER_CHANNEL_PREFERENCE_KEY, readChannelPreference } from '../core/channelPreference'
import { groupOf } from '../core/storage/saved'
import { ErrorScreen } from '../components/ErrorScreen'
import { DesktopBar } from '../frame/DesktopBar'
import { parseSiteRoute } from '../frame/routeState'

describe('Channel keys, ErrorScreen escape, and top bar', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('registers every channel key any build has saved, under device', () => {
    expect(groupOf(CHANNEL_PREFERENCE_KEY)).toBe('device')
    expect(groupOf(OLDER_CHANNEL_PREFERENCE_KEY)).toBe('device')
    expect(groupOf('syntax.channel-redirect-at')).toBe('device')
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
        onSwitchToStable={() => {}}
      />,
    )

    const btn = screen.getByTestId('switch-to-stable-button')
    expect(btn.textContent).toBe('Switch to Stable')
    localStorage.setItem(CHANNEL_PREFERENCE_KEY, 'beta')
    fireEvent.click(btn)
    expect(readChannelPreference()).toBe('stable')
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
