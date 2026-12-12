import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SCHEMA_VERSION, type CourseDoc } from '@syntax-platform/course'
import { setSessionTokenGetter } from '../core/auth/sessionToken'
import { installSiteExtension, readInstalledExtensions, resetSiteExtensionsForTest } from './deviceStore'
import { saveCourseOnServer, syncCoursesWithServer } from './serverCourses'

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
})
