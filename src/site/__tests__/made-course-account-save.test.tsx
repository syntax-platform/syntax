import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { memoryLocation } from 'wouter/memory-location'
import { SCHEMA_VERSION, type CourseDoc } from '@syntax-platform/course'
import { setSessionTokenGetter } from '../core/auth/sessionToken'
import { readInstalledExtensions, resetSiteExtensionsForTest } from '../courses'
import { SiteApp } from './site-app-warm'
import { resetHasEverHadCourseForTest } from '../welcome/welcomeRule'

const COURSE = {
  schemaVersion: SCHEMA_VERSION,
  kind: 'course',
  id: 'kept-from-file',
  name: 'Kept From File',
  lessons: [{ id: 'one', name: 'One', pages: [{ id: 'p', kind: 'text', input: { body: 'Hello.' } }] }],
}

function mockMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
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

function fakeServer() {
  const stored = new Map<string, CourseDoc>()
  const calls: string[] = []
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    const path = String(url).replace('http://server.test', '')
    calls.push(`${init?.method ?? 'GET'} ${path}`)
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    const reply = (status: number, value: unknown) => new Response(JSON.stringify(value), { status })
    if (init?.method === 'POST' && path === '/api/courses') {
      stored.set('srv-1', body.course)
      return reply(201, { id: 'srv-1', version: 1, course: body.course })
    }
    if ((init?.method ?? 'GET') === 'GET' && path === '/api/courses') {
      return reply(200, { courses: [...stored.keys()].map(id => ({ id, version: 1 })) })
    }
    return reply(404, { error: 'not found' })
  })
  return { stored, calls, fetcher }
}

async function addCourseFile() {
  fireEvent.click(screen.getByTestId('add-from-file-trigger'))
  const text = JSON.stringify(COURSE)
  const file = new File([text], 'kept-from-file.syntax', { type: '' })
  Object.defineProperty(file, 'text', { value: async () => text })
  fireEvent.change(screen.getByTestId('add-file-input'), { target: { files: [file] } })
  expect(await screen.findByTestId('add-import-preview')).toBeTruthy()
  fireEvent.click(screen.getByTestId('add-import-add-only'))
}

describe('a made course kept from Add', () => {
  beforeEach(() => {
    mockMatchMedia()
    localStorage.clear()
    sessionStorage.clear()
    resetHasEverHadCourseForTest()
    resetSiteExtensionsForTest()
    window.scrollTo = vi.fn()
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'http://server.test/')
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    setSessionTokenGetter(null)
  })

  it('saves a course from a file to the signed-in account', async () => {
    const server = fakeServer()
    vi.stubGlobal('fetch', server.fetcher)
    setSessionTokenGetter(async () => 'token')
    const loc = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)
    await addCourseFile()
    await waitFor(() => {
      expect(readInstalledExtensions().find(item => item.id === 'kept-from-file')?.serverId).toBe('srv-1')
    })
    expect(server.calls.some(call => call === 'POST /api/courses')).toBe(true)
    expect(server.stored.get('srv-1')?.name).toBe('Kept From File')
  })

  it('keeps a course from a file on this device when nobody is signed in', async () => {
    const server = fakeServer()
    vi.stubGlobal('fetch', server.fetcher)
    const loc = memoryLocation({ path: '/add' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)
    await addCourseFile()
    expect(readInstalledExtensions().some(item => item.id === 'kept-from-file')).toBe(true)
    expect(server.calls).toEqual([])
  })

  it('does not save one of Syntax\'s own courses to the account when it is added', async () => {
    const server = fakeServer()
    vi.stubGlobal('fetch', server.fetcher)
    setSessionTokenGetter(async () => 'token')
    const loc = memoryLocation({ path: '/course/sample-charts-that-tell-truth' })
    render(<SiteApp channelOverride="dev" routerHook={loc.hook} />)
    fireEvent.click(await screen.findByTestId('course-more'))
    fireEvent.click(screen.getByTestId('course-add-to-library'))
    await waitFor(() => {
      expect(readInstalledExtensions().some(item => item.id === 'sample-charts-that-tell-truth')).toBe(true)
    })
    expect(server.calls.filter(call => call.startsWith('POST'))).toEqual([])
  })
})
