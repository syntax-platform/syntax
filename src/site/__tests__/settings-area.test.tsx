import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import {
  installSiteExtension,
  readInstalledExtensions,
  resetSiteExtensionsForTest,
} from '../courses'
import { SOUND_STORAGE_KEY } from '../settings/settingsModel'
import { SiteApp } from './site-app-warm'
import { add, defineMod, registerMod, resetPartsRegistry } from '../slots/registry'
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

describe('Settings screen (/settings)', () => {
  it('does not confirm a change or reset that could not be saved', () => {
    const loc = memoryLocation({ path: '/settings' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)
    const write = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (['syntax.color-mode.v1', SOUND_STORAGE_KEY, 'syntax.site.prefs.v1'].includes(key)) throw new Error('Full')
      write.call(this, key, value)
    })
    const check = () => expect(screen.getByTestId('settings-saved-status').textContent).toContain('try again')
    fireEvent.click(within(screen.getByTestId('settings-color-mode')).getByText('Dark'))
    check()
    fireEvent.click(within(screen.getByTestId('settings-sound')).getByText('Off'))
    check()
    fireEvent.click(within(screen.getByTestId('settings-sema-shape')).getByText('Cloud'))
    check()
    fireEvent.click(screen.getByTestId('settings-reset-all'))
    fireEvent.click(screen.getByTestId('settings-reset-dialog-confirm'))
    check()
  })

  it('saves every setting immediately, updates live Sema, and survives a reload', () => {
    const loc1 = memoryLocation({ path: '/settings' })
    render(<SiteApp channelOverride="dev" routerHook={loc1.hook} />)

    expect(screen.getByTestId('page-settings')).toBeTruthy()
    expect(screen.getByTestId('settings-sema').querySelector('[data-sema-renderer="pixel"]')).toBeTruthy()

    const colorCapsule = screen.getByTestId('settings-color-mode')
    fireEvent.click(within(colorCapsule).getByText('Dark'))
    expect(screen.getByTestId('settings-saved-status').textContent).toBe('Saved')
    expect(document.documentElement.dataset.theme).toBe('dark')

    const soundCapsule = screen.getByTestId('settings-sound')
    fireEvent.click(within(soundCapsule).getByText('Off'))
    expect(localStorage.getItem(SOUND_STORAGE_KEY)).toBe('false')

    fireEvent.click(within(screen.getByTestId('settings-sema-shape')).getByText('Cloud'))
    fireEvent.click(within(screen.getByTestId('settings-sema-tail')).getByText('Palatino'))
    fireEvent.change(screen.getByTestId('settings-sema-expression'), { target: { value: 'happy' } })

    const semaStage = screen.getByTestId('settings-sema')
    expect(semaStage.getAttribute('data-sema-shape')).toBe('cloud')
    expect(semaStage.getAttribute('data-sema-tail')).toBe('palatino')
    expect(semaStage.getAttribute('data-sema-expression')).toBe('happy')

    fireEvent.click(within(screen.getByTestId('settings-mark-target')).getByText('Library'))
    expect(screen.getByTestId('settings-mark-target-reset').hasAttribute('disabled')).toBe(false)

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
      (screen.getByTestId('settings-sema-expression') as HTMLSelectElement).value,
    ).toBe('happy')
    expect(
      within(screen.getByTestId('settings-mark-target'))
        .getByText('Library')
        .getAttribute('aria-pressed'),
    ).toBe('true')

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

    fireEvent.click(within(screen.getByTestId('settings-color-mode')).getByText('Dark'))
    fireEvent.click(within(screen.getByTestId('settings-sound')).getByText('Off'))
    fireEvent.click(within(screen.getByTestId('settings-sema-shape')).getByText('Cloud'))

    fireEvent.click(screen.getByTestId('settings-reset-all'))
    const dialog = screen.getByTestId('settings-reset-dialog')
    expect(within(dialog).getByText('Reset All Settings?')).toBeTruthy()
    expect(localStorage.getItem(SOUND_STORAGE_KEY)).toBe('false')

    fireEvent.click(screen.getByTestId('settings-reset-dialog-cancel'))
    expect(screen.queryByTestId('settings-reset-dialog')).toBeNull()
    expect(localStorage.getItem(SOUND_STORAGE_KEY)).toBe('false')

    fireEvent.click(screen.getByTestId('settings-reset-all'))
    fireEvent.click(screen.getByTestId('settings-reset-dialog-confirm'))
    expect(screen.queryByTestId('settings-reset-dialog')).toBeNull()
    expect(screen.getByTestId('settings-saved-status').textContent).toBe('Settings reset')
    expect(localStorage.getItem(SOUND_STORAGE_KEY)).toBe('true')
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
  it('shows the designed empty Extensions state by default with one next step to Add', () => {
    const loc = memoryLocation({ path: '/settings/extensions', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)

    const emptyBlock = screen.getByTestId('extensions-state-empty')
    expect(within(emptyBlock).getByText('Nothing Added Yet')).toBeTruthy()
    expect(screen.queryByTestId('extensions-count')).toBeNull()

    fireEvent.click(within(emptyBlock).getByText('Add a Course'))
    expect(screen.getByTestId('page-add')).toBeTruthy()
  })

  it('turns an installed extension off and on, repairs a broken one, and confirms before removing', () => {
    installSiteExtension({
      id: 'sketch-pad',
      kind: 'tool',
      name: 'Sketch Pad',
      author: 'Syntax',
      quietLine: 'A drawing space for working out problems.',
    })
    installSiteExtension({
      id: 'curves-local',
      kind: 'course',
      name: 'Curves Local',
      subject: 'Math',
      author: 'Syntax',
      quietLine: 'Interactive curves course.',
      brokenReason: 'Stopped working on this device.',
    })

    const loc = memoryLocation({ path: '/settings/extensions' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)

    expect(screen.getByTestId('page-extensions')).toBeTruthy()
    expect(screen.getByTestId('extension-row-sketch-pad')).toBeTruthy()

    // Turn off Sketch Pad via switch and check explicit Off label (C38)
    const toggleSwitch = screen.getByTestId('extension-toggle-sketch-pad')
    expect(toggleSwitch.getAttribute('role')).toBe('switch')
    expect(toggleSwitch.getAttribute('aria-checked')).toBe('true')

    fireEvent.click(toggleSwitch)
    expect(readInstalledExtensions().find(r => r.id === 'sketch-pad')?.enabled).toBe(false)
    expect(toggleSwitch.getAttribute('aria-checked')).toBe('false')
    expect(screen.getByTestId('extension-off-label-sketch-pad').textContent).toBe('Off')

    // Turn back on Sketch Pad
    fireEvent.click(toggleSwitch)
    expect(readInstalledExtensions().find(r => r.id === 'sketch-pad')?.enabled).toBe(true)
    expect(toggleSwitch.getAttribute('aria-checked')).toBe('true')
    expect(screen.queryByTestId('extension-off-label-sketch-pad')).toBeNull()

    // Broken course shows Repair and fixes cleanly
    const brokenRow = screen.getByTestId('extension-row-curves-local')
    expect(brokenRow.getAttribute('data-extension-broken')).toBe('true')
    expect(within(brokenRow).getByText('Stopped working on this device.')).toBeTruthy()

    fireEvent.click(screen.getByTestId('extension-repair-curves-local'))
    expect(
      screen.getByTestId('extension-row-curves-local').getAttribute('data-extension-broken'),
    ).toBe('false')

    // Removing asks first; Cancel leaves it; Confirm removes it
    fireEvent.click(screen.getByTestId('extension-remove-curves-local'))
    const removeDialog = screen.getByTestId('extension-remove-dialog')
    expect(within(removeDialog).getByText('Remove Curves Local?')).toBeTruthy()
    expect(
      within(removeDialog).getByText('Removing keeps your progress. You can add it again later.'),
    ).toBeTruthy()

    fireEvent.click(screen.getByTestId('extension-remove-dialog-cancel'))
    expect(readInstalledExtensions().some(r => r.id === 'curves-local')).toBe(true)

    fireEvent.click(screen.getByTestId('extension-remove-curves-local'))
    fireEvent.click(screen.getByTestId('extension-remove-dialog-confirm'))
    expect(readInstalledExtensions().some(r => r.id === 'curves-local')).toBe(false)
    expect(screen.queryByTestId('extension-row-curves-local')).toBeNull()
  })
})

describe('Add screen (/add)', () => {
  it('narrows samples in place from the top search field, opens a course on its Course page, and Add and start lands in its first lesson', () => {
    const loc = memoryLocation({ path: '/add', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)

    expect(screen.getByTestId('page-add')).toBeTruthy()
    const listBefore = screen.getByTestId('add-catalog-list')
    const initialRows = within(listBefore).getAllByRole('listitem').length
    expect(initialRows).toBe(3)
    expect(screen.getByTestId('add-kind-filter')).toBeTruthy()
    // F2 (map 7): the count carries its thing
    expect(screen.getByTestId('add-count').textContent).toBe('3 courses and tools')

    const deskBar = screen.getByTestId('desktop-bar')
    const searchInput = deskBar.querySelector('input[type="search"]') as HTMLInputElement
    fireEvent.focus(searchInput)
    fireEvent.change(searchInput, { target: { value: 'charts' } })

    expect(within(deskBar).queryByTestId('search-results-panel')).toBeNull()
    const narrowedRows = within(screen.getByTestId('add-catalog-list')).getAllByRole('listitem')
    expect(narrowedRows.length).toBe(1)
    expect(screen.getByTestId('add-count').textContent).toBe('1 of 3 courses and tools')

    // F2 (rules 1 and 14): a card with its cover, no Add button, no subject or author line
    const card = screen.getByTestId('add-card-sample-charts-that-tell-truth')
    expect(card.tagName).toBe('A')
    expect(card.querySelector('.sx-lib-cover')).toBeTruthy()
    expect(card.textContent).not.toMatch(/by Syntax/)
    expect(screen.queryByTestId('add-action-sample-charts-that-tell-truth')).toBeNull()

    fireEvent.click(card)
    expect(screen.getByTestId('page-course')).toBeTruthy()
    const lead = screen.getByTestId('course-primary-action')
    expect(lead.getAttribute('data-lead-word')).toBe('Add and Start')
    expect(readInstalledExtensions().some(r => r.id === 'sample-charts-that-tell-truth')).toBe(false)

    fireEvent.click(lead)
    expect(readInstalledExtensions().some(r => r.id === 'sample-charts-that-tell-truth')).toBe(true)
    expect(screen.getByTestId('page-lesson-remake')).toBeTruthy()
  })

  it('opens a tool in a look-before-adding sheet with a real cover, and a course menu adds with a Start notice', async () => {
    const loc = memoryLocation({ path: '/add', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)

    const toolCard = screen.getByTestId('add-card-sample-pen-studio')
    expect(toolCard.querySelector('.sx-lib-cover')).toBeTruthy()
    expect(toolCard.querySelector('[data-testid="plain-letter-cover"]')).toBeNull()
    fireEvent.click(toolCard)
    expect(screen.getByTestId('add-tool-sheet')).toBeTruthy()
    fireEvent.click(screen.getByTestId('add-tool-add'))
    expect(readInstalledExtensions().some(r => r.id === 'sample-pen-studio')).toBe(true)
    expect((await screen.findByTestId('site-notice')).textContent).toContain('See it')
    // It keeps its place on Add, marked Added (map section 3)
    expect(screen.getByTestId('add-row-sample-pen-studio').getAttribute('data-added')).toBe('true')
    expect(screen.getByTestId('add-card-sample-pen-studio').textContent).toContain('Added')

    // A course not yet added: "Add to Library" in its More menu, then the notice's Start
    fireEvent.click(screen.getByTestId('add-card-sample-charts-that-tell-truth'))
    fireEvent.click(screen.getByTestId('course-more'))
    fireEvent.click(screen.getByTestId('course-add-to-library'))
    expect(readInstalledExtensions().some(r => r.id === 'sample-charts-that-tell-truth')).toBe(true)
    // The earlier notice gives way to this one; find the one with "Start".
    const start = await screen.findByRole('button', { name: 'Start' })
    expect(start.closest('[data-testid="site-notice"]')?.textContent).toContain('Charts That Fool You added')
    fireEvent.click(start)
    expect(screen.getByTestId('page-lesson-remake')).toBeTruthy()
  })

  it('offers .syntax first and opens a course saved as .syntax (N58)', async () => {
    const loc = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)
    fireEvent.click(screen.getByTestId('add-from-file-trigger'))
    const input = screen.getByTestId('add-file-input') as HTMLInputElement
    expect(input.accept.split(',')[0]).toBe('.syntax')
    const text = JSON.stringify({
      schemaVersion: 1,
      kind: 'course',
      id: 'dot-syntax',
      name: 'Dot Syntax',
      lessons: [{ id: 'a', name: 'A', pages: [{ id: 'p', kind: 'text', input: { body: 'Hello.' } }] }],
    })
    const file = new File([text], 'dot-syntax.syntax', { type: '' })
    Object.defineProperty(file, 'text', { value: async () => text })
    fireEvent.change(input, { target: { files: [file] } })
    expect(await screen.findByTestId('add-import-preview')).toBeTruthy()
    expect(screen.getByTestId('add-import-preview').textContent).toContain('Dot Syntax')
  })

  it('opens From a file and From a link panels and reports plain errors for invalid input', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const loc = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)

    fireEvent.click(screen.getByTestId('add-from-file-trigger'))
    expect(screen.getByTestId('add-panel-file')).toBeTruthy()

    const badFile = new File(['not json'], 'broken.syntax', { type: 'application/json' })
    Object.defineProperty(badFile, 'text', { value: async () => 'not json' })
    fireEvent.change(screen.getByTestId('add-file-input'), { target: { files: [badFile] } })

    await waitFor(() => {
      expect(screen.getByTestId('add-import-error').textContent).toBe(
        "This file isn't a Syntax course or tool. Choose another file.",
      )
    })

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByTestId('add-panel-file')).toBeNull()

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

    const locOffline = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={locOffline.hook} isOfflineOverride={true} />)
    const offlineState = screen.getByTestId('add-state-offline')
    expect(within(offlineState).getByText("You're offline")).toBeTruthy()
    expect(
      within(offlineState).getByText(
        'Finding courses and tools needs a connection. You can still add one from a file.',
      ),
    ).toBeTruthy()

    cleanup()

    const locFailed = memoryLocation({ path: '/add' })
    render(
      <SiteApp channelOverride="dev" routerHook={locFailed.hook} catalogStatusOverride="failed" />,
    )
    const failedState = screen.getByTestId('add-state-failed')
    expect(within(failedState).getByText("Can't reach the list right now")).toBeTruthy()
    expect(
      within(failedState).getByText(
        'Your Courses and tools still work. You can still add one from a file.',
      ),
    ).toBeTruthy()
    expect(within(failedState).getByText('Try Again')).toBeTruthy()
    expect(warnSpy).toHaveBeenCalled()
  })
})

