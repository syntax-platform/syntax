import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import { resetAccountStateForTest } from '../account/accountState'
import { resetStudentStoreForTest } from '../v3/studentStore'
import { SiteApp } from '../SiteApp'

function wrap(node: React.ReactNode) {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="always">{node}</MotionConfig>
    </LazyMotion>
  )
}

describe('Syntax v3 Section 2: Modes and tab bar with school tabs and Others bubble', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    resetAccountStoreForTest()
    resetAccountStateForTest()
    resetStudentStoreForTest()
    syncClerkUser({ uid: 'u-tab', displayName: 'Sam', firstName: 'Sam', provider: 'clerk' })
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    resetStudentStoreForTest()
    resetAccountStoreForTest()
  })

  it('shows Home and Library with no Others bubble in On My Own mode', () => {
    resetStudentStoreForTest({ onboardingDone: true, mode: 'solo', joinedSchoolIds: [] })
    const loc = memoryLocation({ path: '/' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))

    const bar = screen.getByTestId('desktop-bar')
    expect(within(bar).getByRole('link', { name: 'Home' })).toBeTruthy()
    expect(within(bar).getByRole('link', { name: 'Library' })).toBeTruthy()
    expect(within(bar).queryByTestId('others-bubble')).toBeNull()
  })

  it('shows Home, each joined school tab, and the Others bubble in With My School mode', () => {
    resetStudentStoreForTest({
      onboardingDone: true,
      mode: 'school',
      joinedSchoolIds: ['example-academy', 'example-tutoring'],
      joinedClassIds: ['ea-math-10'],
    })
    const loc = memoryLocation({ path: '/' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))

    const bar = screen.getByTestId('desktop-bar')
    expect(within(bar).getByRole('link', { name: 'Home' })).toBeTruthy()
    expect(within(bar).getByRole('link', { name: 'Example Academy' })).toBeTruthy()
    expect(within(bar).getByRole('link', { name: 'Example Tutoring' })).toBeTruthy()
    expect(within(bar).queryByRole('link', { name: 'Library' })).toBeNull()

    const bubble = within(bar).getByTestId('others-bubble')
    expect(bubble.textContent).toBe('Others')

    // Pressing Others marks the bubble active and opens Others
    fireEvent.click(bubble)
    expect(bubble.getAttribute('data-active')).toBe('true')
  })
})
