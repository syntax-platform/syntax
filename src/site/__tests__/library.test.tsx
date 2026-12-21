import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { Router } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import { saveCourses, SiteWithCourses } from './testCourses'
import { add, defineMod, getModSystemSnapshot, registerMod, resetPartsRegistry } from '../slots/registry'
import { markCourseLessonFinished, readCourseProgress, resetSiteExtensionsForTest } from '../courses'
import { AccoladesSheet } from '../accolades/AccoladesSheet'
import { CommunitySection } from '../settings/tabs/CommunitySection'
import type { SettingsPageProps } from '../settings/tabs/SettingsPage'
import { LibraryPage, type LibraryPageProps } from '../library/LibraryPage'
import { arrangeYours, isJustMadeAiCourse, type YourLesson } from '../library/yours'
import { NO_FILTERS } from '../library/useLibraryVisit'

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

function renderLibrary(props: Partial<LibraryPageProps> = {}, path = '/library', withCourses = true) {
  if (withCourses) saveCourses()
  const loc = memoryLocation({ path, record: true })
  const onNavigate = props.onNavigate ?? vi.fn((next: string) => loc.navigate(next))
  render(
    <Router hook={loc.hook}>
      <LibraryPage
        searchValue=""
        onSearchChange={vi.fn()}
        onNavigate={onNavigate}
        onSearchAllOfSyntax={vi.fn()}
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
    saveCourses()
    markCourseLessonFinished('sample-boolean-circuits', 'flip-the-wire', 8)
    const onNotice = vi.fn()
    renderLibrary({ onNotice }, '/library', false)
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
    const { onNavigate } = renderLibrary({}, '/library', false)
    expect(within(screen.getByTestId('library-empty')).getByText('No Courses Yet')).toBeTruthy()
    // Nothing to search, filter or sort, so no controls for it.
    expect(screen.queryByTestId('library-search-input')).toBeNull()
    expect(screen.queryByTestId('library-sort')).toBeNull()
    fireEvent.click(screen.getByTestId('library-browse-community'))
    expect(onNavigate).toHaveBeenCalledWith('/settings/community')
  })

  it('a few courses still stack vertically in hierarchy with no tools; from seven, the tools come back', () => {
    const saveSome = (count: number) => {
      const courses = Array.from({ length: count }, (_, i) => ({
        id: `few-${i}`, kind: 'course', name: `Course ${i}`, enabled: true, installedAt: 1_700_000_000_000 - i,
        lessons: [{ id: 'l1', name: 'One', pages: [] }, { id: 'l2', name: 'Two', pages: [] }],
      }))
      localStorage.setItem('syntax.site.extensions.v1', JSON.stringify(courses))
      localStorage.setItem('syntax.site.progress.v1', JSON.stringify({ 'few-0': { completedLessonIds: ['l1'], lastOpenedAt: 1_700_000_000_000 } }))
    }

    saveSome(2)
    renderLibrary({}, '/library', false)
    const list = screen.getByTestId('library-installed-list')
    expect(list.className).toContain('sx-library-groups')
    expect(list.className).not.toContain('sx-library-together')
    const continueGroup = screen.getByTestId('library-group-in-progress')
    const notStartedGroup = screen.getByTestId('library-group-not-started')
    expect(continueGroup.compareDocumentPosition(notStartedGroup) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(continueGroup).getByTestId('library-last-played-badge').textContent).toBe('Last Played')
    expect(screen.queryByTestId('library-search-input')).toBeNull()
    expect(screen.queryByTestId('library-filter')).toBeNull()
    expect(screen.getByTestId('library-browse-all')).toBeTruthy()
    cleanup()
    resetSiteExtensionsForTest()

    saveSome(7)
    renderLibrary({}, '/library', false)
    expect(screen.getByTestId('library-installed-list').className).toContain('sx-library-groups')
    expect(screen.getByTestId('library-search-input')).toBeTruthy()
    expect(screen.getByTestId('library-official-only').getAttribute('aria-label')).toBe('Official Only')
  })

  it('surfaces a course just made with AI first in Just Made without duplicating it, and marks only the most recently played Continue course as Last Played', () => {
    const now = Date.now()
    const courses = [
      {
        id: 'ai-fresh',
        kind: 'course',
        name: 'Linear Algebra With Claude',
        author: 'Made with AI',
        enabled: true,
        installedAt: now - 60_000,
        lessons: [{ id: 'l1', name: 'Vectors', pages: [] }, { id: 'l2', name: 'Matrices', pages: [] }],
      },
      {
        id: 'played-latest',
        kind: 'course',
        name: 'Played Latest',
        author: 'Syntax',
        enabled: true,
        installedAt: now - 10 * 86_400_000,
        lessons: [{ id: 'l1', name: 'One', pages: [] }, { id: 'l2', name: 'Two', pages: [] }],
      },
      {
        id: 'played-older',
        kind: 'course',
        name: 'Played Earlier',
        author: 'Syntax',
        enabled: true,
        installedAt: now - 20 * 86_400_000,
        lessons: [{ id: 'l1', name: 'One', pages: [] }, { id: 'l2', name: 'Two', pages: [] }],
      },
      {
        id: 'not-started-one',
        kind: 'course',
        name: 'Not Started Yet',
        author: 'Syntax',
        enabled: true,
        installedAt: now - 15 * 86_400_000,
        lessons: [{ id: 'l1', name: 'One', pages: [] }],
      },
    ]
    localStorage.setItem('syntax.site.extensions.v1', JSON.stringify(courses))
    localStorage.setItem(
      'syntax.site.progress.v1',
      JSON.stringify({
        'played-latest': { completedLessonIds: ['l1'], lastOpenedAt: now - 5_000 },
        'played-older': { completedLessonIds: ['l1'], lastOpenedAt: now - 500_000 },
      }),
    )

    renderLibrary({}, '/library', false)

    const justMadeGroup = screen.getByTestId('library-group-just-made')
    const continueGroup = screen.getByTestId('library-group-in-progress')
    const notStartedGroup = screen.getByTestId('library-group-not-started')

    // Order: Just Made -> Continue -> Not Started
    expect(justMadeGroup.compareDocumentPosition(continueGroup) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(continueGroup.compareDocumentPosition(notStartedGroup) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    // Just Made contains the AI course with badge, and it is not duplicated anywhere else.
    expect(within(justMadeGroup).getAllByTestId('library-course-card')).toHaveLength(1)
    expect(within(justMadeGroup).getByTestId('library-just-made-badge').textContent).toBe('Just Made')
    expect(screen.getAllByTestId('library-course-card')).toHaveLength(4)
    expect(within(notStartedGroup).queryByText('Linear Algebra With Claude')).toBeNull()

    // Only the single most recently played course in Continue gets the Last Played badge and lead marker.
    const continueCards = within(continueGroup).getAllByTestId('library-course-card')
    expect(continueCards).toHaveLength(2)
    expect(continueCards[0]!.getAttribute('data-course-id')).toBe('played-latest')
    expect(continueCards[0]!.getAttribute('data-large')).toBe('true')
    expect(continueCards[0]!.getAttribute('aria-label')).toContain('Last played.')
    expect(within(continueGroup).getAllByTestId('library-last-played-badge')).toHaveLength(1)
    expect(continueCards[0]!.closest('.sx-library-item')?.getAttribute('data-last-played')).toBe('true')
    expect(continueCards[1]!.closest('.sx-library-item')?.hasAttribute('data-last-played')).toBe(false)
  })

  it('arrangeYours keeps finished or older opened AI courses out of Just Made', () => {
    const now = 1_800_000_000_000
    const makeLesson = (id: string, overrides: Partial<YourLesson['course']> & { madeWithAi?: boolean } = {}): YourLesson => {
      const { madeWithAi = true, ...courseOverrides } = overrides
      return {
        site: { id, name: id } as YourLesson['site'],
        origin: 'you',
        madeWithAi,
        course: {
          id,
          name: id,
          subject: 'Math',
          author: madeWithAi ? 'Made with AI' : 'Syntax',
          completedLessons: 0,
          totalLessons: 2,
          hasOpenedLesson: false,
          lastOpenedAt: null,
          addedAt: now - 1_000,
          finishedAt: null,
          hue: 'blue',
          art: 'slope',
          ...courseOverrides,
        },
      }
    }

    const recentUnopened = makeLesson('ai-new-unopened', { addedAt: now - 1_000, hasOpenedLesson: false })
    const recentOpened = makeLesson('ai-new-opened', { addedAt: now - 2 * 86_400_000, hasOpenedLesson: true, completedLessons: 1, lastOpenedAt: now - 10_000 })
    const oldUnopened = makeLesson('ai-old-unopened', { addedAt: now - 20 * 86_400_000, hasOpenedLesson: false })
    const oldOpened = makeLesson('ai-old-opened', { addedAt: now - 20 * 86_400_000, hasOpenedLesson: true, completedLessons: 1, lastOpenedAt: now - 20_000 })
    const recentFinished = makeLesson('ai-finished', { addedAt: now - 1_000, hasOpenedLesson: true, completedLessons: 2, totalLessons: 2, finishedAt: now - 500 })

    expect(isJustMadeAiCourse(recentUnopened, now)).toBe(true)
    expect(isJustMadeAiCourse(recentOpened, now)).toBe(true)
    expect(isJustMadeAiCourse(oldUnopened, now)).toBe(true)
    expect(isJustMadeAiCourse(oldOpened, now)).toBe(false)
    expect(isJustMadeAiCourse(recentFinished, now)).toBe(false)

    const arranged = arrangeYours({
      lessons: [recentUnopened, recentOpened, oldUnopened, oldOpened, recentFinished],
      filters: NO_FILTERS,
      query: '',
      order: 'active',
      now,
      onChoose: vi.fn(),
    })

    expect(arranged.groups.map(group => group.state)).toEqual(['just-made', 'in-progress', 'finished'])
    expect(arranged.groups[0]!.lessons.map(lesson => lesson.course.id)).toEqual(['ai-new-unopened', 'ai-new-opened', 'ai-old-unopened'])
    expect(arranged.groups[1]!.lessons.map(lesson => lesson.course.id)).toEqual(['ai-old-opened'])
    expect(arranged.groups[2]!.lessons.map(lesson => lesson.course.id)).toEqual(['ai-finished'])
  })

  it('an old Community link on the Library opens Community in Settings', () => {
    const { hook } = memoryLocation({ path: '/library?view=community' })
    render(<SiteWithCourses channelOverride="dev" routerHook={hook} />)
    expect(screen.getByTestId('settings-community')).toBeTruthy()
  })

  it('Community, in Settings, opens on Discover, narrows Courses by subject, searches as you type, and opens a course on its page', () => {
    const onNavigate = vi.fn()
    const { unmount } = render(<CommunitySection {...({} as SettingsPageProps)} path="/settings/community" onNavigate={onNavigate} />)
    expect(screen.getByTestId('community-featured-sample-boolean-circuits')).toBeTruthy()
    // A subject on Discover opens Courses at that subject's own address.
    fireEvent.click(screen.getByTestId('community-subject-Math'))
    expect(onNavigate).toHaveBeenCalledWith('/settings/community/courses/Math')
    unmount()
    render(<CommunitySection {...({} as SettingsPageProps)} path="/settings/community/courses/Math" onNavigate={onNavigate} />)
    expect(screen.getByTestId('community-chip-Math').getAttribute('aria-pressed')).toBe('true')
    expect(screen.queryByTestId('community-course-sample-boolean-circuits')).toBeNull()
    fireEvent.click(screen.getByTestId('community-chip-all'))
    fireEvent.change(screen.getByTestId('community-search'), { target: { value: 'zzzz no such course' } })
    fireEvent.click(screen.getByTestId('community-clear'))
    const card = screen.getByTestId('community-course-sample-boolean-circuits')
    expect(within(card).getByLabelText('Official')).toBeTruthy()
    fireEvent.click(card)
    expect(onNavigate).toHaveBeenCalledWith('/settings/community/course/sample-boolean-circuits')
  })

  it('opens the lesson page from a cover inside the site', () => {
    const { hook } = memoryLocation({ path: '/library' })
    render(<SiteWithCourses channelOverride="dev" routerHook={hook} />)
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
    saveCourses()
    render(<AccoladesSheet open={true} onClose={vi.fn()} onNavigate={vi.fn()} />)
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
