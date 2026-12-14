import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { Router } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import { SiteApp } from './site-app-warm'
import { add, defineMod, getModSystemSnapshot, registerMod, resetPartsRegistry } from '../slots/registry'
import { resetSiteExtensionsForTest } from '../courses'
import { LibraryPage, type LibraryPageProps } from '../library/LibraryPage'

/*
 * The Library in v3 (EXPERIENCE.md section 6, owner 12-13): On My Own the Library is shelves
 * by subject; Others (With My School) keeps Installed and All Courses, and All Courses is a
 * way out to the community site. The filter is the original's: the progress strip and the
 * Subject and Order menu, both kept in the address. Checked here: shelves, search that ignores
 * case and accents, narrowing, a calm empty Library, Others, opening a course, and extension
 * slots that cannot break the page.
 */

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

function renderLibrary(props: Partial<LibraryPageProps> = {}) {
  const loc = memoryLocation({ path: '/library', record: true })
  const onNavigate = props.onNavigate ?? vi.fn((path: string) => loc.navigate(path))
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

describe('Library v3: shelves of installed courses as 3D buttons', () => {
  it('shows each course as one button on its subject shelf, and no count anywhere', () => {
    renderLibrary()
    const shelves = screen.getByTestId('library-shelves')
    expect(within(shelves).getByTestId('library-shelf-math')).toBeTruthy()
    const titles = within(shelves).getAllByRole('heading', { level: 2 }).map(h => h.textContent)
    expect(titles[0]).toBe('Math')
    const buttons = within(shelves).getAllByTestId('library-course-card')
    expect(buttons.length).toBeGreaterThan(3)
    for (const button of buttons) {
      expect(button.tagName).toBe('BUTTON')
      expect(button.querySelector('.sx-course-tile-thumb')).toBeTruthy()
      expect(button.querySelector('.sx-course-tile-name')?.textContent).toBeTruthy()
    }
    expect(screen.queryByTestId('library-count')).toBeNull()
    expect(screen.queryByTestId('library-tab-switch')).toBeNull()
  })

  it('renders an empty Library calmly with one way to add a course, and no filter', () => {
    const { onNavigate } = renderLibrary({ samplesOverride: false })
    const empty = screen.getByTestId('library-empty')
    expect(within(empty).getByText('No Courses Yet')).toBeTruthy()
    expect(screen.queryByTestId('library-controls-row')).toBeNull()
    fireEvent.click(screen.getByTestId('library-add-course'))
    expect(onNavigate).toHaveBeenCalledWith('/add')
  })
})

describe('Library v3: search and filter narrow in place', () => {
  it('ignores case and accents, says when nothing matches, and clears back', () => {
    renderLibrary()
    fireEvent.click(screen.getByTestId('library-search-toggle'))
    const input = screen.getByTestId('library-search-input') as HTMLInputElement
    expect(input.placeholder).toBe('Search Library')

    fireEvent.change(input, { target: { value: 'cÍrcuits' } })
    const shown = screen.getAllByTestId('library-course-card')
    expect(shown).toHaveLength(1)
    expect(shown[0]!.textContent).toContain('Circuits That Decide')

    fireEvent.change(input, { target: { value: 'zzzz no such course' } })
    expect(screen.getByTestId('library-nothing-found').textContent).toContain('Nothing Matches')
    fireEvent.click(screen.getByTestId('library-clear-filter'))
    expect(screen.getAllByTestId('library-course-card').length).toBeGreaterThan(1)
  })

  it('narrows by subject from the original menu and by progress from the strip', () => {
    renderLibrary()
    const all = screen.getAllByTestId('library-course-card').length

    fireEvent.click(screen.getByTestId('library-menu-trigger'))
    fireEvent.click(screen.getByTestId('library-subject-Math'))
    expect(screen.getByTestId('library-shelf-math')).toBeTruthy()
    expect(screen.queryByTestId('library-shelf-computing')).toBeNull()
    expect(screen.getAllByTestId('library-course-card').length).toBeLessThan(all)

    fireEvent.click(screen.getByTestId('library-subject-clear'))
    expect(screen.getAllByTestId('library-course-card').length).toBe(all)

    const finished = screen.getAllByRole('tab').find(tab => tab.textContent === 'Finished')
    if (finished) {
      fireEvent.click(finished)
      for (const button of screen.getAllByTestId('library-course-card')) expect(button.className).toContain('is-finished')
    }
  })

  it('on Others, keeps Installed and All Courses, and All Courses is a way out to the community site', () => {
    const loc = memoryLocation({ path: '/others', record: true })
    const onNavigate = vi.fn()
    const onNotice = vi.fn()
    render(
      <Router hook={loc.hook}>
        <LibraryPage
          searchValue=""
          onSearchChange={vi.fn()}
          onNavigate={onNavigate}
          onSearchAllOfSyntax={vi.fn()}
          samplesOverride={true}
          onNotice={onNotice}
        />
      </Router>,
    )
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Others')
    expect(screen.getByTestId('library-installed-list')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'All Courses' }))
    expect(screen.queryAllByTestId('library-course-card')).toHaveLength(0)
    expect(screen.queryByTestId('library-search-toggle')).toBeNull()
    fireEvent.click(screen.getByTestId('library-open-community'))
    expect(onNotice).toHaveBeenCalled()
    fireEvent.click(screen.getByTestId('library-add-course'))
    expect(onNavigate).toHaveBeenCalledWith('/add')
  })

  it('opens the Course page from a course button inside the site', () => {
    const { hook } = memoryLocation({ path: '/library' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)
    fireEvent.click(screen.getAllByTestId('library-course-card')[0]!)
    const libraryPane = screen.getByTestId('page-library').closest('[data-keepalive-tab="library"]')
    expect(libraryPane?.hasAttribute('hidden')).toBe(true)
    expect(screen.getByTestId('page-course')).toBeTruthy()
  })
})

describe('Library v3: Accolades', () => {
  it('opens Accolades from the Library, with rows by topic and cards that start closed and flip open', () => {
    renderLibrary()
    fireEvent.click(screen.getByTestId('library-accolades'))
    const sheet = screen.getByTestId('accolades-sheet')
    expect(within(sheet).getByTestId('accolades-row-topic-math')).toBeTruthy()
    const card = within(sheet).getByTestId('accolades-card-sample-counting-arrangements')
    expect(card.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(card)
    expect(card.getAttribute('aria-pressed')).toBe('true')
    fireEvent.keyDown(card, { key: 'Enter' })
    expect(card.getAttribute('aria-pressed')).toBe('false')
  })
})

describe('Library v3: extension slots', () => {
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
