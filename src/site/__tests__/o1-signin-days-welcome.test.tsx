import { describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach } from 'vitest'
import { DesktopBar } from '../frame/DesktopBar'
import type { RouteState } from '../frame/routeState'

afterEach(() => cleanup())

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
