import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { installSiteExtension, markCourseLessonFinished } from '../courses'
import { SiteApp } from './site-app-warm'
import { saveCourses, SiteWithCourses } from './testCourses'
import { PROFILE_TABS, parseSiteRoute, profilePath, profileTabOf } from '../frame/routeState'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import { registerCategory, resetModCategories } from '../ui/planet'
import { getActivePlanetClockCount } from '../ui/planet/scheduler'
import { turnSchoolOn } from './schoolOn'

function mockMatchMedia(overrides?: { phone?: boolean; desktop?: boolean; reducedMotion?: boolean }) {
  const isPhone = Boolean(overrides?.phone)
  const isDesktop = overrides?.desktop ?? !isPhone
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('max-width: 767px') || query.includes('max-width: 639px')
        ? isPhone
        : query.includes('min-width: 1024px') || query.includes('min-width: 1120px')
          ? isDesktop
          : query.includes('prefers-reduced-motion: reduce')
            ? Boolean(overrides?.reducedMotion)
            : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  sessionStorage.clear()
  window.scrollTo = vi.fn()
  // The full Profile is the signed-in Profile; signed out has its
  // own page (account-states.test.tsx).
  syncClerkUser({ uid: 'u-profile', displayName: 'Ada Lovelace', firstName: 'Ada', provider: 'clerk' })
})

afterEach(() => {
  cleanup()
  resetAccountStoreForTest()
  resetModCategories()
  vi.restoreAllMocks()
})

