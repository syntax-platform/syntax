import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { resetAccountStoreForTest } from '../account'
import { SyntaxAuthProvider } from '../core/auth/clerkAuth'
import { freshPage, resetDevDoorForTest } from '../core/dev/page/devDoor'
import { CREATE_PARTS, DEV_STATES, setDevStateReloadForTest, type CreatePart } from '../core/dev/devStates'
import { runDevPresses } from '../core/dev/devPresses'
import { SIGNED_OUT_KEY } from '../core/dev/devHomeKeys'
import { closePerson } from '../maker/person'
import type { HomePlan } from '../home/homePlan'
import type { CourseStanding } from '../course/courseReading'
import { parseCreateLocation } from '../create/createPlace'
import type { DevCreatePreset } from '../core/dev/devCreatePresets'
import { resetWelcomeHoldForTest } from '../welcome/welcomeStore'
import { loadSitePrefs } from '../settings/settingsModel'
import { SiteApp } from './site-app-warm'
import { openDevHome } from './devHome'

// The ink is tldraw's, and jsdom has nothing to draw it on or keep it in.
vi.mock('../lesson/parts/paper/Paper', () => ({ default: () => <div data-testid="paper-sheet" /> }))

const wrap = (node: React.ReactNode) => (
  <LazyMotion features={domAnimation}>
    <MotionConfig reducedMotion="always">{node}</MotionConfig>
  </LazyMotion>
)

/** The whole app as a Dev page has it: its own account, signed in by itself. */
const openSite = (path: string) => {
  window.history.replaceState(null, '', path)
  return render(wrap(<SyntaxAuthProvider><SiteApp channelOverride="dev" /></SyntaxAuthProvider>))
}
const findId = (id: string) => screen.findByTestId(id, {}, { timeout: 10_000 })
const address = () => window.location.pathname + window.location.search
const toggleDev = () => fireEvent.keyDown(window, { key: '.', ctrlKey: true })

/** What a page load does: what was in memory is gone, and the tab's own storage is what is left. */
function load(path: string) {
  cleanup()
  close()
  close = openDevHome()
  resetDevDoorForTest()
  resetAccountStoreForTest()
  closePerson()
  openSite(path)
}

/** Presses a state on the Dev page, then opens the site fresh where the page load lands. */
async function press(id: string): Promise<void> {
  openSite('/dev/states')
  const state = await findId(`dev-state-${id}`)
  await act(async () => { fireEvent.click(state) })
  await waitFor(() => expect(opened).not.toBeNull())
  load(opened!)
}

let reloads = 0
let opened: string | null = null
let close: () => void = () => {}
function resetAll() {
  localStorage.clear()
  sessionStorage.clear()
  resetDevDoorForTest()
  resetAccountStoreForTest()
  resetWelcomeHoldForTest()
  window.history.replaceState(null, '', '/')
}

beforeEach(() => {
  resetAll()
  close = openDevHome()
  reloads = 0
  opened = null
  setDevStateReloadForTest(route => {
    reloads += 1
    opened = route
  })
  window.scrollTo = vi.fn()
})

afterEach(() => {
  cleanup()
  close()
  setDevStateReloadForTest(null)
  resetAll()
})

describe('The Dev page', () => {
  it('is on Dev only', async () => {
    close()
    openSite('/')
    await act(async () => {})
    toggleDev()
    await act(async () => {})
    expect(address()).toBe('/')
    expect(screen.queryByTestId('page-dev')).toBeNull()
  })

  it('is the one entry for builders in the menu, and Leave goes back to where you were', async () => {
    openSite('/library')
    fireEvent.click(await findId('site-menu-trigger'))
    expect(screen.queryByTestId('site-menu-logs')).toBeNull()
    fireEvent.click(screen.getAllByTestId('site-menu-dev')[0]!)
    await findId('dev-copy')
    expect(address()).toBe('/dev')
    fireEvent.click(screen.getByTestId('dev-leave'))
    await waitFor(() => expect(address()).toBe('/library'))
  })

  it('has its tab on a page that was opened by its own address', async () => {
    openSite('/library')
    fireEvent.click(await findId('dev-back'))
    await waitFor(() => expect(address()).toBe('/dev'))
  })

  it('opens again at the place used last, with Ctrl and the full stop', async () => {
    openSite('/library')
    await findId('site-menu-trigger')
    toggleDev()
    fireEvent.click(await findId('dev-place-logs'))
    await waitFor(() => expect(address()).toBe('/dev/logs'))
    toggleDev()
    await waitFor(() => expect(address()).toBe('/library'))
    toggleDev()
    await waitFor(() => expect(address()).toBe('/dev/logs'))
  })

  it.each(['sign-in', 'lesson', 'create-made'])('opens over the %s state too, where there may be no menu', async id => {
    await press(id)
    await act(async () => {})
    toggleDev()
    expect(await findId('page-dev')).toBeTruthy()
  })
})

