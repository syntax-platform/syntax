import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { adminDoor } from '../src/admin/door.ts'
import { createApp } from '../src/app.ts'
import { openDb } from '../src/db/index.ts'
import { setup } from './helpers.ts'

let t: Awaited<ReturnType<typeof setup>>
before(async () => {
  t = await setup()
})
after(() => t.close())

const makerId = 'user_community_maker'

function sampleCourse(id: string, name: string, subject: string) {
  return {
    schemaVersion: 1,
    kind: 'course',
    id,
    name,
    subject,
    description: `Learn ${name} step by step.`,
    lessons: [
      {
        id: 'intro',
        name: 'First Look',
        pages: [{ id: 'p1', kind: 'text', input: { body: `Start learning ${name} here.` } }],
      },
    ],
  }
}

it('reports live Postgres health and sets security headers', async () => {
  const res = await t.app.request('/health')
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(res.headers.get('x-frame-options'), 'DENY')
  const body = (await res.json()) as { ok: boolean; db: string; uptimeSec: number; commit: unknown }
  assert.equal(body.ok, true)
  assert.equal(body.db, 'ok')
  assert.equal(typeof body.uptimeSec, 'number')
  // Only a server Railway built from GitHub knows its commit.
  assert.equal(body.commit, null)
})

it('serves listed published courses at GET /api/community with subject, search, and unpublish updates', async () => {
  const empty = await (await t.app.request('/api/community')).json()
  assert.deepEqual(empty, { courses: [], subjects: [], total: 0 })

  const named = await t.call('PUT', '/api/maker', makerId, { displayName: 'Ada Lovelace' })
  assert.equal(named.status, 200)

  const c1 = await t.call('POST', '/api/courses', makerId, { course: sampleCourse('waves-101', 'Waves in Motion', 'Science') })
  assert.equal(c1.status, 201)
  const c2 = await t.call('POST', '/api/courses', makerId, { course: sampleCourse('draft-only', 'Hidden Draft', 'Math') })
  assert.equal(c2.status, 201)
  const c3 = await t.call('POST', '/api/courses', makerId, { course: sampleCourse('logic-101', 'Boolean Logic', 'Computer Science') })
  assert.equal(c3.status, 201)

  // Publish c1 and c3; leave c2 as a draft.
  assert.equal((await t.call('POST', `/api/courses/${c1.body.id}/publish`, makerId, {})).status, 200)
  assert.equal((await t.call('POST', `/api/courses/${c3.body.id}/publish`, makerId, {})).status, 200)

  const all = await (await t.app.request('/api/community')).json() as {
    courses: Array<{ id: string; name: string; subject: string; maker: { name: string } | null }>
    subjects: string[]
    total: number
  }
  assert.equal(all.total, 2)
  assert.deepEqual(all.subjects, ['Computer Science', 'Science'])
  assert.equal(all.courses.some(c => c.name === 'Hidden Draft'), false)
  assert.equal(all.courses.every(c => c.maker?.name === 'Ada Lovelace'), true)

  // Filter by subject and search query.
  const scienceOnly = await (await t.app.request('/api/community?subject=Science')).json() as { total: number; courses: Array<{ name: string }> }
  assert.equal(scienceOnly.total, 1)
  assert.equal(scienceOnly.courses[0]?.name, 'Waves in Motion')

  const searchLogic = await (await t.app.request('/api/community?q=boolean')).json() as { total: number; courses: Array<{ name: string }> }
  assert.equal(searchLogic.total, 1)
  assert.equal(searchLogic.courses[0]?.name, 'Boolean Logic')

  // Unpublishing removes it from Community immediately.
  assert.equal((await t.call('POST', `/api/courses/${c1.body.id}/unpublish`, makerId, {})).status, 200)
  const afterUnpublish = await (await t.app.request('/api/community')).json() as { total: number; courses: Array<{ name: string }> }
  assert.equal(afterUnpublish.total, 1)
  assert.equal(afterUnpublish.courses[0]?.name, 'Boolean Logic')
})

it('enforces sliding-window rate limits while keeping /health exempt', async () => {
  const opened = await openDb()
  try {
    const app = createApp(
      opened.db,
      { origins: ['http://localhost:5189'] },
      { server: 'http://localhost:8787', site: 'http://localhost:5189' },
      adminDoor(opened.db, { owners: [], url: '' }, null),
      { max: 2, windowMs: 60_000 },
    )
    const headers = { 'x-forwarded-for': '203.0.113.42' }
    assert.equal((await app.request('/api/community', { headers })).status, 200)
    assert.equal((await app.request('/api/community', { headers })).status, 200)
    const third = await app.request('/api/community', { headers })
    assert.equal(third.status, 429)
    const thirdBody = (await third.json()) as { code: string }
    assert.equal(thirdBody.code, 'too_many')
    assert.ok(Number(third.headers.get('retry-after')) >= 1)

    // /health stays reachable for Railway healthchecks even if an IP hits the limit.
    assert.equal((await app.request('/health', { headers })).status, 200)
  } finally {
    await opened.close()
  }
})
