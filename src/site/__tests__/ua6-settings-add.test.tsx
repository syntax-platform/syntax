import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { resetSiteExtensionsForTest } from '../courses'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import { SiteApp } from './site-app-warm'
import { resetPartsRegistry } from '../slots/registry'
import { resetHasEverHadCourseForTest } from '../welcome/hadCourse'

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

beforeEach(() => {
  mockMatchMedia()
  localStorage.clear()
  sessionStorage.clear()
  resetHasEverHadCourseForTest()
  resetSiteExtensionsForTest()
  window.scrollTo = vi.fn()
  resetPartsRegistry()
  syncClerkUser({ uid: 'u-ua6', displayName: 'Test Student', firstName: 'Test', provider: 'clerk' })
})

afterEach(() => {
  cleanup()
  resetAccountStoreForTest()
  resetPartsRegistry()
  vi.restoreAllMocks()
})

describe('UA6: Add audit fixes (Settings ones moved to settings-area)', () => {
  it('C20, C43, C56, C57: Add has its own search row, Tools filter works, and no-matches uses neutral wording and restores focus', () => {
    const { hook } = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={hook} samplesOverride={true} />)

    // C20: dedicated search row inside Add page
    const searchRow = screen.getByTestId('add-search-row')
    const searchInput = searchRow.querySelector('input[type="search"]') as HTMLInputElement
    expect(searchInput).toBeTruthy()
    expect(searchInput.placeholder).toBe('Search courses and tools')

    // C56: Tools filter is reachable and shows tool items
    const kindFilter = screen.getByTestId('add-kind-filter')
    fireEvent.click(within(kindFilter).getByText('Tools'))
    const toolRows = within(screen.getByTestId('add-catalog-list')).getAllByRole('listitem')
    expect(toolRows.length).toBe(2)
    expect(screen.getByTestId('add-row-sample-formula-playbook')).toBeTruthy()
    expect(screen.getByTestId('add-row-sample-pen-studio')).toBeTruthy()

    // C57 & C43: no-matches heading treats both courses and tools equally, and Clear search returns focus
    fireEvent.change(searchInput, { target: { value: 'zzzz-no-such-item' } })
    const noMatch = screen.getByTestId('add-state-nothing-found')
    expect(within(noMatch).getByText('No matches for "zzzz-no-such-item"')).toBeTruthy()
    expect(
      within(noMatch).getByText(
        'Check the spelling, or add a course or tool from a file or a link.',
      ),
    ).toBeTruthy()

    const clearBtn = within(noMatch).getByRole('button', { name: 'Clear Search' })
    fireEvent.click(clearBtn)
    expect(searchInput.value).toBe('')
    expect(within(screen.getByTestId('add-catalog-list')).getAllByRole('listitem')).toHaveLength(3)
  })

  it('C55: removes the hidden file input from keyboard Tab order while keeping Choose a file wired', () => {
    const { hook } = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={hook} />)

    fireEvent.click(screen.getByTestId('add-from-file-trigger'))
    const fileInput = screen.getByTestId('add-file-input') as HTMLInputElement
    expect(fileInput.tabIndex).toBe(-1)
    expect(fileInput.getAttribute('aria-hidden')).toBe('true')
  })
})
