import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SCHEMA_VERSION, type CourseDoc } from '@syntax-platform/course'
import { setSessionTokenGetter } from '../core/auth/sessionToken'
import { markCourseLessonFinished, readCourseProgress } from './courseStateStore'
import { installSiteExtension, readInstalledExtensions, removeSiteExtension, resetSiteExtensionsForTest } from './deviceStore'
import { saveCourseOnServer, startCourseSync, syncCoursesWithServer } from './serverCourses'

const doc = (id: string, name: string): CourseDoc => ({
  schemaVersion: SCHEMA_VERSION,
  kind: 'course',
  id,
  name,
  levelSize: 4,
  lessons: [{ id: 'first', name: 'First', pages: [{ id: 'p', kind: 'text', input: { body: 'Hello there.' } }] }],
})

/** A stand-in course server: keeps courses by id and records every call. */
function fakeServer() {
  const stored = new Map<string, CourseDoc>()
  const calls: string[] = []
  let next = 1
  const fetcher = vi.fn(async (url: string, init: RequestInit) => {
    const path = url.replace('http://server.test', '')
    calls.push(`${init.method} ${path}`)
    const body = init.body ? JSON.parse(String(init.body)) : undefined
    const reply = (status: number, value: unknown) => new Response(JSON.stringify(value), { status })
    if (init.method === 'POST' && path === '/api/courses') {
      const id = `srv-${next++}`
      stored.set(id, body.course)
      return reply(201, { id, version: 1, course: body.course })
    }
    if (init.method === 'GET' && path === '/api/courses') return reply(200, { courses: [...stored.keys()].map(id => ({ id })) })
    const ops = path.match(/^\/api\/courses\/([^/]+)\/ops$/)
    if (ops) {
      if (!stored.has(ops[1]!)) return reply(404, { error: 'There is no course with that id.' })
      stored.set(ops[1]!, body.ops[0].args.course)
      return reply(200, { version: 2 })
    }
    const one = path.match(/^\/api\/courses\/([^/]+)$/)
    if (one && stored.has(one[1]!)) return reply(200, { course: stored.get(one[1]!) })
    return reply(404, { error: 'not found' })
  })
  return { stored, calls, fetcher }
}

