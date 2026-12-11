import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import {
  installSiteExtension,
  markCourseLessonFinished,
  setSiteExtensionEnabled,
} from '../courses'
import { SiteApp } from '../SiteApp'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import { registerCategory, resetModCategories } from '../ui/planet'
import { getActivePlanetClockCount } from '../ui/planet/scheduler'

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
  // The full Profile is the signed-in (and demo) Profile; signed out has its
  // own page (account-states.test.tsx).
  syncClerkUser({ uid: 'u-profile', displayName: 'Ada Lovelace', firstName: 'Ada', provider: 'clerk' })
})

afterEach(() => {
  cleanup()
  resetAccountStoreForTest()
  resetModCategories()
  vi.restoreAllMocks()
})

describe('Profile: open hero, right-hand data column, 3D planets and tilted rings', () => {
  it('on a wide desk: one open hero with the orbit, the data in a right-hand column, the activity on the left', () => {
    const loc = memoryLocation({ path: '/profile', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)

    const page = screen.getByTestId('page-profile')
    expect(page.getAttribute('data-layout')).toBe('columns')

    // The hero has no cutouts (owner, 2026-12-09): a plain header holding the
    // orbit, then the name and the account's own actions.
    const hero = screen.getByTestId('profile-hero')
    expect(hero.classList.contains('sx-notched-island')).toBe(false)
    expect(page.querySelector('.sx-notched-island')).toBeNull()
    expect(hero.textContent).toContain('Sign Out')
    expect(hero.contains(screen.getByTestId('profile-orbit-stage'))).toBe(true)
    // jsdom has no layout width; its 768px window height sets the ring
    // (a short window gets a smaller ring, 360 to 660px).
    const rings = Number(screen.getByTestId('profile-orbit-seam').getAttribute('data-rings'))
    expect(rings).toBeGreaterThanOrEqual(360)
    expect(rings).toBeLessThanOrEqual(660)
    expect(screen.getByTestId('profile-sema-avatar')).toBeTruthy()
    expect(screen.getByTestId('profile-orbit-rings')).toBeTruthy()
    expect(screen.getByTestId('profile-orbit')).toBeTruthy()

    // The right-hand column, secondary: Your Progress, Study Rhythm,
    // Finishes by Course, then the account's housekeeping (as #132).
    const side = screen.getByTestId('profile-side-col')
    const sideCards = Array.from(side.children).map(el => el.getAttribute('data-testid'))
    expect(sideCards).toEqual([
      'profile-stats-island',
      'profile-rhythm-island',
      'profile-summary-island',
      'profile-storage-section',
    ])

    // The main column, in the original's order: the person, their courses,
    // then their activity and the two charts (owner, 2026-12-09 19:30).
    const main = page.querySelector('.sx-profile-main-col')!
    expect(main.contains(hero)).toBe(true)
    const mainCards = Array.from(main.querySelectorAll('[data-testid]'))
      .map(el => el.getAttribute('data-testid'))
      .filter(id =>
        [
          'profile-hero',
          'profile-installed-section',
          'profile-activity-island',
          'profile-lessons-over-time-island',
          'profile-sessions-island',
        ].includes(id ?? ''),
      )
    expect(mainCards).toEqual([
      'profile-hero',
      'profile-installed-section',
      'profile-activity-island',
      'profile-lessons-over-time-island',
      'profile-sessions-island',
    ])
    expect(screen.getByTestId('profile-danger-zone')).toBeTruthy()
    expect(screen.getByTestId('profile-open-extensions')).toBeTruthy()
    expect(screen.getByTestId('profile-delete-account-data')).toBeTruthy()
  }, 15000)

  it('below 1120px it is one normal column: the hero, the numbers, the courses, then the activity', () => {
    mockMatchMedia({ phone: true })
    const loc = memoryLocation({ path: '/profile', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)

    const page = screen.getByTestId('page-profile')
    expect(page.getAttribute('data-layout')).toBe('stack')
    expect(screen.queryByTestId('profile-side-col')).toBeNull()
    // jsdom has no layout width, so the phone ring takes its 360px cap.
    expect(screen.getByTestId('profile-orbit-seam').getAttribute('data-rings')).toBe('360')
    const order = Array.from(page.querySelectorAll(':scope > [data-testid]'))
      .map(el => el.getAttribute('data-testid'))
      .filter(id => id !== 'delete-account-data-dialog')
    expect(order.slice(0, 5)).toEqual([
      'profile-hero',
      'profile-stats-island',
      'profile-rhythm-island',
      'profile-installed-section',
      'profile-activity-island',
    ])
    expect(order[order.length - 1]).toBe('profile-storage-section')
    expect(page.querySelector('.sx-notched-island')).toBeNull()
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
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} samplesOverride={false} />)

    const mathPlanet = screen.getByTestId('profile-planet-math')
    const physicsPlanet = screen.getByTestId('profile-planet-physics')
    const donut = screen.getByTestId('progress-donut')

    // 1. Hovering Math planet highlights Math slice in donut and shows tooltip
    fireEvent.pointerEnter(mathPlanet, { pointerType: 'mouse' })
    expect(mathPlanet.getAttribute('data-highlighted')).toBe('true')
    expect(physicsPlanet.classList.contains('is-dimmed')).toBe(true)
    // The planet's card opens: the subject, its lessons, the course to carry on with, one action.
    const card = screen.getByTestId('profile-planet-card')
    expect(card.getAttribute('data-open')).toBe('true')
    expect(card.getAttribute('data-category-id')).toBe('math')
    expect(screen.getByTestId('profile-planet-card-title').textContent).toBe('Math')
    expect(card.textContent).toContain('2 lessons')
    expect(card.textContent).toContain('Linear Algebra')
    expect(card.textContent).toContain('2 of 2 lessons')
    expect(screen.getByTestId('profile-planet-card-action').textContent).toBe('Review Course')
    expect(donut.getAttribute('data-active-slice')).toBe('bio-math')

    fireEvent.pointerLeave(mathPlanet, { pointerType: 'mouse' })
    expect(donut.getAttribute('data-active-slice')).toBe('')

    // 2. Hovering Physics donut legend row highlights Physics planet
    const physicsLegendRow = screen.getByTestId('donut-legend-row-bio-physics')
    fireEvent.pointerEnter(physicsLegendRow, { pointerType: 'mouse' })
    expect(physicsPlanet.getAttribute('data-highlighted')).toBe('true')
    expect(mathPlanet.classList.contains('is-dimmed')).toBe(true)

    fireEvent.pointerLeave(physicsLegendRow, { pointerType: 'mouse' })
    fireEvent.focus(mathPlanet)
    expect(donut.getAttribute('data-active-slice')).toBe('bio-math')
    expect(mathPlanet.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(mathPlanet)
    const cardAction = screen.getByTestId('profile-planet-card-action')
    expect(document.activeElement).toBe(cardAction)
    expect(mathPlanet.getAttribute('aria-pressed')).toBe('true')
    expect(donut.getAttribute('data-active-slice')).toBe('bio-math')
    fireEvent.keyDown(cardAction, { key: 'Escape' })
    expect(mathPlanet.getAttribute('aria-pressed')).toBe('false')
    expect(card.getAttribute('data-open')).toBe('false')
    expect(document.activeElement).toBe(mathPlanet)
    fireEvent.blur(mathPlanet)
    expect(donut.getAttribute('data-active-slice')).toBe('')

    fireEvent.pointerEnter(physicsPlanet, { pointerType: 'touch' })
    expect(physicsPlanet.getAttribute('data-highlighted')).toBe('false')
    fireEvent.click(physicsPlanet)
    expect(physicsPlanet.getAttribute('aria-pressed')).toBe('true')
    expect(donut.getAttribute('data-active-slice')).toBe('bio-physics')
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
    expect(donut.getAttribute('data-active-slice')).toBe('')

    // A mouse click neither pins nor leaves a focus highlight: leaving clears it.
    fireEvent.pointerEnter(mathPlanet, { pointerType: 'mouse' })
    fireEvent.pointerDown(mathPlanet, { pointerType: 'mouse' })
    fireEvent.focus(mathPlanet)
    fireEvent.click(mathPlanet, { detail: 1 })
    expect(mathPlanet.getAttribute('aria-pressed')).toBe('false')
    fireEvent.pointerLeave(mathPlanet, { pointerType: 'mouse' })
    expect(mathPlanet.getAttribute('data-highlighted')).toBe('false')
    expect(donut.getAttribute('data-active-slice')).toBe('')

    // Touch browsers may omit the click after a drag. The next tap must still open the card.
    vi.spyOn(stage, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 600, 400))
    const touch = { pointerType: 'touch', pointerId: 1, clientX: 260, clientY: 140 }
    fireEvent.pointerDown(mathPlanet, touch)
    fireEvent.pointerMove(mathPlanet, { ...touch, clientX: 320, clientY: 210 })
    expect(stage.getAttribute('data-ring-drag')).toBe('true')
    fireEvent.pointerUp(mathPlanet, { ...touch, clientX: 320, clientY: 210 })
    expect(mathPlanet.getAttribute('aria-pressed')).toBe('false')

    fireEvent.pointerDown(mathPlanet, touch)
    fireEvent.pointerUp(mathPlanet, touch)
    fireEvent.click(mathPlanet, { detail: 1 })
    expect(mathPlanet.getAttribute('aria-pressed')).toBe('true')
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
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} samplesOverride={false} />)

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
    expect(screen.getByTestId('progress-donut').getAttribute('data-active-slice')).toBe('subject:other')
    fireEvent.blur(geology)
    fireEvent.focus(screen.getByTestId('donut-legend-row-subject:other'))
    expect(geology.getAttribute('data-highlighted')).toBe('true')
    expect(screen.getByTestId('profile-planet-systems').getAttribute('data-highlighted')).toBe('true')
    expect(screen.getByTestId('profile-planet-astronomy').getAttribute('data-highlighted')).toBe('false')
  }, 15000)

  it('keeps the destructive confirmation inside the account flow and supports cancelling', () => {
    const loc = memoryLocation({ path: '/profile', record: true })
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} samplesOverride={false} />)

    const account = screen.getByTestId('profile-storage-section')
    const danger = within(account).getByTestId('profile-danger-zone')
    expect(within(danger).queryByTestId('profile-open-extensions')).toBeNull()
    const remove = within(danger).getByRole('button', { name: 'Delete Account Data' })
    remove.focus()
    fireEvent.click(remove)
    const confirmation = screen.getByRole('dialog', { name: 'Delete account data?' })
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(remove)
  })

  it('renders turned-off courses/tools greyed with Off label and empty state when no courses installed', () => {
    const locEmpty = memoryLocation({ path: '/profile', record: true })
    const { unmount } = render(
      <SiteApp channelOverride="stable" routerHook={locEmpty.hook} samplesOverride={false} />,
    )
    expect(screen.getByTestId('profile-installed-empty').textContent).toContain(
      'No courses or tools added yet.',
    )
    unmount()

    installSiteExtension({
      id: 'off-course',
      kind: 'course',
      name: 'Paused Geometry',
      subject: 'Math',
      author: 'Syntax',
      quietLine: 'Paused course.',
      cover: { hue: 'violet', art: 'slope', description: 'Violet grid' },
      lessons: [{ id: 'og-1', name: 'Intro' }],
      source: 'device',
      isSample: false,
    })
    setSiteExtensionEnabled('off-course', false)

    const loc = memoryLocation({ path: '/profile', record: true })
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} samplesOverride={false} />)

    const installedSection = screen.getByTestId('profile-installed-section')
    const offCard = installedSection.querySelector<HTMLElement>('[data-enabled="false"]')
    expect(offCard).toBeTruthy()
    expect(offCard?.classList.contains('is-off')).toBe(true)
    expect(offCard?.textContent).toContain('Paused Geometry')
    expect(offCard?.textContent).toContain('Off')
  })
})
