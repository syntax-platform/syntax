import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  installOfficialCourseById,
} from '../../courses/installCourse'
import {
  deleteCourseProgress,
  getSiteCourses,
  installSiteExtension,
  markCourseLessonFinished,
  officialCourses,
  readAllCourseProgress,
  readCourseProgress,
  readInstalledCourseIds,
  readInstalledExtensions,
  readLocalLessonActivityRecords,
  removeSiteExtension,
  resetSiteExtensionsForTest,
} from '../../courses'
import { syntaxCourse } from '../../courses/realCourses'
import { mergeLibrary } from '../../courses/accountLibrary'
import { claimDevice, clearAllLocalAccountData } from '../auth/deviceOwner'
import { setSessionTokenGetter } from '../auth/sessionToken'
import { clearLogEntries, getLogEntries } from '../log'
import { readBackupKeys } from '../storage/backupKeys'
import { readColorModePreference, writeColorModePreference } from '../theme/colorMode'
import { holdsUnsentWork, startAccountSync, syncWithAccount } from './accountSync'
import { markCloudSyncDirty, readPreferencesUpdatedAt, setAccountAnswer } from './syncState'
import { resetAccountStoreForTest, setSessionStatus, syncClerkUser } from '../../account'

type Row = { progress: Record<string, { completedLessonIds: string[]; lastOpenedAt?: number | null; lastOpenedLessonId?: string | null }>; activity: unknown[]; library: string[]; preferences: { theme?: string; updatedAt?: number }; firstLessonDay: string | null; updatedAt: number | null }

/** The course server's own rules (server/src/progress.ts): progress is joined, the Library replaced, newer settings win. */
function account(start: Partial<Row> = {}) {
  const row: Row = { progress: {}, activity: [], library: [], preferences: {}, firstLessonDay: null, updatedAt: null, ...start }
  const hooks = { down: false, locked: undefined as unknown[] | undefined, whileAnswering: () => {} }
  const bodies: Partial<Row>[] = []
  const answers: Row[] = []
  const made: { id: string }[] = []
  const courseServer = (url: string, init: RequestInit) => {
    if (init.method === 'GET') return new Response(JSON.stringify({ courses: made.map(({ id }) => ({ id: `srv-${id}`, version: 1 })) }))
    const { course } = JSON.parse(String(init.body)) as { course: { id: string } }
    made.push(course)
    return new Response(JSON.stringify({ id: `srv-${course.id}`, version: 1, url }), { status: 201 })
  }
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
    if (hooks.down) throw new Error('down')
    if (_url.includes('/api/courses')) return courseServer(_url, init)
    const body = JSON.parse(String(init.body ?? '{}')) as Partial<Row>
    bodies.push(body)
    for (const [id, entry] of Object.entries(body.progress ?? {})) {
      const prev = row.progress[id] as { completedLessonIds: string[]; clearedAt?: number | null } | undefined
      const inc = entry as { completedLessonIds: string[]; lastOpenedAt?: number | null; lastOpenedLessonId?: string | null; clearedAt?: number | null }
      const clearedAt = Math.max(prev?.clearedAt ?? 0, inc.clearedAt ?? 0) || null
      if (clearedAt && clearedAt >= (inc.lastOpenedAt ?? 0)) {
        row.progress[id] = { completedLessonIds: [], lastOpenedLessonId: null, lastOpenedAt: null, clearedAt } as never
      } else {
        row.progress[id] = { ...entry, completedLessonIds: [...new Set([...(prev?.completedLessonIds ?? []), ...inc.completedLessonIds])] }
      }
    }
    row.activity = [...row.activity, ...(body.activity ?? [])]
    if (body.library) row.library = body.library
    if (body.preferences && (body.preferences.updatedAt ?? 0) >= (row.preferences.updatedAt ?? 0)) row.preferences = { ...row.preferences, ...body.preferences }
    row.updatedAt = Date.now()
    const answer = JSON.stringify({ ...row, locked: hooks.locked })
    answers.push(JSON.parse(answer) as Row)
    hooks.whileAnswering()
    return new Response(answer)
  }))
  return { row, hooks, bodies, answers, made }
}

