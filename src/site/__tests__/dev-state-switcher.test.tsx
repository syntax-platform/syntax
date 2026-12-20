import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest, setClerkActive } from '../account'
import { getSiteCourses } from '../courses'
import { DevStatePanel } from '../core/dev/DevStatePanel'
import { isDevStatesEnabled, setDevStateReloadForTest } from '../core/dev/devStates'
import { isDevStatesMenuOpen, resetDevStatesMenuForTest, setDevStatesMenuOpen } from '../core/dev/devStatesMenu'
import { resetStudentStoreForTest } from '../student/studentStore'
import { resetWelcomeHoldForTest } from '../welcome/welcomeStore'
import { SiteApp } from './site-app-warm'
import { saveCourses, signInTestPerson } from './testCourses'

const wrap = (node: React.ReactNode) => (
  <LazyMotion features={domAnimation}>
    <MotionConfig reducedMotion="always">{node}</MotionConfig>
  </LazyMotion>
)

const openSite = (path: string, channelOverride: 'dev' | 'stable' = 'dev') =>
  render(wrap(<SiteApp channelOverride={channelOverride} routerHook={memoryLocation({ path }).hook} preloadLibraryOnIdle={false} />))

/** Presses a state, then opens the site fresh where the page load would land. */
async function press(id: string): Promise<string> {
  act(() => setDevStatesMenuOpen(true))
  render(wrap(<DevStatePanel channel="dev" />))
  await act(async () => {
    fireEvent.click(screen.getByTestId(`dev-state-${id}`))
  })
  const route = window.location.hash.slice(1)
  cleanup()
  act(() => setDevStatesMenuOpen(false))
  openSite(route)
  return route
}

let reloads = 0
function resetAll() {
  localStorage.clear()
  sessionStorage.clear()
  resetDevStatesMenuForTest()
  resetStudentStoreForTest()
  resetAccountStoreForTest()
  resetWelcomeHoldForTest()
  window.history.replaceState(null, '', '/')
}

beforeEach(() => {
  resetAll()
  reloads = 0
  setDevStateReloadForTest(() => {
    reloads += 1
  })
  window.scrollTo = vi.fn()
})

afterEach(() => {
  cleanup()
  setDevStateReloadForTest(null)
  resetAll()
})

describe('States', () => {
  it('is on Dev and local builds only', () => {
    expect(isDevStatesEnabled('dev')).toBe(true)
    expect(isDevStatesEnabled('local')).toBe(true)
    expect(isDevStatesEnabled('stable')).toBe(false)
    expect(isDevStatesEnabled('beta')).toBe(false)
    openSite('/', 'stable')
    act(() => setDevStatesMenuOpen(true))
    expect(screen.queryByTestId('dev-states-panel')).toBeNull()
  })

  it("opens from the menu's States row, and with Ctrl and the full stop where there is no menu", () => {
    signInTestPerson()
    openSite('/')
    fireEvent.click(screen.getByTestId('site-menu-trigger'))
    fireEvent.click(screen.getAllByTestId('site-menu-states')[0]!)
    expect(screen.getByTestId('dev-states-panel')).toBeTruthy()
    fireEvent.keyDown(window, { key: '.', ctrlKey: true })
    expect(screen.queryByTestId('dev-states-panel')).toBeNull()
    fireEvent.keyDown(window, { key: '.', ctrlKey: true })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(isDevStatesMenuOpen()).toBe(false)
  })

  it('signed out, offers only what works there', () => {
    act(() => setDevStatesMenuOpen(true))
    render(wrap(<DevStatePanel channel="dev" />))
    const off = (id: string) => (screen.getByTestId(`dev-state-${id}`) as HTMLButtonElement).disabled
    expect([off('sign-in'), off('sign-up'), off('welcome'), off('new-account')]).toEqual([false, false, true, true])
  })

  it('opens each welcome screen again', async () => {
    signInTestPerson()
    for (const [id, testId] of [['welcome', 'onboarding-welcome'], ['starters', 'onboarding-starters'], ['all-set', 'onboarding-all-set']] as const) {
      expect(await press(id)).toBe(`/welcome?step=${id}`)
      expect(await screen.findByTestId(testId)).toBeTruthy()
      cleanup()
    }
    expect(reloads).toBe(3)
  })

  it('New Account empties this device and opens Home with a first lesson', async () => {
    signInTestPerson()
    saveCourses()
    expect(await press('new-account')).toBe('/')
    expect(getSiteCourses().courses).toEqual([])
    expect(screen.getByTestId('home-lead').textContent).toContain('Start Here')
  })

  it('never empties a real account', () => {
    signInTestPerson()
    setClerkActive(true)
    act(() => setDevStatesMenuOpen(true))
    render(wrap(<DevStatePanel channel="dev" />))
    expect((screen.getByTestId('dev-state-new-account') as HTMLButtonElement).disabled).toBe(true)
    setClerkActive(false)
  })
})
