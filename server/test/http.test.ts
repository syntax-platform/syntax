import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { sampleCourse, setText, setup, token } from './helpers.ts'

let t: Awaited<ReturnType<typeof setup>>
before(async () => (t = await setup()))
after(() => t.close())

async function made(owner = 'user_ann') {
  const res = await t.call('POST', '/api/courses', owner, { course: sampleCourse() })
  assert.equal(res.status, 201)
  return res.body.id as string
}

describe('auth', () => {
  it('refuses a call with no token, a token for another site and an expired token', async () => {
    assert.equal((await t.call('GET', '/api/courses')).status, 401)
    const otherSite = await t.call('GET', '/api/courses', await token('user_ann', { azp: 'https://evil.test' }))
    assert.equal(otherSite.status, 401)
    const expired = await t.call('GET', '/api/courses', await token('user_ann', { expiresIn: -60 }))
    assert.equal(expired.status, 401)
    assert.match(expired.body.error, /expired/)
  })

  it('accepts an API key, records the CLI or an AI run as the actor, and refuses it once deleted', async () => {
    const id = await made()
    const key = await t.call('POST', '/api/keys', 'user_ann', { name: 'laptop' })
    assert.equal(key.status, 201)
    assert.equal((await t.call('POST', '/api/keys', key.body.key, { name: 'again' })).status, 403)
    const cli = await t.call('POST', `/api/courses/${id}/ops`, key.body.key, { ops: [{ op: 'course.rename', args: { name: 'Lines' } }] })
    assert.equal(cli.body.change.actor.kind, 'cli')
    const ai = await t.call('POST', `/api/courses/${id}/ops`, key.body.key, { ops: [setText('steeper', 'compare', 'AI text')] }, { 'x-syntax-actor': 'ai', 'x-syntax-run': 'run-1' })
    assert.deepEqual(ai.body.change.actor, { kind: 'ai', id: 'user_ann', runId: 'run-1' })
    assert.equal((await t.call('DELETE', `/api/keys/${key.body.id}`, 'user_ann')).status, 200)
    assert.equal((await t.call('GET', '/api/courses', key.body.key)).status, 401)
  })

  it('hides a course from strangers, refuses viewers an edit, and opens it by link access', async () => {
    const id = await made()
    assert.equal((await t.call('GET', `/api/courses/${id}`, 'user_bob')).status, 404)
    assert.equal((await t.call('PUT', `/api/courses/${id}/link`, 'user_ann', { access: 'viewer' })).status, 200)
    assert.equal((await t.call('GET', `/api/courses/${id}`, 'user_bob')).body.role, 'viewer')
    assert.equal((await t.call('POST', `/api/courses/${id}/ops`, 'user_bob', { ops: [setText('steeper', 'compare', 'x')] })).status, 403)
    assert.equal((await t.call('PUT', `/api/courses/${id}/members/user_bob`, 'user_ann', { role: 'editor' })).status, 200)
    assert.equal((await t.call('POST', `/api/courses/${id}/ops`, 'user_bob', { ops: [setText('steeper', 'compare', 'x')] })).status, 200)
    assert.equal((await t.call('POST', `/api/courses/${id}/publish`, 'user_bob')).status, 403)
    const mine = await t.call('GET', '/api/courses', 'user_bob')
    assert.ok(mine.body.courses.some((c: { id: string; role: string }) => c.id === id && c.role === 'editor'))
  })
})

