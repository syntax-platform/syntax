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

describe('Syntax v3 Section 2: Modes and tab bar with school tabs and Installed capsule', () => {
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

  it('shows Home and Library with no Installed capsule in On My Own mode', () => {
    resetStudentStoreForTest({ onboardingDone: true, mode: 'solo', joinedSchoolIds: [] })
    const loc = memoryLocation({ path: '/' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))

    const bar = screen.getByTestId('desktop-bar')
    expect(within(bar).getByRole('link', { name: 'Home' })).toBeTruthy()
    expect(within(bar).getByRole('link', { name: 'Library' })).toBeTruthy()
    expect(within(bar).queryByTestId('installed-bubble')).toBeNull()
  })

  it('shows Home, each joined school tab, and the Installed capsule in With My School mode', () => {
    resetStudentStoreForTest({
      onboardingDone: true,
      mode: 'school',
      joinedSchoolIds: ['study-academy', 'example-tutoring'],
      joinedClassIds: ['ea-math-10'],
    })
    const loc = memoryLocation({ path: '/' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))

    const bar = screen.getByTestId('desktop-bar')
    expect(within(bar).getByRole('link', { name: 'Home' })).toBeTruthy()
    expect(within(bar).getByRole('link', { name: 'Study Academy' })).toBeTruthy()
    expect(within(bar).getByRole('link', { name: 'Example Tutoring' })).toBeTruthy()
    expect(within(bar).queryByRole('link', { name: 'Library' })).toBeNull()

    const installed = within(bar).getByTestId('installed-bubble')
    expect(installed.textContent).toBe('Installed')

    // Pressing Installed marks Installed active and opens the Installed page
    fireEvent.click(installed)
    expect(installed.getAttribute('data-active')).toBe('true')
  })

  it('pops out the lesson tab behind Installed when opening a lesson from Installed', () => {
    resetStudentStoreForTest({
      onboardingDone: true,
      mode: 'school',
      joinedSchoolIds: ['study-academy'],
      joinedClassIds: ['ea-math-10'],
    })
    const loc = memoryLocation({ path: '/installed' })
    render(
      wrap(
        <SiteApp
          channelOverride="dev"
          routerHook={loc.hook}
          samplesOverride={true}
          preloadLibraryOnIdle={false}
        />,
      ),
    )

    const bar = screen.getByTestId('desktop-bar')
    const installed = within(bar).getByTestId('installed-bubble')
    expect(installed.getAttribute('data-active')).toBe('true')

    // Open a lesson from Installed
    const cards = screen.getAllByTestId('library-course-card')
    fireEvent.click(cards[0]!)

    // Installed slides behind while the popped-out lesson tab lives in Installed's capsule
    expect(within(bar).getByTestId('installed-course-tab')).toBeTruthy()
    expect(within(bar).getByTestId('installed-bubble').getAttribute('data-behind')).toBe('true')

    // R10: going Home keeps the lesson bubble in Installed until its × is pressed
    fireEvent.click(within(bar).getByRole('link', { name: 'Home' }))
    expect(within(bar).getByRole('link', { name: 'Home' }).getAttribute('data-active')).toBe('true')
    expect(within(bar).getByTestId('installed-course-tab')).toBeTruthy()

    // × closes it where you are: Home stays, the bubble slides shut
    fireEvent.click(within(bar).getByTestId('installed-course-close'))
    expect(within(bar).getByTestId('installed-course-tab').getAttribute('data-leaving')).toBe('true')
    expect(within(bar).getByRole('link', { name: 'Home' }).getAttribute('data-active')).toBe('true')
  })
})