const noClerk = { update: async () => {} }
const [first, second] = officialCourses().map(course => course.id) as [string, string]

beforeEach(() => {
  localStorage.clear()
  resetSiteExtensionsForTest()
  clearLogEntries()
  vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://courses.test')
  setSessionTokenGetter(async () => 'token')
  claimDevice('ada')
})

afterEach(() => {
  vi.useRealTimers()
  setSessionTokenGetter(null)
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('saving with the account', () => {
  it('sends what is here and takes what the account has', async () => {
    const server = account({
      progress: { c1: { completedLessonIds: ['l2'] } },
      activity: [{ courseId: 'c1', lessonId: 'l2', localDay: '2026-12-20' }],
      preferences: { theme: 'dark', updatedAt: 500 },
    })
    markCourseLessonFinished('c1', 'l1', 2, '2026-12-19')
    expect(holdsUnsentWork()).toBe(true)
    expect(await syncWithAccount('ada')).toMatchObject({ ok: true })
    expect(readCourseProgress('c1').completedLessonIds.sort()).toEqual(['l1', 'l2'])
    expect(server.row.progress.c1!.completedLessonIds.sort()).toEqual(['l1', 'l2'])
    expect(readLocalLessonActivityRecords()).toHaveLength(2)
    // This device never changed a setting, so its defaults do not replace the account's.
    expect(readColorModePreference()).toBe('dark')
    expect(readPreferencesUpdatedAt()).toBe(500)
    expect(holdsUnsentWork()).toBe(false)
  })

  it('a new device takes the Library and never empties the one on the account', async () => {
    const server = account({ library: [first], updatedAt: 1 })
    await syncWithAccount('ada')
    expect([...readInstalledCourseIds()]).toEqual([first])
    expect(server.row.library).toEqual([first])
  })

  it('keeps a course added here while the account was answering, and what another device added', async () => {
    const server = account()
    installOfficialCourseById(first)
    await syncWithAccount('ada')
    server.row.library = [first, 'from-a-newer-syntax']
    server.hooks.whileAnswering = () => { installOfficialCourseById(second) }
    await syncWithAccount('ada')
    expect([...readInstalledCourseIds()].sort()).toEqual([first, second].sort())
    expect(server.row.library.sort()).toEqual([first, second, 'from-a-newer-syntax'].sort())
  })

  it('sends a course removed here, and takes one removed elsewhere', async () => {
    const server = account({ library: [first, second] })
    await syncWithAccount('ada')
    removeSiteExtension(first)
    await syncWithAccount('ada')
    expect(server.row.library).toEqual([second])
    expect(mergeLibrary([first, second], [first], [first, second])).toEqual([first])
  })

  it('a lesson finished while the account was answering still counts as unsent', async () => {
    const server = account()
    markCourseLessonFinished('c1', 'l1', 9)
    server.hooks.whileAnswering = () => { markCourseLessonFinished('c1', 'l2', 9) }
    await syncWithAccount('ada')
    expect(holdsUnsentWork()).toBe(true)
    server.hooks.whileAnswering = () => {}
    await syncWithAccount('ada')
    expect(server.row.progress.c1!.completedLessonIds).toEqual(['l1', 'l2'])
    expect(holdsUnsentWork()).toBe(false)
  })

  it('says which answer its Library list was worked out from', async () => {
    const server = account({ library: [first] })
    await syncWithAccount('ada')
    installOfficialCourseById(second)
    await syncWithAccount('ada')
    const sent = server.bodies.findIndex(body => body.library)
    expect(server.bodies[sent]).toEqual({ library: [first, second], since: server.answers[sent - 1]!.updatedAt })
  })

  it('a lesson the account left out as locked is still unsent, is said, and is not sent over and over', async () => {
    vi.useFakeTimers()
    const server = account()
    server.hooks.locked = [{ courseId: 'c1', lessonId: 'l3', prerequisite: { id: 'l2', name: 'Orbits', number: 2 } }]
    markCourseLessonFinished('c1', 'l3', 3, '2026-12-19')
    const sync = startAccountSync('ada', () => noClerk)
    await sync.now()
    expect(holdsUnsentWork()).toBe(true)
    expect(readCourseProgress('c1').completedLessonIds).toEqual(['l3'])
    expect(getLogEntries().find(entry => entry.event === 'sync.locked')?.message).toContain('Finish Lesson 2 (Orbits)')
    const calls = server.bodies.length
    await vi.advanceTimersByTimeAsync(60_000)
    expect(server.bodies).toHaveLength(calls)
    sync.stop()
  })

  it('sends a lesson once more when what let it in came from another device', async () => {
    vi.useFakeTimers()
    const server = account({ progress: { c1: { completedLessonIds: ['l1'] } } })
    server.hooks.locked = [{ courseId: 'c1', lessonId: 'l2', prerequisite: { id: 'l1', name: 'Tides', number: 1 } }]
    markCourseLessonFinished('c1', 'l2', 3, '2026-12-19')
    const sync = startAccountSync('ada', () => noClerk)
    await sync.now()
    server.hooks.locked = undefined
    await vi.advanceTimersByTimeAsync(2_300)
    expect(server.bodies.at(-1)!.progress!.c1!.completedLessonIds.sort()).toEqual(['l1', 'l2'])
    expect(holdsUnsentWork()).toBe(false)
    sync.stop()
  })

  it('takes what another device did when the person comes back to this one', async () => {
    vi.useFakeTimers()
    const server = account()
    const sync = startAccountSync('ada', () => noClerk)
    await sync.now()
    server.row.progress.c1 = { completedLessonIds: ['l1'] }
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(100)
    expect(readCourseProgress('c1').completedLessonIds).toEqual([])
    await vi.advanceTimersByTimeAsync(31_000)
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(100)
    expect(readCourseProgress('c1').completedLessonIds).toEqual(['l1'])
    sync.stop()
  })

  it('one id the server would refuse does not keep everything else from being saved', async () => {
    const server = account()
    markCourseLessonFinished('c1', 'x'.repeat(65), 9)
    markCourseLessonFinished('c1', 'l1', 9)
    await syncWithAccount('ada')
    expect(server.bodies[0]!.progress!.c1!.completedLessonIds).toEqual(['l1'])
  })

  it('sends nothing of the account another tab signed in to', async () => {
    const server = account()
    localStorage.setItem('syntax.device.owner.v1', 'grace')
    markCourseLessonFinished('graces', 'l1', 9)
    expect(await syncWithAccount('ada')).toMatchObject({ ok: false })
    expect(server.bodies).toEqual([])
  })
})

describe('a clock that is wrong', () => {
  it('a setting changed here wins over one saved by a device whose clock runs ahead', async () => {
    const ahead = Date.now() + 400 * 86_400_000
    const server = account({ preferences: { theme: 'dark', updatedAt: ahead } })
    await syncWithAccount('ada')
    writeColorModePreference('light')
    markCloudSyncDirty()
    await syncWithAccount('ada')
    expect(readColorModePreference()).toBe('light')
    expect(server.row.preferences.theme).toBe('light')
  })

  it('a lesson opened on a device whose clock runs ahead does not stay the last one for ever', async () => {
    account({ progress: { c1: { completedLessonIds: [], lastOpenedAt: Date.now() + 400 * 86_400_000, lastOpenedLessonId: 'ahead' } } })
    markCourseLessonFinished('c1', 'l1', 9)
    await syncWithAccount('ada')
    expect(readCourseProgress('c1').lastOpenedLessonId).toBe('l1')
  })
})

describe('the old copy in Clerk', () => {
  it('joins the account once, and never replaces a Library or a setting changed since', async () => {
    const old = { v: 1, updatedAt: '2026-12-01T00:00:00.000Z', theme: 'light', library: [second], progress: { c1: { completedLessonIds: ['l1'] } }, activity: [{ courseId: 'c1', lessonId: 'l1', localDay: '2026-12-01' }] }
    const user = {
      unsafeMetadata: { syntaxCloudV1: old, age: 'yes' } as Record<string, unknown>,
      update: vi.fn(async (to: { unsafeMetadata: Record<string, unknown> }) => { user.unsafeMetadata = to.unsafeMetadata }),
    }
    const server = account({ library: [first], preferences: { theme: 'dark', updatedAt: Date.now() } })
    await syncWithAccount('ada', user)
    expect(server.row.progress.c1!.completedLessonIds).toEqual(['l1'])
    expect(server.row.library).toEqual([first])
    expect(readColorModePreference()).toBe('dark')
    expect(user.unsafeMetadata).toEqual({ syntaxCloudV1: null, age: 'yes' })
    await syncWithAccount('ada', user)
    expect(user.update).toHaveBeenCalledTimes(1)
  })

  it('stays where it is when the account could not be reached', async () => {
    const user = { unsafeMetadata: { syntaxCloudV1: { v: 1, updatedAt: 'x', progress: {} } }, update: vi.fn() }
    account().hooks.down = true
    await syncWithAccount('ada', user)
    expect(user.update).not.toHaveBeenCalled()
  })
})

describe('keeping at it', () => {
  it('sends what was done offline as soon as the network is back', async () => {
    const server = account()
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const sync = startAccountSync('ada', () => noClerk)
    markCourseLessonFinished('c1', 'l1', 9)
    await sync.now()
    expect(server.bodies).toEqual([])
    expect(getLogEntries().some(entry => entry.event === 'sync.failed')).toBe(true)
    online.mockReturnValue(true)
    window.dispatchEvent(new Event('online'))
    await sync.now()
    expect(server.row.progress.c1!.completedLessonIds).toEqual(['l1'])
    sync.stop()
  })

  it('tries again by itself after a save that failed, and stops when there is nothing new', async () => {
    vi.useFakeTimers()
    const server = account()
    server.hooks.down = true
    markCourseLessonFinished('c1', 'l1', 9)
    const sync = startAccountSync('ada', () => noClerk)
    await sync.now()
    server.hooks.down = false
    await vi.advanceTimersByTimeAsync(5_100)
    expect(server.row.progress.c1!.completedLessonIds).toEqual(['l1'])
    const sent = server.bodies.length
    await vi.advanceTimersByTimeAsync(600_000)
    expect(server.bodies).toHaveLength(sent)
    markCourseLessonFinished('c1', 'l2', 9)
    await vi.advanceTimersByTimeAsync(2_300)
    expect(server.row.progress.c1!.completedLessonIds).toEqual(['l1', 'l2'])
    sync.stop()
  })

  it('saves a course made here while signed in, and tries again when the server was away', async () => {
    vi.useFakeTimers()
    const server = account()
    const sync = startAccountSync('ada', () => noClerk)
    await sync.now()
    const make = (id: string) => installSiteExtension({ id, name: id, kind: 'course', doc: { ...syntaxCourse(first)!, id } })
    make('tides')
    await vi.advanceTimersByTimeAsync(1_100)
    expect(server.made.map(course => course.id)).toEqual(['tides'])
    server.hooks.down = true
    make('winds')
    await vi.advanceTimersByTimeAsync(1_100)
    server.hooks.down = false
    await vi.advanceTimersByTimeAsync(10_100)
    expect(server.made.map(course => course.id)).toEqual(['tides', 'winds'])
    sync.stop()
  })

  it('deleting account data deletes the account on the server, made courses too, and not only its progress', async () => {
    account()
    const sync = startAccountSync('ada', () => noClerk)
    await sync.now()
    await sync.clear(() => {})
    const [url, init] = vi.mocked(fetch).mock.calls.at(-1)!
    expect([init!.method, url]).toEqual(['DELETE', 'https://courses.test/api/account'])
    sync.stop()
  })

  it('deleting account data that the account did not confirm says so and keeps what is here', async () => {
    account().hooks.down = true
    markCourseLessonFinished('c1', 'l1', 9)
    const sync = startAccountSync('ada', () => noClerk)
    await expect(sync.clear(() => {})).rejects.toThrow()
    expect(readCourseProgress('c1').completedLessonIds).toEqual(['l1'])
    sync.stop()
  })

  it('deleting a course progress sends clearedAt and a remote clearedAt clears stale local progress', async () => {
    const server = account()
    markCourseLessonFinished('c1', 'l1', 9)
    await syncWithAccount('ada')
    expect(deleteCourseProgress('c1')).toBe(true)
    expect(holdsUnsentWork()).toBe(true)
    await syncWithAccount('ada')
    const sentEntry = server.bodies.at(-1)?.progress?.c1 as { completedLessonIds: string[]; clearedAt?: number } | undefined
    expect(sentEntry?.completedLessonIds).toEqual([])
    expect(typeof sentEntry?.clearedAt).toBe('number')

    // Simulate a remote reset newer than local progress.
    markCourseLessonFinished('c2', 'l1', 9)
    const futureReset = Date.now() + 5000
    server.row.progress.c2 = {
      completedLessonIds: [],
      lastOpenedLessonId: null,
      lastOpenedAt: null,
      clearedAt: futureReset,
    } as never
    await syncWithAccount('ada')
    expect(readAllCourseProgress().c2).toBeUndefined()
  })

  it('clear() removes confirmed state and does not resurrect a stopped sync instance', async () => {
    vi.useFakeTimers()
    const server = account()
    markCourseLessonFinished('c1', 'l1', 9)
    const sync = startAccountSync('ada', () => noClerk)
    await sync.now()
    expect(localStorage.getItem('syntax.account.confirmed.v1')).not.toBeNull()
    sync.stop()
    await sync.clear(() => {})
    expect(localStorage.getItem('syntax.account.confirmed.v1')).toBeNull()
    const calls = server.bodies.length
    markCourseLessonFinished('c1', 'l2', 9)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(server.bodies).toHaveLength(calls)
  })
})

describe('deleting the account while a made course is being saved', () => {
  it.each([true, false])('sends nothing after the deletion (a save on its way: %s)', async onItsWay => {
    vi.useFakeTimers()
    const asked: string[] = []
    let arrive = () => {}
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      const what = `${init.method} ${new URL(url).pathname}`
      asked.push(what)
      if (what === 'POST /api/courses') {
        if (onItsWay) await new Promise<void>(resolve => { arrive = resolve })
        return new Response('{"error":"no"}', { status: 503 })
      }
      if (what === 'GET /api/courses') return new Response('{"courses":[]}')
      return new Response('{"progress":{},"activity":[],"library":[],"preferences":null,"firstLessonDay":null,"updatedAt":1}')
    }))
    const sync = startAccountSync('ada', () => noClerk)
    installSiteExtension({ id: 'made', name: 'Made', kind: 'course', doc: { ...syntaxCourse(first)!, id: 'made' } })
    await vi.advanceTimersByTimeAsync(1_500)
    expect(asked).toContain('POST /api/courses')

    const deleting = sync.clear(clearAllLocalAccountData)
    await vi.advanceTimersByTimeAsync(0)
    expect(asked.includes('DELETE /api/account')).toBe(!onItsWay)
    arrive()
    await deleting
    window.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(600_000)
    expect(asked.slice(asked.indexOf('DELETE /api/account') + 1).filter(what => what === 'POST /api/courses')).toEqual([])
    expect(readInstalledExtensions()).toEqual([])
    sync.stop()
  })
})

