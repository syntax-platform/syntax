import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, before, it } from 'node:test'
import { offeredOf } from '@syntax-platform/course'
import { courseLessonTypes } from '@syntax-platform/course/parts'
import { sampleCourse, setup } from './helpers.ts'

let t: Awaited<ReturnType<typeof setup>>
before(async () => (t = await setup()))
after(() => t.close())

it('lists every lesson type on offer and every edit in a line each, short enough to read whole', async () => {
  const { body, status } = await t.call('GET', '/api/reference')
  assert.equal(status, 200)
  assert.deepEqual(body.lessonTypes.map((k: { kind: string }) => k.kind).sort(), offeredOf(courseLessonTypes()).list().map(k => k.kind).sort())
  for (const kind of body.lessonTypes) assert.ok(kind.task && kind.purpose, `${kind.kind} has a purpose and a usual task`)
  assert.ok(body.ops.some((o: { op: string; purpose: string }) => o.op === 'page.add' && o.purpose))
  assert.ok(JSON.stringify(body).length < 6000, `the list is ${JSON.stringify(body).length} characters`)
  assert.match(body.version, /^[0-9a-f]{12}$/)
  assert.equal((await t.call('GET', '/api/reference')).body.version, body.version)
})

it("gives one lesson type whole, and passes its own example through the course check", async () => {
  const { body } = await t.call('GET', '/api/reference')
  for (const { kind } of body.lessonTypes) {
    const whole = (await t.call('GET', `/api/reference/${kind}`)).body
    assert.equal(whole.version, body.version)
    assert.ok(whole.input && whole.example, `${kind} has its input schema and an example`)
    if (kind === 'workspace' || kind === 'write-code') {
      assert.equal(whole.input.properties.worked, undefined)
      assert.equal(whole.example.worked, undefined)
    }
    const course = { id: 'c', name: 'C', lessons: [{ id: 'l', name: 'L', pages: [{ id: 'p', kind, input: whole.example }] }] }
    const checked = await t.call('POST', '/api/check-course', undefined, { course })
    assert.equal(checked.body.ok, true, `${kind}: ${JSON.stringify(checked.body.problems)}`)
  }
  assert.ok((await t.call('GET', '/api/reference/choose-one')).body.answer, 'questions carry their answer shape')
  // Several at once come in short: whole, they filled a quarter of a free chat.
  const several = (await t.call('GET', '/api/reference/keypad,plot')).body
  assert.deepEqual(several.lessonTypes.map((k: { kind: string }) => k.kind), ['keypad', 'plot'])
  assert.match(several.lessonTypes[1].fields, /prompt, x\?: .*points\?:/)
  assert.ok(JSON.stringify(several).length < 3000, `${JSON.stringify(several).length} characters`)
  assert.equal((await t.call('GET', '/api/reference/keypad,choose-two')).status, 404)
  const missing = await t.call('GET', '/api/reference/choose-two')
  assert.equal(missing.status, 404)
  assert.equal(missing.body.code, 'not_found')
  assert.match(missing.body.error, /The lesson types are: .*choose-one/)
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
