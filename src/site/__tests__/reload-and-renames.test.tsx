import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { lazyPage, pageReload, reloadForNewVersion, RELOAD_FOR_NEW_VERSION_KEY } from '../lazyPage'
import { getLogEntries, clearLogEntries } from '../core/log'
import { SiteApp } from './site-app-warm'
import { resetAccountStoreForTest, syncClerkUser } from '../account'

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

  it('a page only fetched ahead leaves the page you are on alone, and asks again when it is opened', async () => {
    const reload = mockReload()
    const load = vi.fn(() => Promise.reject(new TypeError('error loading dynamically imported module: /assets/x.js')))
    const Page = lazyPage<object>('School', load)
    await Page.preload()
    expect(reload).not.toHaveBeenCalled()
    render(<Page />)
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
    expect(load).toHaveBeenCalledTimes(2)
  })
})

describe('A page that had to be waited for', () => {
  it('stays the same page when what is around it changes, and keeps what was done on it', async () => {
    function Counter({ note }: { note: string }) {
      const [presses, setPresses] = useState(0)
      return <button onClick={() => setPresses(n => n + 1)}>{`${note} ${presses}`}</button>
    }
    const Page = lazyPage('Counter', async () => Counter)
    const view = render(<Page note="first" />)
    const button = await screen.findByRole('button', { name: 'first 0' })
    fireEvent.click(button)
    view.rerender(<Page note="second" />)
    expect(screen.getByRole('button', { name: 'second 1' })).toBe(button)
  })
})

describe('Addresses of School, which was taken out (DECISIONS N144)', () => {
  beforeEach(() => {
    syncClerkUser({ uid: 'u-away', displayName: 'Test Student', firstName: 'Test', provider: 'clerk' })
  })
  afterEach(() => {
    cleanup()
    resetAccountStoreForTest()
  })

  it.each([
    ['/school/study-academy/class/ea-math-10', '/', 'page-home'],
    ['/join/study-academy/ea-math-10', '/', 'page-home'],
    ['/invite/friend-a', '/', 'page-home'],
    ['/settings/classes', '/settings', 'page-settings'],
    ['/profile/classes', '/profile', 'page-profile'],
  ])('%s opens %s, says why in the log, and keeps what was saved', async (from, to, page) => {
    const saved = JSON.stringify({ onboardingDone: true, mode: 'school', joinedSchoolIds: ['study-academy'], joinedClassIds: ['ea-math-10'] })
    localStorage.setItem('syntax.v3.student.v1', saved)
    const loc = memoryLocation({ path: from, record: true })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)
    await waitFor(() => expect(loc.history?.at(-1)).toBe(to))
    expect(await screen.findByTestId(page)).toBeTruthy()
    expect(getLogEntries().some(e => e.event === 'app.address_moved')).toBe(true)
    expect(localStorage.getItem('syntax.v3.student.v1')).toBe(saved)
  })
})
