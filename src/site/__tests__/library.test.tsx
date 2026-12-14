import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { Router } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import { SiteApp } from './site-app-warm'
import { add, defineMod, getModSystemSnapshot, registerMod, resetPartsRegistry } from '../slots/registry'
import { resetSiteExtensionsForTest } from '../courses'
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
})

afterEach(() => {
  cleanup()
  resetPartsRegistry()
  vi.restoreAllMocks()
})

describe('Installed and Library v3: left-side groups, bundles, and manageable lesson tiles', () => {
  it('shows All Lessons, Subjects, and two demo Bundles on the left and lesson 3D tiles on the right', () => {
    renderLibrary({}, '/installed')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Installed')

    const sidebar = screen.getByTestId('installed-sidebar')
    expect(within(sidebar).getByTestId('sidebar-group-all')).toBeTruthy()
    expect(within(sidebar).getByTestId('sidebar-subject-math')).toBeTruthy()
    expect(within(sidebar).getByTestId('sidebar-bundle-bundle-math-friday').textContent).toContain(
      "Study Kit for Friday's Math Test",
    )
    expect(within(sidebar).getByTestId('sidebar-bundle-bundle-waves-motion').textContent).toContain(
      'Waves and Motion Lab Pack',
    )

    const buttons = screen.getAllByTestId('library-course-card')
    expect(buttons.length).toBeGreaterThan(3)
    for (const button of buttons) {
      expect(button.tagName).toBe('BUTTON')
      expect(button.querySelector('.sx-course-tile-thumb')).toBeTruthy()
      expect(button.querySelector('.sx-course-tile-name')?.textContent).toBeTruthy()
    }

    // Swapping to a Subject filters the right pane
    const allCount = buttons.length
    fireEvent.click(within(sidebar).getByTestId('sidebar-subject-math'))
    expect(screen.getAllByTestId('library-course-card').length).toBeLessThan(allCount)

    // Swapping to a Bundle shows the bundle header and its lessons
    fireEvent.click(within(sidebar).getByTestId('sidebar-bundle-bundle-math-friday'))
    expect(screen.getByTestId('bundle-pane-bundle-math-friday')).toBeTruthy()
    expect(screen.getByTestId('bundle-start-btn')).toBeTruthy()
  })

  it('renders an empty Library calmly with Add a Lesson and no filter', () => {
    const { onNavigate } = renderLibrary({ samplesOverride: false })
    const empty = screen.getByTestId('library-empty')
    expect(within(empty).getByText('No Lessons Yet')).toBeTruthy()
    expect(screen.queryByTestId('library-controls-row')).toBeNull()
    fireEvent.click(screen.getByTestId('library-add-course'))
    expect(onNavigate).toHaveBeenCalledWith('/add')
  })
})

describe('Installed and Library v3: search, filter, and Community All Lessons', () => {
  it('ignores case and accents, says when nothing matches, and clears back', () => {
    renderLibrary()
    fireEvent.click(screen.getByTestId('library-search-toggle'))
    const input = screen.getByTestId('library-search-input') as HTMLInputElement
    expect(input.placeholder).toBe('Search Lessons')

    fireEvent.change(input, { target: { value: 'cÍrcuits' } })
    const shown = screen.getAllByTestId('library-course-card')
    expect(shown).toHaveLength(1)
    expect(shown[0]!.textContent).toContain('Circuits That Decide')

    fireEvent.change(input, { target: { value: 'zzzz no such lesson' } })
    expect(screen.getByTestId('library-nothing-found').textContent).toContain('Nothing Matches')
    fireEvent.click(screen.getByTestId('library-clear-filter'))
    expect(screen.getAllByTestId('library-course-card').length).toBeGreaterThan(1)
  })

  it('narrows by subject from the menu and by progress from the strip', () => {
    renderLibrary()
    const all = screen.getAllByTestId('library-course-card').length

    fireEvent.click(screen.getByTestId('library-menu-trigger'))
    fireEvent.click(screen.getByTestId('library-subject-Math'))
    expect(screen.getAllByTestId('library-course-card').length).toBeLessThan(all)

    fireEvent.click(screen.getByTestId('library-subject-clear'))
    expect(screen.getAllByTestId('library-course-card').length).toBe(all)

    const finished = screen.getAllByRole('tab').find(tab => tab.textContent === 'Finished')
    if (finished) {
      fireEvent.click(finished)
      for (const button of screen.getAllByTestId('library-course-card')) {
        expect(button.className).toContain('is-finished')
      }
    }
  })

  it('switches to All Lessons (Community Page) cleanly on Installed and on /others alias', () => {
    const onNavigate = vi.fn()
    const onNotice = vi.fn()
    renderLibrary({ onNavigate, onNotice }, '/others')

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Installed')
    expect(screen.getByTestId('library-installed-list')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'All Lessons' }))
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

describe('Library v3: Accolades', () => {
  it('opens Accolades from Library with cards that flip open and no unnecessary arrows when rows do not overflow', () => {
    renderLibrary()
    fireEvent.click(screen.getByTestId('library-accolades'))
    const sheet = screen.getByTestId('accolades-sheet')
    expect(within(sheet).getByTestId('accolades-row-topic-math')).toBeTruthy()
    expect(within(sheet).queryByTestId('accolades-arrows-topic-math')).toBeNull()
    const card = within(sheet).getByTestId('accolades-card-sample-counting-arrangements')
    expect(card.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(card)
    expect(card.getAttribute('aria-pressed')).toBe('true')
    fireEvent.keyDown(card, { key: 'Enter' })
    expect(card.getAttribute('aria-pressed')).toBe('false')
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

    renderLibrary()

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
