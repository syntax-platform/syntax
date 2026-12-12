import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createRef, type RefObject } from 'react'
import { memoryLocation } from 'wouter/memory-location'
import { DesktopBar, type DesktopBarProps } from '../frame/DesktopBar'
import { DEFAULT_SETTINGS_ORIGIN, parseSiteRoute } from '../frame/routeState'
import { profileSummary, type ProfileMenuModel } from '../frame/ProfileMenu'
import type { SiteAccount } from '../account'
import { resetAccountStoreForTest } from '../account'
import { isDemoActive, leaveDemo, resetAccountStateForTest, setAccountChannel, startDemo } from '../account/accountState'
import { SiteApp } from './site-app-warm'
import { GAZE_CELL } from '../sema/pixel/faceState'
import {
  GREET_MS,
  PROFILE_REACTIONS,
  ProfileSemaEngine,
  gazeTowardRow,
  lookAtForGaze,
  reactionSteps,
} from '../sema/pixel/profileSemaEngine'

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
  resetAccountStateForTest()
  setAccountChannel('dev')
})

afterEach(() => {
  cleanup()
  if (isDemoActive()) leaveDemo('test')
  resetAccountStoreForTest()
  resetAccountStateForTest()
})

// ---------------------------------------------------------------- the engine

describe('D1 profile Sema engine', () => {
  it('every reaction gives whole gaze cells, named states and a first step at 0 ms', () => {
    for (const name of PROFILE_REACTIONS) {
      const steps = reactionSteps(name, { rest: 'neutral', row: 1, rowCount: 3 })
      expect(steps[0]!.atMs).toBe(0)
      for (let i = 1; i < steps.length; i += 1) expect(steps[i]!.atMs).toBeGreaterThan(steps[i - 1]!.atMs)
      for (const step of steps) {
        for (const c of [step.cues.button, step.cues.header]) {
          expect(typeof c.state).toBe('string')
          if (c.gaze) {
            expect(Number.isInteger(c.gaze.yaw)).toBe(true)
            expect(Number.isInteger(c.gaze.pitch)).toBe(true)
          }
        }
      }
    }
  })

  it('open: the button Sema perks up and looks down toward the panel; the header greets with a blink and a happy look, then settles', () => {
    const steps = reactionSteps('open', { rest: 'proud' })
    const [greet, settled] = steps
    expect(greet!.cues.button.expression).toBe('attentive')
    expect(greet!.cues.button.gaze!.pitch).toBeLessThan(0)
    expect(greet!.cues.button.gaze!.yaw).toBeLessThan(0)
    expect(greet!.cues.header.blink).toBe(true)
    expect(greet!.cues.header.expression).toBe('happy')
    expect(settled!.atMs).toBe(GREET_MS)
    expect(settled!.cues.header.expression).toBe('proud')
    expect(settled!.cues.header.blink).toBe(false)
  })

  it('row: the header glances toward the row (lower rows, lower glance); farewell is a small sad look', () => {
    const row0 = reactionSteps('row', { rest: 'neutral', row: 0, rowCount: 3 })[0]!.cues.header
    const row1 = reactionSteps('row', { rest: 'neutral', row: 1, rowCount: 3 })[0]!.cues.header
    const bye = reactionSteps('farewell', { rest: 'neutral', row: 2, rowCount: 3 })[0]!.cues.header
    expect(row0.expression).toBe('neutral')
    expect(row0.gaze!.pitch).toBeLessThan(0)
    expect(row1.gaze!.pitch).toBeLessThan(row0.gaze!.pitch)
    expect(bye.expression).toBe('sad')
    expect(bye.gaze!.pitch).toBeLessThan(row1.gaze!.pitch)
    // Out-of-range rows stay inside the look target's reach.
    const far = gazeTowardRow(40, 3)
    expect(far).toEqual(gazeTowardRow(2, 3))
  })

  it('close settles both Semas back to idle in the chosen expression, the button glancing on its own', () => {
    const [step] = reactionSteps('close', { rest: 'curious' })
    expect(step!.cues.button).toEqual({ state: 'idle', expression: 'curious', gaze: null, blink: false })
    expect(step!.cues.header.expression).toBe('curious')
  })

  it('the look target sits on gaze cells: yaw and pitch in whole multiples of GAZE_CELL degrees', () => {
    const look = lookAtForGaze({ yaw: -4, pitch: -3 })!
    expect(look.x * 34).toBeCloseTo(-4 * GAZE_CELL)
    expect(-look.y * 28).toBeCloseTo(-3 * GAZE_CELL)
    expect(lookAtForGaze(null)).toBeNull()
  })

  it('the state machine plays steps on time, counts blinks once, and follows the chosen expression', () => {
    const engine = new ProfileSemaEngine('neutral')
    expect(engine.snapshot().reaction).toBe('idle')
    let snap = engine.react('open', 1000)
    expect(snap.blinks.header).toBe(1)
    expect(snap.cues.header.expression).toBe('happy')
    expect(engine.msUntilNext(1000)).toBe(GREET_MS)
    snap = engine.advance(1000 + GREET_MS - 1)
    expect(snap.cues.header.expression).toBe('happy')
    snap = engine.advance(1000 + GREET_MS)
    expect(snap.cues.header.expression).toBe('neutral')
    expect(snap.blinks.header).toBe(1)
    expect(engine.msUntilNext(1000 + GREET_MS)).toBeNull()
    engine.setRest('sleepy')
    expect(engine.snapshot().cues.header.expression).toBe('sleepy')
    expect(engine.snapshot().blinks.header).toBe(1)
    snap = engine.react('farewell', 5000, { row: 2, rowCount: 3 })
    expect(snap.cues.header.expression).toBe('sad')
    snap = engine.react('close', 6000)
    expect(snap.cues.header.expression).toBe('sleepy')
  })

  it('the summary line counts lessons and courses in plain words', () => {
    expect(profileSummary(0, 0)).toBe('No courses yet')
    expect(profileSummary(1, 1)).toBe('1 lesson finished in 1 course')
    expect(profileSummary(12, 3)).toBe('12 lessons finished in 3 courses')
  })
})

