import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { events } from '../src/courses.ts'
import { sampleCourse, setText, setupHttp } from './helpers.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

it('lets only the owner unpublish, remove and restore a course, keeping release history', async () => {
  const ann = 'user_life_ann'
  const bob = 'user_life_bob'
  const maker = await t.call('PUT', '/api/maker', ann, { displayName: 'Ann' })
  const makerId = maker.body.id as string
  const ai = await t.connect(ann, 'Claude')

  const made = await t.call('POST', '/api/courses', ann, { course: sampleCourse('life-1') })
  assert.equal(made.status, 201)
  const id = made.body.id as string

  // AI cannot publish, unpublish or remove.
  assert.equal((await t.call('POST', `/api/courses/${id}/publish`, ai.tokens.access_token)).status, 403)
  assert.equal((await t.call('POST', `/api/courses/${id}/publish`, ann, { note: 'v1' })).status, 200)
  assert.equal((await t.call('POST', `/api/courses/${id}/unpublish`, ai.tokens.access_token)).status, 403)
  assert.equal((await t.call('DELETE', `/api/courses/${id}`, ai.tokens.access_token)).status, 403)
  // Stranger gets 404.
  assert.equal((await t.call('POST', `/api/courses/${id}/unpublish`, bob)).status, 404)
  assert.equal((await t.call('DELETE', `/api/courses/${id}`, bob)).status, 404)

  // Published: visible on public profile and release route.
  assert.equal((await t.call('GET', `/api/published/course/${id}`)).status, 200)
  assert.equal((await t.call('GET', `/api/makers/${makerId}`)).body.courses.length, 1)

  // Owner unpublishes: hidden from public routes, status returns to draft, release history preserved on republish.
  const unpub = await t.call('POST', `/api/courses/${id}/unpublish`, ann)
  assert.equal(unpub.status, 200)
  assert.equal((await t.call('GET', `/api/published/course/${id}`)).status, 404)
  assert.equal((await t.call('GET', `/api/makers/${makerId}`)).body.courses.length, 0)
  assert.equal((await t.call('GET', `/api/courses/${id}`, ann)).body.status, 'draft')

  const repub = await t.call('POST', `/api/courses/${id}/publish`, ann, { note: 'v2' })
  assert.equal(repub.status, 200)
  assert.equal(repub.body.number, 2)

  // Owner removes to Removed, then restores with history intact.
  assert.equal((await t.call('DELETE', `/api/courses/${id}`, ann)).status, 200)
  assert.equal((await t.call('GET', `/api/courses/${id}`, ann)).status, 404)
  assert.equal((await t.call('GET', '/api/courses', ann)).body.courses.some((c: { id: string }) => c.id === id), false)
  assert.equal((await t.call('GET', '/api/removed', ann)).body.courses.some((c: { id: string }) => c.id === id), true)
  assert.equal((await t.call('GET', `/api/makers/${makerId}`)).body.courses.length, 0)

  assert.equal((await t.call('POST', `/api/courses/${id}/restore`, ann)).status, 200)
  assert.equal((await t.call('GET', `/api/courses/${id}`, ann)).status, 200)
  assert.equal((await t.call('GET', `/api/makers/${makerId}`)).body.courses.length, 1)
})

it('disconnecting an AI stops its active run, fires connection_revoked and refuses further calls at once', async () => {
  const ann = 'user_revoke_ann'
  const made = await t.call('POST', '/api/courses', ann, { course: sampleCourse('rev-1') })
  const id = made.body.id as string
  const ai = await t.connect(ann, 'Claude')

  const edit = await t.call('POST', `/api/courses/${id}/ops`, ai.tokens.access_token, {
    ops: [setText('steeper', 'compare', 'Mid run')],
  }, { 'x-syntax-run': 'run-rev-1' })
  assert.equal(edit.status, 200)

  const list = await t.call('GET', '/api/connections', ann)
  assert.equal(list.body.connections.length, 1)
  const connId = list.body.connections[0].id as string
  assert.equal(list.body.connections[0].name, 'Claude')
  assert.equal(typeof list.body.connections[0].allowedAt, 'number')
  assert.equal(typeof list.body.connections[0].lastUsedAt, 'number')

  const revokedEvents: [string, string][] = []
  const onRevoked = (cId: string, uId: string) => revokedEvents.push([cId, uId])
  events.on('connection_revoked', onRevoked)
  try {
    const del = await t.call('DELETE', `/api/connections/${connId}`, ann)
    assert.equal(del.status, 200)
  } finally {
    events.off('connection_revoked', onRevoked)
  }
  assert.deepEqual(revokedEvents, [[connId, ann]])

  // Active run is now stopped, and the AI token is immediately refused.
  const runs = await t.call('GET', `/api/courses/${id}/runs`, ann)
  assert.equal(runs.body.runs[0].status, 'stopped')
  assert.equal(typeof runs.body.runs[0].endedAt, 'number')
  assert.equal((await t.call('POST', `/api/courses/${id}/ops`, ai.tokens.access_token, {
    ops: [setText('steeper', 'compare', 'After revoke')],
  })).status, 401)
})