describe('Profile: the head with its banner, the figures, 3D planets and tilted rings', () => {
  it('Overview: the head with the orbit, the figures, Your Progress and This Week, then the courses finished', () => {
    // Two courses finished, and a quiet week: most days of it have no lessons.
    saveCourses({ 'sample-counting-arrangements': { finished: 'all', openedHoursAgo: 3 }, 'sample-modular-clocks': { finished: 'all', openedHoursAgo: 5 } })
    const loc = memoryLocation({ path: '/profile', record: true })
    render(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} />)

    const page = screen.getByTestId('page-profile')
    const panel = screen.getByTestId('profile-tab-overview')
    const tabs = within(screen.getByTestId('profile-tabs'))
    expect(tabs.getByRole('button', { name: 'Overview' }).getAttribute('aria-pressed')).toBe('true')

    // The head: a banner with the orbit in it, the picture over its edge, then the name and the two keys.
    const head = screen.getByTestId('profile-head')
    const banner = screen.getByTestId('profile-banner')
    expect(head.contains(banner)).toBe(true)
    expect(banner.contains(screen.getByTestId('profile-orbit-stage'))).toBe(true)
    expect(banner.getAttribute('data-banner')).toBe('blue')
    expect(page.querySelector('.sx-notched-island')).toBeNull()
    expect(head.textContent).not.toContain('Sign Out')
    // Edit Profile and Account share one row with the tabs, under the head (N102).
    const bar = screen.getByTestId('profile-tabs').closest('.sx-pt-bar')!
    expect(bar.contains(screen.getByTestId('profile-edit'))).toBe(true)
    expect(bar.contains(screen.getByTestId('profile-open-account'))).toBe(true)
    expect(screen.getByTestId('profile-orbit-seam').getAttribute('data-rings')).toBe('420')
    expect(screen.getByTestId('profile-sema-avatar')).toBeTruthy()
    expect(screen.getByTestId('profile-orbit-rings')).toBeTruthy()
    expect(screen.getByTestId('profile-orbit')).toBeTruthy()

    // Under the tabs: the six figures, then Your Progress and This Week, then the courses finished.
    expect(panel.querySelectorAll('[data-testid^="stat-value-"]')).toHaveLength(6)
    expect(panel.contains(screen.getByTestId('profile-stats-island'))).toBe(true)
    const days = Array.from(screen.getByTestId('profile-week').querySelectorAll('.sx-pt-day b')).map(el => el.textContent)
    expect(days).toHaveLength(7)
    // Every day says what it added, and a day with no lessons says 0 (owner, 2026-12-13).
    expect(days.every(text => /^(\+\d+|0)$/.test(text ?? ''))).toBe(true)
    expect(days).toContain('0')
    expect(screen.getByTestId('profile-finished')).toBeTruthy()

    // Nothing from the other tabs, and no number said twice.
    for (const id of ['profile-activity-island', 'profile-storage-section']) {
      expect(screen.queryByTestId(id)).toBeNull()
    }
  }, 15000)

  it('Statistics and Account have their own addresses, and the tab follows the address', () => {
    const loc = memoryLocation({ path: '/profile/statistics', record: true })
    render(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} />)

    // Opening the address opens the tab: the activity, its charts, each course.
    const stats = screen.getByTestId('profile-tab-statistics')
    expect(Array.from(stats.firstElementChild!.children).map(el => el.getAttribute('data-testid'))).toEqual([
      'profile-activity-island',
      'profile-chart-pair',
      'profile-by-course',
      'profile-saved',
    ])
    // Each course says how far into it you are, furthest first.
    const shares = Array.from(screen.getByTestId('profile-by-course').querySelectorAll('.sx-pt-course-count')).map(el => {
      const [done, , all] = (el.textContent ?? '').split(' ')
      return Number(done) / Number(all)
    })
    expect(shares.length).toBeGreaterThan(1)
    expect(shares).toEqual([...shares].sort((a, b) => b - a))
    // The person stays at the top on every tab.
    expect(screen.getByTestId('profile-head')).toBeTruthy()

    // Pressing a tab changes the address.
    const tabs = within(screen.getByTestId('profile-tabs'))
    fireEvent.click(screen.getByTestId('profile-open-account'))
    expect(loc.history?.at(-1)).toBe('/profile/account')
    // Account is a window over Overview (EXPERIENCE.md 7b): name, picture, sign-in details, Sign Out,
    // then This Device and Delete Everything.
    const account = screen.getByTestId('account-window')
    expect(screen.getByTestId('profile-tab-overview')).toBeTruthy()
    for (const id of ['account-window-name', 'account-window-picture', 'profile-sync-line', 'profile-account-actions', 'profile-storage-section', 'profile-danger-zone']) {
      expect(account.contains(screen.getByTestId(id))).toBe(true)
    }
    // Every button in the window is a raised key.
    const buttons = Array.from(account.querySelectorAll('.sx-aw button'))
    expect(buttons.length).toBeGreaterThan(2)
    expect(buttons.every(el => el.classList.contains('sx-key'))).toBe(true)
    // Saved Progress lives with the numbers, in Statistics.
    act(() => loc.navigate('/profile/statistics'))
    expect(screen.getByTestId('profile-saved').contains(screen.getByTestId('profile-open-extensions'))).toBe(true)

    // A new address (the browser's Back, a link) moves the tab with it.
    act(() => loc.navigate('/profile/statistics'))
    expect(screen.getByTestId('profile-tab-statistics')).toBeTruthy()
    fireEvent.click(tabs.getByRole('button', { name: 'Overview' }))
    expect(loc.history?.at(-1)).toBe('/profile')
  }, 15000)

  it('Edit Profile keeps a line about you and a banner colour on this device, and shows them', async () => {
    const loc = memoryLocation({ path: '/profile', record: true })
    render(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} />)
    fireEvent.click(screen.getByTestId('profile-edit'))
    const sheet = await screen.findByTestId('edit-profile')
    fireEvent.change(within(sheet).getByTestId('edit-profile-bio'), { target: { value: 'Learning how circuits think.' } })
    fireEvent.click(within(sheet).getByRole('radio', { name: 'Teal' }))
    fireEvent.click(screen.getByTestId('edit-profile-save'))
    expect(JSON.parse(localStorage.getItem('syntax.profile.v1')!)).toEqual({ bio: 'Learning how circuits think.', banner: 'teal', picture: 'sema' })
    expect(screen.getByTestId('profile-banner').getAttribute('data-banner')).toBe('teal')
    expect(screen.getByTestId('profile-head').textContent).toContain('Learning how circuits think.')
  }, 15000)

  it('each tab has one address, and only those addresses are Profile', () => {
    expect(PROFILE_TABS.map(profilePath)).toEqual(['/profile', '/profile/classes', '/profile/statistics', '/profile/account'])
    expect(profileTabOf('/profile')).toBe('overview')
    expect(profileTabOf('/profile/')).toBe('overview')
    expect(profileTabOf('/profile/account?x=1')).toBe('account')
    expect(profileTabOf('/profile/overview')).toBeNull()
    // School is put away (DECISIONS N87): its address opens Overview until School is back.
    expect(profileTabOf('/profile/classes')).toBe('overview')
    turnSchoolOn()
    expect(profileTabOf('/profile/classes')).toBe('classes')
    expect(profileTabOf('/profile/settings')).toBeNull()
    expect(profileTabOf('/profiles')).toBeNull()
    expect(parseSiteRoute('/profile/statistics').pageKey).toBe('profile')
  })

  it('on a phone the orbit keeps the phone size, and the tabs are the same', () => {
    mockMatchMedia({ phone: true })
    const loc = memoryLocation({ path: '/profile', record: true })
    render(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} />)

    expect(screen.getByTestId('profile-orbit-seam').getAttribute('data-rings')).toBe('240')
    expect(within(screen.getByTestId('profile-tabs')).getAllByRole('button').map(el => el.textContent)).toEqual([
      'Overview',
      'Statistics',
    ])
  }, 15000)

  // A long walk through hover, focus, pin and clear: under a full parallel run
  // it takes 6 to 8 s, past the 5 s default.
  it('supports bidirectional highlight between Orbit Planets and ProgressDonut slices', () => {
    installSiteExtension({
      id: 'bio-math',
      kind: 'course',
      name: 'Linear Algebra',
      subject: 'Math',
      author: 'Syntax',
      quietLine: 'Vectors and matrices.',
      cover: { hue: 'blue', art: 'slope', description: 'Blue grid' },
      lessons: [
        { id: 'm-1', name: 'Vectors' },
        { id: 'm-2', name: 'Matrices' },
      ],
      source: 'device',
      isSample: false,
    })
    installSiteExtension({
      id: 'bio-physics',
      kind: 'course',
      name: 'Wave Motion',
      subject: 'Physics',
      author: 'Syntax',
      quietLine: 'Waves and echoes.',
      cover: { hue: 'sky', art: 'wave', description: 'Sky wave' },
      lessons: [{ id: 'p-1', name: 'Amplitude' }],
      source: 'device',
      isSample: false,
    })
    markCourseLessonFinished('bio-math', 'm-1', 2, '2026-12-06')
    markCourseLessonFinished('bio-math', 'm-2', 2, '2026-12-06')
    markCourseLessonFinished('bio-physics', 'p-1', 1, '2026-12-06')

    const loc = memoryLocation({ path: '/profile', record: true })
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} />)

    const mathPlanet = screen.getByTestId('profile-planet-math')
    const physicsPlanet = screen.getByTestId('profile-planet-physics')
    const donut = screen.getByTestId('progress-donut')
    // A planet only hints at its subject in the ring; a press in the ring selects (owner, 2026-12-13).
    const hinted = () => donut.querySelector<HTMLElement>('.sx-donut-segment.is-hint')?.dataset.sliceId ?? ''

    // 1. Hovering Math planet hints at the Math slice in the ring and shows tooltip
    fireEvent.pointerEnter(mathPlanet, { pointerType: 'mouse' })
    expect(mathPlanet.getAttribute('data-highlighted')).toBe('true')
    expect(physicsPlanet.getAttribute('data-highlighted')).toBe('false')
    // Pointing at one planet never greys out the others, and the planets only turn: nothing to grab
    // and no ring handles (owner, 2026-12-13).
    expect(document.querySelector('.sx-orbit-planet-btn.is-dimmed')).toBeNull()
    expect(screen.queryAllByTestId(/^profile-ring-/)).toHaveLength(0)
    expect(screen.getByTestId('profile-planet-tooltip-math').textContent).toBe('Math: 2 lessons')
    expect(hinted()).toBe('subject:math')

    fireEvent.pointerLeave(mathPlanet, { pointerType: 'mouse' })
    expect(hinted()).toBe('')

    // 2. Hovering Physics donut legend row highlights Physics planet
    const physicsLegendRow = screen.getByTestId('donut-legend-row-subject:physics')
    fireEvent.pointerEnter(physicsLegendRow, { pointerType: 'mouse' })
    expect(physicsPlanet.getAttribute('data-highlighted')).toBe('true')
    expect(mathPlanet.getAttribute('data-highlighted')).toBe('false')

    fireEvent.pointerLeave(physicsLegendRow, { pointerType: 'mouse' })
    fireEvent.focus(mathPlanet)
    expect(hinted()).toBe('subject:math')
    expect(mathPlanet.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(mathPlanet)
    fireEvent.blur(mathPlanet)
    expect(mathPlanet.getAttribute('aria-pressed')).toBe('true')
    expect(hinted()).toBe('subject:math')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(mathPlanet.getAttribute('aria-pressed')).toBe('false')
    expect(hinted()).toBe('')

    fireEvent.pointerEnter(physicsPlanet, { pointerType: 'touch' })
    expect(physicsPlanet.getAttribute('data-highlighted')).toBe('false')
    fireEvent.click(physicsPlanet)
    expect(physicsPlanet.getAttribute('aria-pressed')).toBe('true')
    expect(hinted()).toBe('subject:physics')
    // A pinned planet slows the orbit down; it never stops it (owner,
    // 2026-12-08; DECISIONS N45). The orbit keeps its clock and is marked slowed.
    const stage = screen.getByTestId('profile-orbit-stage')
    expect(stage.getAttribute('data-paused')).toBeNull()
    expect(stage.getAttribute('data-slowed')).toBe('true')
    // One clock drives the whole orbit (rings and planets draw in the same frame).
    expect(getActivePlanetClockCount()).toBeGreaterThanOrEqual(1)

    // A press anywhere else clears a pinned planet.
    fireEvent.pointerDown(document.body)
    expect(physicsPlanet.getAttribute('aria-pressed')).toBe('false')
    expect(hinted()).toBe('')

    // A mouse click pins the planet. Leaving it does not clear the pin.
    fireEvent.pointerEnter(mathPlanet, { pointerType: 'mouse' })
    fireEvent.pointerDown(mathPlanet, { pointerType: 'mouse' })
    fireEvent.focus(mathPlanet)
    fireEvent.click(mathPlanet, { detail: 1 })
    expect(mathPlanet.getAttribute('aria-pressed')).toBe('true')
    fireEvent.pointerLeave(mathPlanet, { pointerType: 'mouse' })
    expect(mathPlanet.getAttribute('data-highlighted')).toBe('true')
    expect(hinted()).toBe('subject:math')
  }, 20000)

  it('renders every studied category and updates Planet labels when a mod registers', () => {
    mockMatchMedia({ phone: true })
    const subjects = [
      'Math', 'Computing', 'Logic', 'Data', 'Physics', 'Science',
      'Design', 'Systems', 'General', 'Astronomy', 'Biology', 'Geology',
    ]
    for (const [index, subject] of subjects.entries()) {
      const id = `course-${index}`
      installSiteExtension({
        id,
        kind: 'course',
        name: `${subject} basics`,
        subject,
        author: 'Syntax',
        quietLine: '',
        cover: { hue: 'blue', art: 'slope', description: 'Blue grid' },
        lessons: [{ id: 'intro', name: 'Intro' }],
        source: 'device',
        isSample: false,
      })
      markCourseLessonFinished(id, 'intro', 1, '2026-12-06')
    }

    const loc = memoryLocation({ path: '/profile', record: true })
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} />)

    const orbit = screen.getByTestId('profile-orbit')
    expect(within(orbit).getAllByRole('button')).toHaveLength(subjects.length)
    const geology = within(orbit).getByRole('button', { name: 'Geology: 1 lesson' })
    expect(within(geology).getByRole('img').getAttribute('aria-label')).toBe('Geology, 1 lesson')

    act(() => {
      registerCategory({ id: 'geology', name: 'Earth science', initials: 'ES', hue: 'teal' })
    })
    expect(within(orbit).getByRole('button', { name: 'Earth science: 1 lesson' })).toBe(geology)
    expect(geology.querySelector('[data-planet-id="geology"]')?.getAttribute('data-planet-hue')).toBe('teal')

    fireEvent.focus(geology)
    expect(screen.getByTestId('donut-segment-subject:other').getAttribute('class')).toContain('is-hint')
    fireEvent.blur(geology)
    fireEvent.click(screen.getByTestId('donut-legend-row-subject:other'))
    expect(geology.getAttribute('data-highlighted')).toBe('true')
    expect(screen.getByTestId('profile-planet-systems').getAttribute('data-highlighted')).toBe('true')
    expect(screen.getByTestId('profile-planet-astronomy').getAttribute('data-highlighted')).toBe('false')
  }, 15000)

  it('keeps the destructive confirmation inside the account flow and supports cancelling', () => {
    const loc = memoryLocation({ path: '/profile/account', record: true })
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} />)

    // Delete Everything is alone: one key, in the danger tone.
    const danger = screen.getByTestId('profile-danger-zone')
    expect(within(danger).getAllByRole('button')).toHaveLength(1)
    const remove = within(danger).getByRole('button', { name: 'Delete Account Data' })
    expect(remove.getAttribute('data-tone')).toBe('danger')
    remove.focus()
    fireEvent.click(remove)
    const confirmation = screen.getByRole('dialog', { name: 'Delete account data?' })
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog', { name: 'Delete account data?' })).toBeNull()
    expect(document.activeElement).toBe(remove)
  })

  it('Saved Progress lists what each course has saved, and leads to Your Courses', () => {
    const locEmpty = memoryLocation({ path: '/profile/statistics', record: true })
    const { unmount } = render(
      <SiteApp channelOverride="stable" routerHook={locEmpty.hook} />,
    )
    expect(screen.getByTestId('profile-saved').textContent).toContain('Nothing saved yet.')
    unmount()

    installSiteExtension({
      id: 'saved-geo',
      kind: 'course',
      name: 'Paused Geometry',
      subject: 'Math',
      author: 'Syntax',
      quietLine: 'Lines and angles.',
      cover: { hue: 'violet', art: 'slope', description: 'Violet grid' },
      lessons: [
        { id: 'sg-1', name: 'Intro' },
        { id: 'sg-2', name: 'Angles' },
      ],
      source: 'device',
      isSample: false,
    })
    markCourseLessonFinished('saved-geo', 'sg-1', 2)

    const loc = memoryLocation({ path: '/profile/statistics', record: true })
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} />)
    const row = screen.getByTestId('profile-saved-course-saved-geo')
    expect(row.textContent).toContain('Paused Geometry1 of 2 lessons finished')
    expect(within(row).getByRole('button', { name: 'Delete saved progress for Paused Geometry' })).toBeTruthy()
    fireEvent.click(screen.getByTestId('profile-open-extensions'))
    expect(loc.history?.at(-1)).toBe('/settings/courses')
  })
})
