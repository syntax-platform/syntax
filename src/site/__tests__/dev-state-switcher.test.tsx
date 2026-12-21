import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { memoryLocation } from 'wouter/memory-location'
import { resetAccountStoreForTest } from '../account'
import { SyntaxAuthProvider } from '../core/auth/clerkAuth'
import DevStatePanel from '../core/dev/DevStatePanel'
import { CREATE_POPUP_STATES, DEV_STATE_GROUPS, DEV_STATES, setDevStateReloadForTest, type CreatePopupState } from '../core/dev/devStates'
import { runDevPresses } from '../core/dev/devPresses'
import { SIGNED_OUT_KEY } from '../core/dev/devHomeKeys'
import type { StepId } from '../onboarding/flow'
import type { HomePlan } from '../home/homePlan'
import type { CourseStanding } from '../course/courseReading'
import { parseCreateLocation } from '../create/CreateApp'
import type { DevCreatePreset } from '../core/dev/devCreatePresets'
import { isDevStatesMenuOpen, resetDevStatesMenuForTest, setDevStatesMenuOpen } from '../core/dev/devStatesMenu'
import { resetWelcomeHoldForTest } from '../welcome/welcomeStore'
import { SiteApp } from './site-app-warm'
import { openDevHome } from './devHome'

const wrap = (node: React.ReactNode) => (
  <LazyMotion features={domAnimation}>
    <MotionConfig reducedMotion="always">{node}</MotionConfig>
  </LazyMotion>
)

/** The whole app as a Dev page has it: its own account, signed in by itself. */
const openSite = (path: string) =>
  render(wrap(<SyntaxAuthProvider><SiteApp channelOverride="dev" routerHook={memoryLocation({ path }).hook} preloadLibraryOnIdle={false} /></SyntaxAuthProvider>))

const openPanel = () => {
  act(() => setDevStatesMenuOpen(true))
  render(wrap(<SyntaxAuthProvider><DevStatePanel /></SyntaxAuthProvider>))
  return screen.findByTestId('dev-states-panel')
}

/** Presses a state, then opens the site fresh where the page load would land. */
async function press(id: string): Promise<string> {
  await openPanel()
  await act(async () => {
    fireEvent.click(screen.getByTestId(`dev-state-${id}`))
  })
  const route = window.location.hash.slice(1)
  cleanup()
  act(() => setDevStatesMenuOpen(false))
  // What a fresh Dev page does first.
  close()
  close = openDevHome()
  resetAccountStoreForTest()
  openSite(route)
  return route
}

let reloads = 0
let close: () => void = () => {}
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
  close = openDevHome()
  reloads = 0
  setDevStateReloadForTest(() => {
    reloads += 1
  })
  window.scrollTo = vi.fn()
})

afterEach(() => {
  cleanup()
  close()
  setDevStateReloadForTest(null)
  resetAll()
})

