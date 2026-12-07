import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { useRegistryStore } from '../../core/registry'
import { OFFICIAL_CATALOG } from '../../packages/catalog'
import { SiteApp } from '../SiteApp'
import { clearSlots, registerSlot } from '../slots/registry'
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

function resetOfficialRegistry() {
  const now = new Date().toISOString()
  useRegistryStore.setState({
    records: OFFICIAL_CATALOG.map(manifest => ({
      manifest,
      enabled: true,
      installedAt: now,
      source: 'official' as const,
    })),
    dismissedOfficialIds: [],
  })
}

function clearPrefsCookie() {
  document.cookie = 'syntax_mpm2d_prefs=; max-age=0; path=/'
}

beforeEach(() => {
  mockMatchMedia()
  if (typeof globalThis.ResizeObserver === 'undefined') {
    class MockResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    Object.defineProperty(globalThis, 'ResizeObserver', {
      writable: true,
      value: MockResizeObserver,
    })
  }
  localStorage.clear()
  sessionStorage.clear()
  clearPrefsCookie()
  resetHasEverHadCourseForTest()
  resetOfficialRegistry()
  window.scrollTo = vi.fn()
  clearSlots()
})

afterEach(() => {
  cleanup()
  clearSlots()
  clearPrefsCookie()
  vi.restoreAllMocks()
})

