import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Router } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import { SiteApp } from './site-app-warm'
import {
  add,
  defineMod,
  getModSystemSnapshot,
  registerMod,
  resetPartsRegistry,
} from '../slots/registry'
import { buildLibraryCoursesFromSamples } from '../library/libraryData'
import {
  LIBRARY_ORDER_STORAGE_KEY,
  type LibraryCourse,
} from '../library/libraryModel'
import { LibraryPage, type LibraryPageProps } from '../library/LibraryPage'
import { LibraryStrip } from '../library/LibraryStrip'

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

function makeCourse(overrides: Partial<LibraryCourse> & { id: string; name: string }): LibraryCourse {
  return {
    subject: 'Math',
    author: 'Syntax',
    completedLessons: 0,
    totalLessons: 10,
    hasOpenedLesson: false,
    lastOpenedAt: null,
    addedAt: 1_765_000_000_000,
    finishedAt: null,
    hue: 'blue',
    art: 'slope',
    ...overrides,
  }
}

function renderLibrary(
  props: Partial<LibraryPageProps> = {},
  initialPath = '/library',
) {
  const loc = memoryLocation({ path: initialPath, record: true })
  const onNavigate = props.onNavigate ?? vi.fn((path: string) => loc.navigate(path))
  const onSearchChange = props.onSearchChange ?? vi.fn()
  const onSearchAllOfSyntax = props.onSearchAllOfSyntax ?? vi.fn()

  const view = render(
    <Router hook={loc.hook}>
      <LibraryPage
        searchValue={props.searchValue ?? ''}
        onSearchChange={onSearchChange}
        onNavigate={onNavigate}
        onSearchAllOfSyntax={onSearchAllOfSyntax}
        {...props}
      />
    </Router>,
  )

  return {
    ...view,
    loc,
    onNavigate,
    onSearchChange,
    onSearchAllOfSyntax,
  }
}

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  sessionStorage.clear()
  window.scrollTo = vi.fn()
  resetPartsRegistry()
})

afterEach(() => {
  cleanup()
  resetPartsRegistry()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Library even card grid from 1 to 400 courses', () => {
  it('uses one consistent grid and card structure at 1, 3, 4, 5, 40, and 400 courses without buttons on cards', () => {
    for (const count of [1, 3, 4, 5, 40, 400]) {
      cleanup()
      const courses = buildLibraryCoursesFromSamples(count)
      renderLibrary({ coursesOverride: courses })

      const grid = screen.getByTestId('library-grid')
      expect(grid.className).toBe('sx-lib-grid')
      const cards = within(grid).getAllByTestId('library-course-card')
      expect(cards.length).toBe(count)

      // Every card is a single link with no nested buttons
      for (const card of cards.slice(0, 6)) {
        expect(card.tagName).toBe('A')
        expect(card.querySelector('button')).toBeNull()
        expect(card.querySelector('.sx-course-tile-art')).toBeTruthy()
      }

      // Controls appear only at 5 or more courses
      if (count <= 4) {
        expect(screen.queryByTestId('library-strip')).toBeNull()
        expect(screen.queryByTestId('library-view-menu')).toBeNull()
      } else {
        expect(screen.getByTestId('library-view-menu')).toBeTruthy()
      }

      const expectedCount = count === 1 ? '1 course' : `${count} courses`
      const countEl = screen.getByTestId('library-count')
      expect(countEl.textContent).toBe(String(count))
      expect(countEl.getAttribute('aria-label')).toBe(expectedCount)
    }
  })

  it('ends the grid with the tile that makes a course, except during a search', () => {
    const courses = buildLibraryCoursesFromSamples(3)
    renderLibrary({ coursesOverride: courses })
    const grid = screen.getByTestId('library-grid')
    expect(grid.lastElementChild?.querySelector('[data-testid="library-make-course"]')).toBeTruthy()

    cleanup()
    renderLibrary({ coursesOverride: courses, searchValue: courses[0]!.name })
    expect(screen.queryByTestId('library-make-course')).toBeNull()
  })
})

