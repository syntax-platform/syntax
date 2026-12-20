import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { Router } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import { SiteApp } from './site-app-warm'
import { add, defineMod, getModSystemSnapshot, registerMod, resetPartsRegistry } from '../slots/registry'
import { markCourseLessonFinished, readCourseProgress, resetSiteExtensionsForTest } from '../courses'
import { AccoladesSheet } from '../accolades/AccoladesSheet'
import { resetStudentStoreForTest } from '../student/studentStore'
import { CommunitySection } from '../settings/tabs/CommunitySection'
import type { SettingsPageProps } from '../settings/tabs/SettingsPage'
import { LibraryPage, type LibraryPageProps } from '../library/LibraryPage'

function mockMatchMedia(overrides?: { reducedMotion?: boolean }) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion: reduce') ? Boolean(overrides?.reducedMotion) : false,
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

function renderLibrary(props: Partial<LibraryPageProps> = {}, path = '/library') {
  const loc = memoryLocation({ path, record: true })
  const onNavigate = props.onNavigate ?? vi.fn((next: string) => loc.navigate(next))
  render(
    <Router hook={loc.hook}>
      <LibraryPage
        searchValue=""
        onSearchChange={vi.fn()}
        onNavigate={onNavigate}
        onSearchAllOfSyntax={vi.fn()}
        samplesOverride={true}
        {...props}
      />
    </Router>,
  )
  return { onNavigate }
}

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  sessionStorage.clear()
  window.scrollTo = vi.fn()
  resetPartsRegistry()
  resetSiteExtensionsForTest()
  resetStudentStoreForTest()
})

afterEach(() => {
  cleanup()
  resetPartsRegistry()
  vi.restoreAllMocks()
})

