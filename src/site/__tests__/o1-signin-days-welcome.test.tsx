import { describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach } from 'vitest'
import { DesktopBar } from '../frame/DesktopBar'
import { PhoneTopBar } from '../frame/PhoneFrame'
import { lastSevenDayLessons } from '../courses/streak'
import { parseLocalDayKey } from '../courses'
import type { RouteState } from '../frame/routeState'

afterEach(() => cleanup())

const TODAY = '2026-12-08'
const todayUtc = parseLocalDayKey(TODAY)!.utcMs
const DAY = 86_400_000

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

function renderDesk() {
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
    />,
  )
}

describe('Top bar (owner, 2026-12-09: Sign in is not in the top bar)', () => {
  it('has no Sign in in the desk bar', () => {
    renderDesk()
    expect(screen.queryByTestId('bar-sign-in')).toBeNull()
    expect(screen.queryByTestId('desk-bar-sign-in-slot')).toBeNull()
  })
})

describe('Lessons by day (the streak helpers stay for Profile)', () => {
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