describe('made courses on the course server', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSiteExtensionsForTest()
    vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'http://server.test/')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    setSessionTokenGetter(null)
  })

  it('does nothing for someone signed out', async () => {
    const server = fakeServer()
    vi.stubGlobal('fetch', server.fetcher)
    const saved = installSiteExtension({ id: 'tides', kind: 'course', name: 'Tides', doc: doc('tides', 'Tides') })
    expect(await saveCourseOnServer(saved.ok ? saved.record : (null as never))).toBeNull()
    expect(server.calls).toEqual([])
  })

  it('keeps a course saved while the account was being asked for its list', async () => {
    const server = fakeServer()
    let answerList: (() => void) | null = null
    vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
      if (init.method !== 'GET' || !url.endsWith('/api/courses')) return server.fetcher(url, init)
      const early = new Response('{"courses":[]}')
      return new Promise<Response>(resolve => { answerList = () => resolve(early) })
    })
    setSessionTokenGetter(async () => 'token')
    const syncing = syncCoursesWithServer()
    await vi.waitFor(() => expect(answerList).not.toBeNull())
    const made = installSiteExtension({ id: 'tides', kind: 'course', name: 'Tides', doc: doc('tides', 'Tides') })
    expect(await saveCourseOnServer(made.ok ? made.record : (null as never))).toBe('srv-1')
    answerList!()
    await syncing
    expect(readInstalledExtensions().map(record => record.id)).toEqual(['tides'])
  })

  it.each([401, 403, 429, 500, 503])('keeps every course when the list is refused with %i', async status => {
    const server = fakeServer()
    setSessionTokenGetter(async () => 'token')
    vi.stubGlobal('fetch', server.fetcher)
    const made = installSiteExtension({ id: 'tides', kind: 'course', name: 'Tides', doc: doc('tides', 'Tides') })
    await saveCourseOnServer(made.ok ? made.record : (null as never))
    vi.stubGlobal('fetch', async () => new Response('{"error":"no"}', { status }))
    await syncCoursesWithServer()
    expect(readInstalledExtensions().map(record => record.id)).toEqual(['tides'])
  })

  it('saves a made course once, then replaces the server copy when it is made again', async () => {
    const server = fakeServer()
    vi.stubGlobal('fetch', server.fetcher)
    setSessionTokenGetter(async () => 'token')
    const first = installSiteExtension({ id: 'tides', kind: 'course', name: 'Tides', doc: doc('tides', 'Tides') })
    expect(await saveCourseOnServer(first.ok ? first.record : (null as never))).toBe('srv-1')
    expect(readInstalledExtensions()[0]!.serverId).toBe('srv-1')

    const again = installSiteExtension({ id: 'tides', kind: 'course', name: 'Tides', doc: doc('tides', 'Tides Made Again') })
    expect(again.ok && again.record.serverId).toBe('srv-1')
    expect(await saveCourseOnServer(again.ok ? again.record : (null as never))).toBe('srv-1')
    expect(server.stored.get('srv-1')!.name).toBe('Tides Made Again')
    expect(server.calls).toEqual(['POST /api/courses', 'POST /api/courses/srv-1/ops'])
  })

  it('a save whose answer never came is sent again as the same one, so the account has the course once', async () => {
    const sent: unknown[] = []
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)).requestId)
      if (sent.length === 1) throw new Error('lost')
      return new Response(JSON.stringify({ id: 'srv-1', version: 1 }), { status: 201 })
    }))
    setSessionTokenGetter(async () => 'token')
    const made = installSiteExtension({ id: 'tides', kind: 'course', name: 'Tides', doc: doc('tides', 'Tides') })
    if (!made.ok) throw new Error(made.error)
    expect(await saveCourseOnServer(made.record)).toBeNull()
    expect(await saveCourseOnServer(made.record)).toBe('srv-1')
    expect(sent[0]).toMatch(/^[A-Za-z0-9_-]{1,64}$/)
    expect(sent[1]).toBe(sent[0])
  })

  it('at sign-in, saves what the account lacks and brings what this device lacks', async () => {
    const server = fakeServer()
    server.stored.set('srv-9', doc('from-phone', 'Made on My Phone'))
    vi.stubGlobal('fetch', server.fetcher)
    installSiteExtension({ id: 'tides', kind: 'course', name: 'Tides', doc: doc('tides', 'Tides') })
    setSessionTokenGetter(async () => 'token')
    await syncCoursesWithServer()
    const byId = new Map(readInstalledExtensions().map(record => [record.id, record]))
    expect(byId.get('tides')!.serverId).toBe('srv-1')
    expect(byId.get('from-phone')!.serverId).toBe('srv-9')
    expect(byId.get('from-phone')!.doc!.name).toBe('Made on My Phone')
  })

  function install(name = 'Tides') {
    const saved = installSiteExtension({ id: 'tides', name, kind: 'course', doc: doc('tides', name) })
    if (!saved.ok) throw Error(saved.error)
    return saved.record
  }

  it('saves a course added while signed in, and tries again when the server was away', async () => {
    vi.useFakeTimers()
    const server = fakeServer()
    let down = false
    vi.stubGlobal('fetch', vi.fn((url: string, init: RequestInit) => (down ? Promise.reject(new Error('down')) : server.fetcher(url, init))))
    setSessionTokenGetter(async () => 'token')
    const sync = startCourseSync()
    await sync.first
    installSiteExtension({ id: 'tides', kind: 'course', name: 'Tides', doc: doc('tides', 'Tides') })
    await vi.advanceTimersByTimeAsync(1_100)
    expect([...server.stored.values()].map(course => course.id)).toEqual(['tides'])
    down = true
    installSiteExtension({ id: 'winds', kind: 'course', name: 'Winds', doc: doc('winds', 'Winds') })
    await vi.advanceTimersByTimeAsync(1_100)
    down = false
    await vi.advanceTimersByTimeAsync(10_100)
    expect([...server.stored.values()].map(course => course.id)).toEqual(['tides', 'winds'])
    sync.stop()
    vi.useRealTimers()
  })

  it('serialises two quick saves and keeps the newer document', async () => {
    const server = fakeServer()
    vi.stubGlobal('fetch', server.fetcher)
    setSessionTokenGetter(async () => 'token')
    await Promise.all([saveCourseOnServer(install()), saveCourseOnServer(install('Second'))])
    expect([...server.stored.values()].map(course => course.name)).toEqual(['Second'])
  })

  it('retries an offline change to a linked course on the next sync', async () => {
    const server = fakeServer()
    vi.stubGlobal('fetch', server.fetcher)
    setSessionTokenGetter(async () => 'token')
    await saveCourseOnServer(install())
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Error('offline')))
    await saveCourseOnServer(install('Second'))
    vi.stubGlobal('fetch', server.fetcher)
    await syncCoursesWithServer()
    expect(server.stored.get('srv-1')!.name).toBe('Second')
  })

  it('keeps an intentionally removed course out on the next sync', async () => {
    const server = fakeServer()
    vi.stubGlobal('fetch', server.fetcher)
    setSessionTokenGetter(async () => 'token')
    await saveCourseOnServer(install())
    removeSiteExtension('tides')
    await syncCoursesWithServer()
    expect(readInstalledExtensions()).toEqual([])
  })

  it('does not install a download after sign-out', async () => {
    const server = fakeServer()
    server.stored.set('srv-1', doc('tides', 'Private'))
    setSessionTokenGetter(async () => 'token')
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      const reply = await server.fetcher(url, init)
      if (url.endsWith('srv-1')) setSessionTokenGetter(null)
      return reply
    })
    await syncCoursesWithServer()
    expect(readInstalledExtensions()).toEqual([])
  })

  it('keeps a different document with the same local id', async () => {
    const server = fakeServer()
    server.stored.set('srv-9', doc('tides', 'Shared'))
    vi.stubGlobal('fetch', server.fetcher)
    setSessionTokenGetter(async () => 'token')
    await saveCourseOnServer(install())
    await syncCoursesWithServer()
    expect(readInstalledExtensions().find(item => item.id === 'tides')?.name).toBe('Tides')
  })

  it('takes a course the account no longer has out of the Library, keeping its progress', async () => {
    const server = fakeServer()
    vi.stubGlobal('fetch', server.fetcher)
    setSessionTokenGetter(async () => 'token')
    await saveCourseOnServer(install())
    markCourseLessonFinished('tides', 'first', 1)
    server.stored.delete('srv-1')
    await syncCoursesWithServer()
    expect(readInstalledExtensions()).toEqual([])
    expect(readCourseProgress('tides').completedLessonIds).toContain('first')
    server.stored.set('srv-1', doc('tides', 'Tides'))
    await syncCoursesWithServer()
    expect(readInstalledExtensions().map(record => record.id)).toEqual(['tides'])
  })

  it('keeps an unsaved change to a course the account no longer lists', async () => {
    const server = fakeServer()
    vi.stubGlobal('fetch', server.fetcher)
    setSessionTokenGetter(async () => 'token')
    await saveCourseOnServer(install())
    server.stored.delete('srv-1')
    install('Changed Offline')
    await syncCoursesWithServer()
    expect(readInstalledExtensions().map(record => record.name)).toEqual(['Changed Offline'])
  })

  it('survives an unreadable list', async () => {
    vi.stubGlobal('fetch', async () => new Response('{"courses":{}}'))
    setSessionTokenGetter(async () => 'token')
    await expect(syncCoursesWithServer()).resolves.toBeUndefined()
  })

  it('keeps the local version as a copy and updates the original when a save hits 409', async () => {
    const server = fakeServer()
    setSessionTokenGetter(async () => 'token')
    vi.stubGlobal('fetch', server.fetcher)
    await saveCourseOnServer(install('Tides'))

    // Server moves ahead to version 3; the next local save sends baseVersion 1 and gets 409.
    const newer = doc('tides', 'Tides From AI')
    server.stored.set('srv-1', newer)
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      const path = url.replace('http://server.test', '')
      if (init.method === 'POST' && path === '/api/courses/srv-1/ops') {
        return new Response(JSON.stringify({ code: 'stale_version', error: 'The course changed.' }), { status: 409 })
      }
      if (init.method === 'GET' && path === '/api/courses/srv-1') {
        return new Response(JSON.stringify({ id: 'srv-1', version: 3, course: newer, role: 'owner', linkAccess: 'none', status: 'draft', listed: false, publishedVersion: null, maker: null }), { status: 200 })
      }
      return server.fetcher(url, init)
    })

    const localEdit = install('Tides Local Edit')
    await saveCourseOnServer(localEdit)

    const all = readInstalledExtensions()
    expect(all.length).toBe(2)
    const original = all.find(r => r.id === 'tides')!
    const copy = all.find(r => r.id === 'tides-copy')!
    expect(original.name).toBe('Tides From AI')
    expect(original.serverVersion).toBe(3)
    expect(original.pendingSave).toBeFalsy()
    expect(copy.name).toBe('Tides Local Edit (Your Copy)')
    expect(copy.serverId).toBe('srv-2')
    expect(copy.pendingSave).toBeFalsy()
  })
})
