import { describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach } from 'vitest'
import { DesktopBar } from '../frame/DesktopBar'
import { PhoneTopBar } from '../frame/PhoneFrame'
import type { BarSignInModel } from '../frame/BarSignIn'
import { DaysTile, type DaysTileDay } from '../home/DaysTile'
import { lastSevenDayLessons } from '../courses/streak'
import { parseLocalDayKey } from '../courses'
import type { RouteState } from '../frame/routeState'

afterEach(() => cleanup())

const TODAY = '2026-12-08'
const todayUtc = parseLocalDayKey(TODAY)!.utcMs
const DAY = 86_400_000

function week(counts: number[]): DaysTileDay[] {
  return counts.map((count, i) => ({ utcMs: todayUtc - (6 - i) * DAY, count }))
}

const homeRoute = {
  area: 'main',
  cleanPath: '/',
  mainTab: 'home',
  settingsTab: null,
  courseId: null,
  courseName: null,
  isNotHere: false,
  pageKey: 'home',
  screenTitle: 'Home',
} as unknown as RouteState

function model(overrides: Partial<BarSignInModel> = {}): BarSignInModel {
  return { mode: 'signed-out', show: true, onOpen: vi.fn(), onLeaveDemo: vi.fn(), ...overrides }
}

function deskBar(signIn?: BarSignInModel) {
  return render(
    <DesktopBar
      route={homeRoute}
      settingsOrigin={{ path: '/', label: 'Home', phoneTab: 'home' }}
      searchRef={{ current: null }}
      searchValue=""
      onSearchChange={vi.fn()}
      onNavigate={vi.fn()}
      onTabScrollTop={vi.fn()}
      account={null}
      channel="stable"
      logoTargetPath="/"
      signIn={signIn}
    />,
  )
}

describe('O1: Sign in in the centre of the top bar', () => {
  it('signed out, puts the designed Sign in in the middle column of the desk bar', () => {
    const onOpen = vi.fn()
    deskBar(model({ onOpen }))
    const bar = screen.getByTestId('desktop-bar')
    const inner = bar.querySelector('.sx-desk-bar-inner')!
    const columns = Array.from(inner.children).map(el => el.className)
    expect(columns).toEqual(['sx-desk-bar-left', 'sx-desk-bar-center', 'sx-desk-bar-right'])
    const center = inner.querySelector('.sx-desk-bar-center')!
    const button = within(center as HTMLElement).getByTestId('bar-sign-in')
    expect(button.textContent).toBe('Sign in')
    // The Thick tab capsule with its ink well, not a default button.
    expect(button.className).toContain('sx-sign-in-btn')
    expect(button.querySelector('.sx-sign-in-well')).toBeTruthy()
    fireEvent.click(button)
    expect(onOpen).toHaveBeenCalledOnce()
  })

  it('signed in (or the account not settled yet), leaves the centre empty', () => {
    deskBar(model({ show: false }))
    expect(screen.queryByTestId('bar-sign-in')).toBeNull()
    cleanup()
    deskBar(model({ mode: 'signed-in' }))
    expect(screen.queryByTestId('bar-sign-in')).toBeNull()
    expect(screen.getByTestId('desktop-bar').querySelector('.sx-desk-bar-center')!.childElementCount).toBe(0)
  })

  it('in the demo, the centre says Demo account with a way out', () => {
    const onLeaveDemo = vi.fn()
    deskBar(model({ mode: 'demo', onLeaveDemo }))
    expect(screen.queryByTestId('bar-sign-in')).toBeNull()
    expect(screen.getByTestId('bar-demo').textContent).toContain('Demo account')
    fireEvent.click(screen.getByTestId('bar-leave-demo'))
    expect(onLeaveDemo).toHaveBeenCalledOnce()
  })

  it('on the phone, centres a compact Sign in on Home, Library and Profile, never on inner screens', () => {
    const props = {
      settingsOrigin: { path: '/', label: 'Home', phoneTab: 'home' as const },
      searchRef: { current: null },
      searchValue: '',
      onSearchChange: vi.fn(),
      onNavigate: vi.fn(),
      channel: 'stable' as const,
      logoTargetPath: '/',
      signIn: model(),
    }
    const { unmount } = render(<PhoneTopBar route={homeRoute} {...props} />)
    const btn = screen.getByTestId('phone-bar-sign-in')
    expect(btn.textContent).toBe('Sign in')
    expect(btn.className).toContain('is-phone')
    expect(btn.closest('.sx-bar-sign-in')!.className).toContain('is-phone')
    unmount()
    render(
      <PhoneTopBar
        route={{ ...homeRoute, cleanPath: '/settings', area: 'settings', settingsTab: 'settings', screenTitle: 'Settings' } as RouteState}
        {...props}
      />,
    )
    expect(screen.queryByTestId('phone-bar-sign-in')).toBeNull()
  })
})

