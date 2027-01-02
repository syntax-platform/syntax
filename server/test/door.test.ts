import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { listOps } from '@syntax-platform/course'
import { ACTIONS, ERROR_CODES, inputJsonSchema, type ActionName } from '@syntax-platform/course/actions'
import { DOES } from '@syntax-platform/mcp/guidance'
import { z } from 'zod'
import { sampleCourse, setText, setup } from './helpers.ts'

let t: Awaited<ReturnType<typeof setup>>
before(async () => {
  t = await setup()
})
after(() => t.close())

const ann = 'user_door_ann'
const bob = 'user_door_bob'

/** The fields a value holds that its schema does not name, as paths. An answer says only what its action lists. */
function undeclared(schema: z.ZodType, value: unknown, at = ''): string[] {
  const inner = schema instanceof z.ZodNullable || schema instanceof z.ZodOptional ? schema.unwrap() as z.ZodType : schema
  if (inner instanceof z.ZodArray && Array.isArray(value)) return value.flatMap((item, i) => undeclared(inner.element as z.ZodType, item, `${at}[${i}]`))
  if (!(inner instanceof z.ZodObject) || !value || typeof value !== 'object') return []
  const shape = inner.shape as Record<string, z.ZodType>
  return Object.entries(value).flatMap(([key, item]) => (key in shape ? undeclared(shape[key]!, item, `${at}.${key}`) : [`${at}.${key}`]))
}

function answers(name: ActionName, body: unknown) {
  const parsed = ACTIONS[name].answer.safeParse(body)
  assert.ok(parsed.success, `${name}: ${parsed.success ? '' : JSON.stringify(parsed.error.issues[0])}`)
  assert.deepEqual(undeclared(ACTIONS[name].answer, body), [], `${name} answers fields it does not list`)
}

it('names each action once, in snake_case, with every word of its path in its input', () => {
  for (const [name, action] of Object.entries(ACTIONS)) {
    assert.match(name, /^[a-z]+(_[a-z]+)*$/)
    for (const [, word] of action.path.matchAll(/:(\w+)/g)) assert.ok(word! in action.input.shape, `${name} takes ${word}`)
  }
})

it('shows an AI every tool in under 8 KB, with each edit by its arguments and a page by its fields', () => {
  // Card tools, browser actions and the quiet ones are never shown to a model.
  const tools = Object.entries(ACTIONS).filter(([, action]) => !('appOnly' in action) && !('httpOnly' in action) && !('quiet' in action)).map(([name, action]) => ({ name, description: DOES[name as ActionName], inputSchema: inputJsonSchema(name as ActionName) }))
  const size = JSON.stringify(tools).length
  assert.ok(size < 8000, `the tool list is ${size} characters`)
  const edit = inputJsonSchema('edit_course') as any
  assert.deepEqual(edit.properties.ops.items.properties.op.enum, listOps().map(op => op.op).filter(op => !['course.replace', 'lesson.restore', 'lesson.add'].includes(op)))
  assert.match(edit.properties.ops.items.properties.args.description, /page\.move \{ lessonId, pageId, toLessonId\?, to \}/)
  assert.ok(edit.required.includes('ops') && edit.required.includes('courseId'))
  const written = (inputJsonSchema('write_lesson') as any).properties.pages.items
  assert.deepEqual(Object.keys(written.properties), ['at', 'kind', 'before'])
  const page = (inputJsonSchema('create_course') as any).properties.course.properties.lessons.items.properties.pages.items
  assert.deepEqual(Object.keys(page.properties).sort(), ['before', 'help', 'id', 'input', 'kind', 'mark', 'point', 'say', 'task'])
  assert.match(page.properties.input.description, /read_lesson_types/)
})

it('answers every action in the shape the list says', async () => {
  answers('list_lesson_types', (await t.call('GET', '/api/reference')).body)
  answers('read_lesson_types', (await t.call('GET', '/api/reference/plot')).body)
  answers('check_course', (await t.call('POST', '/api/check-course', undefined, { course: sampleCourse() })).body)
  const made = await t.call('POST', '/api/courses', ann, { course: sampleCourse() })
  assert.equal(made.status, 201)
  answers('create_course', made.body)
  const url = `/api/courses/${made.body.id}`
  answers('list_courses', (await t.call('GET', '/api/courses', ann)).body)
  answers('read_course', (await t.call('GET', url, ann)).body)
  answers('read_outline', (await t.call('GET', url + '/outline', ann)).body)
  answers('read_lesson', (await t.call('GET', url + '/lessons/steeper', ann)).body)
  answers('edit_course', (await t.call('POST', url + '/ops', ann, { ops: [setText('steeper', 'compare', 'Now')] })).body)
  answers('take_back', (await t.call('POST', url + '/take-back', ann)).body)
  answers('read_session', (await t.call('GET', url + '/session', ann)).body)
  answers('undo', (await t.call('POST', url + '/undo', ann)).body)
  answers('redo', (await t.call('POST', url + '/redo', ann)).body)
  const ai = await t.connect(ann)
  const run = { 'x-syntax-run': 'door-run' }
  assert.equal((await t.call('POST', url + '/ops', ai.tokens.access_token, { ops: [setText('steeper', 'compare', 'By AI')] }, run)).status, 200)
  answers('undo_run', (await t.call('POST', '/api/runs/door-run/undo', ann)).body)
})