describe('Slot isolation across Settings, Extensions, and Add', () => {
  it('isolates throwing entries in settings.end, extensions.row.actions, and add.end', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    installSiteExtension({
      id: 'slot-test-tool',
      kind: 'tool',
      name: 'Slot Test Tool',
      author: 'Syntax',
      quietLine: 'Helper for testing row slots.',
    })

    function BrokenSlot(): never {
      throw new Error('slot boom')
    }
    function HealthySlot() {
      return <span data-testid="healthy-s6-slot">Healthy addition</span>
    }

    const cases = [
      { path: '/settings', slot: 'settings.end@1', pageTestId: 'page-settings', label: 'Broken settings extra' },
      {
        path: '/settings/extensions',
        slot: 'extensions.row.actions@1',
        pageTestId: 'page-extensions',
        label: 'Broken row action',
      },
      { path: '/add', slot: 'add.end@1', pageTestId: 'page-add', label: 'Broken add extra' },
    ] as const

    for (const testCase of cases) {
      resetPartsRegistry()
      registerMod(
        defineMod({
          id: `broken-${testCase.slot}`,
          name: testCase.label,
          contributions: [add(testCase.slot, BrokenSlot, { order: 1 })],
        }),
      )
      registerMod(
        defineMod({
          id: `healthy-${testCase.slot}`,
          name: 'Healthy extra',
          contributions: [add(testCase.slot, HealthySlot, { order: 2 })],
        }),
      )

      const loc = memoryLocation({ path: testCase.path })
      render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)

      expect(screen.getByTestId(testCase.pageTestId)).toBeTruthy()
      expect(screen.getByTestId(`mod-fault-broken-${testCase.slot}`).textContent).toContain(
        testCase.label,
      )
      expect(screen.getAllByTestId('healthy-s6-slot').length).toBeGreaterThan(0)
      cleanup()
    }

    const hasSlotErrorLog = errSpy.mock.calls.some(call => {
      try {
        const parsed = JSON.parse(String(call[0]))
        return parsed.area === 'mods' && parsed.event === 'mod.render_crash'
      } catch {
        return false
      }
    })
    expect(hasSlotErrorLog).toBe(true)
  })
})
