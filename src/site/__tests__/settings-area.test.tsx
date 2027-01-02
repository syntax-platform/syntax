import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import {
  saveCourse,
  readSavedCourses,
  resetSiteExtensionsForTest,
} from '../courses'
import { SOUND_STORAGE_KEY } from '../settings/settingsModel'
import { SiteApp } from './site-app-warm'
import { SiteWithCourses } from './testCourses'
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
  // Settings sit behind sign-in, so every test here is signed in.
  syncClerkUser({ uid: 'u-settings', displayName: 'Test Student', firstName: 'Test', provider: 'clerk' })
})

afterEach(() => {
  cleanup()
  // The Create pop-up's store outlives a render; one test opens it.
  resetAccountStoreForTest()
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
  it('is one page, from General to About', () => {
    openSettings('/settings/labs')
    expect(screen.getByTestId('settings-labs-warning')).toBeTruthy()
    expect(screen.getByTestId('settings-about-section')).toBeTruthy()
    expect(screen.getByTestId('settings-sound')).toBeTruthy()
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
    expect(screen.getByTestId('page-settings').getAttribute('data-section')).toBe('settings')

    pick('settings-color-mode', 'Dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(pressed('settings-color-mode')).toBe('Dark')

    fireEvent.click(screen.getByTestId('settings-sound'))
    expect(localStorage.getItem(SOUND_STORAGE_KEY)).toBe('false')

    cleanup()
    openSettings()
    expect(pressed('settings-color-mode')).toBe('Dark')
    expect(screen.getByTestId('settings-sound').getAttribute('aria-checked')).toBe('false')
    // Sema is put away (semaSwitch.tsx), so Settings has no Sema rows.
    expect(screen.queryByTestId('settings-sema-shape')).toBeNull()
  })

  it('asks before a reset, and restores defaults on confirm', () => {
    openSettings()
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
  it('shows one next step when nothing is added, and Add a Course opens over the page', () => {
    const loc = openSettings('/settings/courses')
    expect(screen.getByTestId('extensions-state-empty')).toBeTruthy()
    fireEvent.click(screen.getByTestId('settings-add-course'))
    expect(loc.history?.at(-1)).toBe('/add')
  })

  it('gets the starter courses in one press when there are none, and lists them like the Library', () => {
    openSettings('/settings/courses')
    fireEvent.click(screen.getByTestId('settings-get-starters'))
    const ids = readSavedCourses().map(r => r.id)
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
    saveCourse({
      id: 'sketch-pad',
      name: 'Sketch Pad',
      subject: 'Math',
      author: 'Syntax',
      quietLine: 'A drawing space for working out problems.',
    })
    saveCourse({
      id: 'curves-local',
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
    expect(readSavedCourses().find(r => r.id === 'sketch-pad')?.enabled).toBe(false)
    expect(screen.getByTestId('extension-toggle-sketch-pad').getAttribute('aria-checked')).toBe('false')
    expect(screen.getByTestId('extension-off-label-sketch-pad').textContent).toBe('Off')
    fireEvent.click(screen.getByTestId('extension-toggle-sketch-pad'))
    expect(readSavedCourses().find(r => r.id === 'sketch-pad')?.enabled).toBe(true)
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
    expect(readSavedCourses().some(r => r.id === 'curves-local')).toBe(true)

    fireEvent.click(screen.getByTestId('extension-open-curves-local'))
    fireEvent.click(screen.getByTestId('extension-remove-curves-local'))
    fireEvent.click(screen.getByTestId('extensions-remove-dialog-confirm'))
    expect(readSavedCourses().some(r => r.id === 'curves-local')).toBe(false)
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
  const openLink = async () => {
    fireEvent.click(await screen.findByTestId('add-link-btn'))
    return screen.getByTestId<HTMLInputElement>('add-link-input')
  }

  it('asks for a file first, opens the link beside it, and lists no courses', async () => {
    const loc = memoryLocation({ path: '/add', record: true })
    render(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} />)

    const sheet = await screen.findByTestId('add-course')
    expect(screen.getByTestId('add-choose-file-btn').textContent).toBe('Add File')
    expect(screen.queryByTestId('add-link-input')).toBeNull()
    expect(within(sheet).queryAllByRole('link')).toEqual([])
    await openLink()
    expect(document.activeElement).toBe(screen.getByTestId('add-link-input'))
  })

  it('stands over the page you were on, and closing it leaves you there', async () => {
    const loc = memoryLocation({ path: '/profile', record: true })
    render(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} />)
    await screen.findByTestId('shell-menu-button').catch(() => null)
    act(() => loc.navigate('/add'))
    await screen.findByTestId('add-course')
    expect(screen.queryByTestId('page-settings')).toBeNull()
    expect(screen.getByTestId('shell').dataset.place).toBe('page')
  })

  it('opened by its address, stands over the Library', async () => {
    const loc = memoryLocation({ path: '/add', record: true })
    render(<SiteWithCourses channelOverride="dev" routerHook={loc.hook} />)
    await screen.findByTestId('add-course')
    expect(screen.getByTestId('shell').dataset.place).toBe('library')
    fireEvent.click(within(screen.getByTestId('add-course')).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(loc.history.at(-1)).toBe('/library'))
  })

  it('takes a file dropped anywhere in the window', async () => {
    const loc = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)
    await screen.findByTestId('add-course')
    const text = JSON.stringify({ schemaVersion: 1, kind: 'course', id: 'dropped', name: 'Dropped In', lessons: [{ id: 'a', name: 'A', pages: [{ id: 'p', kind: 'text', input: { body: 'Hello.' } }] }] })
    const file = new File([text], 'dropped.syntax')
    Object.defineProperty(file, 'text', { value: async () => text })
    const dataTransfer = { types: ['Files'], files: [file] }
    fireEvent.dragOver(document.body, { dataTransfer })
    expect(screen.getByTestId('add-choose-file-btn').textContent).toBe('Drop It Here')
    fireEvent.drop(document.body, { dataTransfer })
    expect((await screen.findByTestId('add-import-preview')).textContent).toContain('Dropped In')
  })

  it('looks a pasted link up by itself, and says nothing while one is still being typed', async () => {
    const loc = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)
    const input = await openLink()
    fireEvent.change(input, { target: { value: 'app.syn' } })
    expect(screen.queryByTestId('add-import-error')).toBeNull()

    fireEvent.paste(input)
    fireEvent.change(input, { target: { value: 'https://app.syntax1.one/get/course/sample-boolean-circuits' } })
    expect(await screen.findByTestId('add-import-preview')).toBeTruthy()

    fireEvent.click(screen.getByTestId('add-back'))
    const again = screen.getByTestId<HTMLInputElement>('add-link-input')
    expect(again.value).toBe('')
    fireEvent.paste(again)
    fireEvent.change(again, { target: { value: 'not a link' } })
    expect((await screen.findByTestId('add-import-error')).textContent).toContain('not a link')
  })

  it('offers .syntax first and opens a course saved as .syntax (N58)', async () => {
    const loc = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)
    const input = (await screen.findByTestId('add-file-input')) as HTMLInputElement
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
    fireEvent.change(await screen.findByTestId('add-file-input'), { target: { files: [file] } })
    await waitFor(() => {
      expect(screen.getByTestId('add-import-error').textContent).toBe(
        'This file is not a Syntax course. Choose one that ends in .syntax.',
      )
    })
    expect(screen.queryByTestId('add-import-preview')).toBeNull()
  })

  it('reports plain words for a file or a link that holds no course', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const loc = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)

    const badFile = new File(['not json'], 'broken.syntax', { type: 'application/json' })
    Object.defineProperty(badFile, 'text', { value: async () => 'not json' })
    fireEvent.change(await screen.findByTestId('add-file-input'), { target: { files: [badFile] } })
    await waitFor(() => {
      expect(screen.getByTestId('add-import-error').textContent).toBe('This file is not a Syntax course. Choose one that ends in .syntax.')
    })

    fireEvent.change(await openLink(), { target: { value: 'http://insecure.example/course.json' } })
    fireEvent.submit(screen.getByTestId('add-link-input').closest('form')!)
    await waitFor(() => {
      expect(screen.getByTestId('add-import-error').textContent).toContain('There is no course at this link.')
    })
    expect(warnSpy).toHaveBeenCalled()
  })

  it('offline, says a file still works', async () => {
    const loc = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} isOfflineOverride={true} />)
    await openLink()
    expect(screen.getByTestId('add-link-offline-note').textContent).toContain('A file still works.')
    expect(screen.getByTestId('add-choose-file-btn')).toBeTruthy()
  })

  it('opens a course already in the Library from the link an AI gives', async () => {
    saveCourse({ id: 'mine', name: 'Mine', serverId: '8c1f0f2e-1111-2222-3333-444455556666', source: 'device' })
    const loc = memoryLocation({ path: '/add', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)
    fireEvent.change(await openLink(), { target: { value: '[Open](https://app.syntax1.one/create?course=8c1f0f2e-1111-2222-3333-444455556666)' } })
    fireEvent.submit(screen.getByTestId('add-link-input').closest('form')!)
    fireEvent.click(await screen.findByTestId('add-open-course'))
    expect(loc.history?.at(-1)).toContain('/library')
  })

  it('adds a course from a link', async () => {
    const course = {
      schemaVersion: 1, kind: 'course', id: 'from-a-link', name: 'From a Link',
      lessons: [{ id: 'a', name: 'A', pages: [{ id: 'p', kind: 'text', input: { body: 'Hello.' } }] }],
    }
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(course))))
    try {
      const loc = memoryLocation({ path: '/add', record: true })
      render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)
      fireEvent.change(await openLink(), { target: { value: 'https://example.org/course.syntax' } })
      fireEvent.submit(screen.getByTestId('add-link-input').closest('form')!)
      fireEvent.click(await screen.findByTestId('add-to-library'))
      expect(readSavedCourses().map(record => record.name)).toContain('From a Link')
      expect(loc.history?.some(path => path.startsWith('/library'))).toBe(true)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('refuses a tool file, and keeps a tool saved by an older Syntax without showing it', async () => {
    localStorage.setItem('syntax.site.extensions.v1', JSON.stringify([{ id: 'old-tool', kind: 'tool', name: 'Old Tool', subject: null, author: 'Someone', quietLine: 'From before.', enabled: true, installedAt: 1, source: 'device', isSample: false }]))
    saveCourse({ id: 'sketch-pad', name: 'Sketch Pad', subject: 'Math', author: 'Syntax', quietLine: 'Drawing.' })
    openSettings('/settings/courses')
    expect(screen.queryByText('Old Tool')).toBeNull()
    fireEvent.click(screen.getByTestId('extension-open-sketch-pad'))
    fireEvent.click(screen.getByTestId('extension-remove-sketch-pad'))
    fireEvent.click(screen.getByTestId('extensions-remove-dialog-confirm'))
    expect(readSavedCourses()).toEqual([])
    expect(localStorage.getItem('syntax.site.extensions.v1')).toContain('old-tool')
    cleanup()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const loc = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)
    const text = JSON.stringify({ kind: 'tool', id: 'new-tool', name: 'New Tool' })
    const file = new File([text], 'new-tool.json')
    Object.defineProperty(file, 'text', { value: async () => text })
    fireEvent.change(await screen.findByTestId('add-file-input'), { target: { files: [file] } })
    expect((await screen.findByTestId('add-import-error')).textContent).toBe('This file is not a Syntax course. Choose one that ends in .syntax.')
  })
})