describe('Library: one page of covers, its filters, and Community in Settings', () => {
  it('shows the title, Browse All, covers and the filters with counts, and the old Installed address is gone from the page', () => {
    const { onNavigate } = renderLibrary()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Library')
    expect(screen.getAllByTestId('library-course-card').length).toBe(7)
    // Looking at everything, the lessons stand in sections by how far along they are.
    expect(screen.getByTestId('library-group-in-progress')).toBeTruthy()
    // How far along is one question in the Filter menu, with how many each choice leaves.
    fireEvent.click(screen.getByTestId('library-filter'))
    const finished = screen.getByTestId('library-progress-finished')
    fireEvent.click(finished)
    expect(finished.textContent).toContain(String(screen.getAllByTestId('library-course-card').length))
    expect(screen.queryByTestId('library-group-in-progress')).toBeNull()
    if (!screen.queryByTestId('library-progress-any')) fireEvent.click(screen.getByTestId('library-filter'))
    fireEvent.click(screen.getByTestId('library-progress-any'))
    expect(screen.getAllByTestId('library-course-card').length).toBe(7)
    // The subject is in the menu, which says what it is set to, and lets go of it again.
    fireEvent.click(screen.getByTestId('library-filter'))
    fireEvent.click(screen.getByTestId('library-subject-Science'))
    expect(screen.getAllByTestId('library-course-card').length).toBe(3)
    expect(screen.getByTestId('library-filter').getAttribute('aria-label')).toBe('Filter: Science')
    if (!screen.queryByTestId('library-subject-any')) fireEvent.click(screen.getByTestId('library-filter'))
    fireEvent.click(screen.getByTestId('library-subject-any'))
    expect(screen.getAllByTestId('library-course-card').length).toBe(7)
    fireEvent.click(screen.getByTestId('library-browse-all'))
    expect(onNavigate).toHaveBeenCalledWith('/settings/community')
    expect(screen.queryByTestId('library-tab-switch')).toBeNull()
  })

  it('searches as you type, ignoring case and accents, and says when nothing matches', () => {
    renderLibrary()
    const input = screen.getByTestId('library-search-input') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'cÍrcuits' } })
    const shown = screen.getAllByTestId('library-course-card')
    expect(shown).toHaveLength(1)
    expect(shown[0]!.textContent).toContain('Circuits That Decide')
    fireEvent.change(input, { target: { value: 'zzzz no such course' } })
    expect(screen.getByTestId('library-nothing-found').textContent).toContain('No Courses Match')
    fireEvent.click(screen.getByTestId('library-clear-filter'))
    expect(screen.getAllByTestId('library-course-card')).toHaveLength(7)
  })

  it('remembers the sort, and keeps filters only for the visit', () => {
    renderLibrary()
    fireEvent.click(screen.getByTestId('library-sort'))
    fireEvent.click(screen.getByTestId('library-sort-name'))
    expect(localStorage.getItem('syntax.library.order.v1')).toBe('name')
    const names = screen.getAllByTestId('library-course-card').map(card => card.textContent ?? '')
    expect([...names].sort((a, b) => a.localeCompare(b))).toEqual(names)
    fireEvent.click(screen.getByTestId('library-filter'))
    fireEvent.click(screen.getByTestId('library-subject-Math'))
    expect(sessionStorage.getItem('syntax.library.visit.v1')).toContain('Math')
  })

  it('removes a lesson from its cover menu, keeps its progress, and Undo brings it back', () => {
    markCourseLessonFinished('sample-boolean-circuits', 'flip-the-wire', 8)
    const onNotice = vi.fn()
    renderLibrary({ onNotice })
    fireEvent.click(screen.getByTestId('lesson-manage-sample-boolean-circuits'))
    fireEvent.click(screen.getByTestId('lesson-remove-sample-boolean-circuits'))
    expect(screen.getAllByTestId('library-course-card')).toHaveLength(6)
    const [message, undo] = onNotice.mock.calls[0]!
    expect(message).toContain('Your progress is kept')
    expect(readCourseProgress('sample-boolean-circuits').completedLessonIds).toContain('flip-the-wire')
    act(() => undo())
    expect(screen.getAllByTestId('library-course-card')).toHaveLength(7)
  })

  it('opens details from the cover menu with the steps and one key', () => {
    renderLibrary()
    fireEvent.click(screen.getByTestId('lesson-manage-sample-orbits-and-gravity'))
    fireEvent.click(screen.getByTestId('lesson-details-sample-orbits-and-gravity'))
    const sheet = screen.getByTestId('library-lesson-sheet')
    expect(within(sheet).getByTestId('library-sheet-start').textContent).toBe('Start')
  })

  it('shows an empty Library with one way forward, to Community in Settings', () => {
    const { onNavigate } = renderLibrary({ samplesOverride: false })
    expect(within(screen.getByTestId('library-empty')).getByText('No Courses Yet')).toBeTruthy()
    // Nothing to search, filter or sort, so no controls for it.
    expect(screen.queryByTestId('library-search-input')).toBeNull()
    expect(screen.queryByTestId('library-sort')).toBeNull()
    fireEvent.click(screen.getByTestId('library-browse-community'))
    expect(onNavigate).toHaveBeenCalledWith('/settings/community')
  })

  it('a few courses share one row with no tools; from seven, sections have rows and the tools come back', () => {
    const saveCourses = (count: number) => {
      const courses = Array.from({ length: count }, (_, i) => ({
        id: `few-${i}`, kind: 'course', name: `Course ${i}`, enabled: true, installedAt: 1_700_000_000_000 - i,
        lessons: [{ id: 'l1', name: 'One', pages: [] }, { id: 'l2', name: 'Two', pages: [] }],
      }))
      localStorage.setItem('syntax.site.extensions.v1', JSON.stringify(courses))
      localStorage.setItem('syntax.site.progress.v1', JSON.stringify({ 'few-0': { completedLessonIds: ['l1'], lastOpenedAt: 1_700_000_000_000 } }))
    }

    saveCourses(2)
    renderLibrary({ samplesOverride: false })
    expect(screen.getByTestId('library-installed-list').className).toContain('sx-library-together')
    expect(screen.getByTestId('library-group-in-progress')).toBeTruthy()
    expect(screen.getByTestId('library-group-not-started')).toBeTruthy()
    expect(screen.queryByTestId('library-search-input')).toBeNull()
    expect(screen.queryByTestId('library-filter')).toBeNull()
    expect(screen.getByTestId('library-browse-all')).toBeTruthy()
    cleanup()
    resetSiteExtensionsForTest()

    saveCourses(7)
    renderLibrary({ samplesOverride: false })
    expect(screen.getByTestId('library-installed-list').className).not.toContain('sx-library-together')
    expect(screen.getByTestId('library-search-input')).toBeTruthy()
    expect(screen.getByTestId('library-official-only').getAttribute('aria-label')).toBe('Official Only')
  })

  it('an old Community link on the Library opens Community in Settings', () => {
    const { hook } = memoryLocation({ path: '/library?view=community' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)
    expect(screen.getByTestId('settings-community')).toBeTruthy()
  })

  it('Community, in Settings, searches as you type, narrows by subject chip, and opens a course on its page', () => {
    const onNavigate = vi.fn()
    render(<CommunitySection {...({} as SettingsPageProps)} path="/settings/community" onNavigate={onNavigate} samples={false} />)
    const browser = screen.getByTestId('community-browser')
    // Browsing opens on Featured, then every course once in the whole list, then again on its subject's shelf at the
    // bottom; choosing anything shows only the results.
    expect(within(browser).getByTestId('community-featured-sample-boolean-circuits')).toBeTruthy()
    expect(within(within(browser).getByTestId('library-community-courses')).getAllByTestId('community-course-sample-boolean-circuits')).toHaveLength(1)
    expect(within(within(browser).getByTestId('community-shelves')).getAllByTestId('community-course-sample-boolean-circuits')).toHaveLength(1)
    // To Add and Added split the one list by what is in the Library.
    const added = Number(within(browser).getByTestId('community-have').textContent?.match(/Added\s*(\d+)/)?.[1])
    fireEvent.click(within(within(browser).getByTestId('community-have')).getByRole('button', { name: /^Added/ }))
    expect(within(within(browser).getByTestId('library-community-courses')).queryAllByTestId(/^community-course-/)).toHaveLength(added)
    fireEvent.click(within(within(browser).getByTestId('community-have')).getByRole('button', { name: /^All/ }))
    fireEvent.click(within(browser).getByTestId('community-subject-Math'))
    expect(within(browser).queryByTestId('library-community-featured')).toBeNull()
    expect(within(browser).getByTestId('community-subject-Math').getAttribute('aria-pressed')).toBe('true')
    expect(within(browser).queryByTestId('community-shelves')).toBeNull()
    expect(within(browser).queryByTestId('community-course-sample-boolean-circuits')).toBeNull()
    fireEvent.click(within(browser).getByTestId('community-subject-all'))
    fireEvent.change(within(browser).getByTestId('community-search'), { target: { value: 'zzzz no such course' } })
    fireEvent.click(within(browser).getByTestId('community-clear'))
    expect(screen.getByTestId('library-community-note').textContent).toContain('samples')
    const card = within(screen.getByTestId('library-community-courses')).getByTestId('community-course-sample-boolean-circuits')
    expect(within(card).getByLabelText('Official')).toBeTruthy()
    fireEvent.click(card)
    expect(onNavigate).toHaveBeenCalledWith('/settings/community/course/sample-boolean-circuits')
  })

  it('opens the lesson page from a cover inside the site', () => {
    const { hook } = memoryLocation({ path: '/library' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)
    fireEvent.click(screen.getAllByTestId('library-course-card')[0]!)
    const libraryPane = screen.getByTestId('page-library').closest('[data-keepalive-tab="library"]')
    expect(libraryPane?.hasAttribute('hidden')).toBe(true)
    expect(screen.getByTestId('page-course')).toBeTruthy()
  })
})