describe('Setup', () => {
  afterEach(() => { delete window.syntaxDevSetup })

  it('changes something at once, says how it starts, and opens the app fresh with it', async () => {
    const asked = vi.fn(async (_path: string, _init?: RequestInit) => new Response('{}'))
    vi.stubGlobal('fetch', asked)
    const fresh = vi.spyOn(freshPage, 'open').mockImplementation(() => {})
    window.syntaxDevSetup = { chosen: {}, courses: {} }
    openSite('/dev/setup')
    const row = await findId('dev-setup-showHints')
    fireEvent.click(within(row).getByRole('switch'))
    await waitFor(() => expect(row.textContent).toContain('Starts as Off'))
    expect(asked.mock.calls.filter(([path]) => path === '/__syntax-dev/setup').map(([, init]) => init?.body)).toEqual(['{"id":"showHints","to":"on"}'])
    expect(loadSitePrefs().showHints).toBe(true)
    fireEvent.click(screen.getByTestId('dev-setup-reset'))
    await waitFor(() => expect(row.textContent).not.toContain('Starts as'))
    expect(loadSitePrefs().showHints).toBe(false)
    fireEvent.click(screen.getByTestId('dev-leave'))
    expect(fresh).toHaveBeenCalledWith('/')
    vi.unstubAllGlobals()
    fresh.mockRestore()
  })
})

describe('States', () => {
  it('has one press back from the state it opened, and says which that is', async () => {
    await press('library-full')
    fireEvent.click(await findId('dev-back'))
    expect((await findId('dev-states-now')).textContent).toContain('Library, Full')
    expect(address()).toBe('/dev/states')
    expect(screen.getByTestId('dev-state-library-full').getAttribute('aria-current')).toBe('true')
  })

  it('finds a state by its words, and shows one group by its address', async () => {
    openSite('/dev/states/home')
    expect(await findId('dev-states-home')).toBeTruthy()
    expect(screen.queryByTestId('dev-states-library')).toBeNull()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'library empty' } })
    expect(screen.getByTestId('dev-state-library-empty')).toBeTruthy()
    expect(screen.queryByTestId('dev-states-home')).toBeNull()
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
  home: { empty: true, ready: true, finished: true } satisfies Record<HomePlan['state'], true>,
  library: { empty: true, one: true, few: true, stages: true, full: true, twelve: true, sixty: true },
  course: { maker: true, 'not-added': true, 'not-started': true, 'part-way': true, finished: true, 'turned-off': true, 'no-lessons': true, lesson: true } satisfies Record<CourseStanding | 'lesson' | 'maker', true>,
  // With an AI connected. The first time, and the parts of Create, are below.
  create: {
    connecting: true,
    'connected-empty': true,
    'connected-quiet': true,
    offline: true,
    disconnected: true,
    'two-ais': true,
    'many-courses': true,
    idle: true,
    courses: true,
    course: true,
    'course-no-answer': true,
    missing: true,
  } satisfies Record<Exclude<ReturnType<typeof parseCreateLocation>['kind'], 'home' | 'ai' | 'connect'> | Exclude<DevCreatePreset, 'none'> | 'course-no-answer', true>,
  'create-part': Object.fromEntries(CREATE_PARTS.map(state => [state, true])) as Record<CreatePart, true>,
  'whats-new': { window: true, maker: true },
  problems: { offline: true, 'page-missing': true, 'course-missing': true },
}