// ---------------------------------------------------------------- the dropdown

function profileModel(over: Partial<ProfileMenuModel> = {}): ProfileMenuModel {
  return {
    summary: '4 lessons finished in 2 courses',
    semaShape: 'circle',
    semaTail: 'garamond',
    semaExpression: 'proud',
    onSignOut: vi.fn(),
    ...over,
  }
}

function barProps(over: Partial<DesktopBarProps> = {}): DesktopBarProps {
  return {
    route: parseSiteRoute('/'),
    settingsOrigin: DEFAULT_SETTINGS_ORIGIN,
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
    render(<DesktopBar {...barProps({ onNavigate })} />)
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
    render(<DesktopBar {...barProps({ route: parseSiteRoute('/profile') })} />)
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

  it('a modifier-click keeps the link to #/profile and opens nothing', () => {
    render(<DesktopBar {...barProps()} />)
    expect(button().getAttribute('href')).toBe('#/profile')
    for (const mod of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey'] as const) {
      const notPrevented = fireEvent.click(button(), { [mod]: true })
      expect(notPrevented).toBe(true)
      expect(panel()).toBeNull()
    }
  })

  it('shows the large Sema, the name and email, the summary, and Title Case rows with no em dash', () => {
    render(<DesktopBar {...barProps()} />)
    openByClick()
    const p = panel()!
    expect(within(p).getByTestId('profile-header-sema')).toBeTruthy()
    expect(within(p).getByTestId('profile-panel-name').textContent).toBe('Ada Lovelace')
    expect(within(p).getByTestId('profile-panel-sub').textContent).toBe('ada@example.com')
    expect(within(p).getByTestId('profile-panel-summary').textContent).toBe('4 lessons finished in 2 courses')
    const rows = within(p).getAllByRole('menuitem').map(r => r.textContent)
    expect(rows).toEqual(['Your Profile', 'Settings', 'Sign Out'])
    expect(p.textContent).not.toMatch(/—/)
    // No theme or sound switches copied from the site menu.
    expect(p.querySelector('[role="menuitemradio"]')).toBeNull()
  })

  it('closes on Escape and gives focus back to the button', async () => {
    render(<DesktopBar {...barProps()} />)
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
    render(<DesktopBar {...barProps()} />)
    openByClick()
    act(() => {
      fireEvent.pointerDown(screen.getByTestId('profile-panel-name'))
    })
    expect(panel()).toBeTruthy()
  })

  it('closes on a route change from anywhere', () => {
    const props = barProps()
    const { rerender } = render(<DesktopBar {...props} />)
    openByClick()
    rerender(<DesktopBar {...props} route={parseSiteRoute('/library')} />)
    expect(panel()).toBeNull()
  })

  it('choosing a row closes it and goes there; Sign Out uses the sign-out path', async () => {
    const onNavigate = vi.fn()
    const onSignOut = vi.fn()
    render(<DesktopBar {...barProps({ onNavigate, profileMenu: profileModel({ onSignOut }) })} />)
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

  it('keyboard: ArrowDown opens on the first row, arrows wrap, Home and End jump, Tab closes', () => {
    render(<DesktopBar {...barProps()} />)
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
    expect(panel()).toBeNull()
  })

  it('keyboard: ArrowUp opens on the last row; Enter and Space open too', () => {
    render(<DesktopBar {...barProps()} />)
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

  it('the header Sema glances toward a hovered or focused row, looks sad on Sign Out, and settles when the pointer leaves', () => {
    render(<DesktopBar {...barProps()} />)
    openByClick()
    const p = panel()!
    expect(p.getAttribute('data-reaction')).toBe('open')
    const headerStage = () => within(p).getByTestId('profile-header-sema').querySelector('[data-sema-renderer]')!
    expect(headerStage().getAttribute('data-sema-expression')).toBe('happy')

    fireEvent.pointerEnter(screen.getByTestId('profile-menu-settings'))
    expect(p.getAttribute('data-reaction')).toBe('row')
    expect(headerStage().getAttribute('data-sema-expression')).toBe('proud')

    fireEvent.pointerEnter(screen.getByTestId('profile-menu-sign-out'))
    expect(p.getAttribute('data-reaction')).toBe('farewell')
    expect(headerStage().getAttribute('data-sema-expression')).toBe('sad')

    fireEvent.pointerLeave(p.querySelector('.sx-profile-panel-rows')!)
    expect(p.getAttribute('data-reaction')).toBe('attend')
    expect(headerStage().getAttribute('data-sema-expression')).toBe('proud')

    fireEvent.focus(screen.getByTestId('profile-menu-profile'))
    expect(p.getAttribute('data-reaction')).toBe('row')
  })

  it('while open the button Sema perks up (attentive); closed it is back to the chosen expression', () => {
    render(<DesktopBar {...barProps()} />)
    const buttonStage = () => within(button()).getByTestId('profile-button-sema').querySelector('[data-sema-renderer]')!
    expect(buttonStage().getAttribute('data-sema-expression')).toBe('proud')
    openByClick()
    expect(buttonStage().getAttribute('data-sema-expression')).toBe('attentive')
    act(() => {
      fireEvent.keyDown(document, { key: 'Escape' })
    })
    expect(buttonStage().getAttribute('data-sema-expression')).toBe('proud')
  })

  it('the head, tail and expression from Settings reach both Semas, and follow a change at once', () => {
    const props = barProps()
    const { rerender } = render(<DesktopBar {...props} />)
    const buttonStage = () => within(button()).getByTestId('profile-button-sema').querySelector('[data-sema-renderer]')!
    expect(buttonStage().getAttribute('data-sema-shape')).toBe('circle')
    openByClick()
    const headerStage = () => screen.getByTestId('profile-header-sema').querySelector('[data-sema-renderer]')!
    expect(headerStage().getAttribute('data-sema-shape')).toBe('circle')
    expect(headerStage().getAttribute('data-sema-tail')).toBe('garamond')
    expect(headerStage().getAttribute('data-sema-variant')).toBe('full')

    rerender(
      <DesktopBar
        {...props}
        profileMenu={profileModel({ semaShape: 'hexagon', semaTail: 'didot', semaExpression: 'curious' })}
      />,
    )
    expect(buttonStage().getAttribute('data-sema-shape')).toBe('hexagon')
    expect(headerStage().getAttribute('data-sema-shape')).toBe('hexagon')
    expect(headerStage().getAttribute('data-sema-tail')).toBe('didot')
    fireEvent.pointerEnter(screen.getByTestId('profile-menu-settings'))
    expect(headerStage().getAttribute('data-sema-expression')).toBe('curious')
  })

  it('signed out, the button stays a plain link to Profile with no menu', () => {
    const onNavigate = vi.fn()
    render(<DesktopBar {...barProps({ account: null, onNavigate })} />)
    expect(button().getAttribute('aria-haspopup')).toBeNull()
    expect(button().querySelector('.sx-profile-sign-in-dot')).toBeTruthy()
    act(() => {
      fireEvent.click(button())
    })
    expect(panel()).toBeNull()
  })
})

// ---------------------------------------------------------------- in the app

describe('D1 profile dropdown in the app (demo)', () => {
  it('the demo shows "Demo Account" and "Leave the Demo", which leaves through the existing path; Settings reach both Semas', async () => {
    localStorage.setItem(
      'syntax.site.prefs.v1',
      JSON.stringify({
        semaShape: 'squircle',
        semaTail: 'bembo',
        semaExpression: 'curious',
        onboarding: { status: 'skipped', step: 1, subject: null, goal: null },
      }),
    )
    startDemo('test')
    const loc = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />)
    const bar = screen.getByTestId('desktop-bar')
    const btn = within(bar).getByTestId('profile-button')
    expect(btn.getAttribute('aria-label')).toBe('Profile, demo account')
    const buttonStage = within(btn).getByTestId('profile-button-sema').querySelector('[data-sema-renderer]')!
    expect(buttonStage.getAttribute('data-sema-shape')).toBe('squircle')
    expect(buttonStage.getAttribute('data-sema-expression')).toBe('curious')

    act(() => {
      fireEvent.click(btn)
    })
    const p = within(bar).getByTestId('profile-panel')
    expect(within(p).getByTestId('profile-panel-sub').textContent).toBe('Demo Account')
    const summary = within(p).getByTestId('profile-panel-summary')
    expect(summary.getAttribute('aria-label')).toMatch(/lessons? finished in \d+ courses?|No courses yet/)
    expect(summary.textContent).toMatch(/^\d+ Lessons?\d+ Courses?$/)
    const header = within(p).getByTestId('profile-header-sema').querySelector('[data-sema-renderer]')!
    expect(header.getAttribute('data-sema-shape')).toBe('squircle')
    expect(header.getAttribute('data-sema-tail')).toBe('bembo')

    const leave = within(p).getByTestId('profile-menu-sign-out')
    expect(leave.textContent).toBe('Leave the Demo')
    act(() => {
      fireEvent.click(leave)
    })
    expect(isDemoActive()).toBe(false)
  })
})
