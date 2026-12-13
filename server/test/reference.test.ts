import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, before, it } from 'node:test'
import { courseKinds } from '@syntax-platform/course/parts'
import { sampleCourse, setup } from './helpers.ts'

let t: Awaited<ReturnType<typeof setup>>
before(async () => (t = await setup()))
after(() => t.close())

it('gives every installed kind with its task, and the whole schema, guide and version', async () => {
  const { body } = await t.call('GET', '/api/reference')
  const names = body.kinds.map((k: { kind: string }) => k.kind)
  assert.deepEqual(names.sort(), courseKinds().list().map(k => k.kind).sort())
  for (const kind of body.kinds) assert.ok(kind.task, `${kind.kind} has a usual task`)
  assert.ok(body.kinds.some((k: { answer?: unknown }) => k.answer), 'question kinds carry their answer shape')
  assert.ok(body.courseSchema.$defs, 'the course schema holds each kind')
  assert.match(body.guide, /^## /m)
  assert.match(body.version, /^[0-9a-f]{12}$/)
  assert.equal((await t.call('GET', '/api/reference')).body.version, body.version)
})

it("passes each kind's own example through the page check", async () => {
  const { body } = await t.call('GET', '/api/reference')
  for (const kind of body.kinds) {
    const checked = await t.call('POST', '/api/check-page', undefined, { kind: kind.kind, input: kind.example })
    assert.equal(checked.body.ok, true, `${kind.kind}: ${JSON.stringify(checked.body.problems)}`)
  }
})

it('checks a whole course without writing it', async () => {
  const file = await readFile(new URL('../../courses/sample-springs-and-pendulums.syntax', import.meta.url), 'utf8')
  const physics = await t.call('POST', '/api/check-course', undefined, { course: JSON.parse(file) })
  assert.equal(physics.status, 200)
  assert.deepEqual(physics.body.problems, [])
  assert.equal(physics.body.ok, true)
  const broken = sampleCourse()
  broken.lessons[0]!.pages = []
  const refused = await t.call('POST', '/api/check-course', undefined, { course: broken })
  assert.equal(refused.body.ok, false)
  assert.equal(refused.body.problems[0].code, 'empty-lesson')
  assert.equal((await t.call('GET', '/api/courses', 'user_reference')).body.courses.length, 0)
})
