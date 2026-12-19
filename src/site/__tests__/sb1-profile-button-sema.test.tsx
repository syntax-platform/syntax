import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { createRef, type RefObject } from 'react'
import { DesktopBar } from '../frame/DesktopBar'
import { DEFAULT_SETTINGS_ORIGIN, parseSiteRoute } from '../frame/routeState'
import type { SiteMenuModel } from '../frame/SiteMenu'
import type { SiteAccount } from '../account'
import { PROFILE_CARD_KEY } from '../profile/profileCard'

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

afterEach(() => {
  cleanup()
  localStorage.removeItem(PROFILE_CARD_KEY)
})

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

  it('signed in, it is Sema until the person chooses their photo in Edit Profile', () => {
    const ada = { displayName: 'Ada Lovelace', avatarUrl: 'https://img.example/ada.png' }
    const sema = renderBar(ada, true)
    expect(within(sema).getByTestId('profile-button-sema')).toBeTruthy()
    expect(sema.querySelector('img')).toBeNull()
    cleanup()
    localStorage.setItem(PROFILE_CARD_KEY, JSON.stringify({ bio: '', banner: 'blue', picture: 'photo' }))
    const photo = renderBar(ada, true)
    expect((photo.querySelector('img') as HTMLImageElement).src).toBe('https://img.example/ada.png')
    expect(within(photo).queryByTestId('profile-button-sema')).toBeNull()
  })

  it('a chosen photo with no photo on the account falls back to Sema, whatever the Sema setting says', () => {
    localStorage.setItem(PROFILE_CARD_KEY, JSON.stringify({ bio: '', banner: 'blue', picture: 'photo' }))
    const btn = renderBar({ displayName: 'Ada Lovelace' }, false)
    expect(within(btn).getByTestId('profile-button-sema')).toBeTruthy()
  })
})
