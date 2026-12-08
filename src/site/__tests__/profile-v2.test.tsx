import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import {
  installSiteExtension,
  markCourseLessonFinished,
  setSiteExtensionEnabled,
} from '../courses'
import { SiteApp } from '../SiteApp'

function mockMatchMedia(overrides?: { phone?: boolean; desktop?: boolean; reducedMotion?: boolean }) {
  const isPhone = Boolean(overrides?.phone)
  const isDesktop = overrides?.desktop ?? !isPhone
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('max-width: 767px') || query.includes('max-width: 639px')
        ? isPhone
        : query.includes('min-width: 1024px')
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
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('U2 Profile v2 overhaul', () => {
  it('renders 5 Thick tabs in a 2-column desktop layout with NotchedIsland hero and side Progress donut', () => {
    const loc = memoryLocation({ path: '/profile', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)

    const page = screen.getByTestId('page-profile')
    expect(page.getAttribute('data-layout')).toBe('two-col')
    const hero = screen.getByTestId('profile-hero')
    expect(hero.classList.contains('sx-notched-island')).toBe(true)
    expect(hero.getAttribute('data-notch-size')).toBe('144')
    expect(hero.getAttribute('data-notch-align')).toBe('center')
    expect(screen.getByTestId('profile-sema-avatar')).toBeTruthy()
    expect(screen.getByTestId('profile-orbit-rings')).toBeTruthy()
    expect(screen.getByTestId('profile-orbit')).toBeTruthy()

    // 1 NotchedIsland + 4 Thick tabs (Progress, Activity, Courses, Account) = 5 total
    const plainIslands = page.querySelectorAll('.sx-island')
    expect(plainIslands.length).toBe(4)
    expect(screen.getByTestId('profile-stats-island').classList.contains('sx-island')).toBe(true)
    expect(screen.getByTestId('profile-activity-island')).toBeTruthy()
    expect(screen.getByTestId('profile-installed-section')).toBeTruthy()
    expect(screen.getByTestId('profile-storage-section')).toBeTruthy()
    expect(screen.getByTestId('profile-danger-zone')).toBeTruthy()
    expect(screen.getByTestId('profile-open-extensions')).toBeTruthy()
    expect(screen.getByTestId('profile-delete-account-data')).toBeTruthy()
  })

  it('uses 120px centered notch and stacked layout on phone', () => {
    mockMatchMedia({ phone: true })
    const loc = memoryLocation({ path: '/profile', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)

    const page = screen.getByTestId('page-profile')
    expect(page.getAttribute('data-layout')).toBe('stack')
    const hero = screen.getByTestId('profile-hero')
    expect(hero.getAttribute('data-notch-size')).toBe('120')
    expect(hero.getAttribute('data-notch-align')).toBe('center')
  })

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
    expect(screen.getByTestId('profile-planet-tooltip-math').textContent).toBe('Math: 2 lessons')
    expect(donut.getAttribute('data-active-slice')).toBe('bio-math')

    fireEvent.pointerLeave(mathPlanet, { pointerType: 'mouse' })
    expect(donut.getAttribute('data-active-slice')).toBe('')

    // 2. Hovering Physics donut legend row highlights Physics planet
    const physicsLegendRow = screen.getByTestId('donut-legend-row-bio-physics')
    fireEvent.pointerEnter(physicsLegendRow, { pointerType: 'mouse' })
    expect(physicsPlanet.getAttribute('data-highlighted')).toBe('true')
    expect(mathPlanet.classList.contains('is-dimmed')).toBe(true)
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
