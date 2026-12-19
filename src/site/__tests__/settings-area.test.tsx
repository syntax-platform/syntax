import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
import { getStudentState, resetStudentStoreForTest } from '../student/studentStore'
import { turnSchoolOn, withSchoolOn } from './schoolOn'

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

// Settings: a list of sections down the side, and in each one flat rows with their control at the end.
function openSettings(path = '/settings') {
  const loc = memoryLocation({ path, record: true })
  render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)
  return loc
}

/** Picks a word in a segmented choice (Colours, The Syntax Logo Opens). */
function pick(control: string, word: string) {
  fireEvent.click(within(screen.getByTestId(control)).getByRole('button', { name: new RegExp(`^${word}`) }))
}

/** Picks a choice in a row's menu (Sema's shape, tail and expression). */
function choose(menu: string, value: string) {
  fireEvent.click(screen.getByTestId(menu))
  fireEvent.click(screen.getByTestId(`${menu}-${value}`))
}

const pressed = (control: string) =>
  within(screen.getByTestId(control)).getAllByRole('button').find(b => b.getAttribute('aria-pressed') === 'true')?.textContent

describe('Settings, General (/settings)', () => {
  it('has the centred switch, like Profile, with each tab at its own address and no AI', () => {
    const loc = openSettings()
    const nav = within(screen.getByTestId('settings-sections'))
    expect(nav.getAllByRole('button').map(b => b.textContent)).toEqual(['General', 'Courses', 'Community'])
    expect(nav.getByRole('button', { name: 'General' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(nav.getByRole('button', { name: 'Courses' }))
    expect(loc.history?.at(-1)).toBe('/settings/courses')
    // AI lives in Create now: its old address lands there.
    act(() => loc.navigate('/settings/ai'))
    expect(loc.history?.at(-1)).toBe('/create')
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

    choose('settings-sema-shape', 'cloud')
    choose('settings-sema-tail', 'palatino')
    choose('settings-sema-expression', 'happy')
    pick('settings-logo-target', 'Library')

    cleanup()
    openSettings()
    expect(pressed('settings-color-mode')).toBe('Dark')
    expect(screen.getByTestId('settings-sound').getAttribute('aria-checked')).toBe('false')
    expect(pressed('settings-logo-target')).toBe('Library')
    expect(screen.getByTestId('settings-sema-shape').textContent).toBe('Cloud')
    expect(screen.getByTestId('settings-sema-preview').querySelector('[data-sema-shape="cloud"]')).toBeTruthy()
    expect(screen.getByTestId('settings-sema-preview').querySelector('[data-sema-tail="palatino"]')).toBeTruthy()
    expect(screen.getByTestId('settings-sema-preview').querySelector('[data-sema-expression="happy"]')).toBeTruthy()
  })

  it('while School is put away, has no How You Learn row, and the Classes address opens General', () => {
    const loc = openSettings()
    expect(screen.queryByTestId('settings-mode')).toBeNull()
    act(() => loc.navigate('/settings/classes'))
    expect(screen.getByTestId('page-settings').getAttribute('data-section')).toBe('general')
  })

  it('shows how you learn and leads to School on Profile, where it is chosen', () => {
    turnSchoolOn()
    const loc = openSettings()
    const row = screen.getByTestId('settings-mode')
    expect(row.textContent).toContain(getStudentState().mode === 'school' ? 'With My School' : 'On My Own')
    fireEvent.click(within(row).getByRole('link'))
    expect(loc.history?.at(-1)).toBe('/profile/classes')
    const modes = screen.getByTestId('learning-mode')
    expect(within(modes).getAllByRole('radio')).toHaveLength(2)
    expect(modes.textContent).toContain('Recommended')
    const other = getStudentState().mode === 'school' ? 'solo' : 'school'
    fireEvent.click(screen.getByTestId(`learning-mode-${other}`))
    expect(getStudentState().mode).toBe(other)
  })

  it('keeps Reset last, asks first, and restores the defaults on confirm', () => {
    openSettings()
    const rows = screen.getByTestId('page-settings').querySelectorAll('.sx-row')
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

describe('Settings, Classes (/settings/classes)', () => {
  withSchoolOn()
  afterEach(() => resetStudentStoreForTest())

  it('changes a class from its menu, and asks before leaving', () => {
    resetStudentStoreForTest({
      onboardingDone: true,
      mode: 'school',
      joinedSchoolIds: ['study-academy'],
      gradesBySchool: { 'study-academy': 'Grade 10' },
      joinedClassIds: ['ea-math-10', 'ea-science-10'],
    })
    openSettings('/settings/classes')
    expect(screen.getByTestId('settings-school-study-academy')).toBeTruthy()

    fireEvent.click(screen.getByTestId('settings-class-more-ea-math-10'))
    fireEvent.click(screen.getByTestId('settings-class-pin'))
    expect(getStudentState().pinnedClassIds).toContain('ea-math-10')
    expect(screen.getByTestId('settings-class-ea-math-10').textContent).toContain('Pinned')

    fireEvent.click(screen.getByTestId('settings-class-more-ea-math-10'))
    fireEvent.click(screen.getByTestId('settings-class-edit'))
    expect(screen.getByTestId('edit-class-sheet')).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Escape' })

    fireEvent.click(screen.getByTestId('settings-class-more-ea-math-10'))
    fireEvent.click(screen.getByTestId('settings-class-leave'))
    fireEvent.click(screen.getByTestId('settings-leave-dialog-cancel'))
    expect(getStudentState().joinedClassIds).toContain('ea-math-10')
    fireEvent.click(screen.getByTestId('settings-class-more-ea-math-10'))
    fireEvent.click(screen.getByTestId('settings-class-leave'))
    fireEvent.click(screen.getByTestId('settings-leave-dialog-confirm'))
    expect(getStudentState().joinedClassIds).not.toContain('ea-math-10')
    expect(screen.queryByTestId('settings-class-ea-math-10')).toBeNull()
  })

  it('opens the Add a Class sheet, which joins by class code', () => {
    resetStudentStoreForTest({
      onboardingDone: true,
      mode: 'school',
      joinedSchoolIds: ['study-academy'],
      gradesBySchool: { 'study-academy': 'Grade 10' },
      joinedClassIds: ['ea-math-10'],
    })
    openSettings('/settings/classes')
    fireEvent.click(screen.getByTestId('settings-add-class'))
    expect(screen.getByTestId('add-class-sheet')).toBeTruthy()
    fireEvent.change(screen.getByTestId('add-class-code-input'), { target: { value: 'WAVE-10B' } })
    expect(screen.getByTestId('add-class-code-preview').textContent).toContain('Science')
    fireEvent.click(screen.getByTestId('add-class-code-join'))
    expect(getStudentState().joinedClassIds).toContain('ea-science-10')
  })
})

describe('Settings, Courses (/settings/courses)', () => {
  it('shows one next step when nothing is added, and Add Lessons opens in place', () => {
    const loc = openSettings('/settings/courses')
    expect(screen.getByTestId('extensions-state-empty')).toBeTruthy()
    fireEvent.click(screen.getByTestId('settings-add-course'))
    expect(loc.history?.at(-1)).toBe('/add')
    expect(screen.getByTestId('settings-add-course-panel')).toBeTruthy()
    expect(screen.getByTestId('page-add')).toBeTruthy()
    fireEvent.click(screen.getByTestId('settings-add-close'))
    expect(loc.history?.at(-1)).toBe('/settings/courses')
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
