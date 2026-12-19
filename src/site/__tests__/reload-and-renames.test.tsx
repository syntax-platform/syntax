import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { lazyPage, pageReload, reloadForNewVersion, RELOAD_FOR_NEW_VERSION_KEY } from '../lazyPage'
import { getLogEntries, clearLogEntries } from '../core/log'
import { SiteApp } from './site-app-warm'
import { resetAccountStoreForTest, syncClerkUser } from '../account'
import { getStudentState, resetStudentStoreForTest, STUDENT_STORAGE_KEY } from '../student/studentStore'
import { withSchoolOn } from './schoolOn'

function mockReload() {
  return vi.spyOn(pageReload, 'run').mockImplementation(() => {})
}

beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
  clearLogEntries()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('A page whose file is gone after a new version', () => {
  it('reloads once to load the new version, logs it, and never loops', async () => {
    const reload = mockReload()
    const gone = new TypeError('error loading dynamically imported module: https://example.test/assets/SchoolPage-old.js')

    expect(reloadForNewVersion('School', gone)).toBe(true)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(sessionStorage.getItem(RELOAD_FOR_NEW_VERSION_KEY)).toBe('1')
    expect(getLogEntries().some(e => e.event === 'app.page_reload_new_version')).toBe(true)

    // Still gone after the reload: show the error instead of reloading again.
    expect(reloadForNewVersion('School', gone)).toBe(false)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('does not reload for an ordinary failure, and shows the retry screen', async () => {
    const reload = mockReload()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const Page = lazyPage<object>('Broken', () => Promise.reject(new Error('Something else went wrong')))
    render(<Page />)
    await waitFor(() => expect(getLogEntries().some(e => e.event === 'app.page_load_failed')).toBe(true))
    expect(reload).not.toHaveBeenCalled()
  })

  it('a lazy page whose file is gone reloads instead of showing the error', async () => {
    const reload = mockReload()
    const Page = lazyPage<object>('School', () => Promise.reject(new TypeError('error loading dynamically imported module: /assets/x.js')))
    render(<Page />)
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
    expect(getLogEntries().some(e => e.event === 'app.page_load_failed')).toBe(false)
  })
})

describe('School addresses while School is put away (DECISIONS N87)', () => {
  beforeEach(() => {
    syncClerkUser({ uid: 'u-away', displayName: 'Test Student', firstName: 'Test', provider: 'clerk' })
  })
  afterEach(() => {
    cleanup()
    resetAccountStoreForTest()
    resetStudentStoreForTest()
  })

  it('a school or class address goes Home, says why in the log, and keeps the saved school', async () => {
    resetStudentStoreForTest({ onboardingDone: true, mode: 'school', joinedSchoolIds: ['study-academy'], joinedClassIds: ['ea-math-10'] })
    const loc = memoryLocation({ path: '/school/study-academy/class/ea-math-10', record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)
    await waitFor(() => expect(loc.history?.at(-1)).toBe('/'))
    expect(await screen.findByTestId('page-home')).toBeTruthy()
    expect(screen.queryByTestId('page-class')).toBeNull()
    expect(getLogEntries().some(e => e.event === 'app.school_put_away')).toBe(true)
    expect(getStudentState().joinedClassIds).toEqual(['ea-math-10'])
  })
})

describe('School addresses and saved schools after a rename', () => {
  withSchoolOn()
  beforeEach(() => {
    syncClerkUser({ uid: 'u-rename', displayName: 'Test Student', firstName: 'Test', provider: 'clerk' })
  })
  afterEach(() => {
    resetAccountStoreForTest()
    resetStudentStoreForTest()
  })

  it('reads a school saved under its old id under its new one', async () => {
    localStorage.setItem(
      STUDENT_STORAGE_KEY,
      JSON.stringify({ onboardingDone: true, mode: 'school', joinedSchoolIds: ['example-academy'], gradesBySchool: { 'example-academy': 'Grade 10' }, joinedClassIds: ['ea-math-10'] }),
    )
    vi.resetModules()
    const store = await import('../student/studentStore')
    expect(store.getStudentState().joinedSchoolIds).toEqual(['study-academy'])
    expect(store.getStudentState().gradesBySchool).toEqual({ 'study-academy': 'Grade 10' })
  })

  it('opens the old school address under the new name, and sends an unknown school Home calmly', async () => {
    resetStudentStoreForTest({ onboardingDone: true, mode: 'school', joinedSchoolIds: ['study-academy'], joinedClassIds: ['ea-math-10'] })
    const old = memoryLocation({ path: '/school/example-academy', record: true })
    render(<SiteApp channelOverride="dev" routerHook={old.hook} />)
    // The old name opens the school under its new one, which goes straight into a class.
    await waitFor(() => expect(old.history?.at(-1)).toBe('/school/study-academy/class/ea-math-10'))
    expect(await screen.findByTestId('page-class')).toBeTruthy()
    cleanup()

    const unknown = memoryLocation({ path: '/school/no-such-school', record: true })
    render(<SiteApp channelOverride="dev" routerHook={unknown.hook} />)
    await waitFor(() => expect(unknown.history?.at(-1)).toBe('/'))
    expect(getLogEntries().some(e => e.event === 'app.school_unknown')).toBe(true)
    expect(getStudentState().joinedSchoolIds).toEqual(['study-academy'])
  })
})
