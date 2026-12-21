import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import {
  installSiteExtension,
  readInstalledExtensions,
  resetSiteExtensionsForTest,
} from '../courses'
import { closeCreate } from '../create/createSheetState'
import { SOUND_STORAGE_KEY } from '../settings/settingsModel'
import { SiteApp } from './site-app-warm'
import { SiteWithCourses } from './testCourses'
import { add, defineMod, registerMod, resetPartsRegistry } from '../slots/registry'
import { resetHasEverHadCourseForTest } from '../welcome/hadCourse'
import { resetAccountStoreForTest, syncClerkUser } from '../account'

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
  // Settings sit behind sign-in, so every test here is signed in.
  syncClerkUser({ uid: 'u-settings', displayName: 'Test Student', firstName: 'Test', provider: 'clerk' })
})

afterEach(() => {
  cleanup()
  // The Create pop-up's store outlives a render; one test opens it.
  closeCreate()
  resetAccountStoreForTest()
  resetPartsRegistry()
  vi.restoreAllMocks()
})

// Settings: a list of sections down the side, and in each one flat rows with their control at the end.
function openSettings(path = '/settings') {
  const loc = memoryLocation({ path, record: true })
  render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)
  return loc
}

/** Picks a word in a segmented choice (Colours, Logo Opens). */
function pick(control: string, word: string) {
  fireEvent.click(within(screen.getByTestId(control)).getByRole('button', { name: new RegExp(`^${word}`) }))
}

const pressed = (control: string) =>
  within(screen.getByTestId(control)).getAllByRole('button').find(b => b.getAttribute('aria-pressed') === 'true')?.textContent

