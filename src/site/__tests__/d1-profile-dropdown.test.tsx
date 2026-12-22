import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createRef, type ReactElement, type ReactNode, type RefObject } from 'react'
import { SemaLookProvider, type SemaLook } from '../sema/semaLook'
import { memoryLocation } from 'wouter/memory-location'
import { DesktopBar, type DesktopBarProps } from '../frame/DesktopBar'
import { parseSiteRoute } from '../frame/routeState'
import { profileSummary, type ProfileMenuModel } from '../frame/ProfileMenu'
import type { SiteAccount } from '../account'
import { resetAccountStoreForTest } from '../account'
import { signInTestPerson } from './testCourses'
import { SiteApp } from './site-app-warm'

function mockMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('min-width: 1024px'),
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
  localStorage.clear()
  window.scrollTo = vi.fn()
  resetAccountStoreForTest()
  look = CHOSEN
})

afterEach(() => {
  vi.useRealTimers()
  cleanup()
  resetAccountStoreForTest()
})

// The learner's look, as Settings gives it to every Sema (semaLook.tsx).
const CHOSEN: SemaLook = { shape: 'circle', tail: 'garamond', expression: 'proud' }
let look: SemaLook = CHOSEN
function Look({ children }: { children: ReactNode }) {
  return <SemaLookProvider {...look}>{children}</SemaLookProvider>
}
const renderBar = (ui: ReactElement) => render(ui, { wrapper: Look })

function profileModel(over: Partial<ProfileMenuModel> = {}): ProfileMenuModel {
  return {
    stats: { lessons: 4 },
    onSignOut: vi.fn(),
    ...over,
  }
}

function barProps(over: Partial<DesktopBarProps> = {}): DesktopBarProps {
  return {
    route: parseSiteRoute('/'),
    searchRef: createRef<HTMLInputElement>() as RefObject<HTMLInputElement | null>,
    searchValue: '',
    onSearchChange: vi.fn(),
    onNavigate: vi.fn(),
    onTabScrollTop: vi.fn(),
    account: { displayName: 'Ada Lovelace', email: 'ada@example.com' } as SiteAccount,
    channel: 'dev',
    logoTargetPath: '/',
    menu: { colorMode: 'light', onColorMode: vi.fn(), soundOn: false, onSound: vi.fn(), showSema: true, onShowSema: vi.fn() },
    profileMenu: profileModel(),
    ...over,
  }
}

const button = () => screen.getByTestId('profile-button')
const panel = () => screen.queryByTestId('profile-panel')

function openByClick() {
  act(() => {
    fireEvent.click(button())
  })
  expect(panel()).toBeTruthy()
}

