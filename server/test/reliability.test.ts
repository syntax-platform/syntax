// Failures that used to lose progress, refuse a whole sync, or stop the server for everyone.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'
import { after, before, it } from 'node:test'
import { eq } from 'drizzle-orm'
import { WebSocket } from 'ws'
import * as schema from '../src/db/schema.ts'
import { createApp } from '../src/app.ts'
import { auth, sampleCourse, setup, URLS } from './helpers.ts'

let t: Awaited<ReturnType<typeof setup>>
before(async () => (t = await setup()))
after(() => t.close())

const entry = (completedLessonIds: string[], more: object = {}) => ({
  completedLessonIds, lastOpenedLessonId: completedLessonIds.at(-1) ?? null, lastOpenedAt: 1000, lastPlayedAt: 1000, finishedAt: null, ...more,
})
const sync = (who: string, body: object) => t.call('POST', '/api/progress', who, body)
async function published(owner: string, id: string) {
  await t.call('PUT', '/api/maker', owner, { displayName: 'Course Author' })
  const made = await t.call('POST', '/api/courses', owner, { course: sampleCourse(id) })
  await t.call('POST', `/api/courses/${made.body.id}/publish`, owner, {})
  return made.body.id as string
}

it('one locked lesson never holds back the rest of a sync', async () => {
  const course = await published('user_r_author', 'r-locked')
  const done = await sync('user_r_lock', {
    progress: { [course]: entry(['steeper'], { finishedAt: 1000 }), other: entry(['a', 'b']) },
    activity: [{ courseId: course, lessonId: 'steeper', localDay: '2026-12-21' }, { courseId: 'other', lessonId: 'a', localDay: '2026-12-21' }],
    library: ['sample-boolean-circuits'],
  })
  assert.equal(done.status, 200)
  assert.deepEqual(done.body.locked, [{ courseId: course, lessonId: 'steeper', prerequisite: { id: 'rise-over-run', name: 'Rise over run', number: 1 } }])
  assert.deepEqual(done.body.progress.other.completedLessonIds, ['a', 'b'])
  assert.deepEqual(done.body.library, ['sample-boolean-circuits'])
  assert.deepEqual(done.body.activity, [{ courseId: 'other', lessonId: 'a', localDay: '2026-12-21' }])
  assert.deepEqual(done.body.progress[course].completedLessonIds, [])
  assert.equal(done.body.progress[course].lastOpenedLessonId, null)
  assert.equal(done.body.progress[course].finishedAt, null)
  assert.equal((await t.call('GET', `/api/published/course/${course}/lessons/steeper`, 'user_r_lock')).status, 403)
})

it('a day or time that does not exist never refuses a sync, and a fast clock never wins for good', async () => {
  const who = 'user_r_clock'
  const odd = await sync(who, {
    progress: { c: entry(['a'], { lastOpenedAt: 1e25, lastPlayedAt: -1e25 }) },
    activity: [{ courseId: 'c', lessonId: 'a', localDay: '2026-02-31' }, { courseId: 'c', lessonId: 'a', localDay: '2026-02-28' }],
    preferences: { theme: 'dark', updatedAt: Date.now() + 1e10 },
    firstLessonDay: '2026-13-45',
  })
  assert.equal(odd.status, 200)
  assert.deepEqual(odd.body.activity, [{ courseId: 'c', lessonId: 'a', localDay: '2026-02-28' }])
  assert.equal(odd.body.firstLessonDay, null)
  assert.ok(odd.body.progress.c.lastOpenedAt <= Date.now())
  const later = await sync(who, { preferences: { theme: 'light', updatedAt: Date.now() + 1 }, progress: { c: entry(['a', 'b'], { lastOpenedAt: Date.now() + 1 }) } })
  assert.equal(later.body.preferences.theme, 'light')
  assert.equal(later.body.progress.c.lastOpenedLessonId, 'b')
})

it('a device that was away neither removes nor brings back what another device changed in the Library', async () => {
  const who = 'user_r_library'
  const phone = await sync(who, { library: ['a', 'b'] })
  const desk = await sync(who, { library: ['a', 'c'], since: phone.body.updatedAt }) // adds c, removes b
  assert.deepEqual(desk.body.library, ['a', 'c'])
  const back = await sync(who, { library: ['a', 'b', 'd'], since: phone.body.updatedAt }) // still has b, never saw c, adds d
  assert.deepEqual(back.body.library, ['a', 'd', 'c'])
  const removes = await sync(who, { library: ['a', 'd'], since: back.body.updatedAt })
  assert.deepEqual(removes.body.library, ['a', 'd'])
  const old = await sync(who, { library: ['c'] }) // a browser that does not send since: its list is the list
  assert.deepEqual(old.body.library, ['c'])
})

