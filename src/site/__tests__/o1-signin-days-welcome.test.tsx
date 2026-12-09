import { describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach } from 'vitest'
import { DesktopBar } from '../frame/DesktopBar'
import { PhoneTopBar } from '../frame/PhoneFrame'
import { StreakTile, type StreakTileDay } from '../home/HomeDecor'
import { lastSevenDayLessons } from '../courses/streak'
import { parseLocalDayKey } from '../courses'
import type { RouteState } from '../frame/routeState'

afterEach(() => cleanup())

const TODAY = '2026-12-08'
const todayUtc = parseLocalDayKey(TODAY)!.utcMs
const DAY = 86_400_000

function week(counts: number[]): StreakTileDay[] {
  return counts.map((count, i) => ({
    utcMs: todayUtc - (6 - i) * DAY,
    lessons: Array.from({ length: count }, (_, k) => ({
      id: `c::l${i}-${k}`,
      title: `Lesson ${i}.${k}`,
      course: k % 2 === 0 ? 'Curves in Motion' : null,
    })),
  }))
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

function deskBar(signIn?: { show: boolean; onOpen: () => void }) {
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
  it('signed out, puts Sign in in the middle column of the desk bar, between the tabs and search', () => {
    const onOpen = vi.fn()
    deskBar({ show: true, onOpen })
    const bar = screen.getByTestId('desktop-bar')
    const inner = bar.querySelector('.sx-desk-bar-inner')!
    const columns = Array.from(inner.children).map(el => el.className)
    expect(columns).toEqual(['sx-desk-bar-left', 'sx-desk-bar-center', 'sx-desk-bar-right'])
    const center = inner.querySelector('.sx-desk-bar-center')!
    const button = within(center as HTMLElement).getByTestId('bar-sign-in')
    expect(button.textContent).toBe('Sign in')
    expect(button.className).toContain('is-primary')
    fireEvent.click(button)
    expect(onOpen).toHaveBeenCalledOnce()
  })

  it('signed in (or sign-in not ready), leaves the centre empty', () => {
    deskBar({ show: false, onOpen: vi.fn() })
    expect(screen.queryByTestId('bar-sign-in')).toBeNull()
    expect(screen.getByTestId('desktop-bar').querySelector('.sx-desk-bar-center')!.childElementCount).toBe(0)
  })

  it('on the phone, centres a text-only Sign in on Home, Library and Profile, never on inner screens', () => {
    const props = {
      settingsOrigin: { path: '/', label: 'Home', phoneTab: 'home' as const },
      searchRef: { current: null },
      searchValue: '',
      onSearchChange: vi.fn(),
      onNavigate: vi.fn(),
      channel: 'stable' as const,
      logoTargetPath: '/',
      signIn: { show: true, onOpen: vi.fn() },
    }
    const { unmount } = render(<PhoneTopBar route={homeRoute} {...props} />)
    const btn = screen.getByTestId('phone-bar-sign-in')
    expect(btn.textContent).toBe('Sign in')
    expect(btn.querySelector('svg')).toBeNull()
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

describe('O1: days in a row tile', () => {
  it('today counted: joins the run, marks today with the flame, says so', () => {
    render(<StreakTile current={2} best={4} week={week([0, 0, 1, 0, 0, 2, 3])} todayUtcMs={todayUtc} />)
    expect(screen.getByTestId('home-streak').getAttribute('data-today-done')).toBe('true')
    // The fill and pop play once the tile is seen (here at once: no observer).
    expect(screen.getByTestId('home-streak').getAttribute('data-celebrate')).toBe('run')
    expect(screen.getByTestId('home-streak-detail').textContent).toBe('Today counted, 3 lessons')
    expect(screen.getByTestId('home-streak-best').textContent).toBe('Best 4')
    const yesterday = screen.getByTestId('home-streak-day-5')
    const today = screen.getByTestId('home-streak-day-6')
    expect(yesterday.getAttribute('data-join-right')).toBe('true')
    expect(today.getAttribute('data-join-left')).toBe('true')
    // A lone finished day is not joined to anything.
    expect(screen.getByTestId('home-streak-day-2').getAttribute('data-join-left')).toBeNull()
    expect(screen.getByTestId('home-streak-day-2').getAttribute('data-join-right')).toBeNull()
    expect(today.getAttribute('data-today')).toBe('true')
  })

  it('today not yet: an open ring today and a nudge to make the run one longer', () => {
    render(<StreakTile current={2} best={4} week={week([0, 0, 0, 0, 1, 2, 0])} todayUtcMs={todayUtc} />)
    expect(screen.getByTestId('home-streak').getAttribute('data-today-done')).toBeNull()
    expect(screen.getByTestId('home-streak').getAttribute('data-celebrate')).toBeNull()
    expect(screen.getByTestId('home-streak-detail').textContent).toBe('Finish a lesson today to make it 3')
    expect(screen.getByTestId('home-streak-day-6').getAttribute('data-active')).toBeNull()
  })

  it('never started: "Start today" opens the next lesson, and no "Best 0"', () => {
    const onOpen = vi.fn()
    render(
      <StreakTile
        current={0}
        best={0}
        week={week([0, 0, 0, 0, 0, 0, 0])}
        todayUtcMs={todayUtc}
        nextLesson={{ title: 'Turning points', onOpen }}
      />,
    )
    expect(screen.getByTestId('home-streak-start').textContent).toContain('Start today')
    expect(screen.queryByTestId('home-streak-best')).toBeNull()
    fireEvent.click(screen.getByTestId('home-streak-start-lesson'))
    expect(onOpen).toHaveBeenCalledOnce()
  })

  it('hover, focus or tap a day lists what was finished that day', () => {
    render(<StreakTile current={2} best={4} week={week([0, 0, 0, 0, 0, 5, 1])} todayUtcMs={todayUtc} />)
    const yesterday = screen.getByTestId('home-streak-day-5')
    expect(screen.queryByTestId('home-streak-pop')).toBeNull()
    fireEvent.focus(yesterday)
    const pop = screen.getByTestId('home-streak-pop')
    expect(pop.textContent).toContain('Yesterday')
    expect(pop.textContent).toContain('Lesson 5.0')
    expect(pop.textContent).toContain('Curves in Motion')
    // Three names at most, then how many more.
    expect(pop.querySelectorAll('.sx-home-streak-pop-lesson')).toHaveLength(3)
    expect(pop.textContent).toContain('and 2 more')
    expect(yesterday.getAttribute('aria-describedby')).toBe('home-streak-pop')
    expect(screen.getByTestId('home-streak-detail').textContent).toBe('Yesterday: 5 lessons')
    fireEvent.blur(yesterday)
    expect(screen.queryByTestId('home-streak-pop')).toBeNull()

    const quiet = screen.getByTestId('home-streak-day-1')
    fireEvent.click(quiet)
    expect(quiet.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByTestId('home-streak-pop').textContent).toContain('Nothing finished')
    fireEvent.keyDown(quiet, { key: 'Escape' })
    expect(quiet.getAttribute('aria-pressed')).toBe('false')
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