describe('Accolades v3: icon-only button (R6), pockets (R12), centred carousel, flip and keyboard', () => {
  it('opens Accolades pockets, enters carousel with arrows only past 3 cards, flips earned cards with facts, and steps back on Esc', () => {
    markCourseLessonFinished('sample-counting-arrangements', 'how-many-lunches', 4)
    markCourseLessonFinished('sample-counting-arrangements', 'does-the-lineup-change', 4)
    markCourseLessonFinished('sample-counting-arrangements', 'how-many-teams', 4)
    markCourseLessonFinished('sample-counting-arrangements', 'paths-across-the-grid', 4)

    // The Library no longer has its own Accolades key; the sheet is the same wherever it opens.
    render(<AccoladesSheet open={true} onClose={vi.fn()} onNavigate={vi.fn()} samplesOverride={true} />)
    const sheet = screen.getByTestId('accolades-sheet')
    expect(within(sheet).getByTestId('accolades-summary').textContent).toContain('2 of 8 Earned')

    const mathPocket = within(sheet).getByTestId('accolades-pocket-topic-math')
    fireEvent.click(mathPocket)

    // Carousel opens; Math has 2 cards (<= 3), so arrows do NOT appear
    expect(within(sheet).getByTestId('accolades-carousel')).toBeTruthy()
    expect(within(sheet).queryByTestId('accolades-prev')).toBeNull()
    expect(within(sheet).queryByTestId('accolades-next')).toBeNull()

    // Earned card starts active, has Flip Card and NEVER Open Lesson
    const activeEarned = within(sheet).getByTestId('accolades-active-card-sample-counting-arrangements')
    expect(within(sheet).queryByTestId('accolades-open-lesson')).toBeNull()
    fireEvent.click(within(sheet).getByTestId('accolades-flip-btn'))
    expect(activeEarned.getAttribute('data-flipped')).toBe('true')
    expect(within(activeEarned).getByTestId('holo-card-back').textContent).toContain('52-card deck')

    // Esc steps back from carousel to pockets without closing the sheet
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(within(sheet).getByTestId('accolades-pockets-grid')).toBeTruthy()

    // Opening Science pocket shows locked cards with dimmed pixel art canvas + Open Lesson
    fireEvent.click(within(sheet).getByTestId('accolades-pocket-topic-science'))
    expect(within(sheet).getByTestId('accolades-open-lesson')).toBeTruthy()
    expect(sheet.querySelector('.sx-acc-locked-card canvas')).toBeTruthy()
  })
})

