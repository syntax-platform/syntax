import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest, setClerkActive } from '../account'
import { DevStatePanel } from '../core/dev/DevStatePanel'
import { applyDevOffline, DEV_STATE_GROUPS, DEV_STATES, isDevStatesEnabled, setDevStateReloadForTest } from '../core/dev/devStates'
import type { StepId } from '../onboarding/flow'
import type { HomePlan } from '../home/homePlan'
import type { CourseStanding } from '../course/courseReading'
import { parseCreateLocation } from '../create/CreateApp'
import type { DevCreatePreset } from '../create/space/createClient'
import { isDevStatesMenuOpen, resetDevStatesMenuForTest, setDevStatesMenuOpen } from '../core/dev/devStatesMenu'
import { resetWelcomeHoldForTest } from '../welcome/welcomeStore'
import { SiteApp } from './site-app-warm'
import { signInTestPerson } from './testCourses'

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
  // What a fresh page does as States' file loads.
  applyDevOffline()
  openSite(route)
  return route
}

let reloads = 0
function resetAll() {
  localStorage.clear()
  sessionStorage.clear()
  resetDevStatesMenuForTest()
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
  // The Offline state's stand-in for the network, taken off again.
  delete (navigator as { onLine?: boolean }).onLine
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

  it('signed out, offers only what works there, in its groups', () => {
    act(() => setDevStatesMenuOpen(true))
    render(wrap(<DevStatePanel channel="dev" />))
    const off = (id: string) => (screen.getByTestId(`dev-state-${id}`) as HTMLButtonElement).disabled
    expect([off('sign-in'), off('page-missing'), off('welcome'), off('library-full')]).toEqual([false, false, true, true])
    for (const group of DEV_STATE_GROUPS) expect(screen.getByTestId(`dev-states-group-${group}`)).toBeTruthy()
  })

  it('never empties a real account', () => {
    signInTestPerson()
    setClerkActive(true)
    act(() => setDevStatesMenuOpen(true))
    render(wrap(<DevStatePanel channel="dev" />))
    expect((screen.getByTestId('dev-state-library-full') as HTMLButtonElement).disabled).toBe(true)
    setClerkActive(false)
  })

  it.each(DEV_STATES.filter(state => state.needs !== 'nothing' || !state.shows.startsWith('sign-in')).map(state => [state.id, state.shows]))(
    '%s opens on its screen, in that state (%s)',
    async (id, shows) => {
      signInTestPerson()
      await press(id)
      await REACHED[shows]!()
    },
  )

  it('has a state for every state a screen can be in, so a new one cannot be left out', () => {
    const shown = new Set(DEV_STATES.map(state => state.shows))
    const missing = Object.entries(SCREEN_STATES).flatMap(([screenName, states]) => Object.keys(states).map(state => `${screenName}:${state}`)).filter(name => !shown.has(name))
    expect(missing).toEqual([])
    // Every state a preset names is one the test knows how to check.
    expect([...shown].filter(name => !REACHED[name])).toEqual([])
  })
})

/*
 * Every state each screen can be in. They are typed from the app's own lists, so a new kind of screen state does not
 * compile until it is named here, and then this test fails until States has a preset for it.
 */
const SCREEN_STATES: Record<string, Record<string, true>> = {
  'sign-in': { 'sign-in': true, 'sign-up': true },
  welcome: { welcome: true, starters: true, 'all-set': true } satisfies Record<StepId, true>,
  home: { empty: true, ready: true, finished: true } satisfies Record<HomePlan['state'], true>,
  library: { empty: true, full: true },
  course: { 'not-added': true, 'not-started': true, 'part-way': true, finished: true, 'turned-off': true, 'no-lessons': true, lesson: true } satisfies Record<CourseStanding | 'lesson', true>,
  create: {
    new: true,
    connecting: true,
    'connected-empty': true,
    'connected-quiet': true,
    working: true,
    stopped: true,
    offline: true,
    disconnected: true,
    'signed-out': true,
    'two-ais': true,
    'many-courses': true,
    courses: true,
    course: true,
    'course-no-answer': true,
    missing: true,
  } satisfies Record<ReturnType<typeof parseCreateLocation>['kind'] | Exclude<DevCreatePreset, 'none'> | 'course-no-answer', true>,
  community: { 'nothing-added': true, 'everything-added': true },
  problems: { offline: true, 'page-missing': true, 'course-missing': true },
}

const findId = (id: string) => screen.findByTestId(id, {}, { timeout: 10_000 })
const attr = async (id: string, name: string, value: string) => expect((await findId(id)).getAttribute(name)).toBe(value)
const REACHED: Record<string, () => Promise<unknown>> = {
  'sign-in:sign-in': () => findId('welcome'),
  'sign-in:sign-up': () => findId('welcome'),
  'welcome:welcome': () => findId('onboarding-welcome'),
  'welcome:starters': () => findId('onboarding-starters'),
  'welcome:all-set': () => findId('onboarding-all-set'),
  'home:empty': () => attr('page-home', 'data-state', 'empty'),
  'home:ready': () => attr('page-home', 'data-state', 'ready'),
  'home:finished': () => attr('page-home', 'data-state', 'finished'),
  'library:empty': () => findId('library-empty'),
  'library:full': async () => expect((await screen.findAllByTestId('library-course-card', {}, { timeout: 10_000 })).length).toBeGreaterThan(3),
  'course:not-added': () => attr('page-course', 'data-standing', 'not-added'),
  'course:not-started': () => attr('page-course', 'data-standing', 'not-started'),
  'course:part-way': () => attr('page-course', 'data-standing', 'part-way'),
  'course:finished': () => attr('page-course', 'data-standing', 'finished'),
  'course:turned-off': () => attr('page-course', 'data-standing', 'turned-off'),
  'course:no-lessons': () => attr('page-course', 'data-standing', 'no-lessons'),
  'course:lesson': () => findId('page-lesson-remake'),
  'create:new': () => attr('create-app', 'data-screen', 'new'),
  'create:connecting': () => attr('create-space-body', 'data-state', 'connecting'),
  'create:connected-empty': () => attr('create-space-body', 'data-state', 'connected-empty'),
  'create:connected-quiet': () => attr('create-space-body', 'data-state', 'connected-quiet'),
  'create:working': () => attr('create-space-body', 'data-state', 'working'),
  'create:stopped': () => attr('create-space-body', 'data-state', 'stopped'),
  'create:offline': () => attr('create-space-body', 'data-state', 'offline'),
  'create:disconnected': () => attr('create-space-body', 'data-state', 'disconnected'),
  'create:signed-out': () => attr('create-space-body', 'data-state', 'signed-out'),
  'create:two-ais': () => attr('create-space-body', 'data-state', 'connected-quiet'),
  'create:many-courses': () => findId('space-course-search'),
  'create:courses': () => attr('create-app', 'data-screen', 'courses'),
  'create:course': async () => {
    await attr('create-app', 'data-screen', 'course')
    expect(screen.queryByText('This draft has no pages yet.')).toBeNull()
  },
  'create:course-no-answer': () => screen.findByText('This draft has no pages yet.', {}, { timeout: 10_000 }),
  'create:missing': () => screen.findByText("That course isn't on this device.", {}, { timeout: 10_000 }),
  'community:nothing-added': async () => expect((await findId('community-have')).textContent).toMatch(/Added\D*0/),
  'community:everything-added': async () => expect((await findId('community-have')).textContent).toMatch(/To Add\D*0/),
  'problems:offline': () => findId('offline-strip'),
  'problems:page-missing': () => findId('page-not-here'),
  'problems:course-missing': () => findId('page-not-here'),
}
