import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { ADMIN, sampleCourse, setText, setup } from './helpers.ts'
import { publicMakerId } from '../src/users.ts'

let t: Awaited<ReturnType<typeof setup>>
before(async () => (t = await setup()))
after(() => t.close())

async function draft(user: string) {
  const made = await t.call('POST', '/api/courses', user, { course: sampleCourse() })
  assert.equal(made.status, 201)
  const id = made.body.id
  const path = '/api/courses/' + id
  return {
    path, latest: '/api/published/course/' + id,
    publish: (note?: string) => t.call('POST', path + '/publish', user, { note }),
    edit: async (text: string) => {
      const res = await t.call('POST', path + '/ops', user, { ops: [setText('rise-over-run', 'intro', text)] })
      assert.equal(res.status, 200)
    },
  }
}

async function name(user: string) {
  const saved = await t.call('PUT', '/api/maker', user, { displayName: '  Alex  ' })
  assert.equal(saved.status, 200)
  assert.equal(saved.body.displayName, 'Alex')
  assert.equal(saved.body.official, false)
  assert.equal(typeof saved.body.id, 'string')
}

it('asks for a maker name and only lets the person read or change it', async () => {
  const user = 'user_maker'
  const course = await draft(user)
  const blocked = await course.publish()
  assert.equal(blocked.status, 409)
  assert.match(blocked.body.error, /choose a maker name/i)
  assert.equal((await t.call('GET', course.latest)).status, 404)
  assert.equal((await t.call('GET', '/api/maker', user)).body.displayName, null)
  const ai = (await t.connect(user)).tokens.access_token
  for (const method of ['GET', 'PUT'])
    assert.equal((await t.call(method, '/api/maker', ai, method === 'PUT' ? { displayName: 'Another' } : undefined)).status, 403)
  for (const displayName of [' ', 'Official Author', 'alex@example.org', '555-123-4567'])
    assert.equal((await t.call('PUT', '/api/maker', user, { displayName })).status, 422)
  await name(user)
  assert.equal((await t.call('GET', '/api/maker', user)).body.displayName, 'Alex')
  assert.equal((await course.publish()).body.number, 1)
})

it('gives the official check to an account an admin chose, and to nothing a course says about itself', async () => {
  const user = 'user_official'
  const made = await t.call('POST', '/api/courses', user, { course: { ...sampleCourse(), author: 'Syntax' } })
  const path = '/api/courses/' + made.body.id
  const maker = async () => (await t.call('GET', '/api/courses', user)).body.courses[0].maker
  assert.equal(await maker(), null)
  assert.equal((await t.call('PUT', '/api/maker', user, { displayName: 'Syntax' })).status, 422)
  await name(user)
  assert.equal((await maker()).official, false)

  const grant = (as: string, official: unknown = true) => t.call('POST', '/api/admin/set_official', as, { personId: publicMakerId(user), official })
  assert.equal((await grant(user)).status, 404)
  assert.equal((await grant((await t.connect(ADMIN)).tokens.access_token)).status, 404)
  assert.equal((await grant(ADMIN, 'yes')).status, 400)
  assert.equal((await t.call('POST', '/api/admin/set_official', ADMIN, { personId: 'nobody', official: true })).status, 404)
  assert.equal((await maker()).official, false)

  assert.equal((await grant(ADMIN)).body.done, true)
  assert.equal((await maker()).official, true)
  assert.equal((await t.call('PUT', '/api/maker', user, { displayName: 'Syntax' })).status, 200)
  await t.call('POST', path + '/publish', user, {})
  assert.deepEqual((await t.call('GET', '/api/published/course/' + made.body.id)).body.maker, await maker())
  assert.equal((await grant(ADMIN, false)).body.done, true)
  assert.equal((await maker()).official, false)
})