describe('Settings, General (/settings)', () => {
  it('has the centred switch (Settings, Courses, Community) with General, Labs, and About sub-tabs and no AI', async () => {
    const loc = openSettings()
    const nav = within(screen.getByTestId('settings-sections'))
    expect(nav.getAllByRole('button').map(b => b.textContent)).toEqual(['Settings', 'Courses', 'Community'])
    expect(nav.getByRole('button', { name: 'Settings' }).getAttribute('aria-pressed')).toBe('true')

    const sub = within(screen.getByTestId('settings-subnav'))
    expect(sub.getAllByRole('button').map(b => b.textContent)).toEqual(['General', 'Labs', 'About'])
    expect(sub.getByRole('button', { name: 'General' }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(sub.getByRole('button', { name: 'Labs' }))
    expect(loc.history?.at(-1)).toBe('/settings/labs')
    expect(screen.getByTestId('settings-labs-warning')).toBeTruthy()

    fireEvent.click(sub.getByRole('button', { name: 'About' }))
    expect(loc.history?.at(-1)).toBe('/settings/about')
    expect(screen.getByTestId('settings-about-section')).toBeTruthy()

    fireEvent.click(nav.getByRole('button', { name: 'Courses' }))
    expect(loc.history?.at(-1)).toBe('/settings/courses')
    // AI lives in Create now: its old address opens Create on Your AI, over Home.
    act(() => loc.navigate('/settings/ai'))
    expect(loc.history?.at(-1)).toBe('/')
    // No AI is connected here, so it shows how to connect one.
    expect(await screen.findByTestId('create-page-connect')).toBeTruthy()
  })

  it('an old Create address, with no AI connected, opens the Create pop-up over Home', async () => {
    const loc = openSettings('/create')
    expect(await screen.findByTestId('create-page-make')).toBeTruthy()
    expect(loc.history?.at(-1)).toBe('/')
  })

  it('tells the person when a change or a reset could not be saved', async () => {
    openSettings()
    pick('settings-color-mode', 'Dark')
    const write = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (['syntax.color-mode.v1', SOUND_STORAGE_KEY, 'syntax.site.prefs.v1'].includes(key)) throw new Error('Full')
      write.call(this, key, value)
    })
    pick('settings-color-mode', 'Light')
    expect((await screen.findByTestId('site-notice')).textContent).toContain('try again')
    fireEvent.click(screen.getByTestId('settings-reset-all'))
    fireEvent.click(screen.getByTestId('settings-reset-dialog-confirm'))
    expect((await screen.findByTestId('site-notice')).textContent).toContain('try again')
  })

  it('saves every change at once from the row, and keeps it after a reload', () => {
    openSettings()
    expect(screen.getByTestId('page-settings').getAttribute('data-section')).toBe('general')

    pick('settings-color-mode', 'Dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(pressed('settings-color-mode')).toBe('Dark')

    fireEvent.click(screen.getByTestId('settings-sound'))
    expect(localStorage.getItem(SOUND_STORAGE_KEY)).toBe('false')

    pick('settings-logo-target', 'Library')

    cleanup()
    openSettings()
    expect(pressed('settings-color-mode')).toBe('Dark')
    expect(screen.getByTestId('settings-sound').getAttribute('aria-checked')).toBe('false')
    expect(pressed('settings-logo-target')).toBe('Library')
    // Sema is put away (semaSwitch.tsx), so Settings has no Sema rows.
    expect(screen.queryByTestId('settings-sema-shape')).toBeNull()
  })

  it('keeps Reset last in General, asks first, and restores defaults on confirm', () => {
    openSettings()
    const rows = screen.getByTestId('settings-tab-general').querySelectorAll('.sx-row')
    expect(rows[rows.length - 1]!.getAttribute('data-testid')).toBe('settings-reset-row')
    expect((screen.getByTestId('settings-reset-all') as HTMLButtonElement).disabled).toBe(true)

    pick('settings-color-mode', 'Dark')
    fireEvent.click(screen.getByTestId('settings-sound'))
    expect((screen.getByTestId('settings-reset-all') as HTMLButtonElement).disabled).toBe(false)

    fireEvent.click(screen.getByTestId('settings-reset-all'))
    expect(within(screen.getByTestId('settings-reset-dialog')).getByText('Reset All Settings?')).toBeTruthy()
    fireEvent.click(screen.getByTestId('settings-reset-dialog-cancel'))
    expect(localStorage.getItem(SOUND_STORAGE_KEY)).toBe('false')

    fireEvent.click(screen.getByTestId('settings-reset-all'))
    fireEvent.click(screen.getByTestId('settings-reset-dialog-confirm'))
    expect(localStorage.getItem(SOUND_STORAGE_KEY)).toBe('true')
    expect(pressed('settings-color-mode')).toBe('Auto')
  })
})

describe('Settings, Courses (/settings/courses)', () => {
  it('shows one next step when nothing is added, Browse Community for lessons, and Add Tools or Files opens in place', () => {
    const loc = openSettings('/settings/courses')
    expect(screen.getByTestId('extensions-state-empty')).toBeTruthy()
    fireEvent.click(screen.getByTestId('settings-browse-community'))
    expect(loc.history?.at(-1)).toBe('/settings/community')
    cleanup()
    const add = openSettings('/add')
    expect(screen.getByTestId('settings-add-course-panel')).toBeTruthy()
    expect(screen.getByTestId('page-add')).toBeTruthy()
    fireEvent.click(screen.getByTestId('settings-add-close'))
    expect(add.history?.at(-1)).toBe('/settings/courses')
  })

  it('gets the starter courses in one press when there are none, and lists them like the Library', () => {
    openSettings('/settings/courses')
    fireEvent.click(screen.getByTestId('settings-get-starters'))
    const ids = readInstalledExtensions().map(r => r.id)
    expect(ids).toEqual(expect.arrayContaining(['sample-counting-arrangements', 'sample-orbits-and-gravity', 'sample-boolean-circuits']))
    expect(screen.getByTestId('extension-row-sample-orbits-and-gravity')).toBeTruthy()
    expect(screen.queryByTestId('extensions-state-empty')).toBeNull()
  })

  it('lists the demo Library courses too, and removing one takes it out of the Library', () => {
    cleanup()
    const loc = memoryLocation({ path: '/settings/courses' })
    render(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} />)
    const row = screen.getByTestId('extension-row-sample-boolean-circuits')
    expect(row).toBeTruthy()
    fireEvent.click(screen.getByTestId('extension-open-sample-boolean-circuits'))
    fireEvent.click(screen.getByTestId('extension-remove-sample-boolean-circuits'))
    fireEvent.click(screen.getByTestId('extensions-remove-dialog-confirm'))
    expect(screen.queryByTestId('extension-row-sample-boolean-circuits')).toBeNull()
  })

  it('the old Courses and Tools address opens Courses', () => {
    openSettings('/settings/extensions')
    expect(screen.getByTestId('page-settings').getAttribute('data-section')).toBe('courses')
  })

  it('turns a course off and on, repairs a broken one, and asks before removing', () => {
    installSiteExtension({
      id: 'sketch-pad',
      kind: 'course',
      name: 'Sketch Pad',
      subject: 'Math',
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
    openSettings('/settings/courses')
    expect(screen.getByTestId('page-extensions')).toBeTruthy()

    const toggle = screen.getByTestId('extension-toggle-sketch-pad')
    expect(toggle.getAttribute('role')).toBe('switch')
    expect(toggle.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(toggle)
    expect(readInstalledExtensions().find(r => r.id === 'sketch-pad')?.enabled).toBe(false)
    expect(screen.getByTestId('extension-toggle-sketch-pad').getAttribute('aria-checked')).toBe('false')
    expect(screen.getByTestId('extension-off-label-sketch-pad').textContent).toBe('Off')
    fireEvent.click(screen.getByTestId('extension-toggle-sketch-pad'))
    expect(readInstalledExtensions().find(r => r.id === 'sketch-pad')?.enabled).toBe(true)
    expect(screen.queryByTestId('extension-off-label-sketch-pad')).toBeNull()

    expect(screen.getByTestId('extension-broken-curves-local').textContent).toBe('Stopped working on this device.')
    fireEvent.click(screen.getByTestId('extension-repair-curves-local'))
    expect(screen.queryByTestId('extension-broken-curves-local')).toBeNull()
    expect(screen.getByTestId('extension-toggle-curves-local').getAttribute('aria-checked')).toBe('true')

    fireEvent.click(screen.getByTestId('extension-open-curves-local'))
    fireEvent.click(screen.getByTestId('extension-remove-curves-local'))
    const dialog = screen.getByTestId('extensions-remove-dialog')
    expect(within(dialog).getByText('Remove Curves Local?')).toBeTruthy()
    fireEvent.click(screen.getByTestId('extensions-remove-dialog-cancel'))
    expect(readInstalledExtensions().some(r => r.id === 'curves-local')).toBe(true)

    fireEvent.click(screen.getByTestId('extension-open-curves-local'))
    fireEvent.click(screen.getByTestId('extension-remove-curves-local'))
    fireEvent.click(screen.getByTestId('extensions-remove-dialog-confirm'))
    expect(readInstalledExtensions().some(r => r.id === 'curves-local')).toBe(false)
    expect(screen.queryByTestId('extension-row-curves-local')).toBeNull()
  })

  it('reorders installed lessons by dragging or with Move Up and Move Down inside the row menu, and persists the order', () => {
    openSettings('/settings/courses')
    fireEvent.click(screen.getByTestId('settings-get-starters'))

    const rowIds = () =>
      Array.from(screen.getByTestId('page-extensions').querySelectorAll('[data-testid^="extension-row-"]')).map(el =>
        el.getAttribute('data-testid')!.replace('extension-row-', ''),
      )

    const before = rowIds()
    expect(before.length).toBe(3)
    const first = before[0]!
    const second = before[1]!
    const third = before[2]!

    // Move Down in the row's menu, for the keyboard and touch
    fireEvent.click(screen.getByTestId(`extension-open-${first}`))
    fireEvent.click(screen.getByTestId(`installed-move-down-${first}`))
    expect(rowIds().slice(0, 2)).toEqual([second, first])

    // Drag a row by its handle onto another
    const handle = screen.getByTestId(`installed-drag-${third}`)
    const targetRow = screen.getByTestId(`extension-row-${second}`)
    fireEvent.dragStart(handle)
    fireEvent.dragOver(targetRow)
    fireEvent.drop(targetRow)
    fireEvent.dragEnd(handle)
    expect(rowIds()[0]).toBe(third)

    // Order survives reload
    cleanup()
    openSettings('/settings/courses')
    expect(rowIds()[0]).toBe(third)
  })
})

describe('Add screen (/add)', () => {
  it('lists no lessons, offers a file or a link, and points to Community for lessons', () => {
    const loc = memoryLocation({ path: '/add', record: true })
    render(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} />)

    expect(screen.getByTestId('page-add')).toBeTruthy()
    expect(screen.getByTestId('add-state-empty')).toBeTruthy()
    expect(screen.queryByTestId('add-kind-filter')).toBeNull()
    expect(screen.queryByTestId('add-card-sample-charts-that-tell-truth')).toBeNull()
    fireEvent.click(screen.getByTestId('add-browse-community'))
    expect(screen.getByTestId('settings-community')).toBeTruthy()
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

  it('refuses a file in the original app\'s course format like any other wrong file', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const loc = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)
    fireEvent.click(screen.getByTestId('add-from-file-trigger'))
    const text = JSON.stringify({
      kind: 'plugin',
      id: 'old-course',
      name: 'Old Course',
      tagline: 'From the original app.',
      accentColor: '#22c55e',
      author: { name: 'Someone' },
      lessons: [{ title: 'First Lesson' }],
    })
    const file = new File([text], 'old-course.json', { type: 'application/json' })
    Object.defineProperty(file, 'text', { value: async () => text })
    fireEvent.change(screen.getByTestId('add-file-input'), { target: { files: [file] } })
    await waitFor(() => {
      expect(screen.getByTestId('add-import-error').textContent).toBe(
        "This file isn't a Syntax course or tool. Choose another file.",
      )
    })
    expect(screen.queryByTestId('add-import-preview')).toBeNull()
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

describe('Slot isolation across Settings, Courses, and Add', () => {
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
        path: '/settings/courses',
        slot: 'extensions.row.actions@1',
        pageTestId: 'page-settings',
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