it('sending the same sync again changes no rows', async () => {
  const who = 'user_r_replay'
  const body = { progress: { c1: entry(['a', 'b']), c2: entry([], { lastOpenedLessonId: 'x' }) }, activity: [{ courseId: 'c1', lessonId: 'a', localDay: '2026-12-01' }] }
  const first = await sync(who, body)
  const rows = async () => [
    await t.db.select().from(schema.courseProgress).where(eq(schema.courseProgress.userId, who)),
    await t.db.select().from(schema.lessonProgress).where(eq(schema.lessonProgress.userId, who)),
    await t.db.select().from(schema.lessonActivity).where(eq(schema.lessonActivity.userId, who)),
  ]
  const saved = await rows()
  await new Promise(done => setTimeout(done, 5))
  const again = await sync(who, body)
  assert.deepEqual(await rows(), saved)
  assert.deepEqual({ ...again.body, updatedAt: 0 }, { ...first.body, updatedAt: 0 })
})

it('saves a sync far larger than one database statement can carry', async () => {
  const progress = Object.fromEntries(Array.from({ length: 200 }, (_, c) => [`c${c}`, entry(Array.from({ length: 60 }, (_, l) => `l${l}`))]))
  const activity = Array.from({ length: 15_000 }, (_, i) => ({ courseId: `c${i % 200}`, lessonId: `l${i % 60}-${i}`, localDay: '2026-12-01' }))
  const done = await sync('user_r_large', { progress, activity })
  assert.equal(done.status, 200)
  assert.equal(done.body.activity.length, 15_000)
  assert.equal((await t.call('GET', '/api/progress', 'user_r_large')).body.progress.c199.completedLessonIds.length, 60)
})

it('deleting an account deletes what it published, and nothing of anyone else', async () => {
  const mine = await published('user_r_leaving', 'r-leaving')
  const theirs = await published('user_r_staying', 'r-staying')
  assert.deepEqual((await t.call('DELETE', '/api/account', 'user_r_leaving')).body, { deleted: true })
  assert.deepEqual(await t.db.select().from(schema.releases).where(eq(schema.releases.docId, mine)), [])
  assert.equal((await t.call('GET', `/api/published/course/${theirs}`)).status, 200)
})

it('a removed course leaves its public link too, and comes back when restored', async () => {
  const id = await published('user_r_remover', 'r-removed')
  const status = async (path: string) => (await t.call('GET', path)).status
  await t.call('DELETE', `/api/courses/${id}`, 'user_r_remover')
  assert.deepEqual([await status(`/api/published/course/${id}`), await status(`/api/published/course/${id}/1`)], [404, 404])
  await t.call('POST', `/api/courses/${id}/restore`, 'user_r_remover')
  assert.equal(await status(`/api/published/course/${id}`), 200)
})

it('counts requests by the address the host saw, not one the caller wrote', async () => {
  const app = createApp(t.db, auth, URLS, [], undefined, { max: 2, windowMs: 60_000 })
  const hit = (forged: string) => app.request('/api/community', { headers: { 'x-real-ip': '203.0.113.9', 'x-forwarded-for': forged } })
  assert.deepEqual([(await hit('1.1.1.1')).status, (await hit('2.2.2.2')).status, (await hit('3.3.3.3')).status], [200, 200, 429])
})

it('an oversized live message closes that socket and never the server', async () => {
  const port = 20_000 + Math.floor(Math.random() * 20_000)
  const server = spawn(process.execPath, ['src/main.ts'], {
    cwd: new URL('..', import.meta.url), env: { ...process.env, DATABASE_URL: 'memory://', PORT: String(port), HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'ignore'],
  })
  try {
    for await (const chunk of server.stdout) if (String(chunk).includes('boot.listening')) break
    const socket = new WebSocket(`ws://127.0.0.1:${port}/api/live`)
    await once(socket, 'open')
    socket.send('x'.repeat(20_000))
    const [code] = await once(socket, 'close')
    assert.equal(code, 1009)
    assert.equal((await fetch(`http://127.0.0.1:${port}/health`)).status, 200)
  } finally {
    server.kill('SIGKILL')
  }
})

it('every migration is newer than the one before it, or Drizzle would skip it without a word', async () => {
  const journal = JSON.parse(await readFile(new URL('../drizzle/meta/_journal.json', import.meta.url), 'utf8')) as { entries: { idx: number; when: number; tag: string }[] }
  journal.entries.forEach((entry, i) => {
    assert.equal(entry.idx, i)
    if (i) assert.ok(entry.when > journal.entries[i - 1]!.when, `${entry.tag} needs a "when" above ${journal.entries[i - 1]!.tag}`)
  })
})
