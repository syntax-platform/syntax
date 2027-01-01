import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SCHEMA_VERSION, type CourseDoc } from '@syntax-platform/course'
import { setSessionTokenGetter } from '../core/auth/sessionToken'
import { markCourseLessonFinished, readCourseProgress, recordLessonPlayed } from './courseStateStore'
import { saveCourse, readSavedCourses, removeCourse, resetSiteExtensionsForTest, savedToSiteCourse } from './saved'
import { matchAccountLibrary, saveCourseOnServer, syncCoursesWithServer } from './account'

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
  /** As the server does: beside the course, and only for a caller that says it knows of levels. */
  const levels = new Map<string, string>()
  const calls: string[] = []
  let next = 1
  const fetcher = vi.fn(async (url: string, init: RequestInit) => {
    const [path, query = ''] = url.replace('http://server.test', '').split('?') as [string, string?]
    calls.push(`${init.method} ${path}`)
    const body = init.body ? JSON.parse(String(init.body)) : undefined
    const reply = (status: number, value: unknown) => new Response(JSON.stringify(value), { status })
    if (init.method === 'POST' && path === '/api/courses') {
      const id = `srv-${next++}`
      stored.set(id, body.course)
      if (body.level) levels.set(id, body.level)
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
    if (one && stored.has(one[1]!)) return reply(200, { course: stored.get(one[1]!), ...(query.includes('knows=level') && levels.has(one[1]!) ? { level: levels.get(one[1]!) } : {}) })
    return reply(404, { error: 'not found' })
  })
  return { stored, levels, calls, fetcher }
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

  it('a course that comes from the account is as old as the account says, and one put back keeps its time', async () => {
    const server = fakeServer()
    const made = Date.now() - 40 * 86_400_000
    server.stored.set('srv-old', doc('old-tides', 'Old Tides'))
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      const reply = await server.fetcher(url, init)
      if (init.method !== 'GET' || !url.endsWith('/api/courses')) return reply
      const { courses } = await reply.json() as { courses: { id: string }[] }
      return new Response(JSON.stringify({ courses: courses.map(item => ({ ...item, updatedAt: made })) }))
    }))
    setSessionTokenGetter(async () => 'token')
    await syncCoursesWithServer()
    expect(readSavedCourses().find(record => record.id === 'old-tides')!.installedAt).toBe(made)

    matchAccountLibrary(['sample-boolean-circuits'])
    expect(readSavedCourses().find(record => record.id === 'sample-boolean-circuits')!.installedAt).toBe(0)
  })

  it('a finished course that got lessons says how many, until it is opened again', () => {
    const tides = (lessons: number): CourseDoc => ({ ...doc('tides', 'Tides'), lessons: Array.from({ length: lessons }, (_, at) => ({ ...doc('tides', 'Tides').lessons[0]!, id: `part-${at}` })) })
    const save = (lessons: number) => {
      const saved = saveCourse({ id: 'tides', name: 'Tides', doc: tides(lessons) })
      return savedToSiteCourse(saved.ok ? saved.record : (null as never)).newLessons
    }
    save(1)
    markCourseLessonFinished('tides', 'part-0', 1)
    expect(save(1)).toBe(0)
    expect(save(3)).toBe(2)
    recordLessonPlayed('tides', 'part-1', Date.now() + 1000)
    expect(save(3)).toBe(0)
  })

  it('does nothing for someone signed out', async () => {
    const server = fakeServer()
    vi.stubGlobal('fetch', server.fetcher)
    const saved = saveCourse({ id: 'tides', name: 'Tides', doc: doc('tides', 'Tides') })
    expect(await saveCourseOnServer(saved.ok ? saved.record : (null as never))).toBeNull()
    expect(server.calls).toEqual([])
  })

  it('sends the level beside the course, never inside, and puts it back on another device', async () => {
    const server = fakeServer()
    vi.stubGlobal('fetch', server.fetcher)
    setSessionTokenGetter(async () => 'token')
    saveCourse({ id: 'tides', name: 'Tides', doc: { ...doc('tides', 'Tides'), level: 'high-school' } })
    await syncCoursesWithServer()
    const [id, sent] = [...server.stored][0]!
    expect(sent).not.toHaveProperty('level')
    expect(server.levels.get(id)).toBe('high-school')

    localStorage.clear()
    resetSiteExtensionsForTest()
    await syncCoursesWithServer()
    expect(readSavedCourses().find(course => course.id === 'tides')?.doc?.level).toBe('high-school')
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
    const made = saveCourse({ id: 'tides', name: 'Tides', doc: doc('tides', 'Tides') })
    expect(await saveCourseOnServer(made.ok ? made.record : (null as never))).toBe('srv-1')
    answerList!()
    await syncing
    expect(readSavedCourses().map(record => record.id)).toEqual(['tides'])
  })

  it.each([401, 403, 429, 500, 503])('keeps every course when the list is refused with %i', async status => {
    const server = fakeServer()
    setSessionTokenGetter(async () => 'token')
    vi.stubGlobal('fetch', server.fetcher)
    const made = saveCourse({ id: 'tides', name: 'Tides', doc: doc('tides', 'Tides') })
    await saveCourseOnServer(made.ok ? made.record : (null as never))
    vi.stubGlobal('fetch', async () => new Response('{"error":"no"}', { status }))
    await syncCoursesWithServer()
    expect(readSavedCourses().map(record => record.id)).toEqual(['tides'])
  })

  it('saves a made course once, then replaces the server copy when it is made again', async () => {
    const server = fakeServer()
    vi.stubGlobal('fetch', server.fetcher)
    setSessionTokenGetter(async () => 'token')
    const first = saveCourse({ id: 'tides', name: 'Tides', doc: doc('tides', 'Tides') })
    expect(await saveCourseOnServer(first.ok ? first.record : (null as never))).toBe('srv-1')
    expect(readSavedCourses()[0]!.serverId).toBe('srv-1')

    const again = saveCourse({ id: 'tides', name: 'Tides', doc: doc('tides', 'Tides Made Again') })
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
    const made = saveCourse({ id: 'tides', name: 'Tides', doc: doc('tides', 'Tides') })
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
    saveCourse({ id: 'tides', name: 'Tides', doc: doc('tides', 'Tides') })
    setSessionTokenGetter(async () => 'token')
    await syncCoursesWithServer()
    const byId = new Map(readSavedCourses().map(record => [record.id, record]))
    expect(byId.get('tides')!.serverId).toBe('srv-1')
    expect(byId.get('from-phone')!.serverId).toBe('srv-9')
    expect(byId.get('from-phone')!.doc!.name).toBe('Made on My Phone')
  })

  function install(name = 'Tides') {
    const saved = saveCourse({ id: 'tides', name, doc: doc('tides', name) })
    if (!saved.ok) throw Error(saved.error)
    return saved.record
  }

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
    removeCourse('tides')
    await syncCoursesWithServer()
    expect(readSavedCourses()).toEqual([])
  })

  it('does not install a download after sign-out', async () => {
    const server = fakeServer()
    server.stored.set('srv-1', doc('tides', 'Private'))
    setSessionTokenGetter(async () => 'token')
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      const reply = await server.fetcher(url, init)
      if (url.includes('/srv-1')) setSessionTokenGetter(null)
      return reply
    })
    await syncCoursesWithServer()
    expect(readSavedCourses()).toEqual([])
  })

  it('keeps a different document with the same local id', async () => {
    const server = fakeServer()
    server.stored.set('srv-9', doc('tides', 'Shared'))
    vi.stubGlobal('fetch', server.fetcher)
    setSessionTokenGetter(async () => 'token')
    await saveCourseOnServer(install())
    await syncCoursesWithServer()
    expect(readSavedCourses().find(item => item.id === 'tides')?.name).toBe('Tides')
  })

  it('takes a course the account no longer has out of the Library, keeping its progress', async () => {
    const server = fakeServer()
    vi.stubGlobal('fetch', server.fetcher)
    setSessionTokenGetter(async () => 'token')
    await saveCourseOnServer(install())
    markCourseLessonFinished('tides', 'first', 1)
    server.stored.delete('srv-1')
    await syncCoursesWithServer()
    expect(readSavedCourses()).toEqual([])
    expect(readCourseProgress('tides').completedLessonIds).toContain('first')
    server.stored.set('srv-1', doc('tides', 'Tides'))
    await syncCoursesWithServer()
    expect(readSavedCourses().map(record => record.id)).toEqual(['tides'])
  })

  it('keeps an unsaved change to a course the account no longer lists', async () => {
    const server = fakeServer()
    vi.stubGlobal('fetch', server.fetcher)
    setSessionTokenGetter(async () => 'token')
    await saveCourseOnServer(install())
    server.stored.delete('srv-1')
    install('Changed Offline')
    await syncCoursesWithServer()
    expect(readSavedCourses().map(record => record.name)).toEqual(['Changed Offline'])
  })

  it('survives an unreadable list', async () => {
    vi.stubGlobal('fetch', async () => new Response('{"courses":{}}'))
    setSessionTokenGetter(async () => 'token')
    await expect(syncCoursesWithServer()).resolves.toBe(false)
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
      const [path] = url.replace('http://server.test', '').split('?')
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

    const all = readSavedCourses()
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
