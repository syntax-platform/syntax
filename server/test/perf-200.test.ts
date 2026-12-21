import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, it } from 'node:test'
import { courseChanges, courses } from '../src/db/schema.ts'
import { sampleCourse, setText, setupHttp } from './helpers.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

it('lists, outlines, edits and publishes quickly with 200 courses in one account', async () => {
  const user = 'user_perf_200'
  await t.call('PUT', '/api/maker', user, { displayName: 'Perf Maker' })
  const ai = await t.connect(user, 'Claude')
  const connId = (await t.call('GET', '/api/connections', user)).body.connections[0].id as string

  const now = Date.now()
  const courseRows = []
  const changeRows = []
  let targetId = ''
  for (let i = 0; i < 200; i++) {
    const id = randomUUID()
    if (i === 100) targetId = id
    const doc = sampleCourse(`perf-${i}`)
    doc.name = `Course ${i}`
    courseRows.push({ id, ownerId: user, document: doc as any, version: 1, createdAt: new Date(now - i * 1000), updatedAt: new Date(now - i * 1000) })
    changeRows.push({
      courseId: id, version: 1, kind: 'create', actorKind: i % 2 === 0 ? 'ai' : 'person',
      actorId: user, connectionId: i % 2 === 0 ? connId : null, runId: null,
      ops: [{ op: 'course.create', args: { course: doc } }] as any, inverseOps: [] as any, createdAt: new Date(now - i * 1000),
    })
  }
  await t.db.insert(courses).values(courseRows)
  await t.db.insert(courseChanges).values(changeRows)

  const measure = async <T>(fn: () => Promise<T>) => {
    const start = performance.now()
    const value = await fn()
    return { ms: Math.round((performance.now() - start) * 10) / 10, value }
  }

  // Warm one list call, then measure list, outline, edit, publish over real HTTP.
  await t.call('GET', '/api/courses', user)
  const listed = await measure(() => t.call('GET', '/api/courses', user))
  const outline = await measure(() => t.call('GET', `/api/courses/${targetId}/outline`, user))
  const edited = await measure(() => t.call('POST', `/api/courses/${targetId}/ops`, ai.tokens.access_token, {
    ops: [setText('steeper', 'compare', 'Fast edit')],
    baseVersion: 1,
  }))
  const published = await measure(() => t.call('POST', `/api/courses/${targetId}/publish`, user, { note: 'v1' }))

  assert.equal(listed.value.status, 200)
  assert.equal(listed.value.body.courses.length, 200)
  assert.equal(listed.value.body.courses.filter((c: { lastAi: string | null }) => c.lastAi === 'Claude').length, 100)
  assert.equal(outline.value.status, 200)
  assert.equal(edited.value.status, 200)
  assert.equal(published.value.status, 200)

  console.log(`200-course timings (ms): list=${listed.ms} outline=${outline.ms} edit=${edited.ms} publish=${published.ms}`)
  assert.ok(listed.ms < 500, `list took ${listed.ms}ms`)
  assert.ok(outline.ms < 200, `outline took ${outline.ms}ms`)
  assert.ok(edited.ms < 200, `edit took ${edited.ms}ms`)
  assert.ok(published.ms < 200, `publish took ${published.ms}ms`)
})
