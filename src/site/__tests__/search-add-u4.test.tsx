import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { resetSiteExtensionsForTest } from '../courses'
import { SiteApp } from './site-app-warm'
import { clearRecentSearches, recordRecentSearch } from '../search/searchData'
import {
  extractCourseIdFromPath,
  filterRecentForRoute,
  getCourseLessonsForEmptyPanel,
  suggestCourses,
  type SearchLessonItem,
  type SearchRecentEntry,
} from '../search/searchModel'
import { resetPartsRegistry } from '../slots/registry'
import { TARGETS } from '../slots/targets'
import { resetHasEverHadCourseForTest } from '../welcome/welcomeRule'
import type { LibraryCourse } from '../library/libraryModel'

function mockMatchMedia(overrides?: { dark?: boolean; phone?: boolean; reducedMotion?: boolean }) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-color-scheme: dark')
        ? Boolean(overrides?.dark)
        : query.includes('max-width: 639px')
          ? Boolean(overrides?.phone)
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

function makeCourse(id: string, name: string): LibraryCourse {
  return {
    id,
    name,
    subject: 'Math',
    author: 'Syntax',
    completedLessons: 1,
    totalLessons: 4,
    hasOpenedLesson: true,
    lastOpenedAt: 1_765_000_000_000,
    addedAt: 1_765_000_000_000,
    finishedAt: null,
    hue: 'blue',
    art: 'arc',
  }
}

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  sessionStorage.clear()
  clearRecentSearches()
  resetHasEverHadCourseForTest()
  resetSiteExtensionsForTest()
  window.scrollTo = vi.fn()
  resetPartsRegistry()
})

afterEach(() => {
  cleanup()
  resetPartsRegistry()
  vi.restoreAllMocks()
})

describe('U4 search model: current course exclusion and lesson ordering', () => {
  it('extracts course IDs from course and lesson routes', () => {
    expect(extractCourseIdFromPath('/course/sample-boolean-circuits')).toBe('sample-boolean-circuits')
    expect(extractCourseIdFromPath('/course/sample-boolean-circuits/lesson/is-one-enough')).toBe(
      'sample-boolean-circuits',
    )
    expect(extractCourseIdFromPath('/library')).toBeNull()
    expect(extractCourseIdFromPath('/')).toBeNull()
  })

  it('orders current course lessons with next/in-progress first, then not-started, then finished', () => {
    const lessons: SearchLessonItem[] = [
      {
        id: 'l-1',
        courseId: 'c1',
        courseName: 'Circuits That Decide',
        lessonNumber: 1,
        title: 'Lesson 1',
        status: 'finished',
        path: '/course/c1/lesson/l-1',
      },
      {
        id: 'l-2',
        courseId: 'c1',
        courseName: 'Circuits That Decide',
        lessonNumber: 2,
        title: 'Lesson 2',
        status: 'finished',
        path: '/course/c1/lesson/l-2',
      },
      {
        id: 'l-3',
        courseId: 'c1',
        courseName: 'Circuits That Decide',
        lessonNumber: 3,
        title: 'Lesson 3',
        status: 'next',
        path: '/course/c1/lesson/l-3',
      },
      {
        id: 'l-4',
        courseId: 'c1',
        courseName: 'Circuits That Decide',
        lessonNumber: 4,
        title: 'Lesson 4',
        status: 'not-started',
        path: '/course/c1/lesson/l-4',
      },
      {
        id: 'other-1',
        courseId: 'c2',
        courseName: 'Other Course',
        lessonNumber: 1,
        title: 'Other 1',
        status: 'next',
        path: '/course/c2/lesson/other-1',
      },
    ]

    const ordered = getCourseLessonsForEmptyPanel(lessons, 'c1', 4)
    expect(ordered.map(l => l.id)).toEqual(['l-3', 'l-4', 'l-1', 'l-2'])
  })

  it('excludes the current course from Recent and from fallback course suggestions', () => {
    const recent: SearchRecentEntry[] = [
      {
        id: 'c1',
        kind: 'course',
        title: 'Circuits That Decide',
        meta: 'Course',
        path: '/course/c1',
        hue: 'blue',
        art: 'arc',
        openedAt: 200,
      },
      {
        id: 'c2',
        kind: 'course',
        title: 'Patterns in Sound',
        meta: 'Course',
        path: '/course/c2',
        hue: 'teal',
        art: 'wave',
        openedAt: 100,
      },
    ]

    expect(filterRecentForRoute(recent, 'c1').map(r => r.id)).toEqual(['c2'])
    expect(filterRecentForRoute(recent, null).map(r => r.id)).toEqual(['c1', 'c2'])

    const suggested = suggestCourses([makeCourse('c1', 'Curves'), makeCourse('c2', 'Patterns')], 4, 'c1')
    expect(suggested.map(s => s.id)).toEqual(['c2'])
  })
})