describe('States', () => {
  it('is on a Dev page only', async () => {
    close()
    act(() => setDevStatesMenuOpen(true))
    openSite('/')
    await act(async () => {})
    expect(screen.queryByTestId('dev-states-panel')).toBeNull()
  })

  it("opens from the menu's States row, and with Ctrl and the full stop where there is no menu", async () => {
    openSite('/')
    fireEvent.click(await screen.findByTestId('site-menu-trigger'))
    fireEvent.click(screen.getAllByTestId('site-menu-states')[0]!)
    expect(await screen.findByTestId('dev-states-panel')).toBeTruthy()
    fireEvent.keyDown(window, { key: '.', ctrlKey: true })
    expect(screen.queryByTestId('dev-states-panel')).toBeNull()
    fireEvent.keyDown(window, { key: '.', ctrlKey: true })
    expect(isDevStatesMenuOpen()).toBe(true)
  })

  it('stays open on the state it opened, until its X is pressed', async () => {
    await openPanel()
    await act(async () => {
      fireEvent.click(screen.getByTestId('dev-state-library-full'))
    })
    expect(reloads).toBe(1)
    const route = window.location.hash.slice(1)
    // The page load: what was in memory is gone, and the tab's own storage is what is left.
    cleanup()
    close()
    close = openDevHome()
    resetDevStatesMenuForTest()
    resetAccountStoreForTest()
    openSite(route)
    await screen.findByTestId('dev-states-panel')
    expect(screen.getByTestId('dev-states-now').textContent).toBe('Library · Full')
    expect(screen.getByTestId('dev-state-library-full').getAttribute('aria-current')).toBe('true')
    expect(screen.getByTestId('dev-states-group-Library').hidden).toBe(false)
    expect(screen.getByTestId('dev-states-group-Home').hidden).toBe(true)

    fireEvent.keyDown(window, { key: 'Escape' })
    fireEvent.pointerDown(document.body)
    expect(screen.getByTestId('dev-states-panel')).toBeTruthy()
    fireEvent.click(screen.getByTestId('dev-states-close'))
    expect(screen.queryByTestId('dev-states-panel')).toBeNull()
    // And it stays shut on the next page.
    resetDevStatesMenuForTest()
    expect(isDevStatesMenuOpen()).toBe(false)
  })

  it('folds to its name and opens out again', async () => {
    await openPanel()
    fireEvent.click(screen.getByTestId('dev-states-fold'))
    expect(screen.getByTestId('dev-states-tab-Home').closest('[hidden]')).toBeTruthy()
    fireEvent.click(screen.getByTestId('dev-states-fold'))
    expect(screen.getByTestId('dev-states-tab-Home').closest('[hidden]')).toBeNull()
  })

  it.each(['welcome', 'sign-in', 'lesson', 'create-made'])('opens over the %s state too, where there may be no menu', async id => {
    await press(id)
    await act(async () => {})
    fireEvent.keyDown(window, { key: '.', ctrlKey: true })
    expect(await screen.findByTestId('dev-states-panel')).toBeTruthy()
  })

  it('refuses nothing, signed out too, in its groups', async () => {
    localStorage.setItem(SIGNED_OUT_KEY, '1')
    await openPanel()
    expect(DEV_STATES.filter(state => (screen.getByTestId(`dev-state-${state.id}`) as HTMLButtonElement).disabled)).toEqual([])
    for (const group of DEV_STATE_GROUPS) expect(screen.getByTestId(`dev-states-group-${group}`)).toBeTruthy()
  })

  it('opened signed out, a state signs the dev account back in', async () => {
    localStorage.setItem(SIGNED_OUT_KEY, '1')
    await press('library-full')
    await REACHED['library:full']!()
  })

  it.each(DEV_STATES.map(state => [state.id, state.shows]))('%s opens on its screen, in that state (%s)', async (id, shows) => {
    await press(id)
    expect(reloads).toBe(1)
    await REACHED[shows]!()
    // A pop-up state presses through several screens before its own shows.
  }, 30_000)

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
  library: { empty: true, few: true, full: true },
  course: { 'not-added': true, 'not-started': true, 'part-way': true, finished: true, 'turned-off': true, 'no-lessons': true, lesson: true } satisfies Record<CourseStanding | 'lesson', true>,
  // Create with no AI is its pop-up (create-popup below); with one, the Create space's own states.
  create: {
    connecting: true,
    'connected-empty': true,
    'connected-quiet': true,
    offline: true,
    disconnected: true,
    'signed-out': true,
    'two-ais': true,
    'ai-removed': true,
    'many-courses': true,
    idle: true,
    courses: true,
    course: true,
    'course-no-answer': true,
    missing: true,
  } satisfies Record<Exclude<ReturnType<typeof parseCreateLocation>['kind'], 'new'> | Exclude<DevCreatePreset, 'none'> | 'course-no-answer', true>,
  'create-popup': Object.fromEntries(CREATE_POPUP_STATES.map(state => [state, true])) as Record<CreatePopupState, true>,
  community: { 'nothing-added': true, 'everything-added': true },
  problems: { offline: true, 'page-missing': true, 'course-missing': true },
}

const findId = (id: string) => screen.findByTestId(id, {}, { timeout: 10_000 })
const attr = async (id: string, name: string, value: string) => {
  await findId(id)
  // A screen that lists courses says so once they are read.
  await waitFor(() => expect(screen.getByTestId(id).getAttribute(name)).toBe(value), { timeout: 10_000 })
}
const REACHED: Record<string, () => Promise<unknown>> = {
  'sign-in:sign-in': () => findId('welcome-dev'),
  'sign-in:sign-up': () => findId('welcome-dev'),
  'welcome:welcome': () => findId('onboarding-welcome'),
  'welcome:starters': () => findId('onboarding-starters'),
  'welcome:all-set': () => findId('onboarding-all-set'),
  'home:empty': () => attr('page-home', 'data-state', 'empty'),
  'home:ready': () => attr('page-home', 'data-state', 'ready'),
  'home:finished': () => attr('page-home', 'data-state', 'finished'),
  'library:empty': () => findId('library-empty'),
  'library:few': async () => expect(await screen.findByTestId('library-group-just-made', {}, { timeout: 10_000 })).toBeTruthy(),
  'library:full': async () => expect((await screen.findAllByTestId('library-course-card', {}, { timeout: 10_000 })).length).toBeGreaterThan(3),
  'library:long': async () => expect((await screen.findAllByTestId('library-course-card', {}, { timeout: 10_000 })).length).toBeGreaterThan(20),
  'course:not-added': () => attr('page-course', 'data-standing', 'not-added'),
  'course:not-started': () => attr('page-course', 'data-standing', 'not-started'),
  'course:part-way': () => attr('page-course', 'data-standing', 'part-way'),
  'course:finished': () => attr('page-course', 'data-standing', 'finished'),
  'course:turned-off': () => attr('page-course', 'data-standing', 'turned-off'),
  'course:no-lessons': () => attr('page-course', 'data-standing', 'no-lessons'),
  'course:lesson': () => findId('page-lesson-remake'),
  'create:connecting': () => attr('create-space-body', 'data-state', 'connecting'),
  'create:connected-empty': () => attr('create-space-body', 'data-state', 'connected-empty'),
  'create:connected-quiet': () => attr('create-space-body', 'data-state', 'connected-quiet'),
  'create:offline': () => attr('create-space-body', 'data-state', 'offline'),
  'create:disconnected': () => attr('create-space-body', 'data-state', 'disconnected'),
  'create:signed-out': () => attr('create-space-body', 'data-state', 'signed-out'),
  'create:two-ais': () => attr('create-space-body', 'data-state', 'connected-quiet'),
  'create:ai-removed': () => attr('create-space-body', 'data-state', 'connected-quiet'),
  'create:idle': () => attr('create-space-body', 'data-state', 'connected-quiet'),
  'create:many-courses': () => findId('space-course-search'),
  'create:courses': () => attr('create-app', 'data-screen', 'courses'),
  'create:course': async () => {
    await attr('create-app', 'data-screen', 'course')
    expect(screen.queryByText('This draft has no pages yet.')).toBeNull()
  },
  'create:course-no-answer': () => screen.findByText('This draft has no pages yet.', {}, { timeout: 10_000 }),
  'create:missing': () => screen.findByText("That course isn't on this device.", {}, { timeout: 10_000 }),
  ...popupReached(),
  'community:nothing-added': async () => expect((await findId('community-discover')).querySelector('[data-added]')).toBeNull(),
  // The Library shows once the account has answered, so what is added settles a moment after the page.
  'community:everything-added': async () => {
    const discover = await findId('community-discover')
    await waitFor(() => expect(discover.querySelector('.cp-feature:not([data-added])')).toBeNull(), { timeout: 10_000 })
  },
  'problems:offline': () => findId('offline-strip'),
  'problems:page-missing': () => findId('page-not-here'),
  'problems:course-missing': () => findId('page-not-here'),
}

/** A pop-up state presses through to its pop-up as the page would, then shows what it names. */
function popupReached(): Record<`create-popup:${CreatePopupState}`, () => Promise<unknown>> {
  const shows: Record<CreatePopupState, string> = {
    make: 'create-page-make',
    'choose-ai': 'create-ai-claude',
    claude: 'create-route-claude',
    chatgpt: 'create-route-chatgpt',
    gemini: 'create-route-gemini',
    'copy-menu': 'create-copy-mcp-url',
    space: 'space-your-courses',
    course: 'space-course-detail',
    'course-menu': 'space-course-rename',
    publish: 'space-publish-confirm',
    published: 'space-publish-view-profile',
    unpublish: 'space-unpublish-dialog-confirm',
    rename: 'space-rename-input',
    remove: 'space-remove-dialog-confirm',
    removed: 'create-remove-undo',
    'edit-words': 'create-workspace',
    'your-ai': 'space-your-ai',
    disconnect: 'space-disconnect-confirm-confirm',
    address: 'space-address-revealed',
    'connect-tab': 'create-route-claude',
  }
  return Object.fromEntries(
    CREATE_POPUP_STATES.map(state => [
      `create-popup:${state}`,
      async () => {
        // Not inside act: act holds every render back until it ends, and each press needs the screen the last one drew.
        expect(await runDevPresses()).toBe(true)
        return findId(shows[state])
      },
    ]),
  ) as Record<`create-popup:${CreatePopupState}`, () => Promise<unknown>>
}