describe('Settings screen (/settings)', () => {
  it('saves every setting immediately, updates live Sema, and survives a reload', () => {
    const loc1 = memoryLocation({ path: '/settings' })
    render(<SiteApp channelOverride="dev" routerHook={loc1.hook} />)

    expect(screen.getByTestId('page-settings')).toBeTruthy()
    expect(screen.getByTestId('settings-sema').querySelector('svg.sema-svg')).toBeTruthy()

    // Color mode -> Dark
    const colorCapsule = screen.getByTestId('settings-color-mode')
    fireEvent.click(within(colorCapsule).getByText('Dark'))
    expect(screen.getByTestId('settings-saved-status').textContent).toBe('Saved')
    expect(document.documentElement.dataset.theme).toBe('dark')

    // Sounds -> Off
    const soundCapsule = screen.getByTestId('settings-sound')
    fireEvent.click(within(soundCapsule).getByText('Off'))
    expect(localStorage.getItem('mpm2d-brilliant-sound-v1')).toBe('false')

    // Sema shape, tail, expression
    fireEvent.click(within(screen.getByTestId('settings-sema-shape')).getByText('Cloud'))
    fireEvent.click(within(screen.getByTestId('settings-sema-tail')).getByText('Palatino'))
    fireEvent.click(within(screen.getByTestId('settings-sema-expression')).getByText('Happy'))

    const semaStage = screen.getByTestId('settings-sema')
    expect(semaStage.getAttribute('data-sema-shape')).toBe('cloud')
    expect(semaStage.getAttribute('data-sema-tail')).toBe('palatino')
    expect(semaStage.getAttribute('data-sema-expression')).toBe('happy')

    // What the mark opens -> Library
    fireEvent.click(within(screen.getByTestId('settings-mark-target')).getByText('Library'))
    expect(screen.getByTestId('settings-mark-target-reset').hasAttribute('disabled')).toBe(false)

    // Unmount and remount to verify reload survival
    cleanup()
    const loc2 = memoryLocation({ path: '/settings' })
    render(<SiteApp channelOverride="dev" routerHook={loc2.hook} />)

    expect(
      within(screen.getByTestId('settings-color-mode'))
        .getByText('Dark')
        .getAttribute('aria-pressed'),
    ).toBe('true')
    expect(
      within(screen.getByTestId('settings-sound')).getByText('Off').getAttribute('aria-pressed'),
    ).toBe('true')
    expect(
      within(screen.getByTestId('settings-sema-shape'))
        .getByText('Cloud')
        .getAttribute('aria-pressed'),
    ).toBe('true')
    expect(
      within(screen.getByTestId('settings-sema-tail'))
        .getByText('Palatino')
        .getAttribute('aria-pressed'),
    ).toBe('true')
    expect(
      within(screen.getByTestId('settings-sema-expression'))
        .getByText('Happy')
        .getAttribute('aria-pressed'),
    ).toBe('true')
    expect(
      within(screen.getByTestId('settings-mark-target'))
        .getByText('Library')
        .getAttribute('aria-pressed'),
    ).toBe('true')

    // Inline reset for What the mark opens returns it to Home
    fireEvent.click(screen.getByTestId('settings-mark-target-reset'))
    expect(
      within(screen.getByTestId('settings-mark-target'))
        .getByText('Home')
        .getAttribute('aria-pressed'),
    ).toBe('true')
  })

  it('asks before resetting all settings and restores defaults on confirm', () => {
    const loc = memoryLocation({ path: '/settings' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)

    // Change a couple of settings first
    fireEvent.click(within(screen.getByTestId('settings-color-mode')).getByText('Dark'))
    fireEvent.click(within(screen.getByTestId('settings-sound')).getByText('Off'))
    fireEvent.click(within(screen.getByTestId('settings-sema-shape')).getByText('Cloud'))

    // Clicking Reset all settings opens the confirm dialog without resetting yet
    fireEvent.click(screen.getByTestId('settings-reset-all'))
    const dialog = screen.getByTestId('settings-reset-dialog')
    expect(within(dialog).getByText('Reset all settings?')).toBeTruthy()
    expect(localStorage.getItem('mpm2d-brilliant-sound-v1')).toBe('false')

    // Cancel keeps changes
    fireEvent.click(screen.getByTestId('settings-reset-dialog-cancel'))
    expect(screen.queryByTestId('settings-reset-dialog')).toBeNull()
    expect(localStorage.getItem('mpm2d-brilliant-sound-v1')).toBe('false')

    // Confirm resets everything to defaults
    fireEvent.click(screen.getByTestId('settings-reset-all'))
    fireEvent.click(screen.getByTestId('settings-reset-dialog-confirm'))
    expect(screen.queryByTestId('settings-reset-dialog')).toBeNull()
    expect(screen.getByTestId('settings-saved-status').textContent).toBe('Settings reset')
    expect(localStorage.getItem('mpm2d-brilliant-sound-v1')).toBe('true')
    expect(
      within(screen.getByTestId('settings-color-mode'))
        .getByText('Match device')
        .getAttribute('aria-pressed'),
    ).toBe('true')
    expect(
      within(screen.getByTestId('settings-sema-shape'))
        .getByText('Jenson Star')
        .getAttribute('aria-pressed'),
    ).toBe('true')
  })
})

describe('Extensions screen (/settings/extensions)', () => {
  it('turns an extension off and on, repairs a broken course, and confirms before removing', () => {
    const loc = memoryLocation({ path: '/settings/extensions' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)

    expect(screen.getByTestId('page-extensions')).toBeTruthy()
    expect(screen.getByTestId('extension-row-pen-studio')).toBeTruthy()

    // Turn off Pen Studio
    fireEvent.click(screen.getByTestId('extension-toggle-pen-studio'))
    expect(
      useRegistryStore.getState().records.find(r => r.manifest.id === 'pen-studio')?.enabled,
    ).toBe(false)
    expect(screen.getByTestId('extension-toggle-pen-studio').textContent).toBe('Turn on')

    // Turn back on Pen Studio
    fireEvent.click(screen.getByTestId('extension-toggle-pen-studio'))
    expect(
      useRegistryStore.getState().records.find(r => r.manifest.id === 'pen-studio')?.enabled,
    ).toBe(true)
    expect(screen.getByTestId('extension-toggle-pen-studio').textContent).toBe('Turn off')

    // Turning off Math Graph Engine breaks Analytic Geometry in plain words, and Repair fixes it
    fireEvent.click(screen.getByTestId('extension-toggle-math-graph-engine'))
    const geoRow = screen.getByTestId('extension-row-mpm2d-analytic-geometry')
    expect(geoRow.getAttribute('data-extension-broken')).toBe('true')
    expect(within(geoRow).getByText('Math Graph Engine is turned off.')).toBeTruthy()

    fireEvent.click(screen.getByTestId('extension-repair-mpm2d-analytic-geometry'))
    expect(
      useRegistryStore.getState().records.find(r => r.manifest.id === 'math-graph-engine')?.enabled,
    ).toBe(true)
    expect(
      screen
        .getByTestId('extension-row-mpm2d-analytic-geometry')
        .getAttribute('data-extension-broken'),
    ).toBe('false')

    // Removing asks first; Cancel leaves it; Confirm removes it
    fireEvent.click(screen.getByTestId('extension-remove-thinking-in-code'))
    const removeDialog = screen.getByTestId('extension-remove-dialog')
    expect(within(removeDialog).getByText('Remove Thinking in Code?')).toBeTruthy()
    expect(
      within(removeDialog).getByText('Removing keeps your progress. You can add it again later.'),
    ).toBeTruthy()

    fireEvent.click(screen.getByTestId('extension-remove-dialog-cancel'))
    expect(
      useRegistryStore.getState().records.some(r => r.manifest.id === 'thinking-in-code'),
    ).toBe(true)

    fireEvent.click(screen.getByTestId('extension-remove-thinking-in-code'))
    fireEvent.click(screen.getByTestId('extension-remove-dialog-confirm'))
    expect(
      useRegistryStore.getState().records.some(r => r.manifest.id === 'thinking-in-code'),
    ).toBe(false)
    expect(screen.queryByTestId('extension-row-thinking-in-code')).toBeNull()
  })

  it('shows the designed empty Extensions state with one next step to Add', () => {
    useRegistryStore.setState({ records: [], dismissedOfficialIds: [] })
    const loc = memoryLocation({ path: '/settings/extensions', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)

    const emptyBlock = screen.getByTestId('extensions-state-empty')
    expect(within(emptyBlock).getByText('Nothing added yet')).toBeTruthy()
    expect(screen.queryByTestId('extensions-count')).toBeNull()

    fireEvent.click(within(emptyBlock).getByText('Add a course'))
    expect(screen.getByTestId('page-add')).toBeTruthy()
  })
})

describe('Add screen (/add)', () => {
  it('narrows in place from the top search field, adds without an account, marks Added, and opens Library with the course outlined', () => {
    const loc = memoryLocation({ path: '/add', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)

    expect(screen.getByTestId('page-add')).toBeTruthy()
    const listBefore = screen.getByTestId('add-catalog-list')
    const initialRows = within(listBefore).getAllByRole('listitem').length
    expect(initialRows).toBeGreaterThan(3)

    // Typing in the frame's top search field narrows in place without opening the global search popover
    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(searchInput)
    fireEvent.change(searchInput, { target: { value: 'scientif' } })

    expect(within(deskBar).queryByTestId('search-results-panel')).toBeNull()
    const narrowedRows = within(screen.getByTestId('add-catalog-list')).getAllByRole('listitem')
    expect(narrowedRows.length).toBeGreaterThan(0)
    expect(narrowedRows.length).toBeLessThan(initialRows)

    // Press Add on Scientific Thinking
    const firstRow = narrowedRows[0]!
    const rowTestId = firstRow.getAttribute('data-testid')!
    const courseId = rowTestId.replace('add-row-', '')
    const addBtn = screen.getByTestId(`add-action-${courseId}`)
    expect(addBtn.textContent).toBe('Add')

    fireEvent.click(addBtn)
    expect(addBtn.textContent).toBe('Added')
    expect(useRegistryStore.getState().records.some(r => r.manifest.id === courseId)).toBe(true)

    // Pressing Added opens Library with ?added=<courseId> and draws the outline on the cover
    fireEvent.click(addBtn)
    expect(screen.getByTestId('page-library')).toBeTruthy()
    const addedCard = screen
      .getAllByTestId('library-course-card')
      .find(el => el.getAttribute('data-course-id') === courseId)
    expect(addedCard).toBeTruthy()
    expect(addedCard?.querySelector('.sx-lib-cover.is-just-added')).toBeTruthy()
  })

  it('opens From a file and From a link panels and reports plain errors for invalid input', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const loc = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)

    // From a file panel
    fireEvent.click(screen.getByTestId('add-from-file-trigger'))
    expect(screen.getByTestId('add-panel-file')).toBeTruthy()

    const badFile = new File(['not json'], 'broken.syntaxcourse', { type: 'application/json' })
    Object.defineProperty(badFile, 'text', { value: async () => 'not json' })
    fireEvent.change(screen.getByTestId('add-file-input'), { target: { files: [badFile] } })

    await waitFor(() => {
      expect(screen.getByTestId('add-import-error').textContent).toBe(
        "This file isn't a Syntax course or tool. Choose another file.",
      )
    })

    // Close via Escape
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByTestId('add-panel-file')).toBeNull()

    // From a link panel
    fireEvent.click(screen.getByTestId('add-from-link-trigger'))
    expect(screen.getByTestId('add-panel-link')).toBeTruthy()
    fireEvent.change(screen.getByTestId('add-link-input'), {
      target: { value: 'http://insecure.example/course.json' },
    })
    fireEvent.submit(screen.getByTestId('add-link-input').closest('form')!)

    await waitFor(() => {
      expect(screen.getByTestId('add-import-error').textContent).toBe(
        "Couldn't read a course or tool from that link. Check the link and try again.",
      )
    })
    expect(warnSpy).toHaveBeenCalled()
  })

  it('renders offline and failed-catalogue states with exact plain words', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    // Offline state
    const locOffline = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={locOffline.hook} isOfflineOverride={true} />)
    const offlineState = screen.getByTestId('add-state-offline')
    expect(within(offlineState).getByText("You're offline")).toBeTruthy()
    expect(
      within(offlineState).getByText(
        'Finding courses needs a connection. A course in a file can still be added.',
      ),
    ).toBeTruthy()

    cleanup()

    // Failed catalogue state
    const locFailed = memoryLocation({ path: '/add' })
    render(
      <SiteApp channelOverride="dev" routerHook={locFailed.hook} catalogStatusOverride="failed" />,
    )
    const failedState = screen.getByTestId('add-state-failed')
    expect(within(failedState).getByText("Can't reach the list right now")).toBeTruthy()
    expect(
      within(failedState).getByText(
        'Your courses still work. You can still add one from a file.',
      ),
    ).toBeTruthy()
    expect(within(failedState).getByText('Try again')).toBeTruthy()
    expect(warnSpy).toHaveBeenCalled()
  })
})