const attr = async (id: string, name: string, value: string) => {
  await findId(id)
  // A screen that lists courses says so once they are read.
  await waitFor(() => expect(screen.getByTestId(id).getAttribute(name)).toBe(value), { timeout: 10_000 })
}
const REACHED: Record<string, () => Promise<unknown>> = {
  'sign-in:sign-in': () => findId('welcome-dev'),
  'sign-in:sign-up': () => findId('welcome-dev'),
  'home:empty': () => attr('home-first', 'data-status', 'empty'),
  'home:ready': () => attr('home-first', 'data-status', 'ready'),
  'home:finished': () => attr('home-first', 'data-status', 'finished'),
  'library:empty': () => findId('library-group-offered'),
  'library:one': () => findId('library-first'),
  'library:few': async () => expect((await screen.findAllByTestId('library-course-row', {}, { timeout: 10_000 }))[0]!.textContent).toContain('Recently Added'),
  'library:stages': async () => expect((await screen.findAllByTestId(/^library-group-/)).map(group => group.dataset.testid!.slice(14))).toEqual(['recent', 'older', 'finished']),
  // One more is the large one, and the rest are shut.
  'library:twelve': async () => expect((await screen.findAllByTestId('library-course-row', {}, { timeout: 10_000 })).length).toBe(5),
  'library:sixty': async () => expect((await screen.findByTestId('library-fold-older', {}, { timeout: 10_000 })).textContent).toMatch(/Older[2-9]\d/),
  'library:two-hundred': async () => expect((await screen.findByTestId('library-fold-older', {}, { timeout: 10_000 })).textContent).toMatch(/Older1\d\d/),
  'library:full': async () => expect((await screen.findAllByTestId('library-course-row', {}, { timeout: 10_000 })).length).toBeGreaterThan(2),
  'library:long': async () => expect((await screen.findByTestId('library-fold-older', {}, { timeout: 10_000 })).textContent).toMatch(/Older1\d/),
  'course:not-added': () => attr('open-course', 'data-standing', 'not-added'),
  'course:not-started': () => attr('open-course', 'data-standing', 'not-started'),
  'course:part-way': () => attr('open-course', 'data-standing', 'part-way'),
  'course:finished': () => attr('open-course', 'data-standing', 'finished'),
  'course:turned-off': () => attr('open-course', 'data-standing', 'turned-off'),
  'course:no-lessons': () => attr('open-course', 'data-standing', 'no-lessons'),
  'course:lesson': () => findId('page-lesson-remake'),
  'lessons:type': () => findId('lesson-page'),
  'create:connecting': () => attr('create-space-body', 'data-state', 'connecting'),
  'create:connected-empty': () => attr('create-space-body', 'data-state', 'connected-empty'),
  'create:connected-quiet': () => attr('create-space-body', 'data-state', 'connected-quiet'),
  'create:offline': () => attr('create-space-body', 'data-state', 'offline'),
  'create:disconnected': () => attr('create-space-body', 'data-state', 'disconnected'),
  'create:two-ais': () => attr('create-space-body', 'data-state', 'connected-quiet'),
  'create:idle': () => attr('create-space-body', 'data-state', 'connected-quiet'),
  'create:many-courses': () => findId('space-course-search'),
  'create:courses': () => attr('create-app', 'data-screen', 'courses'),
  'create:course': async () => {
    await attr('create-app', 'data-screen', 'course')
    expect(screen.queryByText('Nothing in This Draft')).toBeNull()
  },
  'create:course-no-answer': () => screen.findByText('Nothing in This Draft', {}, { timeout: 10_000 }),
  'create:missing': () => screen.findByText('Course Not Here', {}, { timeout: 10_000 }),
  ...partReached(),
  'course:maker': async () => { await runDevPresses(); await findId('maker-profile') },
  'whats-new:window': () => findId('whats-new'),
  'whats-new:maker': async () => { await runDevPresses(); await findId('maker-profile') },
  'problems:offline': () => findId('offline-strip'),
  'problems:page-missing': () => findId('page-not-here'),
  'problems:course-missing': () => findId('page-not-here'),
}

/** A state of a part presses through to it as the page would, then shows what it names. */
function partReached(): Record<`create-part:${CreatePart}`, () => Promise<unknown>> {
  const shows: Record<CreatePart, string> = {
    make: 'create-first-time',
    'choose-ai': 'create-ai-claude',
    claude: 'create-route-claude',
    'claude-code': 'create-route-claude-code',
    chatgpt: 'create-route-chatgpt',
    gemini: 'create-route-gemini',
    course: 'space-course-detail',
    'course-menu': 'space-course-rename',
    publish: 'space-publish-confirm',
    published: 'space-publish-view-profile',
    unpublish: 'space-unpublish-dialog-confirm',
    rename: 'space-rename-input',
    remove: 'space-remove-dialog-confirm',
    removed: 'site-notice',
    'edit-words': 'create-workspace',
    'your-ai': 'space-your-ai',
    disconnect: 'space-disconnect-confirm-confirm',
    address: 'space-address-revealed',
    'connect-tab': 'create-route-claude',
  }
  return Object.fromEntries(
    CREATE_PARTS.map(state => [
      `create-part:${state}`,
      async () => {
        // Not inside act: act holds every render back until it ends, and each press needs the screen the last one drew.
        expect(await runDevPresses()).toBe(true)
        return findId(shows[state])
      },
    ]),
  ) as Record<`create-part:${CreatePart}`, () => Promise<unknown>>
}