describe('someone else on this device', () => {
  it('keeps work the account never got, hidden, until they are back', async () => {
    account()
    markCourseLessonFinished('sent', 'l1', 9)
    await syncWithAccount('ada')
    markCourseLessonFinished('unsent', 'l1', 9)
    installSiteExtension({ id: 'made', name: 'Made', kind: 'course', lessons: [{ id: 'l1', name: 'One' }] })

    claimDevice('grace')
    expect(readAllCourseProgress()).toEqual({})
    expect(readInstalledExtensions()).toEqual([])
    expect(JSON.stringify(readBackupKeys())).not.toContain('unsent')
    clearAllLocalAccountData()

    claimDevice('ada')
    expect(readCourseProgress('unsent').completedLessonIds).toEqual(['l1'])
    expect(readInstalledExtensions().map(record => record.id)).toEqual(['made'])
    expect(Object.keys(localStorage).filter(key => key.startsWith('syntax.unsent-work'))).toEqual([])
  })

  it('keeps nothing when the account has it all, and gives the next person none of it', async () => {
    account()
    markCourseLessonFinished('sent', 'l1', 9)
    markCloudSyncDirty()
    localStorage.setItem('syntax.site.progress.v1.unreadable', '{')
    await syncWithAccount('ada')
    claimDevice('grace')
    expect(Object.keys(localStorage).filter(key => /unsent|unreadable/.test(key))).toEqual([])
    // Else the defaults here would look newer than the next person's own settings.
    expect(readPreferencesUpdatedAt()).toBe(0)
  })
})

