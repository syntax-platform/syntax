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
import { resetHasEverHadCourseForTest } from '../welcome/hadCourse'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import { getStudentState, resetStudentStoreForTest } from '../v3/studentStore'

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
  resetAccountStoreForTest()
  resetPartsRegistry()
  vi.restoreAllMocks()
})

// Settings (EXPERIENCE.md section 9): rows that open sheets, in three sections.
function openSettings(path = '/settings') {
  const loc = memoryLocation({ path, record: true })
  render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)
  return loc
}

function choose(row: string, choice: string) {
  fireEvent.click(screen.getByTestId(row))
  fireEvent.click(screen.getByTestId(choice))
}

describe('Settings, General (/settings)', () => {
  it('tells the person when a change or a reset could not be saved', async () => {
    openSettings()
    const write = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (['syntax.color-mode.v1', SOUND_STORAGE_KEY, 'syntax.site.prefs.v1'].includes(key)) throw new Error('Full')
      write.call(this, key, value)
    })
    choose('settings-color-mode', 'settings-color-choice-dark')
    expect((await screen.findByTestId('site-notice')).textContent).toContain('try again')
    fireEvent.click(screen.getByTestId('settings-reset-all'))
    fireEvent.click(screen.getByTestId('settings-reset-dialog-confirm'))
    expect((await screen.findByTestId('site-notice')).textContent).toContain('try again')
  })

  it('saves every choice at once from the row that opens in place, and keeps it after a reload', () => {
    openSettings()
    expect(screen.getByTestId('page-settings').getAttribute('data-section')).toBe('general')

    choose('settings-color-mode', 'settings-color-choice-dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(screen.queryByTestId('settings-sheet-color')).toBeNull()
    expect(screen.getByTestId('settings-color-mode-value').textContent).toBe('Dark')

    choose('settings-sound', 'settings-sound-choice-off')
    expect(localStorage.getItem(SOUND_STORAGE_KEY)).toBe('false')

    fireEvent.click(screen.getByTestId('settings-sema-shape-cloud'))
    fireEvent.click(screen.getByTestId('settings-sema-tail-palatino'))
    fireEvent.click(screen.getByTestId('settings-sema-expression-happy'))
    expect(screen.getByTestId('settings-sema-shape-cloud').getAttribute('aria-checked')).toBe('true')

    choose('settings-logo-target', 'settings-logo-choice-library')

    cleanup()
    openSettings()
    expect(screen.getByTestId('settings-color-mode-value').textContent).toBe('Dark')
    expect(screen.getByTestId('settings-sound-value').textContent).toBe('Off')
    expect(screen.getByTestId('settings-logo-target-value').textContent).toBe('Library')
    expect(screen.getByTestId('settings-sema-shape-cloud').getAttribute('aria-checked')).toBe('true')
    expect(screen.getByTestId('settings-sema-tail-palatino').getAttribute('aria-checked')).toBe('true')
    expect(screen.getByTestId('settings-sema-expression-happy').getAttribute('aria-checked')).toBe('true')
  })

  it('changes mode with the arrows on the wide tile', () => {
    openSettings()
    const before = screen.getByTestId('settings-mode-name').textContent
    fireEvent.click(screen.getByTestId('settings-mode-next'))
    const after = screen.getByTestId('settings-mode-name').textContent
    expect(after).not.toBe(before)
    fireEvent.click(screen.getByTestId('settings-mode-prev'))
    expect(screen.getByTestId('settings-mode-name').textContent).toBe(before)
  })

  it('keeps Reset last, asks first, and restores the defaults on confirm', () => {
    openSettings()
    const list = screen.getByTestId('settings-general')
    const rows = list.querySelectorAll('.sx-s3-row')
    expect(rows[rows.length - 1]!.getAttribute('data-testid')).toBe('settings-reset-all')
    expect(screen.getByTestId('settings-reset-all-value').textContent).toBe('Already the Defaults')
    expect((screen.getByTestId('settings-reset-all') as HTMLButtonElement).disabled).toBe(true)

    choose('settings-color-mode', 'settings-color-choice-dark')
    choose('settings-sound', 'settings-sound-choice-off')
    expect(screen.queryByTestId('settings-reset-all-value')).toBeNull()

    fireEvent.click(screen.getByTestId('settings-reset-all'))
    expect(within(screen.getByTestId('settings-reset-dialog')).getByText('Reset All Settings?')).toBeTruthy()
    fireEvent.click(screen.getByTestId('settings-reset-dialog-cancel'))
    expect(localStorage.getItem(SOUND_STORAGE_KEY)).toBe('false')

    fireEvent.click(screen.getByTestId('settings-reset-all'))
    fireEvent.click(screen.getByTestId('settings-reset-dialog-confirm'))
    expect(localStorage.getItem(SOUND_STORAGE_KEY)).toBe('true')
    expect(screen.getByTestId('settings-color-mode-value').textContent).toBe('Match Device')
  })
})

