import { describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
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