describe('Library strip narrowing, URL address sync, and word omission', () => {
  it('narrows the grid by state, writes the chosen word into the address, and restores on back/reload', async () => {
    const courses = buildLibraryCoursesFromSamples(12)
    const { loc } = renderLibrary({ coursesOverride: courses }, '/library')

    const strip = screen.getByTestId('library-strip')
    const inProgressTab = within(strip).getByRole('tab', { name: 'In Progress' })
    fireEvent.click(inProgressTab)

    expect(loc.history?.at(-1)).toBe('/library?show=in-progress')
    expect(inProgressTab.getAttribute('aria-selected')).toBe('true')
    await waitFor(() => {
      const shown = screen.getAllByTestId('library-course-card')
      expect(shown.length).toBeGreaterThan(0)
      expect(shown.length).toBeLessThan(12)
    })
    const shownCards = screen.getAllByTestId('library-course-card')
    expect(screen.getByTestId('library-count').textContent).toBe(
      `${shownCards.length} of 12 courses`,
    )

    // Simulating browser Back restores /library (All)
    act(() => {
      loc.navigate('/library')
    })
    await waitFor(() => {
      expect(screen.getAllByTestId('library-course-card').length).toBe(12)
    })
    expect(within(strip).getByRole('tab', { name: 'All' }).getAttribute('aria-selected')).toBe(
      'true',
    )

    // Reloading on /library?show=finished keeps Finished active
    cleanup()
    renderLibrary({ coursesOverride: courses }, '/library?show=finished')
    const reloadedStrip = screen.getByTestId('library-strip')
    expect(
      within(reloadedStrip).getByRole('tab', { name: 'Finished' }).getAttribute('aria-selected'),
    ).toBe('true')

    // Unknown query state silently falls back to All
    cleanup()
    renderLibrary({ coursesOverride: courses }, '/library?show=nonexistent')
    expect(
      within(screen.getByTestId('library-strip'))
        .getByRole('tab', { name: 'All' })
        .getAttribute('aria-selected'),
    ).toBe('true')
  })

  it('omits words that would show zero or all courses, and hides the strip if only All remains', () => {
    // 5 courses: 2 in progress, 3 not started, 0 finished -> "Finished" is omitted
    const noFinished: LibraryCourse[] = [
      makeCourse({ id: 'c1', name: 'A', completedLessons: 2, totalLessons: 10, hasOpenedLesson: true }),
      makeCourse({ id: 'c2', name: 'B', completedLessons: 3, totalLessons: 10, hasOpenedLesson: true }),
      makeCourse({ id: 'c3', name: 'C' }),
      makeCourse({ id: 'c4', name: 'D' }),
      makeCourse({ id: 'c5', name: 'E' }),
    ]
    renderLibrary({ coursesOverride: noFinished })
    const strip = screen.getByTestId('library-strip')
    expect(within(strip).queryByRole('tab', { name: 'All' })).toBeTruthy()
    expect(within(strip).queryByRole('tab', { name: 'In Progress' })).toBeTruthy()
    expect(within(strip).queryByRole('tab', { name: 'Not Started' })).toBeTruthy()
    expect(within(strip).queryByRole('tab', { name: 'Finished' })).toBeNull()

    // 5 courses: ALL not started -> "Not Started" would show all, so only "All" remains -> no strip, menu stays
    cleanup()
    const allNotStarted: LibraryCourse[] = [
      makeCourse({ id: 'n1', name: 'One', subject: 'Math' }),
      makeCourse({ id: 'n2', name: 'Two', subject: 'Science' }),
      makeCourse({ id: 'n3', name: 'Three', subject: 'Math' }),
      makeCourse({ id: 'n4', name: 'Four', subject: 'Science' }),
      makeCourse({ id: 'n5', name: 'Five', subject: 'Math' }),
    ]
    renderLibrary({ coursesOverride: allNotStarted })
    // No progress word narrows anything, so no strip; the subjects still do, in the filter menu.
    expect(screen.queryByTestId('library-strip')).toBeNull()
    fireEvent.click(screen.getByTestId('library-menu-trigger'))
    const subjectGroup = within(screen.getByTestId('library-menu-dropdown')).getByRole('group', { name: 'Subject' })
    expect(within(subjectGroup).getAllByRole('menuitemradio').map(t => t.textContent)).toEqual([
      'All Subjects',
      'Math',
      'Science',
    ])

    // One subject only and every course not started: only All remains, so no strip.
    cleanup()
    renderLibrary({
      coursesOverride: allNotStarted.map(course => ({ ...course, subject: 'Math' })),
    })
    expect(screen.queryByTestId('library-strip')).toBeNull()
    expect(screen.getByTestId('library-view-menu')).toBeTruthy()
  })

  it('keeps the progress words on the strip and the subjects in the filter menu, and they narrow together', async () => {
    const courses: LibraryCourse[] = [
      makeCourse({ id: 'm1', name: 'Analytic Geometry', subject: 'Math', completedLessons: 4, totalLessons: 16, hasOpenedLesson: true }),
      makeCourse({ id: 'm2', name: 'Linear Algebra', subject: 'Math', completedLessons: 10, totalLessons: 10, hasOpenedLesson: true }),
      makeCourse({ id: 's1', name: 'Sound and Waves', subject: 'Science', completedLessons: 0, totalLessons: 8 }),
      makeCourse({ id: 's2', name: 'Planets and Orbits', subject: 'Science', completedLessons: 0, totalLessons: 8 }),
      makeCourse({ id: 'c1', name: 'Thinking in Code', subject: 'Computer science', completedLessons: 2, totalLessons: 4, hasOpenedLesson: true }),
    ]
    renderLibrary({ coursesOverride: courses })

    const strip = screen.getByTestId('library-strip')
    expect(within(strip).getAllByRole('tab').map(t => t.textContent)).toEqual([
      'All',
      'In Progress',
      'Not Started',
      'Finished',
    ])

    // The filter button names its menu and the order before a subject is chosen
    const trigger = screen.getByTestId('library-menu-trigger')
    expect(trigger.textContent).toContain('In Progress First')
    expect(trigger.getAttribute('aria-label')).toBe('Filter and order: All Subjects, In Progress First')
    expect(screen.queryByTestId('library-subject-clear')).toBeNull()

    // Choose "Math" in the menu: two courses, the button reads "Math" with an "x"
    fireEvent.click(trigger)
    const menu = screen.getByTestId('library-menu-dropdown')
    expect(within(menu).getByRole('group', { name: 'Subject' })).toBeTruthy()
    expect(within(menu).getByRole('group', { name: 'Order' })).toBeTruthy()
    expect(within(menu).getByRole('menuitemradio', { name: 'All Subjects' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(within(menu).getByRole('menuitemradio', { name: 'Math' }))
    await waitFor(() => {
      expect(screen.getAllByTestId('library-course-card').length).toBe(2)
    })
    expect(screen.getByTestId('library-menu-trigger').textContent).toContain('Math')
    expect(screen.getByTestId('library-menu-trigger').getAttribute('aria-label')).toBe(
      'Filter and order: Math, In Progress First',
    )
    expect(screen.getByTestId('library-count').textContent).toBe('2 of 5 courses')

    // "Finished" keeps the subject: only Linear Algebra
    fireEvent.click(screen.getByRole('tab', { name: 'Finished' }))
    await waitFor(() => {
      expect(screen.getAllByTestId('library-course-card').length).toBe(1)
    })
    expect(screen.getByRole('tab', { name: 'Finished' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByTestId('library-menu-trigger').textContent).toContain('Math')

    // The "x" clears the subject and keeps "Finished", and focus returns to the button
    const clear = screen.getByTestId('library-subject-clear')
    expect(clear.getAttribute('aria-label')).toBe('Show all subjects')
    fireEvent.click(clear)
    await waitFor(() => {
      expect(screen.queryByTestId('library-subject-clear')).toBeNull()
    })
    expect(screen.getByRole('tab', { name: 'Finished' }).getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(screen.getByTestId('library-menu-trigger'))

    // "All Subjects" in the menu also clears a chosen subject
    fireEvent.click(screen.getByRole('tab', { name: 'All' }))
    fireEvent.click(screen.getByTestId('library-menu-trigger'))
    fireEvent.click(within(screen.getByTestId('library-menu-dropdown')).getByRole('menuitemradio', { name: 'Science' }))
    await waitFor(() => {
      expect(screen.getAllByTestId('library-course-card').length).toBe(2)
    })
    fireEvent.click(screen.getByTestId('library-menu-trigger'))
    fireEvent.click(within(screen.getByTestId('library-menu-dropdown')).getByRole('menuitemradio', { name: 'All Subjects' }))
    await waitFor(() => {
      expect(screen.getAllByTestId('library-course-card').length).toBe(5)
    })
  })
})

describe('Library strip overflow arrows and whole-word dimming', () => {
  it('shows arrows only at ends with hidden words and advances one page on press', () => {
    const onSelect = vi.fn()
    render(
      <LibraryStrip
        states={['all', 'in-progress', 'not-started', 'finished']}
        activeState="all"
        onSelect={onSelect}
      />,
    )

    const scroller = screen.getByTestId('library-strip-scroll')
    const prevArrow = screen.getByTestId('library-strip-prev')
    const nextArrow = screen.getByTestId('library-strip-next')

    // Arrows are never keyboard stops
    expect(prevArrow.getAttribute('tabindex')).toBe('-1')
    expect(nextArrow.getAttribute('tabindex')).toBe('-1')
    expect(prevArrow.getAttribute('aria-hidden')).toBe('true')
    expect(nextArrow.getAttribute('aria-hidden')).toBe('true')

    // Simulate overflowing strip (viewport 220px, total 420px)
    let scrollLeftVal = 0
    Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 220 })
    Object.defineProperty(scroller, 'scrollWidth', { configurable: true, value: 420 })
    Object.defineProperty(scroller, 'scrollLeft', {
      configurable: true,
      get: () => scrollLeftVal,
      set: (v: number) => {
        scrollLeftVal = v
      },
    })
    scroller.scrollTo = vi.fn((opts: ScrollToOptions | number) => {
      if (typeof opts === 'number') scrollLeftVal = opts
      else if (typeof opts.left === 'number') scrollLeftVal = opts.left
      fireEvent.scroll(scroller)
    }) as unknown as typeof scroller.scrollTo

    // Mock button rects so the last tab crosses the right glass zone
    vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      right: 220,
      top: 0,
      bottom: 44,
      width: 220,
      height: 44,
      x: 0,
      y: 0,
      toJSON: () => {},
    })

    const tabs = screen.getAllByRole('tab')
    const widths = [64, 110, 116, 98]
    let offset = 0
    tabs.forEach((tab, idx) => {
      const left = offset
      const width = widths[idx]!
      offset += width
      Object.defineProperty(tab, 'offsetLeft', { configurable: true, value: left })
      Object.defineProperty(tab, 'offsetWidth', { configurable: true, value: width })
      vi.spyOn(tab, 'getBoundingClientRect').mockImplementation(() => ({
        left: left - scrollLeftVal,
        right: left + width - scrollLeftVal,
        top: 3,
        bottom: 41,
        width,
        height: 38,
        x: left - scrollLeftVal,
        y: 3,
        toJSON: () => {},
      }))
    })

    // At start: only right arrow is visible
    fireEvent.scroll(scroller)
    expect(prevArrow.getAttribute('data-visible')).toBe('false')
    expect(nextArrow.getAttribute('data-visible')).toBe('true')
    expect(tabs[2]?.getAttribute('data-dimmed')).toBe('true')

    // Click right arrow -> moves one page forward without changing selection
    fireEvent.click(nextArrow)
    expect(onSelect).not.toHaveBeenCalled()
    expect(scrollLeftVal).toBeGreaterThan(0)
    expect(prevArrow.getAttribute('data-visible')).toBe('true')

    // Scroll to far end -> only left arrow is visible
    scrollLeftVal = 200
    fireEvent.scroll(scroller)
    expect(prevArrow.getAttribute('data-visible')).toBe('true')
    expect(nextArrow.getAttribute('data-visible')).toBe('false')

    // Click left arrow -> steps back toward start
    fireEvent.click(prevArrow)
    expect(scrollLeftVal).toBeLessThan(200)
  })
})

describe('Library order menu keyboard accessibility and persistence', () => {
  it('opens by keyboard, navigates with arrows, cancels on Escape, and persists order', () => {
    const courses = buildLibraryCoursesFromSamples(8)
    renderLibrary({ coursesOverride: courses })

    const trigger = screen.getByTestId('library-menu-trigger')
    trigger.focus()
    expect(trigger.textContent).toContain('In Progress First')

    // Open with Enter
    fireEvent.keyDown(trigger, { key: 'Enter' })
    const dropdown = screen.getByTestId('library-menu-dropdown')
    expect(dropdown).toBeTruthy()

    // Escape closes without changing order and restores focus
    fireEvent.keyDown(dropdown, { key: 'Escape' })
    expect(screen.queryByTestId('library-menu-dropdown')).toBeNull()
    expect(trigger.textContent).toContain('In Progress First')

    // Re-open with Space, move with ArrowDown to Name, and choose with click/Enter
    fireEvent.keyDown(trigger, { key: ' ' })
    const openMenu = screen.getByTestId('library-menu-dropdown')
    fireEvent.keyDown(openMenu, { key: 'End' })
    const nameItem = screen.getByRole('menuitemradio', { name: 'Name' })
    expect(document.activeElement).toBe(nameItem)

    fireEvent.click(nameItem)
    expect(screen.queryByTestId('library-menu-dropdown')).toBeNull()
    expect(trigger.textContent).toContain('Name')
    expect(localStorage.getItem(LIBRARY_ORDER_STORAGE_KEY)).toBe('name')

    // Re-mounting restores saved order from device storage
    cleanup()
    renderLibrary({ coursesOverride: courses })
    expect(screen.getByTestId('library-menu-trigger').textContent).toContain('Name')
  })
})

describe('Library section 7 states render exact words', () => {
  it('renders nothing found online, filtered with plural/singular other matches, and offline', () => {
    const courses: LibraryCourse[] = [
      makeCourse({ id: 'g1', name: 'Analytic Geometry', subject: 'Math', completedLessons: 4, totalLessons: 16, hasOpenedLesson: true }),
      makeCourse({ id: 'g2', name: 'Geometric Thinking', subject: 'Math', completedLessons: 0, totalLessons: 10 }),
      makeCourse({ id: 'c1', name: 'Thinking in Code', subject: 'Computer science', completedLessons: 4, totalLessons: 4, hasOpenedLesson: true }),
      makeCourse({ id: 's1', name: 'Sound and Waves', subject: 'Science', completedLessons: 0, totalLessons: 8 }),
      makeCourse({ id: 's2', name: 'Planets and Orbits', subject: 'Science', completedLessons: 0, totalLessons: 8 }),
    ]

    // 1. Nothing in whole Library matches (online)
    const { onSearchAllOfSyntax } = renderLibrary({
      coursesOverride: courses,
      searchValue: 'trigonometry',
    })
    expect(screen.getByTestId('library-count').textContent).toBe('0 of 5 courses')
    expect(screen.getByRole('heading', { name: 'trigonometry' })).toBeTruthy()
    expect(
      screen.getByText('There is no course on this yet. Make it yourself, with the AI you already use.'),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Search All of Syntax' }))
    expect(onSearchAllOfSyntax).toHaveBeenCalledTimes(1)

    // 2. Nothing under Finished matches "geo", and 2 other courses do
    cleanup()
    renderLibrary(
      { coursesOverride: courses, searchValue: 'geo' },
      '/library?show=finished',
    )
    expect(screen.getByText('Nothing in Finished matches "geo"')).toBeTruthy()
    expect(screen.getByText('2 of your other courses do.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Show All Matches' }))
    expect(screen.getAllByTestId('library-course-card').length).toBe(2)

    // 3. Singular "1 of your other courses does."
    cleanup()
    renderLibrary(
      { coursesOverride: courses, searchValue: 'planets' },
      '/library?show=finished',
    )
    expect(screen.getByText('Nothing in Finished matches "planets"')).toBeTruthy()
    expect(screen.getByText('1 of your other courses does.')).toBeTruthy()

    // 4. Nothing matches while offline
    cleanup()
    const onSearchChange = vi.fn()
    renderLibrary({
      coursesOverride: courses,
      searchValue: 'trigonometry',
      isOfflineOverride: true,
      onSearchChange,
    })
    expect(screen.getByText('No course matches "trigonometry"')).toBeTruthy()
    expect(screen.getByText('Check the spelling, or try a shorter word.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Clear Search' }))
    expect(onSearchChange).toHaveBeenCalledWith('')
  })

  it('renders empty Library with no duplicate Add a course button and no count', () => {
    const onNavigate = vi.fn()
    renderLibrary({ coursesOverride: [], onNavigate })

    expect(screen.queryByTestId('library-count')).toBeNull()
    expect(screen.queryByTestId('library-add-course')).toBeNull()
    expect(screen.queryByTestId('library-strip')).toBeNull()
    expect(screen.getByText('No Courses Yet')).toBeTruthy()
    expect(screen.getByText('Every course you add is kept here.')).toBeTruthy()

    const addButtons = screen.getAllByRole('button', { name: 'Add a Course' })
    expect(addButtons.length).toBe(1)
    fireEvent.click(addButtons[0]!)
    expect(onNavigate).toHaveBeenCalledWith('/add')
  })

  it('renders loading skeleton with still shapes and transitions to failed after 8 seconds', () => {
    vi.useFakeTimers()
    renderLibrary({ coursesOverride: [], statusOverride: 'loading' })

    expect(screen.getByTestId('library-count').textContent).toBe('Loading your courses')
    expect(screen.getByTestId('library-add-course')).toBeTruthy()
    expect(screen.getAllByTestId('library-skeleton-card').length).toBeGreaterThan(0)

    act(() => {
      vi.advanceTimersByTime(8000)
    })

    expect(screen.getByTestId('library-state-failed')).toBeTruthy()
    expect(screen.getByText("Your Courses didn't load")).toBeTruthy()
    expect(screen.getByText('Nothing is lost. They are still saved on this device.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Go Home' })).toBeTruthy()
  })

  it('renders offline states (empty and with unavailable course)', () => {
    renderLibrary({ coursesOverride: [], isOfflineOverride: true })
    expect(screen.getByText("You're offline")).toBeTruthy()
    expect(
      screen.getByText('Finding a course needs a connection. A course in a file can still be added.'),
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Add a Course' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeTruthy()

    cleanup()
    const onNavigate = vi.fn()
    renderLibrary({
      coursesOverride: [
        makeCourse({ id: 'remote-1', name: 'Cloud Course', needsConnection: true }),
      ],
      isOfflineOverride: true,
      onNavigate,
    })
    const card = screen.getByTestId('library-course-card')
    expect(card.getAttribute('aria-disabled')).toBe('true')
    expect(card.getAttribute('aria-label')).toBe('Cloud Course. Needs a connection.')
    expect(screen.getByText('Needs a connection')).toBeTruthy()
    fireEvent.click(card)
    expect(onNavigate).not.toHaveBeenCalled()
  })
})

describe('Library in-place search, real navigation, and isolated slots', () => {
  it('narrows in place through the frame search field, ignores accents/case, and opens Course page', async () => {
    const { hook } = memoryLocation({ path: '/library' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    expect(searchInput.placeholder).toBe('Search your Library')

    // Typing filters in place without opening the global search popover
    fireEvent.change(searchInput, { target: { value: 'cÍrcuits' } })
    expect(screen.queryByTestId('search-results-panel')).toBeNull()
    expect(screen.getByTestId('library-count').textContent).toBe('1 of 7 courses')
    expect(screen.getByTestId('library-search-all').textContent).toBe('Search All of Syntax')
    await waitFor(() => {
      expect(screen.getAllByTestId('library-course-card').length).toBe(1)
    })

    // Pressing "Search All of Syntax" opens the frame's search popover with the same letters
    fireEvent.click(screen.getByTestId('library-search-all'))
    expect(screen.getAllByTestId('search-results-panel').length).toBeGreaterThan(0)

    // Clicking the course card navigates to the quiet Course remake page
    // while keeping Library mounted but hidden + inert in keep-alive
    fireEvent.click(screen.getByTestId('library-course-card'))
    const libraryPane = screen.getByTestId('page-library').closest('[data-keepalive-tab="library"]')
    expect(libraryPane?.hasAttribute('hidden')).toBe(true)
    expect(libraryPane?.hasAttribute('inert')).toBe(true)
    expect(screen.getByTestId('page-course')).toBeTruthy()
  })

  it('switches immediately with zero exit delay under reduced motion', () => {
    mockMatchMedia({ reducedMotion: true })
    const courses = buildLibraryCoursesFromSamples(12)
    renderLibrary({ coursesOverride: courses })

    fireEvent.click(screen.getByRole('tab', { name: 'In Progress' }))
    const shown = screen.getAllByTestId('library-course-card')
    expect(shown.length).toBeGreaterThan(0)
    expect(shown.length).toBeLessThan(12)
  })

  it('isolates throwing entries in library.before-grid and library.card.badge without breaking the Library', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    function BrokenBanner(): never {
      throw new Error('broken before-grid banner')
    }
    function HealthyBanner() {
      return <span data-testid="healthy-before-grid">Study plan active</span>
    }
    function BrokenBadge(): never {
      throw new Error('broken card badge')
    }

    registerMod(
      defineMod({
        id: 'broken-banner',
        name: 'Broken banner',
        contributions: [add('library.before-grid@1', BrokenBanner, { order: 1 })],
      }),
    )
    registerMod(
      defineMod({
        id: 'healthy-banner',
        name: 'Study banner',
        contributions: [add('library.before-grid@1', HealthyBanner, { order: 2 })],
      }),
    )
    registerMod(
      defineMod({
        id: 'broken-badge',
        name: 'Broken badge',
        contributions: [add('library.card.badge@1', BrokenBadge, { order: 1 })],
      }),
    )

    const courses = buildLibraryCoursesFromSamples(6)
    renderLibrary({ coursesOverride: courses })

    // Library grid and controls keep working while broken mods are auto-disabled
    expect(screen.getByTestId('page-library')).toBeTruthy()
    expect(screen.getAllByTestId('library-course-card').length).toBe(6)
    expect(screen.getByTestId('library-strip')).toBeTruthy()
    expect(screen.getByTestId('healthy-before-grid')).toBeTruthy()
    const snapshot = getModSystemSnapshot()
    expect(snapshot.disabledModIds).toContain('broken-banner')
    expect(snapshot.disabledModIds).toContain('broken-badge')
    expect(snapshot.faults.some(f => f.modId === 'broken-banner')).toBe(true)
    expect(snapshot.faults.some(f => f.modId === 'broken-badge')).toBe(true)

    // Structured JSON mod crash log emitted
    const slotErrorLog = errSpy.mock.calls.find(call => {
      try {
        const parsed = JSON.parse(String(call[0]))
        return parsed.area === 'mods' && parsed.event === 'mod.render_crash'
      } catch {
        return false
      }
    })
    expect(slotErrorLog).toBeTruthy()
  })
})

describe('UA5 audit fixes (C25, C31, C44, C49, C53, C65, C71)', () => {
  it('C25 + C49: Order menu uses shared ui/menu panel bounded to viewport height with 16px/2-stroke icons', () => {
    const courses = buildLibraryCoursesFromSamples(8)
    renderLibrary({ coursesOverride: courses })

    const trigger = screen.getByTestId('library-menu-trigger')
    vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
      top: 192,
      bottom: 236,
      left: 160,
      right: 344,
      width: 184,
      height: 44,
      x: 160,
      y: 192,
      toJSON: () => {},
    })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 740 })

    // Trigger chevron is 16px, strokeWidth 2 (C49)
    const triggerSvgs = trigger.querySelectorAll('svg')
    const chevronSvg = triggerSvgs[triggerSvgs.length - 1]
    expect(chevronSvg?.getAttribute('width')).toBe('16')
    expect(chevronSvg?.getAttribute('stroke-width')).toBe('2')

    fireEvent.click(trigger)
    const dropdown = screen.getByTestId('library-menu-dropdown')
    expect(dropdown.className).toContain('sx-menu-panel')
    // Viewport height 740 - rect.bottom 236 - 22 = 482, capped at 440px -> ends well above 740 - 16
    expect(dropdown.style.getPropertyValue('--sx-menu-room')).toBe('440px')

    // Selected radio item renders shared 16px/2-stroke Check icon (C49)
    const activeItem = screen.getByRole('menuitemradio', { name: 'In Progress First' })
    const checkSvg = activeItem.querySelector('svg')
    expect(checkSvg?.getAttribute('width')).toBe('16')
    expect(checkSvg?.getAttribute('stroke-width')).toBe('2')
  })

  it('C44 + C49: LibraryStrip arrows have accessible names, keyboard focus when visible, and 16px/2-stroke icons', () => {
    render(
      <LibraryStrip
        states={['all', 'in-progress', 'not-started', 'finished']}
        activeState="all"
        onSelect={vi.fn()}
      />,
    )

    const scroller = screen.getByTestId('library-strip-scroll')
    const prevArrow = screen.getByTestId('library-strip-prev')
    const nextArrow = screen.getByTestId('library-strip-next')

    expect(prevArrow.getAttribute('aria-label')).toBe('Show previous filters')
    expect(nextArrow.getAttribute('aria-label')).toBe('Show more filters')
    expect(prevArrow.querySelector('svg')?.getAttribute('width')).toBe('16')
    expect(prevArrow.querySelector('svg')?.getAttribute('stroke-width')).toBe('2')
    expect(nextArrow.querySelector('svg')?.getAttribute('width')).toBe('16')
    expect(nextArrow.querySelector('svg')?.getAttribute('stroke-width')).toBe('2')

    Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 200 })
    Object.defineProperty(scroller, 'scrollWidth', { configurable: true, value: 420 })
    Object.defineProperty(scroller, 'scrollLeft', { configurable: true, value: 0 })
    fireEvent.scroll(scroller)

    expect(prevArrow.getAttribute('tabindex')).toBe('-1')
    expect(prevArrow.getAttribute('aria-hidden')).toBe('true')
    expect(nextArrow.getAttribute('tabindex')).toBe('0')
    expect(nextArrow.getAttribute('aria-hidden')).toBeNull()
  })

  it('C53: LibraryLoadingSkeleton reserves control band for unknown/full library and keeps compact layout for under-five', () => {
    // Unknown count (no localStorage) reserves the full control band, and each loading tile has the tile's shape
    renderLibrary({ coursesOverride: [], statusOverride: 'loading' })
    expect(screen.getByTestId('library-loading-controls')).toBeTruthy()
    const firstSkel = screen.getAllByTestId('library-skeleton-card')[0]!
    expect(firstSkel.querySelector('.sx-lib-skel-tile.sx-loading-block')).toBeTruthy()

    // Known under-five library keeps the compact layout without control skeleton
    cleanup()
    localStorage.setItem('syntax.library.last-count.v1', '3')
    renderLibrary({ coursesOverride: [], statusOverride: 'loading' })
    expect(screen.queryByTestId('library-loading-controls')).toBeNull()
  })

  it('C65 + C71: Grid uses stationary opacity settle on filter change and shared StateBlock for states', () => {
    const courses = buildLibraryCoursesFromSamples(12)
    renderLibrary({ coursesOverride: courses })

    const initialGrid = screen.getByTestId('library-grid')
    expect(initialGrid.className).toBe('sx-lib-grid')

    fireEvent.click(screen.getByRole('tab', { name: 'In Progress' }))
    const updatedGrid = screen.getByTestId('library-grid')
    expect(updatedGrid.className).toContain('is-updating')

    // Shared StateBlock renders on empty state (C71)
    cleanup()
    renderLibrary({ coursesOverride: [] })
    const emptyEl = screen.getByTestId('library-state-empty')
    expect(emptyEl.className).toContain('sx-state')
    expect(emptyEl.querySelector('.sx-state-art')).toBeTruthy()
    expect(emptyEl.querySelector('.sx-state-title')).toBeTruthy()
  })
})