describe('Library: extension slots', () => {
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
    registerMod(defineMod({ id: 'broken-banner', name: 'Broken banner', contributions: [add('library.before-grid@1', BrokenBanner, { order: 1 })] }))
    registerMod(defineMod({ id: 'healthy-banner', name: 'Study banner', contributions: [add('library.before-grid@1', HealthyBanner, { order: 2 })] }))
    registerMod(defineMod({ id: 'broken-badge', name: 'Broken badge', contributions: [add('library.card.badge@1', BrokenBadge, { order: 1 })] }))

    renderLibrary({}, '/library')

    expect(screen.getByTestId('page-library')).toBeTruthy()
    expect(screen.getAllByTestId('library-course-card').length).toBeGreaterThan(0)
    expect(screen.getByTestId('healthy-before-grid')).toBeTruthy()
    const snapshot = getModSystemSnapshot()
    expect(snapshot.disabledModIds).toContain('broken-banner')
    expect(snapshot.disabledModIds).toContain('broken-badge')
    const crashLogged = errSpy.mock.calls.some(call => {
      try {
        const parsed = JSON.parse(String(call[0]))
        return parsed.area === 'mods' && parsed.event === 'mod.render_crash'
      } catch {
        return false
      }
    })
    expect(crashLogged).toBe(true)
  })
})

describe('Library tool row', () => {
  it('Official Only keeps the lessons Syntax made, marks each with its check, and lets go on a second press', () => {
    const { onNavigate } = renderLibrary()
    const official = screen.getByTestId('library-official-only')
    expect(official.getAttribute('aria-pressed')).toBe('false')
    const cards = () => screen.getAllByTestId('library-course-card')
    const before = cards().length
    expect(before).toBeGreaterThan(0)
    for (const card of cards()) expect(within(card).getByRole('img', { name: 'Official' })).toBeTruthy()
    fireEvent.click(official)
    expect(screen.getByTestId('library-official-only').getAttribute('aria-pressed')).toBe('true')
    expect(cards().length).toBe(before)
    fireEvent.click(screen.getByTestId('library-official-only'))
    expect(screen.getByTestId('library-official-only').getAttribute('aria-pressed')).toBe('false')
    // Browse All sits in the same row and opens Community.
    fireEvent.click(screen.getByTestId('library-browse-all'))
    expect(onNavigate).toHaveBeenCalledWith('/settings/community')
  })
})