it('keeps each numbered release separate from later drafts and the newest copy', async () => {
  const user = 'user_releases'
  const course = await draft(user)
  await name(user)
  assert.equal((await t.call('GET', course.path, user)).body.listed, false)
  assert.deepEqual((await course.publish('First')).body, { number: 1, publishedVersion: 1 })
  const first = (await t.call('GET', course.latest + '/1')).body
  assert.equal(first.note, 'First')
  assert.deepEqual({ ...first.maker, id: typeof first.maker.id }, { id: 'string', name: 'Alex', official: false })
  assert.doesNotMatch(JSON.stringify(first), /user_releases/)
  assert.equal(first.publishedBy, undefined)
  await course.edit('Second draft')
  await course.edit('Ready for class')
  assert.deepEqual((await course.publish('Update')).body, { number: 2, publishedVersion: 3 })
  await course.edit('Still private')
  assert.deepEqual((await t.call('GET', course.latest + '/1')).body, first)
  const latest = (await t.call('GET', course.latest)).body
  assert.deepEqual(latest, (await t.call('GET', course.latest + '/2')).body)
  assert.equal(latest.course.lessons[0].pages[0].input.body, 'Ready for class')
  assert.equal((await t.call('GET', course.path, user)).body.listed, true)
  assert.equal((await t.call('GET', course.latest + '/3')).status, 404)
  assert.equal((await t.call('GET', course.latest + '/0')).status, 400)
})

it('points to the private detail without echoing it or changing the release', async () => {
  const user = 'user_private'
  await name(user)
  const course = await draft(user)
  await course.publish()
  const first = (await t.call('GET', course.latest)).body
  await course.edit('Ask teacher@example.org for help.')
  const blocked = await course.publish()
  assert.equal(blocked.status, 422)
  const [problem] = blocked.body.problems
  assert.equal(problem.at, 'lessons[0].pages[0].input.body')
  assert.equal(problem.code, 'public-email')
  assert.match(problem.fix, /remove/i)
  assert.doesNotMatch(JSON.stringify(blocked.body), /teacher@example/)
  assert.deepEqual((await t.call('GET', course.latest)).body, first)
  await course.edit('Ask your teacher for help.')
  // An address is only words to a learner: a note may name a site.
  assert.equal((await course.publish('See https://example.org')).body.number, 2)
})

it('shares the last of 20 daily publishes across simultaneous courses for one maker', async () => {
  const user = 'user_quota'
  await name(user)
  const a = await draft(user), b = await draft(user)
  for (let i = 1; i <= 19; i++) assert.equal((await a.publish()).body.number, i)
  const pair = await Promise.all([a.publish(), b.publish()])
  assert.deepEqual(pair.map(r => r.status).sort(), [200, 429])
  const limit = pair.find(r => r.status === 429)!.body
  assert.match(limit.error, /20/)
  assert.match(limit.next, /stop/i)
  assert.equal(limit.resetAt, new Date().setUTCHours(24, 0, 0, 0))
  assert.equal((await b.publish()).status, 429)
  await name('user_another')
  assert.equal((await (await draft('user_another')).publish()).status, 200)
})

it('migrates the older published copy without exposing the newer draft', async () => {
  const db = new PGlite()
  const migrate = async (name: string) => {
    const sql = await readFile(new URL('../drizzle/' + name + '.sql', import.meta.url), 'utf8')
    await db.exec('BEGIN; ' + sql + ' COMMIT;')
  }
  try {
    await migrate('0000_init')
    await migrate('0001_equal_the_hunter')
    await migrate('0002_shared_runs')
    await db.exec(`
      INSERT INTO courses (id, owner_id, document, version, published_version, published_document, created_at, updated_at)
      VALUES ('a', 'ann', '{"name":"Draft"}', 3, 2, '{"name":"Published"}', 1, 10),
             ('b', 'bob', '{}', 1, NULL, NULL, 1, 2);
    `)
    await migrate('0003_course_releases')
    assert.deepEqual((await db.query('SELECT doc_id, number, version, document FROM releases')).rows,
      [{ doc_id: 'a', number: 1, version: 2, document: { name: 'Published' } }])
    assert.deepEqual((await db.query('SELECT listed FROM courses ORDER BY id')).rows, [{ listed: true }, { listed: false }])
  } finally {
    await db.close()
  }
})