describe('Settings, Classes (/settings/classes)', () => {
  afterEach(() => resetStudentStoreForTest())

  it('opens a class in place to change its teacher and grade, and asks in place before leaving', () => {
    resetStudentStoreForTest({
      onboardingDone: true,
      mode: 'school',
      joinedSchoolIds: ['study-academy'],
      gradesBySchool: { 'study-academy': 'Grade 10' },
      joinedClassIds: ['ea-math-10', 'ea-science-10'],
    })
    openSettings('/settings/classes')
    expect(screen.getByTestId('settings-school-study-academy')).toBeTruthy()

    fireEvent.click(screen.getByTestId('settings-class-ea-math-10'))
    expect(screen.getByTestId('settings-class-ea-math-10').getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(screen.getByTestId('settings-class-teacher-teacher-b'))
    expect(getStudentState().classOverrides['ea-math-10']?.teacherId).toBe('teacher-b')
    expect(screen.getByTestId('settings-class-ea-math-10').textContent).toContain('Teacher B')

    fireEvent.click(screen.getByTestId('settings-class-leave'))
    fireEvent.click(screen.getByTestId('settings-leave-dialog-cancel'))
    expect(getStudentState().joinedClassIds).toContain('ea-math-10')
    fireEvent.click(screen.getByTestId('settings-class-leave'))
    fireEvent.click(screen.getByTestId('settings-leave-dialog-confirm'))
    expect(getStudentState().joinedClassIds).not.toContain('ea-math-10')
    expect(screen.queryByTestId('settings-class-ea-math-10')).toBeNull()
  })

  it('joins a class by class code with teacher preview and confirmation, and opens Add a Class sheet', () => {
    resetStudentStoreForTest({
      onboardingDone: true,
      mode: 'school',
      joinedSchoolIds: ['study-academy'],
      gradesBySchool: { 'study-academy': 'Grade 10' },
      joinedClassIds: ['ea-math-10'],
    })
    openSettings('/settings/classes')

    // Quick join by class code on Settings > Classes
    fireEvent.change(screen.getByTestId('settings-quick-code-input'), { target: { value: 'LAB-204' } })
    expect(screen.getByTestId('settings-quick-code-preview').textContent).toContain('Evening Problem Lab')
    expect(screen.getByTestId('settings-quick-code-preview').textContent).toContain('Teacher C')
    fireEvent.click(screen.getByTestId('settings-quick-code-join'))
    expect(getStudentState().joinedClassIds).toContain('et-stem-prep')

    // Add a Class sheet: join another class via Class Code with confirmation view
    fireEvent.click(screen.getByTestId('settings-add-class'))
    expect(screen.getByTestId('add-class-sheet')).toBeTruthy()
    fireEvent.change(screen.getByTestId('add-class-code-input'), { target: { value: 'WAVE-10B' } })
    expect(screen.getByTestId('add-class-code-preview').textContent).toContain('Science')
    expect(screen.getByTestId('add-class-code-preview').textContent).toContain('Teacher B')
    fireEvent.click(screen.getByTestId('add-class-code-join'))
    expect(screen.getByTestId('add-class-confirmed').textContent).toContain('Science')
    expect(getStudentState().joinedClassIds).toContain('ea-science-10')
  })
})

describe('Settings, Courses (/settings/courses)', () => {
  it('shows one next step when nothing is added, and Add a Course opens in place', () => {
    const loc = openSettings('/settings/courses')
    expect(screen.getByTestId('extensions-state-empty')).toBeTruthy()
    fireEvent.click(screen.getByTestId('settings-add-course'))
    expect(loc.history?.at(-1)).toBe('/add')
    expect(screen.getByTestId('settings-add-course-panel')).toBeTruthy()
    expect(screen.getByTestId('page-add')).toBeTruthy()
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
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} samplesOverride={true} />)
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

    fireEvent.click(screen.getByTestId('extension-open-sketch-pad'))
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

    expect(screen.getByTestId('extension-open-curves-local-value').textContent).toBe('Needs Repair')
    fireEvent.click(screen.getByTestId('extension-open-curves-local'))
    expect(screen.queryByTestId('extension-open-sketch-pad-panel')).toBeNull()
    expect(within(screen.getByTestId('extension-open-curves-local-panel')).getByText('Stopped working on this device.')).toBeTruthy()
    fireEvent.click(screen.getByTestId('extension-repair-curves-local'))
    expect(screen.getByTestId('extension-open-curves-local-value').textContent).toBe('On')

    fireEvent.click(screen.getByTestId('extension-remove-curves-local'))
    const dialog = screen.getByTestId('extensions-remove-dialog')
    expect(within(dialog).getByText('Remove Curves Local?')).toBeTruthy()
    fireEvent.click(screen.getByTestId('extensions-remove-dialog-cancel'))
    expect(readInstalledExtensions().some(r => r.id === 'curves-local')).toBe(true)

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

    // Keyboard Move Down inside the expanded row menu
    fireEvent.click(screen.getByTestId(`extension-open-${first}`))
    fireEvent.click(screen.getByTestId(`installed-move-down-${first}`))
    expect(rowIds().slice(0, 2)).toEqual([second, first])

    // Drag to reorder using the row drag handle
    const dragRow = screen.getByTestId(`extension-row-${third}`)
    const targetRow = screen.getByTestId(`extension-row-${second}`)
    expect(screen.getByTestId(`installed-drag-${third}`)).toBeTruthy()
    fireEvent.dragStart(dragRow)
    fireEvent.dragOver(targetRow)
    fireEvent.drop(targetRow)
    fireEvent.dragEnd(dragRow)
    expect(rowIds()[0]).toBe(third)

    // Order survives reload
    cleanup()
    openSettings('/settings/courses')
    expect(rowIds()[0]).toBe(third)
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