describe('U4 phone search icon expansion and Add page search', () => {
  it('renders a 44px icon trigger in the phone Top bar, expands on tap, and collapses on Cancel', () => {
    mockMatchMedia({ phone: true })
    const { hook } = memoryLocation({ path: '/' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

    const phoneBar = screen.getByTestId('phone-top-bar')
    const trigger = within(phoneBar).getByTestId('phone-search-trigger')
    expect(trigger.getAttribute('aria-label')).toBe('Search')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(phoneBar.querySelector('input[type="search"]')).toBeNull()

    fireEvent.click(trigger)

    const input = phoneBar.querySelector('input[type="search"]') as HTMLInputElement
    expect(input).toBeTruthy()
    expect(document.activeElement).toBe(input)
    expect(within(phoneBar).getByTestId('search-results-panel')).toBeTruthy()

    const cancel = within(phoneBar).getByTestId('search-phone-cancel')
    fireEvent.click(cancel)

    expect(phoneBar.querySelector('input[type="search"]')).toBeNull()
    const triggerAfter = within(phoneBar).getByTestId('phone-search-trigger')
    expect(document.activeElement).toBe(triggerAfter)
  })

  it('filters Add from the phone top bar, where the search takes the place of the name', () => {
    mockMatchMedia({ phone: true })
    const { hook } = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

    const phoneBar = screen.getByTestId('phone-top-bar')
    expect(within(phoneBar).queryByTestId('phone-search-trigger')).toBeNull()
    expect(phoneBar.querySelector('.sx-phone-top-title')).toBeNull()
    expect(screen.queryByTestId('add-search-row')).toBeNull()

    const input = phoneBar.querySelector('input[type="search"]') as HTMLInputElement
    expect(input).toBeTruthy()

    fireEvent.change(input, { target: { value: 'charts' } })
    expect(within(screen.getByTestId('add-catalog-list')).getAllByRole('listitem')).toHaveLength(1)

    fireEvent.change(input, { target: { value: '' } })
    expect(within(screen.getByTestId('add-catalog-list')).getAllByRole('listitem')).toHaveLength(3)
  })
})

describe('U4 inside-course empty search panel', () => {
  it('shows current course lessons first (next lesson first) and omits current course from Recent', () => {
    recordRecentSearch({
      id: 'sample-patterns-in-sound',
      kind: 'course',
      title: 'Patterns in Sound',
      meta: 'Course',
      path: '/course/sample-patterns-in-sound',
      hue: 'teal',
      art: 'wave',
    })
    recordRecentSearch({
      id: 'sample-boolean-circuits',
      kind: 'course',
      title: 'Circuits That Decide',
      meta: 'Course',
      path: '/course/sample-boolean-circuits',
      hue: 'blue',
      art: 'arc',
    })

    const { hook } = memoryLocation({ path: '/course/sample-boolean-circuits' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(searchInput)

    const panel = within(deskBar).getByTestId('search-results-panel')
    const courseLessonsGroup = within(panel).getByTestId('search-group-course-lessons')
    const recentGroup = within(panel).getByTestId('search-group-recent')

    // Course lessons appear before Recent in DOM order
    expect(
      courseLessonsGroup.compareDocumentPosition(recentGroup) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()

    // First lesson row is the next / in-progress lesson
    const lessonRows = within(courseLessonsGroup).getAllByTestId('search-course-lesson-row')
    expect(lessonRows.length).toBeGreaterThan(0)
    const firstStatus = lessonRows[0]?.getAttribute('data-lesson-status')
    expect(firstStatus === 'next' || firstStatus === 'in-progress').toBe(true)
    expect(lessonRows[0]?.textContent).not.toContain('Next up')
    if (firstStatus === 'in-progress') {
      expect(lessonRows[0]?.textContent).toContain('In progress, Page 1 of 1')
    } else {
      expect(lessonRows[0]?.textContent).toContain('Next')
    }

    // Recent never lists Circuits That Decide while inside it, but still lists Patterns in Sound
    expect(within(recentGroup).queryByText('Circuits That Decide')).toBeNull()
    expect(within(recentGroup).getByText('Patterns in Sound')).toBeTruthy()
  })
})

describe('U4 shared Sheet for From a file / From a link', () => {
  it('registers ui.sheet@1 in TARGETS', () => {
    expect(TARGETS['ui.sheet@1']).toBeTruthy()
    expect(TARGETS['ui.sheet@1'].kind).toBe('part')
  })

  it('opens a phone bottom Sheet with grabber handle under 640px and a desk dialog at >= 640px', () => {
    mockMatchMedia({ phone: true })
    const phoneLoc = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={phoneLoc.hook} samplesOverride={true} />)

    fireEvent.click(screen.getByTestId('add-from-file-trigger'))
    const phoneSheet = screen.getByTestId('add-panel-file')
    expect(phoneSheet.getAttribute('data-sheet-mode')).toBe('phone')
    expect(within(phoneSheet).getByTestId('sheet-handle')).toBeTruthy()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByTestId('add-panel-file')).toBeNull()

    cleanup()

    mockMatchMedia({ phone: false })
    const deskLoc = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={deskLoc.hook} samplesOverride={true} />)

    fireEvent.click(screen.getByTestId('add-from-link-trigger'))
    const deskDialog = screen.getByTestId('add-panel-link')
    expect(deskDialog.getAttribute('data-sheet-mode')).toBe('desk')
    expect(within(deskDialog).queryByTestId('sheet-handle')).toBeNull()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByTestId('add-panel-link')).toBeNull()
  })
})
