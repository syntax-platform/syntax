import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest } from '../account'
import { isDemoActive, leaveDemo, resetAccountStateForTest } from '../account/accountState'
import { resetSiteExtensionsForTest } from '../courses'
import { DevStatePanel } from '../core/dev/DevStatePanel'
import { ensureStatesButton, fitToolbar, syncAgentationTabStops } from '../core/dev/AgentationOverlay'
import {
  DEV_PENDING_STATE_KEY,
  applyPendingDevState,
  getDevStateSnapshot,
  isDevStatesEnabled,
  resetDevStateStoreForTest,
  saveCustomDevState,
  setDevStateReloadForTest,
} from '../core/dev/devStateStore'
import { isDevStatesMenuOpen, resetDevStatesMenuForTest, setDevStatesMenuOpen } from '../core/dev/devStatesMenu'
import { resetStudentStoreForTest, getStudentState } from '../v3/studentStore'
import { resetWelcomeHoldForTest } from '../welcome/welcomeStore'
import { SiteApp } from './site-app-warm'
import { switchDevState } from './dev-states-util'
import { turnSchoolOn } from './schoolOn'

function wrap(node: React.ReactNode) {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="always">{node}</MotionConfig>
    </LazyMotion>
  )
}

/** Switches like the panel does, then opens the site fresh where it would land. */
async function switchAndOpen(id: string) {
  const target = await switchDevState(id)
  expect(target).not.toBeNull()
  cleanup()
  const loc = memoryLocation({ path: target! })
  render(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))
  return target!
}

function resetAll() {
  localStorage.clear()
  sessionStorage.clear()
  resetDevStateStoreForTest()
  resetDevStatesMenuForTest()
  resetStudentStoreForTest()
  resetSiteExtensionsForTest()
  resetAccountStoreForTest()
  resetAccountStateForTest()
  resetWelcomeHoldForTest()
}