describe('D1 profile dropdown', () => {
  it('a plain click opens the menu and does not navigate; a second click closes it', () => {
    const onNavigate = vi.fn()
    renderBar(<DesktopBar {...barProps({ onNavigate })} />)
    expect(button().getAttribute('aria-haspopup')).toBe('menu')
    expect(button().getAttribute('aria-expanded')).toBe('false')
    openByClick()
    expect(button().getAttribute('aria-expanded')).toBe('true')
    expect(button().getAttribute('aria-controls')).toBe(panel()!.id)
    expect(panel()!.getAttribute('role')).toBe('menu')
    expect(onNavigate).not.toHaveBeenCalled()
    act(() => {
      fireEvent.click(button())
    })
    expect(panel()).toBeNull()
  })

  it('highlights the Profile trigger only while its menu is open', () => {
    renderBar(<DesktopBar {...barProps({ route: parseSiteRoute('/profile') })} />)
    expect(button().getAttribute('aria-current')).toBeNull()
    expect(button().hasAttribute('data-active')).toBe(false)
    expect(button().hasAttribute('data-open')).toBe(false)

    openByClick()
    expect(button().getAttribute('aria-expanded')).toBe('true')
    expect(button().getAttribute('data-open')).toBe('true')

    fireEvent.click(button())
    expect(button().getAttribute('aria-expanded')).toBe('false')
    expect(button().hasAttribute('data-open')).toBe(false)
  })

  it('a modifier-click keeps the link to /profile and opens nothing', () => {
    renderBar(<DesktopBar {...barProps()} />)
    expect(button().getAttribute('href')).toBe('/profile')
    for (const mod of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey'] as const) {
      const notPrevented = fireEvent.click(button(), { [mod]: true })
      expect(notPrevented).toBe(true)
      expect(panel()).toBeNull()
    }
  })

  it('says who you are: your picture, the name and email, one line about your progress, and Title Case rows with no em dash', () => {
    renderBar(<DesktopBar {...barProps()} />)
    openByClick()
    const p = panel()!
    expect(within(p).getByTestId('profile-header-picture').textContent).toBe('A')
    expect(within(p).getByTestId('profile-panel-name').textContent).toBe('Ada Lovelace')
    expect(within(p).getByTestId('profile-panel-sub').textContent).toBe('ada@example.com')
    expect(within(p).getByTestId('profile-panel-summary').textContent).toBe('4 lessons finished')
    const rows = within(p).getAllByRole('menuitem').map(r => r.textContent)
    expect(rows).toEqual(['Your Profile', 'Settings', 'Sign Out'])
    expect(p.textContent).not.toMatch(/—/)
    // No theme or sound switches copied from the site menu.
    expect(p.querySelector('[role="menuitemradio"]')).toBeNull()
  })

  it('is the same menu on every page', () => {
    const { rerender } = renderBar(<DesktopBar {...barProps({ route: parseSiteRoute('/profile') })} />)
    openByClick()
    expect(screen.getByTestId('profile-panel-summary').textContent).toBe('4 lessons finished')
    rerender(<DesktopBar {...barProps({ route: parseSiteRoute('/create') })} />)
    openByClick()
    expect(within(panel()!).getAllByRole('menuitem').map(r => r.textContent)).toEqual(['Your Profile', 'Settings', 'Sign Out'])
  })

  it('the progress line counts lessons in plain words, and is left out when there is nothing to count', () => {
    expect(profileSummary(0)).toBe('No lessons finished yet')
    expect(profileSummary(1)).toBe('1 lesson finished')
    expect(profileSummary(12)).toBe('12 lessons finished')
    renderBar(<DesktopBar {...barProps({ profileMenu: profileModel({ stats: null }) })} />)
    openByClick()
    expect(screen.queryByTestId('profile-panel-summary')).toBeNull()
  })

  it('closes on Escape and gives focus back to the button', async () => {
    renderBar(<DesktopBar {...barProps()} />)
    openByClick()
    await waitFor(() => expect(document.activeElement).toBe(panel()))
    act(() => {
      fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    })
    expect(panel()).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(button()))
  })

  it('closes on a press outside', () => {
    render(
      <div>
        <button type="button" data-testid="elsewhere">Elsewhere</button>
        <DesktopBar {...barProps()} />
      </div>,
    )
    openByClick()
    act(() => {
      fireEvent.pointerDown(screen.getByTestId('elsewhere'))
    })
    expect(panel()).toBeNull()
  })

  it('a press inside the panel does not close it', () => {
    renderBar(<DesktopBar {...barProps()} />)
    openByClick()
    act(() => {
      fireEvent.pointerDown(screen.getByTestId('profile-panel-name'))
    })
    expect(panel()).toBeTruthy()
  })

  it('closes on a route change from anywhere', () => {
    const props = barProps()
    const { rerender } = renderBar(<DesktopBar {...props} />)
    openByClick()
    rerender(<DesktopBar {...props} route={parseSiteRoute('/library')} />)
    expect(panel()).toBeNull()
  })

  it('choosing a row closes it and goes there; Sign Out uses the sign-out path', async () => {
    const onNavigate = vi.fn()
    const onSignOut = vi.fn()
    renderBar(<DesktopBar {...barProps({ onNavigate, profileMenu: profileModel({ onSignOut }) })} />)
    openByClick()
    act(() => {
      fireEvent.click(screen.getByTestId('profile-menu-profile'))
    })
    expect(onNavigate).toHaveBeenCalledWith('/profile')
    expect(panel()).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(button()))

    openByClick()
    act(() => {
      fireEvent.click(screen.getByTestId('profile-menu-settings'))
    })
    expect(onNavigate).toHaveBeenCalledWith('/settings')

    openByClick()
    act(() => {
      fireEvent.click(screen.getByTestId('profile-menu-sign-out'))
    })
    expect(onSignOut).toHaveBeenCalledOnce()
    expect(panel()).toBeNull()
  })

  it('keyboard: ArrowDown opens on the first row, arrows wrap, Home and End jump, Tab stays inside', () => {
    renderBar(<DesktopBar {...barProps()} />)
    act(() => {
      fireEvent.keyDown(button(), { key: 'ArrowDown' })
    })
    const items = within(panel()!).getAllByRole('menuitem')
    expect(document.activeElement).toBe(items[0])
    fireEvent.keyDown(items[0]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items[1])
    fireEvent.keyDown(items[1]!, { key: 'End' })
    expect(document.activeElement).toBe(items[2])
    fireEvent.keyDown(items[2]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items[0])
    fireEvent.keyDown(items[0]!, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(items[2])
    fireEvent.keyDown(items[2]!, { key: 'Home' })
    expect(document.activeElement).toBe(items[0])
    act(() => {
      fireEvent.keyDown(items[0]!, { key: 'Tab' })
    })
    expect(document.activeElement).toBe(items[1])
    act(() => {
      fireEvent.keyDown(items[1]!, { key: 'Tab', shiftKey: true })
      fireEvent.keyDown(items[0]!, { key: 'Tab', shiftKey: true })
    })
    expect(document.activeElement).toBe(items[2])
    expect(panel()).not.toBeNull()
  })

  it('keyboard: ArrowUp opens on the last row; Enter and Space open too', () => {
    renderBar(<DesktopBar {...barProps()} />)
    act(() => {
      fireEvent.keyDown(button(), { key: 'ArrowUp' })
    })
    const items = within(panel()!).getAllByRole('menuitem')
    expect(document.activeElement).toBe(items[items.length - 1])
    act(() => {
      fireEvent.keyDown(items[0]!, { key: 'Escape' })
    })
    expect(panel()).toBeNull()
    for (const key of ['Enter', ' ']) {
      act(() => {
        fireEvent.keyDown(button(), { key })
      })
      expect(panel()).toBeTruthy()
      act(() => {
        fireEvent.keyDown(button(), { key })
      })
      expect(panel()).toBeNull()
    }
  })

  it('keyboard: a first letter moves to the next row that starts with it', async () => {
    renderBar(<DesktopBar {...barProps()} />)
    openByClick()
    await waitFor(() => expect(document.activeElement).toBe(panel()))
    fireEvent.keyDown(panel()!, { key: 's' })
    expect(document.activeElement).toBe(screen.getByTestId('profile-menu-settings'))
    fireEvent.keyDown(document.activeElement!, { key: 'S' })
    expect(document.activeElement).toBe(screen.getByTestId('profile-menu-sign-out'))
    fireEvent.keyDown(document.activeElement!, { key: 'y' })
    expect(document.activeElement).toBe(screen.getByTestId('profile-menu-profile'))
    fireEvent.keyDown(document.activeElement!, { key: 'q' })
    expect(document.activeElement).toBe(screen.getByTestId('profile-menu-profile'))
  })

  it('signed out, the button stays a plain link to Profile with no menu', () => {
    const onNavigate = vi.fn()
    renderBar(<DesktopBar {...barProps({ account: null, onNavigate })} />)
    expect(button().getAttribute('aria-haspopup')).toBeNull()
    expect(button().querySelector('.sx-profile-sign-in-dot')).toBeTruthy()
    act(() => {
      fireEvent.click(button())
    })
    expect(panel()).toBeNull()
  })
})

// ---------------------------------------------------------------- in the app

describe('D1 profile dropdown in the app', () => {
  it('signed in: your initial on the button and in the menu, the name, the progress line and Sign Out', async () => {
    signInTestPerson()
    const loc = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
    const bar = screen.getByTestId('desktop-bar')
    const btn = within(bar).getByTestId('profile-button')
    expect(btn.textContent).toBe('A')
    expect(document.querySelector('[data-sema-renderer]')).toBeNull()
    act(() => {
      fireEvent.click(btn)
    })
    const p = within(bar).getByTestId('profile-panel')
    expect(within(p).getByTestId('profile-panel-name').textContent).toBe('Ada')
    expect(within(p).getByTestId('profile-header-picture').textContent).toBe('A')
    expect(within(p).getByTestId('profile-menu-sign-out').textContent).toBe('Sign Out')
  })
})
