import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { createRef, type RefObject } from 'react'
import { DesktopBar } from '../frame/DesktopBar'
import { DEFAULT_SETTINGS_ORIGIN, parseSiteRoute } from '../frame/routeState'
import type { SiteMenuModel } from '../frame/SiteMenu'
import type { SiteAccount } from '../account'

function menu(showSema: boolean): SiteMenuModel {
  return {
    colorMode: 'light',
    onColorMode: vi.fn(),
    soundOn: false,
    onSound: vi.fn(),
    showSema,
    onShowSema: vi.fn(),
  }
}

function renderBar(account: SiteAccount | null, showSema: boolean) {
  render(
    <DesktopBar
      route={parseSiteRoute('/')}
      settingsOrigin={DEFAULT_SETTINGS_ORIGIN}
      searchRef={createRef<HTMLInputElement>() as RefObject<HTMLInputElement | null>}
      searchValue=""
      onSearchChange={vi.fn()}
      onNavigate={vi.fn()}
      onTabScrollTop={vi.fn()}
      account={account}
      channel="dev"
      logoTargetPath="/"
      menu={menu(showSema)}
    />,
  )
  return screen.getByTestId('profile-button')
}

afterEach(cleanup)

describe('SB1 profile button Sema', () => {
  it('signed out, the profile button is the grey person outline with a sign-in dot, and stays one link', () => {
    // Owner, 2026-12-09: signed out shows the old grey outline, not Sema.
    const btn = renderBar(null, true)
    expect(btn.tagName).toBe('A')
    expect(within(btn).queryByTestId('profile-button-sema')).toBeNull()
    expect(btn.querySelector('.sx-profile-signed-out-icon')).toBeTruthy()
    expect(btn.querySelector('.sx-profile-sign-in-dot')).toBeTruthy()
    expect(btn.getAttribute('aria-label')).toBe('Profile, sign in')
    expect(btn.querySelector('img')).toBeNull()
    expect(btn.querySelectorAll('a, button').length).toBe(0)
  })

  it('with an avatar URL, it holds the picture', () => {
    const btn = renderBar({ displayName: 'Ada Lovelace', avatarUrl: 'https://img.example/ada.png' }, true)
    expect((btn.querySelector('img') as HTMLImageElement).src).toBe('https://img.example/ada.png')
    expect(within(btn).queryByTestId('profile-button-sema')).toBeNull()
  })

  it('with Sema off, it shows the initial or the user icon', () => {
    const signedIn = renderBar({ displayName: 'Ada Lovelace' }, false)
    expect(within(signedIn).queryByTestId('profile-button-sema')).toBeNull()
    expect(signedIn.querySelector('.sx-profile-initial')?.textContent).toBe('A')
    cleanup()
    const signedOut = renderBar(null, false)
    expect(within(signedOut).queryByTestId('profile-button-sema')).toBeNull()
    expect(signedOut.querySelector('svg')).toBeTruthy()
  })
})