describe('States (inside the Agentation toolbar)', () => {
  beforeEach(() => {
    resetAll()
    window.scrollTo = () => {}
  })

  afterEach(() => {
    cleanup()
    if (isDemoActive()) leaveDemo('test')
    resetAll()
  })

  it('is on Dev and local builds only, and the old floating States pill is gone', () => {
    expect(isDevStatesEnabled('dev')).toBe(true)
    expect(isDevStatesEnabled('local')).toBe(true)
    expect(isDevStatesEnabled('stable')).toBe(false)
    expect(isDevStatesEnabled('beta')).toBe(false)

    const loc = memoryLocation({ path: '/' })
    const { rerender } = render(wrap(<SiteApp channelOverride="stable" routerHook={loc.hook} preloadLibraryOnIdle={false} />))
    expect(screen.queryByTestId('agentation-host')).toBeNull()
    act(() => setDevStatesMenuOpen(true))
    expect(screen.queryByTestId('dev-states-panel')).toBeNull()

    rerender(wrap(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />))
    expect(screen.getByTestId('agentation-host')).toBeTruthy()
    expect(screen.queryByTestId('dev-states-trigger')).toBeNull()
    expect(screen.getByTestId('dev-states-panel')).toBeTruthy()
    act(() => setDevStatesMenuOpen(false))
    expect(screen.queryByTestId('dev-states-panel')).toBeNull()
  })

  it('a kept request is ignored on Stable and read only once', () => {
    sessionStorage.setItem(DEV_PENDING_STATE_KEY, JSON.stringify({ kind: 'preset', id: 'home-with-lessons' }))
    expect(applyPendingDevState('stable')).toBeNull()
    expect(isDemoActive()).toBe(false)
    expect(sessionStorage.getItem(DEV_PENDING_STATE_KEY)).toBeNull()
    sessionStorage.setItem(DEV_PENDING_STATE_KEY, '{broken')
    expect(applyPendingDevState('dev')).toBeNull()
    expect(applyPendingDevState('dev')).toBeNull()
  })

  it('switches to Signed Out and Sign Up from inside the demo, and the sign-in screen shows', async () => {
    await switchAndOpen('home-with-lessons')
    expect(isDemoActive()).toBe(true)
    expect(screen.getByTestId('desktop-bar')).toBeTruthy()

    await switchAndOpen('sign-up')
    expect(isDemoActive()).toBe(false)
    expect(sessionStorage.getItem('syntax.welcome.tab.v1')).toBe('sign-up')
    expect(screen.getByTestId('welcome-not-available')).toBeTruthy()
    expect(screen.queryByTestId('desktop-bar')).toBeNull()

    await switchAndOpen('signed-out')
    expect(sessionStorage.getItem('syntax.welcome.tab.v1')).toBe('sign-in')
    expect(getDevStateSnapshot().active?.label).toBe('Signed Out')
    expect(screen.getByTestId('welcome-not-available')).toBeTruthy()
  })

  it('lists no school states while School is put away (DECISIONS N87)', () => {
    act(() => setDevStatesMenuOpen(true))
    render(wrap(<DevStatePanel channel="dev" />))
    for (const id of ['with-my-school', 'class-stream', 'class-classwork', 'settings-classes', 'onboarding-class-link']) {
      expect(screen.queryByTestId(`dev-state-${id}`)).toBeNull()
    }
    expect(screen.getByTestId('dev-state-onboarding-step-welcome')).toBeTruthy()
  })

  it('opens every onboarding path and step, in any order', async () => {
    turnSchoolOn()
    await switchAndOpen('onboarding-general')
    expect(screen.getByTestId('v3-onboarding').getAttribute('data-path')).toBe('general')
    expect(screen.getByTestId('onboarding-welcome')).toBeTruthy()

    await switchAndOpen('onboarding-class-link')
    expect(screen.getByTestId('v3-onboarding').getAttribute('data-path')).toBe('class-link')
    expect(screen.getByTestId('onboarding-invitation')).toBeTruthy()

    await switchAndOpen('onboarding-school')
    expect(screen.getByTestId('v3-onboarding').getAttribute('data-path')).toBe('school')
    expect(screen.getByTestId('onboarding-invitation')).toBeTruthy()

    await switchAndOpen('onboarding-friend')
    expect(screen.getByTestId('v3-onboarding').getAttribute('data-path')).toBe('friend')
    expect(screen.getByTestId('onboarding-friend-start')).toBeTruthy()

    await switchAndOpen('onboarding-expired')
    expect(screen.getByTestId('v3-onboarding').getAttribute('data-path')).toBe('expired')
    expect(screen.getByTestId('onboarding-expired')).toBeTruthy()

    const stepCases: ReadonlyArray<[string, string]> = [
      ['onboarding-step-all-set', 'onboarding-all-set'],
      ['onboarding-step-welcome', 'onboarding-welcome'],
      ['onboarding-step-school-search', 'onboarding-school-search'],
      ['onboarding-step-grade', 'onboarding-grade'],
      ['onboarding-step-circle-join', 'onboarding-circle-join'],
      ['onboarding-step-starters', 'onboarding-starters'],
      ['onboarding-step-classes', 'onboarding-classes'],
    ]
    for (const [presetId, expectedTestId] of stepCases) {
      await switchAndOpen(presetId)
      expect(await screen.findByTestId(expectedTestId)).toBeTruthy()
    }
  })

  it('switches between the app states and Reset Everything', async () => {
    turnSchoolOn()
    await switchAndOpen('new-account-empty')
    expect(getStudentState().mode).toBe('solo')
    expect(screen.getByTestId('home-first-step')).toBeTruthy()

    await switchAndOpen('home-with-lessons')
    expect(screen.queryByTestId('home-first-step')).toBeNull()

    await switchAndOpen('with-my-school')
    expect(await screen.findByTestId('page-class')).toBeTruthy()
    expect(getStudentState().mode).toBe('school')

    await switchAndOpen('on-my-own')
    expect(getStudentState().mode).toBe('solo')
    expect(screen.getByTestId('page-library')).toBeTruthy()

    await switchAndOpen('class-stream')
    expect(await screen.findByTestId('class-stream')).toBeTruthy()

    await switchAndOpen('class-classwork')
    expect(await screen.findByTestId('class-classwork')).toBeTruthy()

    for (const [id, section] of [
      ['settings-general', 'general'],
      ['settings-classes', 'classes'],
      ['settings-courses', 'courses'],
    ] as const) {
      await switchAndOpen(id)
      expect((await screen.findByTestId('page-settings')).getAttribute('data-section')).toBe(section)
    }

    await switchAndOpen('accolades-open')
    expect(await screen.findByTestId('accolades-sheet')).toBeTruthy()

    // From under the open sheet straight to another state.
    await switchAndOpen('installed-empty')
    expect(screen.queryByTestId('accolades-sheet')).toBeNull()
    expect(await screen.findByTestId('library-empty')).toBeTruthy()

    const target = await switchDevState({ kind: 'reset' })
    expect(target).toBe('/')
    cleanup()
    render(wrap(<SiteApp channelOverride="dev" routerHook={memoryLocation({ path: '/' }).hook} preloadLibraryOnIdle={false} />))
    expect(isDemoActive()).toBe(false)
    expect(screen.getByTestId('welcome-not-available')).toBeTruthy()
    expect(getDevStateSnapshot().active).toBeNull()
  })

  it('the panel asks for one page load per press, and saves, loads and deletes saved states', async () => {
    let reloads = 0
    setDevStateReloadForTest(() => {
      reloads += 1
    })
    act(() => setDevStatesMenuOpen(true))
    render(wrap(<DevStatePanel channel="dev" />))

    await act(async () => {
      fireEvent.click(screen.getByTestId('dev-state-settings-courses'))
    })
    expect(reloads).toBe(1)
    expect(JSON.parse(sessionStorage.getItem(DEV_PENDING_STATE_KEY)!)).toEqual({ kind: 'preset', id: 'settings-courses' })
    // Buttons stay off while the page loads, so a second press cannot race the first.
    expect((screen.getByTestId('dev-state-signed-out') as HTMLButtonElement).disabled).toBe(true)
    cleanup()

    // Arrive in Settings, Courses, then save it.
    act(() => {
      applyPendingDevState('dev')
    })
    window.location.hash = '#/settings/courses'
    render(wrap(<DevStatePanel channel="dev" />))
    fireEvent.change(screen.getByTestId('dev-states-custom-input'), { target: { value: 'My Courses View' } })
    fireEvent.click(screen.getByTestId('dev-states-save-current'))
    expect(screen.getByTestId('dev-states-active-label').textContent).toBe('My Courses View')
    const saved = getDevStateSnapshot().customStates[0]!
    expect(saved.route).toBe('/settings/courses')

    // Go elsewhere, then load the saved state.
    cleanup()
    await switchDevState('on-my-own')
    expect(getStudentState().mode).toBe('solo')
    const target = await switchDevState({ kind: 'custom', id: saved.id })
    expect(target).toBe('/settings/courses')
    expect(getDevStateSnapshot().active?.label).toBe('My Courses View')

    render(wrap(<DevStatePanel channel="dev" />))
    fireEvent.click(screen.getByTestId(`dev-custom-delete-${saved.id}`))
    expect(screen.getByTestId('dev-states-custom-empty')).toBeTruthy()
    expect(await switchDevState({ kind: 'custom', id: saved.id })).toBeNull()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(isDevStatesMenuOpen()).toBe(false)
  })

  it('saving with an empty name does nothing', () => {
    expect(saveCustomDevState('   ')).toBeNull()
    expect(getDevStateSnapshot().customStates).toHaveLength(0)
  })

  it('puts a States button into the toolbar row, once, and it opens the panel', () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const shadow = host.attachShadow({ mode: 'open' })
    shadow.innerHTML =
      '<div class="row" aria-hidden="false">' +
      '<div class="wrap"><button class="ctl" aria-label="Copy feedback"></button><span class="tip"></span></div>' +
      '<div class="wrap"><button class="ctl" aria-label="Settings" aria-expanded="false"></button><span class="tip"></span></div>' +
      '</div>'
    const button = ensureStatesButton(shadow)!
    expect(button.getAttribute('aria-label')).toBe('States')
    expect(button.className).toBe('ctl')
    expect(ensureStatesButton(shadow)).toBe(button)
    expect(shadow.querySelectorAll('[data-testid="agentation-states-button"]')).toHaveLength(1)
    // It sits just before Settings.
    expect(button.parentElement!.nextElementSibling!.querySelector('button')!.getAttribute('aria-label')).toBe('Settings')
    // The closed-toolbar rule leaves it alone.
    syncAgentationTabStops(shadow)
    expect(button.tabIndex).toBe(0)
    button.click()
    expect(isDevStatesMenuOpen()).toBe(true)
    button.click()
    expect(isDevStatesMenuOpen()).toBe(false)
    host.remove()
  })

  it('widens the open toolbar for States, and scrolls its buttons only when the screen is too narrow', () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const shadow = host.attachShadow({ mode: 'open' })
    shadow.innerHTML =
      '<div data-agentation-toolbar="true"><div class="styles-module__toolbarContainer___x styles-module__expanded___y">' +
      '<div class="styles-module__controlsContent___z" aria-hidden="false">' +
      '<div class="wrap"><button class="ctl" aria-label="Settings"></button><span class="tip"></span></div>' +
      '</div></div></div>'
    ensureStatesButton(shadow)
    const statesWrapper = shadow.querySelector<HTMLElement>('[data-syntax-states]')!
    Object.defineProperty(statesWrapper, 'offsetWidth', { value: 34 })
    const width = window.innerWidth
    try {
      fitToolbar(shadow, { lift: true, states: true })
      expect(shadow.querySelectorAll('style[data-syntax-toolbar-style]')).toHaveLength(1)
      expect(host.style.getPropertyValue('--sx-extra')).toBe('40px')
      expect(host.hasAttribute('data-sx-states')).toBe(true)
      expect(host.hasAttribute('data-syntax-lift')).toBe(true)
      expect(host.hasAttribute('data-sx-narrow')).toBe(false)
      expect(shadow.querySelectorAll('[data-sx-bar-arrow]')).toHaveLength(2)

      Object.defineProperty(window, 'innerWidth', { value: 340, configurable: true })
      fitToolbar(shadow, { lift: false, states: true })
      expect(host.hasAttribute('data-sx-narrow')).toBe(true)
      expect(host.hasAttribute('data-syntax-lift')).toBe(false)
      // Run again: nothing is added twice.
      fitToolbar(shadow, { lift: false, states: true })
      expect(shadow.querySelectorAll('[data-sx-bar-arrow]')).toHaveLength(2)
      expect(shadow.querySelectorAll('style[data-syntax-toolbar-style]')).toHaveLength(1)
    } finally {
      Object.defineProperty(window, 'innerWidth', { value: width, configurable: true })
      host.remove()
    }
  })
})