describe('what is on this device, before the account answers (N192)', () => {
  const names = () => getSiteCourses().courses.map(course => course.id)
  const signIn = (uid: string) => syncClerkUser({ uid, displayName: uid, provider: 'clerk' })
  beforeEach(() => {
    vi.stubEnv('VITE_CLERK_PUBLISHABLE_KEY', 'pk_test_x')
    signIn('ada')
  })
  afterEach(() => {
    setAccountAnswer(null)
    resetAccountStoreForTest()
  })

  it('shows at once to the person it belongs to, and to nobody else, not even while their account answers', async () => {
    account()
    installOfficialCourseById(first)
    // Their account never had this device's copy: nothing of it until it answers.
    expect(getSiteCourses()).toMatchObject({ courses: [], state: 'coming' })
    await syncWithAccount('ada')
    expect(names()).toEqual([first])
    expect(getSiteCourses().state).toBe('here')
    signIn('grace')
    expect(getSiteCourses()).toMatchObject({ courses: [], available: [], state: 'coming' })
  })

  it.each(['offline', 'unavailable'] as const)("is never shown to somebody else, not even when nobody can be asked (%s), nor is work without a name", why => {
    installOfficialCourseById(first)
    markCourseLessonFinished(first, officialCourses()[0]!.lessons[0]!.id, 4)
    localStorage.setItem('syntax.account.confirmed.v1', '{"library":[],"work":""}')
    signIn('grace')
    if (why === 'offline') vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    else setSessionStatus('unavailable')
    const nothing = { courses: [], available: [], allKnown: [], extensions: [], state: 'failed' }
    expect(getSiteCourses()).toEqual(nothing)
    // Made before any account: it joins the one that signs in, and shows once it carries that name.
    localStorage.removeItem('syntax.device.owner.v1')
    expect(getSiteCourses()).toEqual(nothing)
    claimDevice('grace')
    expect(names()).toEqual([first])
    // Its own person sees it, whatever cannot be reached.
    localStorage.setItem('syntax.device.owner.v1', 'ada')
    signIn('ada')
    expect(getSiteCourses().courses[0]!.progress.completedLessonIds).toHaveLength(1)
  })

  it("the account's answer brings it up to date and loses nothing that is not saved yet", async () => {
    const server = account({ library: [first] })
    await syncWithAccount('ada')
    markCourseLessonFinished(first, officialCourses()[0]!.lessons[0]!.id, 4)
    server.row.library = [first, second]
    server.hooks.whileAnswering = () => { installSiteExtension({ id: 'made', name: 'Made', kind: 'course', lessons: [{ id: 'l1', name: 'One' }] }) }
    const before = getSiteCourses()
    expect(before.state).toBe('here')
    await syncWithAccount('ada')
    expect(names().sort()).toEqual([first, second, 'made'].sort())
    expect(getSiteCourses().courses[0]).toBe(before.courses[0])
    expect(getSiteCourses().courses[0]!.progress.completedLessonIds).toHaveLength(1)
  })

  it('goes from the screen with the person: signed out nothing of it shows, and the next person starts with nothing', async () => {
    account()
    installOfficialCourseById(first)
    await syncWithAccount('ada')
    syncClerkUser(null)
    expect(names()).toEqual([])
    expect(getSiteCourses().allKnown.every(course => course.progress.completedLessonIds.length === 0)).toBe(true)
    claimDevice('grace')
    signIn('grace')
    expect(names()).toEqual([])
    expect(getSiteCourses().state).toBe('coming')
  })
})
