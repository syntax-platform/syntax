import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { sampleCourse, setup } from './helpers.ts'

let t: Awaited<ReturnType<typeof setup>>
before(async () => (t = await setup()))
after(() => t.close())

it('refuses a second course with the same short id and names a free one', async () => {
  const user = 'user_short_ids'
  assert.equal((await t.call('POST', '/api/courses', user, { course: sampleCourse('slopes') })).status, 201)
  const again = await t.call('POST', '/api/courses', user, { course: sampleCourse('slopes') })
  assert.equal(again.status, 409)
  assert.match(again.body.error, /"slopes-2"/)
  assert.equal((await t.call('POST', '/api/courses', user, { course: sampleCourse('slopes-2') })).status, 201)
  assert.match((await t.call('POST', '/api/courses', user, { course: sampleCourse('slopes') })).body.error, /"slopes-3"/)
  // Another owner may use the same short id.
  assert.equal((await t.call('POST', '/api/courses', 'user_other_owner', { course: sampleCourse('slopes') })).status, 201)
  assert.equal((await t.call('GET', '/api/courses', user)).body.courses.length, 2)
})

it('lets only one of two simultaneous creates with the same short id through', async () => {
  const user = 'user_short_race'
  const both = await Promise.all([1, 2].map(() => t.call('POST', '/api/courses', user, { course: sampleCourse('race') })))
  assert.deepEqual(both.map(r => r.status).sort(), [201, 409])
})

it('returns the first course to a retry with the same requestId instead of refusing it', async () => {
  const user = 'user_short_retry'
  const first = await t.call('POST', '/api/courses', user, { course: sampleCourse('retry'), requestId: 'r-1' })
  const retry = await t.call('POST', '/api/courses', user, { course: sampleCourse('retry'), requestId: 'r-1' })
  assert.equal(retry.status, 201)
  assert.equal(retry.body.id, first.body.id)
})