describe('changes', () => {
  it('refuses a stale baseVersion with 409 and a bad op with 422 and the core fix', async () => {
    const id = await made()
    const first = await t.call('POST', `/api/courses/${id}/ops`, 'user_ann', { baseVersion: 1, ops: [setText('rise-over-run', 'intro', 'v2')] })
    assert.equal(first.body.version, 2)
    const stale = await t.call('POST', `/api/courses/${id}/ops`, 'user_ann', { baseVersion: 1, ops: [setText('rise-over-run', 'intro', 'v3')] })
    assert.equal(stale.status, 409)
    assert.match(stale.body.error, /changes\?after=1/)
    const bad = await t.call('POST', `/api/courses/${id}/ops`, 'user_ann', { ops: [setText('no-such-lesson', 'intro', 'x')] })
    assert.equal(bad.status, 422)
    assert.match(bad.body.error, /There is no lesson "no-such-lesson"\. Lessons are: rise-over-run, steeper/)
    const changes = await t.call('GET', `/api/courses/${id}/changes?after=0`, 'user_ann')
    assert.deepEqual(changes.body.changes.map((c: { version: number; kind: string }) => [c.version, c.kind]), [[1, 'create'], [2, 'edit']])
  })

  it('undoes after another person edited elsewhere, redoes, and refuses with a plain reason when the part is gone', async () => {
    const id = await made()
    await t.call('PUT', `/api/courses/${id}/members/user_bob`, 'user_ann', { role: 'editor' })
    await t.call('POST', `/api/courses/${id}/ops`, 'user_ann', { ops: [setText('rise-over-run', 'intro', 'Ann wrote this')] })
    await t.call('POST', `/api/courses/${id}/ops`, 'user_bob', { ops: [setText('steeper', 'compare', 'Bob wrote this')] })
    const undo = await t.call('POST', `/api/courses/${id}/undo`, 'user_ann', {})
    assert.equal(undo.status, 200)
    assert.deepEqual([undo.body.change.kind, undo.body.change.target], ['undo', 2])
    assert.equal(undo.body.course.lessons[0].pages[0].input.body, 'A slope is rise over run.')
    assert.equal(undo.body.course.lessons[1].pages[0].input.body, 'Bob wrote this')
    assert.equal((await t.call('POST', `/api/courses/${id}/undo`, 'user_ann', { version: 2 })).status, 409)
    const redo = await t.call('POST', `/api/courses/${id}/redo`, 'user_ann')
    assert.equal(redo.body.course.lessons[0].pages[0].input.body, 'Ann wrote this')
    assert.equal((await t.call('POST', `/api/courses/${id}/redo`, 'user_ann')).status, 409)

    await t.call('POST', `/api/courses/${id}/ops`, 'user_bob', { ops: [{ op: 'lesson.remove', args: { lessonId: 'rise-over-run' } }] })
    const refused = await t.call('POST', `/api/courses/${id}/undo`, 'user_ann', {})
    assert.equal(refused.status, 422)
    assert.match(refused.body.error, /can no longer be undone, because later changes touched the same part: .*no lesson "rise-over-run"/)
  })

  it('publishes a copy that learners read while editing goes on', async () => {
    const id = await made()
    assert.equal((await t.call('GET', `/api/published/${id}`)).status, 404)
    assert.equal((await t.call('POST', `/api/courses/${id}/publish`, 'user_ann')).body.publishedVersion, 1)
    await t.call('POST', `/api/courses/${id}/ops`, 'user_ann', { ops: [{ op: 'course.rename', args: { name: 'Later' } }] })
    const published = await t.call('GET', `/api/published/${id}`)
    assert.deepEqual([published.body.version, published.body.course.name], [1, 'Slopes'])
  })

  it('serves the reference and checks one page without writing', async () => {
    const reference = await t.call('GET', '/api/reference')
    assert.ok(reference.body.ops.some((o: { op: string }) => o.op === 'page.set'))
    assert.ok(reference.body.kinds.some((k: { kind: string; input: unknown }) => k.kind === 'text' && k.input))
    assert.deepEqual((await t.call('POST', '/api/check-page', undefined, { kind: 'text', input: { body: 'Hi' } })).body, { ok: true, problems: [] })
    const bad = await t.call('POST', '/api/check-page', undefined, { kind: 'text', input: {} })
    assert.equal(bad.body.ok, false)
    assert.match(bad.body.problems[0].at, /^page\.input/)
  })

  it('refuses an invalid new course with where and what to fix', async () => {
    const res = await t.call('POST', '/api/courses', 'user_ann', { course: { ...sampleCourse(), id: 'Not An Id' } })
    assert.equal(res.status, 422)
    assert.match(res.body.error, /at id: An id is lowercase/)
  })
})
