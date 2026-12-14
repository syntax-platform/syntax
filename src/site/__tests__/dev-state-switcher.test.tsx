import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest } from '../account'
import { isDemoActive, leaveDemo, resetAccountStateForTest } from '../account/accountState'
import { resetSiteExtensionsForTest } from '../courses'
import { resetDevStateStoreForTest, isDevStatesEnabled } from '../core/dev/devStateStore'
import { resetStudentStoreForTest, getStudentState } from '../v3/studentStore'
import { resetWelcomeHoldForTest } from '../welcome/welcomeStore'
import { SiteApp } from './site-app-warm'

function wrap(node: React.ReactNode) {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="always">{node}</MotionConfig>
    </LazyMotion>
  )
}

function openStatesAndClick(presetTestId: string) {
  fireEvent.click(screen.getByTestId('dev-states-trigger'))
  fireEvent.click(screen.getByTestId(presetTestId))
}

describe('Dev State Switcher (States panel)', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    resetDevStateStoreForTest()
    resetStudentStoreForTest()
    resetSiteExtensionsForTest()
    resetAccountStoreForTest()
    resetAccountStateForTest()
    resetWelcomeHoldForTest()
    window.scrollTo = () => {}
  })

  afterEach(() => {
    cleanup()
    if (isDemoActive()) leaveDemo('test')
    localStorage.clear()
    sessionStorage.clear()
    resetDevStateStoreForTest()
    resetStudentStoreForTest()
    resetSiteExtensionsForTest()
    resetAccountStoreForTest()
    resetAccountStateForTest()
    resetWelcomeHoldForTest()
  })

  it('shows only on Dev and local builds, never on Stable or Beta', () => {
    expect(isDevStatesEnabled('dev')).toBe(true)
    expect(isDevStatesEnabled('local')).toBe(true)
    expect(isDevStatesEnabled('stable')).toBe(false)
    expect(isDevStatesEnabled('beta')).toBe(false)

    const loc = memoryLocation({ path: '/' })
    const { rerender } = render(wrap(<SiteApp channelOverride="stable" routerHook={loc.hook} preloadLibraryOnIdle={false} />))
    expect(screen.queryByTestId('dev-states-trigger')).toBeNull()
    expect(screen.queryByTestId('welcome-demo')).toBeNull()

    rerender(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))
    expect(screen.getByTestId('dev-states-trigger')).toBeTruthy()
    expect(screen.queryByTestId('welcome-demo')).toBeNull()
  })

  it('switches to Signed Out, Sign Up, and every Onboarding path and step directly', async () => {
    const loc = memoryLocation({ path: '/' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))

    // Signed Out & Sign Up
    openStatesAndClick('dev-state-sign-up')
    expect(sessionStorage.getItem('syntax.welcome.tab.v1')).toBe('sign-up')
    expect(screen.getByTestId('dev-states-active-label').textContent).toBe('Sign Up')

    openStatesAndClick('dev-state-signed-out')
    expect(sessionStorage.getItem('syntax.welcome.tab.v1')).toBe('sign-in')
    expect(screen.getByTestId('dev-states-active-label').textContent).toBe('Signed Out')

    // Onboarding paths
    openStatesAndClick('dev-state-onboarding-general')
    expect(screen.getByTestId('v3-onboarding').getAttribute('data-path')).toBe('general')
    expect(screen.getByTestId('onboarding-scene-0')).toBeTruthy()

    openStatesAndClick('dev-state-onboarding-school')
    expect(screen.getByTestId('v3-onboarding').getAttribute('data-path')).toBe('school')
    expect(screen.getByTestId('onboarding-circle-join')).toBeTruthy()

    openStatesAndClick('dev-state-onboarding-friend')
    expect(screen.getByTestId('v3-onboarding').getAttribute('data-path')).toBe('friend')
    expect(screen.getByTestId('onboarding-friend-start')).toBeTruthy()

    // Each individual onboarding step directly
    const stepCases: ReadonlyArray<[string, string]> = [
      ['dev-state-onboarding-step-scene-1', 'onboarding-scene-0'],
      ['dev-state-onboarding-step-scene-2', 'onboarding-scene-1'],
      ['dev-state-onboarding-step-scene-3', 'onboarding-scene-2'],
      ['dev-state-onboarding-step-mode', 'onboarding-mode'],
      ['dev-state-onboarding-step-school-search', 'onboarding-school-search'],
      ['dev-state-onboarding-step-circle-join', 'onboarding-circle-join'],
      ['dev-state-onboarding-step-grade', 'onboarding-grade'],
      ['dev-state-onboarding-step-classes', 'onboarding-classes'],
      ['dev-state-onboarding-step-starters', 'onboarding-starters'],
      ['dev-state-onboarding-step-all-set', 'onboarding-all-set'],
    ]

    for (const [presetTestId, expectedTestId] of stepCases) {
      openStatesAndClick(presetTestId)
      expect(await screen.findByTestId(expectedTestId)).toBeTruthy()
    }
  })

  it('switches to New Account (empty), Home with Lessons, With My School, On My Own, Class Stream, Settings sections, Accolades, and Reset Everything', async () => {
    const loc = memoryLocation({ path: '/' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))

    // New Account with No Lessons
    openStatesAndClick('dev-state-new-account-empty')
    expect(screen.getByTestId('dev-states-active-label').textContent).toBe('New Account')
    expect(getStudentState().mode).toBe('solo')
    expect(screen.getByTestId('home-first-step')).toBeTruthy()

    // Home with Lessons
    openStatesAndClick('dev-state-home-with-lessons')
    expect(screen.getByTestId('dev-states-active-label').textContent).toBe('Home')
    expect(screen.queryByTestId('home-first-step')).toBeNull()

    // With My School
    openStatesAndClick('dev-state-with-my-school')
    expect(await screen.findByTestId('page-school')).toBeTruthy()
    expect(getStudentState().mode).toBe('school')

    // On My Own
    openStatesAndClick('dev-state-on-my-own')
    expect(getStudentState().mode).toBe('solo')
    expect(screen.getByTestId('page-library')).toBeTruthy()

    // Class (Stream)
    openStatesAndClick('dev-state-class-stream')
    expect(await screen.findByTestId('page-class')).toBeTruthy()

    // Settings General / Classes / Courses
    openStatesAndClick('dev-state-settings-general')
    expect((await screen.findByTestId('page-settings')).getAttribute('data-section')).toBe('general')

    openStatesAndClick('dev-state-settings-classes')
    expect((await screen.findByTestId('page-settings')).getAttribute('data-section')).toBe('classes')

    openStatesAndClick('dev-state-settings-courses')
    expect((await screen.findByTestId('page-settings')).getAttribute('data-section')).toBe('courses')

    // Accolades open
    openStatesAndClick('dev-state-accolades-open')
    expect(await screen.findByTestId('accolades-sheet')).toBeTruthy()

    // Reset Everything
    openStatesAndClick('dev-state-reset-everything')
    expect(isDemoActive()).toBe(false)
    expect(screen.getByTestId('welcome-not-available')).toBeTruthy()
    expect(screen.queryByTestId('dev-states-active-label')).toBeNull()
  })

  it('saves, loads, persists across reload, and deletes custom states', async () => {
    const loc = memoryLocation({ path: '/' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))

    // Put app into Settings > Classes and save as a custom state
    openStatesAndClick('dev-state-settings-classes')
    expect((await screen.findByTestId('page-settings')).getAttribute('data-section')).toBe('classes')

    fireEvent.click(screen.getByTestId('dev-states-trigger'))
    fireEvent.change(screen.getByTestId('dev-states-custom-input'), {
      target: { value: 'My Classes View' },
    })
    fireEvent.click(screen.getByTestId('dev-states-save-current'))
    expect(screen.getByTestId('dev-states-active-label').textContent).toBe('My Classes View')

    // Switch away to On My Own
    fireEvent.click(screen.getByTestId('dev-state-on-my-own'))
    expect(getStudentState().mode).toBe('solo')
    expect(screen.getByTestId('dev-states-active-label').textContent).toBe('On My Own')

    // Simulate reload: unmount and remount SiteApp cleanly
    cleanup()
    const loc2 = memoryLocation({ path: '/library' })
    render(wrap(<SiteApp channelOverride="dev" routerHook={loc2.hook} preloadLibraryOnIdle={false} />))
    // Active state survives reload
    expect(screen.getByTestId('dev-states-active-label').textContent).toBe('On My Own')

    // Open States panel and load the saved custom state
    fireEvent.click(screen.getByTestId('dev-states-trigger'))
    const customList = screen.getByTestId('dev-states-custom-list')
    const loadBtn = customList.querySelector<HTMLButtonElement>('[data-testid^="dev-custom-load-"]')!
    expect(loadBtn.textContent).toContain('My Classes View')
    fireEvent.click(loadBtn)

    expect(getStudentState().mode).toBe('school')
    expect((await screen.findByTestId('page-settings')).getAttribute('data-section')).toBe('classes')
    expect(screen.getByTestId('dev-states-active-label').textContent).toBe('My Classes View')

    // Delete the custom state
    fireEvent.click(screen.getByTestId('dev-states-trigger'))
    const deleteBtn = screen.getByTestId('dev-states-custom-list').querySelector<HTMLButtonElement>('[data-testid^="dev-custom-delete-"]')!
    fireEvent.click(deleteBtn)
    expect(screen.getByTestId('dev-states-custom-empty')).toBeTruthy()
  })
})
