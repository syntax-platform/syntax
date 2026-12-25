import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleCourse, setup } from './helpers.ts'

test('a course keeps its level, and a caller from before levels never meets it', async () => {
  const t = await setup()
  const made = await t.call('POST', '/api/courses', 'u1', { course: sampleCourse(), level: 'high-school' })
  assert.equal(made.status, 201)
  const path = `/api/courses/${made.body.id}`
  const asked = async () => (await t.call('GET', `${path}?knows=level`, 'u1')).body
  assert.equal((await asked()).level, 'high-school')
  assert.equal('level' in (await asked()).course, false, 'beside the course, not inside')
  const older = (await t.call('GET', path, 'u1')).body
  assert.equal(JSON.stringify(older).includes('high-school'), false)
  assert.equal(JSON.stringify((await t.call('GET', '/api/courses', 'u1')).body).includes('high-school'), false)

  // An older website saves the whole course again without a level, and does not take it away.
  const saved = await t.call('POST', `${path}/ops`, 'u1', { ops: [{ op: 'course.replace', args: { course: { ...older.course, name: 'Steeper Slopes' } } }] })
  assert.equal(saved.status, 200)
  assert.deepEqual([(await asked()).course.name, (await asked()).level], ['Steeper Slopes', 'high-school'])
  assert.equal((await t.call('POST', `${path}/ops`, 'u1', { ops: [{ op: 'course.set', args: { level: 'university' } }] })).status, 200)

  await t.call('PUT', '/api/maker', 'u1', { displayName: 'Alex' })
  assert.equal((await t.call('POST', `${path}/publish`, 'u1', {})).status, 200)
  const published = (await t.call('GET', `/api/published/course/${made.body.id}`)).body
  assert.deepEqual([published.level, 'level' in published.course], ['university', false])
  assert.equal((await t.call('GET', '/api/community')).body.courses[0].level, 'university')

  // A level from a Syntax newer than this one is left out, and the course is still made.
  const newer = await t.call('POST', '/api/courses', 'u1', { course: { ...sampleCourse(), id: 'other' }, level: 'kindergarten' })
  assert.equal(newer.status, 201)
  await t.close()
})