describe('Slot isolation across Settings, Extensions, and Add', () => {
  it('isolates throwing entries in settings.end, extensions.row.actions, and add.end', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    function BrokenSlot(): never {
      throw new Error('slot boom')
    }
    function HealthySlot() {
      return <span data-testid="healthy-s6-slot">Healthy addition</span>
    }

    const cases = [
      { path: '/settings', slot: 'settings.end', pageTestId: 'page-settings', label: 'Broken settings extra' },
      {
        path: '/settings/extensions',
        slot: 'extensions.row.actions',
        pageTestId: 'page-extensions',
        label: 'Broken row action',
      },
      { path: '/add', slot: 'add.end', pageTestId: 'page-add', label: 'Broken add extra' },
    ] as const

    for (const testCase of cases) {
      clearSlots()
      registerSlot({
        id: `broken-${testCase.slot}`,
        slot: testCase.slot,
        label: testCase.label,
        order: 1,
        Component: BrokenSlot,
      })
      registerSlot({
        id: `healthy-${testCase.slot}`,
        slot: testCase.slot,
        label: 'Healthy extra',
        order: 2,
        Component: HealthySlot,
      })

      const loc = memoryLocation({ path: testCase.path })
      render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)

      expect(screen.getByTestId(testCase.pageTestId)).toBeTruthy()
      expect(screen.getAllByText(`${testCase.label} couldn't load.`).length).toBeGreaterThan(0)
      expect(screen.getAllByTestId('healthy-s6-slot').length).toBeGreaterThan(0)
      cleanup()
    }

    const hasSlotErrorLog = errSpy.mock.calls.some(call => {
      try {
        const parsed = JSON.parse(String(call[0]))
        return parsed.scope === 'slots' && parsed.event === 'slots.entry_error'
      } catch {
        return false
      }
    })
    expect(hasSlotErrorLog).toBe(true)
  })
})
