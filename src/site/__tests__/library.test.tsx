import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { Router } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import { SiteApp } from './site-app-warm'
import { add, defineMod, getModSystemSnapshot, registerMod, resetPartsRegistry } from '../slots/registry'
import { markCourseLessonFinished, resetSiteExtensionsForTest } from '../courses'
import { resetStudentStoreForTest } from '../v3/studentStore'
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

describe('Installed and Library v3: Bundles-first 340px rail, standing words, and Finished folder (R7, R8, R14)', () => {
  it('shows Bundles first with maker faces and standing words, then Subjects and Everything, with no H1 heading', () => {
    renderLibrary({}, '/installed')
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()

    const sidebar = screen.getByTestId('installed-sidebar')
    const bundleMath = within(sidebar).getByTestId('sidebar-bundle-bundle-math-friday')
    const bundleWaves = within(sidebar).getByTestId('sidebar-bundle-bundle-waves-motion')
    const bundleAi = within(sidebar).getByTestId('sidebar-bundle-bundle-ai-practice')

    expect(bundleMath.textContent).toContain("Study Kit for Friday's Math Test")
    expect(bundleMath.textContent).toContain('Teacher A')
    expect(bundleMath.textContent).toContain('Official')

    expect(bundleWaves.textContent).toContain('Waves and Motion Lab Pack')
    expect(bundleWaves.textContent).toContain('Student A')
    expect(bundleWaves.textContent).toContain('Community')

    expect(bundleAi.textContent).toContain('Quick Practice Draft')
    expect(bundleAi.textContent).toContain('Made With AI')

    // Bundles appear before Subjects, and Everything appears last
    const subjectMath = within(sidebar).getByTestId('sidebar-subject-math')
    const everything = within(sidebar).getByTestId('sidebar-group-all')
    expect(bundleMath.compareDocumentPosition(subjectMath) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(subjectMath.compareDocumentPosition(everything) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    // Arrival on /installed selects the first bundle with its hero and Start button
    expect(screen.getByTestId('bundle-pane-bundle-math-friday')).toBeTruthy()
    expect(screen.getByTestId('bundle-start-btn')).toBeTruthy()

    // Swapping to Everything shows active lessons
    fireEvent.click(everything)
    const allCount = screen.getAllByTestId('library-course-card').length
    expect(allCount).toBeGreaterThan(3)

    // Swapping to a Subject with unfinished lessons (Science) narrows lessons
    const subjectScience = within(sidebar).getByTestId('sidebar-subject-science')
    fireEvent.click(subjectScience)
    expect(screen.getAllByTestId('library-course-card').length).toBeLessThan(allCount)
  })

  it('opens AI lessons on Preview with Start Lesson and Not What I Wanted (Remove / Change It in Create)', () => {
    const onNavigate = vi.fn()
    renderLibrary({ onNavigate }, '/installed')

    fireEvent.click(screen.getByTestId('sidebar-bundle-bundle-ai-practice'))
    expect(screen.getByTestId('bundle-standing-pill').textContent).toContain('Made With AI')

    const firstRow = screen.getAllByTestId('library-course-card')[0]!
    expect(firstRow.textContent).toContain('Preview')
    fireEvent.click(firstRow)

    const sheet = screen.getByTestId('ai-preview-sheet')
    expect(within(sheet).getByTestId('ai-preview-pill').textContent).toContain('Made With AI')
    expect(within(sheet).getByTestId('ai-preview-start')).toBeTruthy()

    // Not What I Wanted reveals Change It in Create and Remove
    fireEvent.click(within(sheet).getByTestId('ai-preview-not-wanted'))
    expect(within(sheet).getByTestId('ai-preview-edit-create')).toBeTruthy()
    expect(within(sheet).getByTestId('ai-preview-remove')).toBeTruthy()

    // Start Lesson launches the lesson
    fireEvent.click(within(sheet).getByTestId('ai-preview-start'))
    expect(onNavigate).toHaveBeenCalledWith(expect.stringMatching(/^\/course\//))
  })

  it('moves finished lessons into a closed Finished folder in Everything/Subjects, and shrinks finished rows in Bundles (R8)', () => {
    // Finish all 4 lessons of Counting Arrangements
    markCourseLessonFinished('sample-counting-arrangements', 'how-many-lunches', 4)
    markCourseLessonFinished('sample-counting-arrangements', 'does-the-lineup-change', 4)
    markCourseLessonFinished('sample-counting-arrangements', 'how-many-teams', 4)
    markCourseLessonFinished('sample-counting-arrangements', 'paths-across-the-grid', 4)

    renderLibrary({}, '/library')
    // Active list should not contain the finished lesson; Finished folder sits closed at the bottom
    const activeIds = screen.getAllByTestId('library-course-card').map(el => el.getAttribute('data-course-id'))
    expect(activeIds).not.toContain('sample-counting-arrangements')

    expect(screen.queryByTestId('installed-finished-list')).toBeNull()
    fireEvent.click(screen.getByTestId('installed-finished-toggle'))
    expect(screen.getByTestId('finished-row-sample-counting-arrangements')).toBeTruthy()

    // Inside the bundle, Counting Arrangements stays in numbered position #1 as a compact done row
    fireEvent.click(screen.getByTestId('sidebar-bundle-bundle-math-friday'))
    expect(screen.getByTestId('finished-row-sample-counting-arrangements').textContent).toContain('1.')
  })

  it('renders an empty Library calmly with Add a Lesson and no Browse All in On My Own mode', () => {
    const { onNavigate } = renderLibrary({ samplesOverride: false }, '/library')
    const empty = screen.getByTestId('library-empty')
    expect(within(empty).getByText('Nothing Installed Yet')).toBeTruthy()
    expect(screen.queryByTestId('library-tab-switch')).toBeNull()
    fireEvent.click(screen.getByTestId('library-add-course'))
    expect(onNavigate).toHaveBeenCalledWith('/add')
  })
})

describe('Installed and Library v3: search and Browse All (With My School only)', () => {
  it('ignores case and accents, says when nothing matches, and clears back', () => {
    renderLibrary({}, '/library')
    fireEvent.click(screen.getByTestId('library-search-toggle'))
    const input = screen.getByTestId('library-search-input') as HTMLInputElement
    expect(input.placeholder).toBe('Search Lessons')

    fireEvent.change(input, { target: { value: 'cÍrcuits' } })
    const shown = screen.getAllByTestId('library-course-card')
    expect(shown).toHaveLength(1)
    expect(shown[0]!.textContent).toContain('Circuits That Decide')

    fireEvent.change(input, { target: { value: 'zzzz no such lesson' } })
    expect(screen.getByTestId('library-nothing-found').textContent).toContain('Nothing Called That')
    fireEvent.click(screen.getByTestId('library-clear-filter'))
    expect(screen.getAllByTestId('library-course-card').length).toBeGreaterThan(1)
  })

  it('shows Browse All only in With My School mode (/installed and /others), never in On My Own (/library)', () => {
    const onNavigate = vi.fn()
    const onNotice = vi.fn()
    renderLibrary({ onNavigate, onNotice }, '/others')

    expect(screen.getByTestId('library-tab-switch')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Browse All' }))
    expect(screen.getByTestId('library-community')).toBeTruthy()
    expect(screen.queryByTestId('library-search-toggle')).toBeNull()
    fireEvent.click(screen.getByTestId('library-open-community'))
    expect(onNotice).toHaveBeenCalled()
    fireEvent.click(screen.getByTestId('library-add-course'))
    expect(onNavigate).toHaveBeenCalledWith('/add')
  })

  it('opens the lesson page from a tile inside the site', () => {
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

    const onNavigate = vi.fn()
    renderLibrary({ onNavigate }, '/library')

    const accBtn = screen.getByTestId('library-accolades')
    // R6: icon key with no text or count inside
    expect(accBtn.textContent?.trim()).toBe('')
    expect(accBtn.getAttribute('title')).toBe('Accolades')

    fireEvent.click(accBtn)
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

describe('Library v3: extension slots', () => {
  it('isolates throwing entries in library.before-grid and library.card.badge without breaking Installed', () => {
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