it('gives every refusal a code from the one list', async () => {
  const made = await t.call('POST', '/api/courses', ann, { course: sampleCourse('door-codes') })
  const url = `/api/courses/${made.body.id}`
  assert.equal((await t.call('PUT', url + '/link', ann, { access: 'viewer' })).status, 200)
  const cases: [() => Promise<{ status: number; body: any }>, string][] = [
    [() => t.call('POST', url + '/ops', ann, { ops: [], requestId: 'a b' }), 'bad_input'],
    [() => t.call('GET', url), 'not_signed_in'],
    [() => t.call('POST', url + '/ops', bob, { ops: [setText('steeper', 'compare', 'x')] }), 'not_allowed'],
    [() => t.call('GET', url + '/lessons/nowhere', ann), 'not_found'],
    [() => t.call('POST', url + '/ops', ann, { baseVersion: 9, ops: [setText('steeper', 'compare', 'x')] }), 'stale_version'],
    [() => t.call('POST', '/api/courses', ann, { course: sampleCourse('door-codes') }), 'id_taken'],
    [() => t.call('POST', url + '/ops', ann, { ops: [setText('nowhere', 'compare', 'x')] }), 'refused'],
    [() => t.call('POST', url + '/redo', ann), 'conflict'],
  ]
  for (const [send, code] of cases) {
    const { body } = await send()
    assert.equal(body.code, code, body.error)
    assert.ok(ERROR_CODES.includes(body.code))
    assert.equal(typeof body.error, 'string')
  }
  const bad = await t.call('POST', url + '/undo', ann, { version: 'last' })
  assert.match(bad.body.error, /^version: /)
  // Every problem is named at once.
  const two = await t.call('POST', url + '/undo', ann, { version: 'last', requestId: 'a b' })
  assert.match(two.body.error, /version: .*requestId: |requestId: .*version: /)
  // The addresses that are not actions refuse in the same shape.
  const written: [() => Promise<{ status: number; body: any }>, string][] = [
    [() => t.call('GET', url + '/changes?after=soon', ann), 'bad_input'],
    [() => t.call('PUT', url + '/members', ann, {}), 'bad_input'],
    [() => t.call('PUT', url + '/runs/a%20b', ann, {}), 'bad_input'],
    [() => t.call('GET', '/api/published/course/nowhere'), 'not_found'],
    [() => t.call('POST', '/api/admin/set_official', ann, { personId: 'x', official: true }), 'not_found'],
    [() => t.call('DELETE', '/api/connections/nowhere', ann), 'not_found'],
  ]
  for (const [send, code] of written) {
    const { body } = await send()
    assert.equal(body.code, code, body.error)
    assert.equal(typeof body.error, 'string')
  }
})

it('makes a course that leaves out schemaVersion and kind, and answers changes without the whole course', async () => {
  const { schemaVersion: _v, kind: _k, ...loose } = sampleCourse()
  const checked = await t.call('POST', '/api/check-course', undefined, { course: loose })
  assert.equal(checked.body.ok, true)
  assert.equal(checked.body.notes.length, 2)
  const made = await t.call('POST', '/api/courses', ann, { course: { ...loose, id: 'loose-course' } })
  assert.equal(made.status, 201, made.body.error)
  assert.deepEqual(Object.keys(made.body).sort(), ['id', 'version'])
  const edit = await t.call('POST', `/api/courses/${made.body.id}/ops`, ann, { ops: [setText('steeper', 'compare', 'Now')] })
  assert.deepEqual(Object.keys(edit.body).sort(), ['change', 'version'])
})

it("tells someone a course was never shared with that there is no such course, on every course address", async () => {
  const made = await t.call('POST', '/api/courses', ann, { course: sampleCourse('door-stranger') })
  const url = `/api/courses/${made.body.id}`
  const carol = 'user_door_carol'
  const tries: [string, string, unknown?][] = [
    ['GET', url], ['GET', url + '/outline'], ['GET', url + '/lessons/steeper'], ['GET', url + '/changes'],
    ['POST', url + '/ops', { ops: [setText('steeper', 'compare', 'x')] }], ['POST', url + '/undo', {}], ['POST', url + '/redo', {}],
    ['POST', url + '/publish', {}], ['GET', url + '/members'], ['PUT', url + '/members', { userId: carol, role: 'editor' }],
    ['GET', url + '/runs'], ['PUT', url + '/runs/r1', { name: 'x' }], ['PUT', url + '/link', { access: 'editor' }],
    ['POST', url + '/restore', {}],
  ]
  for (const [method, path, body] of tries) {
    const answer = await t.call(method, path, carol, body)
    assert.equal(answer.status, 404, `${method} ${path}: ${answer.status} ${answer.body.error}`)
    assert.equal(answer.body.code, 'not_found', `${method} ${path}`)
  }
  // A course reached by its link can be read, but it is never in that person's own list.
  assert.equal((await t.call('PUT', url + '/link', ann, { access: 'viewer' })).status, 200)
  assert.equal((await t.call('GET', url, carol)).status, 200)
  const listed = await t.call('GET', '/api/courses', carol)
  assert.equal(listed.body.courses.some((course: { id: string }) => course.id === made.body.id), false)
})
