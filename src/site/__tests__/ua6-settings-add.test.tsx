import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { resetSiteExtensionsForTest } from '../courses'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import { SiteApp } from './site-app-warm'
import { SiteWithCourses } from './testCourses'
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
  it('C20, C43, C56, C57: Add has its own search row, and an empty list offers a file or a link', () => {
    const { hook } = memoryLocation({ path: '/add' })
    render(<SiteWithCourses channelOverride="dev" routerHook={hook} />)

    // C20: dedicated search row inside Add page
    const searchRow = screen.getByTestId('add-search-row')
    const searchInput = searchRow.querySelector('input[type="search"]') as HTMLInputElement
    expect(searchInput).toBeTruthy()
    expect(searchInput.placeholder).toBe('Search Tools')

    // C56: there are no tools to list yet, so Add offers a file or a link (lessons are on Community, N91)
    expect(screen.queryByTestId('add-kind-filter')).toBeNull()
    const empty = screen.getByTestId('add-state-empty')
    expect(within(empty).getByText('Nothing in the List Yet')).toBeTruthy()
    expect(within(empty).getByRole('button', { name: 'From a File' })).toBeTruthy()
    expect(within(empty).getByRole('button', { name: 'From a Link' })).toBeTruthy()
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
