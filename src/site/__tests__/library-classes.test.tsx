import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { setAccountChannel, startDemo, leaveDemo } from '../account/accountState'
import { resetLibraryDemoForTest } from '../library/shelfData'
import { SiteApp } from './site-app-warm'

function mockMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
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
  resetLibraryDemoForTest()
  window.scrollTo = vi.fn()
})

afterEach(() => {
  cleanup()
  leaveDemo('test-cleanup')
  resetLibraryDemoForTest()
  vi.restoreAllMocks()
})

describe('Library with Classes (3D tiles, school tabs, collector card accolades, Add School flow)', () => {
  it('shows 3D top bar tabs for Classes and each school, swaps to Full Library, and never locks school courses', async () => {
    setAccountChannel('dev')
    startDemo('test')

    const loc = memoryLocation({ path: '/library', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />)

    await waitFor(() => {
      expect(screen.getByTestId('library-tab-classes')).toBeTruthy()
    })

    // Top bar has Classes + all three placeholder schools, with NO count badge
    expect(screen.getByTestId('library-tab-school-example-academy')).toBeTruthy()
    expect(screen.getByTestId('library-tab-school-example-tutoring')).toBeTruthy()
    expect(screen.getByTestId('library-tab-school-example-coding-club')).toBeTruthy()
    expect(screen.queryByTestId('library-count')).toBeNull()

    // Add a Class sits right beside Add Course in the same pair container
    const addPair = screen.getByTestId('library-add-pair')
    expect(within(addPair).getByTestId('library-add-class')).toBeTruthy()
    expect(within(addPair).getByTestId('library-add-course')).toBeTruthy()

    // Compact Library search is open in compact mode with "Search Library" placeholder
    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    expect(searchInput.placeholder).toBe('Search Library')
    expect(deskBar.querySelector('.sx-search-field-shell.is-compact-library')).toBeTruthy()

    // Click Example Academy tab: courses are visible in full colour on raised 3D CourseTiles, never locked/disabled
    fireEvent.click(screen.getByTestId('library-tab-school-example-academy'))
    await waitFor(() => {
      expect(screen.getByTestId('school-library-example-academy')).toBeTruthy()
    })
    const schoolGrid = screen.getByTestId('school-courses-grid')
    const schoolTiles = schoolGrid.querySelectorAll('a.sx-course-tile')
    expect(schoolTiles.length).toBeGreaterThan(3)
    for (const tile of Array.from(schoolTiles)) {
      expect(tile.getAttribute('aria-disabled')).toBeNull()
    }

    // Swap to Full Library via the dedicated 3D button (not settings), then Hide Finished
    fireEvent.click(screen.getByTestId('library-swap-full-library'))
    await waitFor(() => {
      expect(screen.getByTestId('library-full-view')).toBeTruthy()
    })
    const beforeHide = screen.getAllByTestId('library-course-card').length
    const hideBtn = screen.getByTestId('library-hide-finished')
    fireEvent.click(hideBtn)
    await waitFor(() => {
      expect(screen.getAllByTestId('library-course-card').length).toBeLessThan(beforeHide)
    })
    expect(screen.getByTestId('library-hide-finished').textContent).toContain('Show Finished')
  })

  it('opens Add a Class (School + Tick Classes) by code or link, reveals Past Classes, and links Earned Cards to Profile Collection', async () => {
    setAccountChannel('dev')
    startDemo('test')

    const loc = memoryLocation({ path: '/library', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} preloadLibraryOnIdle={false} />)

    await waitFor(() => {
      expect(screen.getByTestId('library-classes-view')).toBeTruthy()
    })

    // Past Classes fold expands to show Math 8
    expect(screen.queryByTestId('past-classes-grid')).toBeNull()
    fireEvent.click(screen.getByTestId('past-classes-toggle'))
    expect(screen.getByTestId('past-classes-grid')).toBeTruthy()
    expect(screen.getByTestId('class-tile-math-8')).toBeTruthy()

    // Earned Cards Carousel shows collector accolades and compact icon navigates to Profile Collection
    expect(screen.getByTestId('earned-cards-carousel')).toBeTruthy()
    fireEvent.click(screen.getByTestId('library-cards-collection-icon'))
    await waitFor(() => {
      expect(screen.getByTestId('profile-card-collection')).toBeTruthy()
    })

    // Return to Classes and test Add a Class flow via join code
    loc.navigate('/classes')
    await waitFor(() => {
      expect(screen.getByTestId('library-add-class')).toBeTruthy()
    })
    fireEvent.click(screen.getByTestId('library-add-class'))
    await waitFor(() => {
      expect(screen.getByTestId('add-class-step-school')).toBeTruthy()
    })

    const codeInput = screen.getByTestId('add-class-code-input')
    fireEvent.change(codeInput, { target: { value: 'ACADEMY' } })
    fireEvent.click(screen.getByTestId('add-class-code-submit'))

    await waitFor(() => {
      expect(screen.getByTestId('add-class-step-classes')).toBeTruthy()
    })
    fireEvent.click(screen.getByTestId('add-class-option-physics-11'))
    fireEvent.click(screen.getByTestId('add-class-save'))

    await waitFor(() => {
      expect(screen.getByTestId('class-tile-physics-11')).toBeTruthy()
    })
  })

  it('shows empty Library with Add a Class and Add Course side by side on a new account', () => {
    const loc = memoryLocation({ path: '/library', record: true })
    render(<SiteApp channelOverride="stable" routerHook={loc.hook} preloadLibraryOnIdle={false} />)

    expect(screen.getByTestId('library-state-empty')).toBeTruthy()
    const actions = screen.getByTestId('empty-library-actions')
    expect(within(actions).getByTestId('empty-add-class')).toBeTruthy()
    expect(within(actions).getByTestId('empty-add-course')).toBeTruthy()
  })
})
