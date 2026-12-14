import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { Router } from 'wouter'
import { memoryLocation } from 'wouter/memory-location'
import { SiteApp } from './site-app-warm'
import { add, defineMod, getModSystemSnapshot, registerMod, resetPartsRegistry } from '../slots/registry'
import { resetSiteExtensionsForTest } from '../courses'
import { LibraryPage, type LibraryPageProps } from '../library/LibraryPage'

/*
 * The Library in v3 (EXPERIENCE.md section 6): Installed and All Courses, shelves by topic,
 * a compact Search Library, and one Filter (Topic, Hide Finished). The old grid with counts,
 * the state strip and the order menu are gone by design (principle 5: no counts, nothing
 * stacked twice); what they promised that still exists is checked here: search that ignores
 * case and accents, narrowing, a calm empty Library, opening a course, and extension slots
 * that cannot break the page.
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

describe('Library v3: installed courses as 3D buttons', () => {
  it('shows each installed course as one button with its picture and name, and no count anywhere', () => {
    renderLibrary()
    const list = screen.getByTestId('library-installed-list')
    const buttons = within(list).getAllByTestId('library-course-card')
    expect(buttons.length).toBeGreaterThan(3)
    for (const button of buttons) {
      expect(button.tagName).toBe('BUTTON')
      expect(button.querySelector('.sx-v3-lib-thumb')).toBeTruthy()
      expect(button.querySelector('.sx-v3-lib-name')?.textContent).toBeTruthy()
    }
    expect(screen.queryByTestId('library-count')).toBeNull()
    expect(document.querySelector('.sx-count-mark')).toBeNull()
  })

  it('renders an empty Library calmly with one way to browse, and no Add a Course duplicate', () => {
    renderLibrary({ samplesOverride: false })
    const empty = screen.getByTestId('library-empty')
    expect(within(empty).getByText('No Courses Yet')).toBeTruthy()
    expect(within(empty).getByRole('button', { name: 'Browse All Courses' })).toBeTruthy()
    expect(screen.queryAllByRole('button', { name: 'Add a Course' })).toHaveLength(0)
    fireEvent.click(screen.getByTestId('library-browse-all'))
    expect(screen.getByTestId('library-all-shelves')).toBeTruthy()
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
    fireEvent.click(screen.getByRole('button', { name: 'Clear Filter' }))
    expect(screen.getAllByTestId('library-course-card').length).toBeGreaterThan(1)
  })

  it('narrows by topic and by Hide Finished from one Filter button', () => {
    renderLibrary()
    const all = screen.getAllByTestId('library-course-card').length

    fireEvent.click(screen.getByTestId('library-filter-btn'))
    fireEvent.click(screen.getByTestId('filter-hide-finished'))
    const unfinished = screen.getAllByTestId('library-course-card')
    expect(unfinished.length).toBeLessThan(all)
    for (const button of unfinished) expect(button.className).not.toContain('is-finished')

    fireEvent.click(screen.getByTestId('filter-topic-math'))
    const math = screen.queryAllByTestId('library-course-card')
    expect(math.length).toBeLessThanOrEqual(unfinished.length)
    expect(screen.getByTestId('library-filter-btn').getAttribute('aria-pressed')).toBe('true')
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