describe('Days in a row tile (remade 2026-12-08)', () => {
  it('today counted: today is threaded to yesterday, filled, and the caption says so', () => {
    render(<DaysTile current={2} best={4} week={week([0, 0, 1, 0, 0, 2, 3])} todayUtcMs={todayUtc} />)
    const tile = screen.getByTestId('home-days')
    expect(tile.getAttribute('data-today-done')).toBe('true')
    // The thread and the fill play once the tile is seen (here at once: no observer).
    expect(tile.getAttribute('data-arrive')).toBe('run')
    expect(screen.getByTestId('home-days-caption').textContent).toBe('Today is counted')
    expect(screen.getByTestId('home-days-best').textContent).toBe('Best 4')
    expect(screen.getByTestId('home-days-bead-6').getAttribute('data-link-left')).toBe('true')
    expect(screen.getByTestId('home-days-bead-6').getAttribute('data-done')).toBe('true')
    // A lone finished day is not threaded to anything.
    expect(screen.getByTestId('home-days-bead-2').getAttribute('data-link-left')).toBeNull()
    expect(screen.getByTestId('home-days-bead-3').getAttribute('data-link-left')).toBeNull()
    // Little text: the count, its label, Best, one caption, seven letters.
    expect(tile.textContent!.length).toBeLessThan(60)
  })

  it('today not yet: today is an open bead, and the caption nudges', () => {
    render(<DaysTile current={2} best={4} week={week([0, 0, 0, 0, 1, 2, 0])} todayUtcMs={todayUtc} />)
    const tile = screen.getByTestId('home-days')
    expect(tile.getAttribute('data-today-done')).toBeNull()
    expect(tile.getAttribute('data-arrive')).toBeNull()
    expect(screen.getByTestId('home-days-caption').textContent).toBe('Finish a lesson to keep it going')
    expect(screen.getByTestId('home-days-bead-6').getAttribute('data-done')).toBeNull()
  })

  it('never started: no "Best 0", and the caption says how to start', () => {
    render(<DaysTile current={0} best={0} week={week([0, 0, 0, 0, 0, 0, 0])} todayUtcMs={todayUtc} />)
    expect(screen.queryByTestId('home-days-best')).toBeNull()
    expect(screen.getByTestId('home-days-caption').textContent).toBe('Finish a lesson to start one')
    expect(screen.getByTestId('home-days-count').textContent).toBe('0days in a row')
  })

  it('touch, hover or focus a bead names the day; arrows move between beads; the count makes them hop', () => {
    render(<DaysTile current={2} best={4} week={week([0, 0, 1, 0, 0, 2, 3])} todayUtcMs={todayUtc} />)
    const caption = screen.getByTestId('home-days-caption')
    const yesterday = screen.getByTestId('home-days-bead-5')

    fireEvent.pointerEnter(yesterday, { pointerType: 'mouse' })
    expect(caption.textContent).toBe('Yesterday, 2 lessons')
    expect(yesterday.getAttribute('data-active')).toBe('true')
    fireEvent.pointerLeave(yesterday, { pointerType: 'mouse' })
    expect(caption.textContent).toBe('Today is counted')

    fireEvent.click(screen.getByTestId('home-days-bead-3'))
    expect(screen.getByTestId('home-days-bead-3').getAttribute('aria-pressed')).toBe('true')
    expect(caption.textContent).toMatch(/^[A-Z][a-z]+day, none yet$/)
    fireEvent.keyDown(screen.getByTestId('home-days-bead-3'), { key: 'Escape' })
    expect(screen.getByTestId('home-days-bead-3').getAttribute('aria-pressed')).toBe('false')

    const bead0 = screen.getByTestId('home-days-bead-0')
    bead0.focus()
    fireEvent.keyDown(bead0, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(screen.getByTestId('home-days-bead-1'))

    fireEvent.click(screen.getByTestId('home-days-count'))
    expect(screen.getByTestId('home-days').getAttribute('data-hop')).toBe('1')
  })

  it('groups the one list of finished lessons by day, oldest first, today last', () => {
    const days = lastSevenDayLessons(
      [
        { courseId: 'a', lessonId: '1', localDay: '2026-12-08' },
        { courseId: 'a', lessonId: '2', localDay: '2026-12-07' },
        { courseId: 'b', lessonId: '1', localDay: '2026-12-07' },
        { courseId: 'b', lessonId: '2', localDay: '2026-11-20' },
        { courseId: 'b', lessonId: '3', localDay: '2026-12-09' },
      ],
      TODAY,
    )
    expect(days).toHaveLength(7)
    expect(days[6]!.utcMs).toBe(todayUtc)
    expect(days.map(d => d.records.length)).toEqual([0, 0, 0, 0, 0, 2, 1])
  })
})

describe('O1: Welcome loads and changes steps smoothly', () => {
  it('sizes the card to its step, fades the leaving step out as a still copy, and never says "workspace"', async () => {
    const { OnboardingFlow } = await import('../onboarding/OnboardingFlow')
    const { DEFAULT_ONBOARDING_STATE } = await import('../onboarding/onboardingModel')
    const original = window.matchMedia
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia
    try {
      render(
        <OnboardingFlow
          onboarding={{ ...DEFAULT_ONBOARDING_STATE }}
          onUpdateOnboarding={() => true}
          onNavigate={vi.fn()}
          onOpenSignIn={vi.fn()}
          isSignedIn={false}
          samplesOverride={false}
          showSema={false}
        />,
      )
      const page = screen.getByTestId('page-welcome')
      // The first step fades up once inside the card already drawn.
      expect(screen.getByTestId('onboarding-step-1').className).toContain('is-first')
      expect(page.querySelector('.sx-onb-card-sizer')).toBeTruthy()

      fireEvent.click(screen.getByTestId('onboarding-step1-start'))
      expect(screen.getByTestId('onboarding-step-2').className).toContain('is-forward')
      const leaving = page.querySelector('.sx-onb-step-panel.is-leaving')
      expect(leaving).toBeTruthy()
      expect(leaving!.getAttribute('aria-hidden')).toBe('true')
      expect(leaving!.hasAttribute('inert')).toBe(true)
      expect(leaving!.querySelector('[data-testid]')).toBeNull()
      // Only one live step-1 start button ever exists, so lookups stay exact.
      expect(screen.queryAllByTestId('onboarding-step1-start')).toHaveLength(0)
      expect(page.textContent).not.toMatch(/workspace/i)
    } finally {
      window.matchMedia = original
    }
  })
})
