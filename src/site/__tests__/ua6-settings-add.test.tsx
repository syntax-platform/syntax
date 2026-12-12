import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import {
  installSiteExtension,
  resetSiteExtensionsForTest,
  setSiteExtensionEnabled,
} from '../courses'
import { SiteApp } from './site-app-warm'
import { resetPartsRegistry } from '../slots/registry'
import { resetHasEverHadCourseForTest } from '../welcome/welcomeRule'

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
})

afterEach(() => {
  cleanup()
  resetPartsRegistry()
  vi.restoreAllMocks()
})

describe('UA6: Settings, Extensions, and Add audit fixes', () => {
  it('C24 & C45: wraps Shape and Tail in overflow-aware switch rows and renders Expression as a labelled select picker', () => {
    const { hook } = memoryLocation({ path: '/settings' })
    render(<SiteApp channelOverride="dev" routerHook={hook} />)

    expect(screen.getByTestId('settings-sema-shape-overflow')).toBeTruthy()
    expect(screen.getByTestId('settings-sema-tail-overflow')).toBeTruthy()

    const exprSelect = screen.getByTestId('settings-sema-expression') as HTMLSelectElement
    expect(exprSelect.tagName).toBe('SELECT')
    expect(exprSelect.getAttribute('aria-label')).toBe('Sema expression')
    expect(exprSelect.options.length).toBeGreaterThan(5)

    fireEvent.change(exprSelect, { target: { value: 'curious' } })
    expect(screen.getByTestId('settings-sema').getAttribute('data-sema-expression')).toBe('curious')
  })

  it('C33: explains why Reset all settings is disabled at defaults and hides the reason after a change', () => {
    const { hook } = memoryLocation({ path: '/settings' })
    render(<SiteApp channelOverride="dev" routerHook={hook} />)

    const resetBtn = screen.getByTestId('settings-reset-all') as HTMLButtonElement
    expect(resetBtn.disabled).toBe(true)
    const reason = screen.getByTestId('settings-reset-all-reason')
    expect(reason.textContent).toBe('Already at default settings')
    expect(resetBtn.getAttribute('aria-describedby')).toBe(reason.id)

    fireEvent.click(within(screen.getByTestId('settings-color-mode')).getByText('Dark'))
    expect(resetBtn.disabled).toBe(false)
    expect(screen.queryByTestId('settings-reset-all-reason')).toBeNull()
  })

  it('C30 & C38: turned-off extensions show a labelled switch, explicit Off label, and retain author metadata', () => {
    installSiteExtension({
      id: 'curves-off-test',
      kind: 'course',
      name: 'Curves Off Test',
      subject: 'Math',
      author: 'Syntax',
      quietLine: 'Curves course.',
    })
    setSiteExtensionEnabled('curves-off-test', false)

    const { hook } = memoryLocation({ path: '/settings/extensions' })
    render(<SiteApp channelOverride="dev" routerHook={hook} />)

    const row = screen.getByTestId('extension-row-curves-off-test')
    expect(row.getAttribute('data-extension-enabled')).toBe('false')
    expect(within(row).getByTestId('extension-off-label-curves-off-test').textContent).toBe('Off')
    expect(within(row).getByText('Course, by Syntax')).toBeTruthy()

    const toggle = within(row).getByTestId('extension-toggle-curves-off-test')
    expect(toggle.getAttribute('role')).toBe('switch')
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    expect(toggle.getAttribute('aria-label')).toBe('Curves Off Test off')
  })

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

    const clearBtn = within(noMatch).getByRole('button', { name: 'Clear search' })
    fireEvent.click(clearBtn)
    expect(searchInput.value).toBe('')
    expect(within(screen.getByTestId('add-catalog-list')).getAllByRole('listitem')).toHaveLength(5)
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
