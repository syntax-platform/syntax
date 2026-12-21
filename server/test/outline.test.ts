import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, before, it } from 'node:test'
import { setup } from './helpers.ts'

let t: Awaited<ReturnType<typeof setup>>
let path = ''
before(async () => {
  t = await setup()
  path = await physics()
})
after(() => t.close())

const user = 'user_outline'
async function physics() {
  const file = await readFile(new URL('../../courses/sample-springs-and-pendulums.syntax', import.meta.url), 'utf8')
  const made = await t.call('POST', '/api/courses', user, { course: JSON.parse(file) })
  assert.equal(made.status, 201, made.body.error)
  return '/api/courses/' + made.body.id
}

it('reads the physics course as an outline, without page inputs', async () => {
  const { status, body } = await t.call('GET', path + '/outline', user)
  assert.equal(status, 200)
  assert.equal(body.name, 'Springs and Pendulums')
  assert.equal(body.version, 1)
  assert.equal(body.lessons.length, 4)
  assert.equal(body.lessons.flatMap((l: { pages: unknown[] }) => l.pages).length, 36)
  for (const lesson of body.lessons) for (const page of lesson.pages) {
    assert.deepEqual(Object.keys(page).sort(), ['id', 'kind', 'task'])
    assert.ok(page.task, `${lesson.id}/${page.id} has a task line`)
  }
  assert.ok(Array.isArray(body.warnings))
  assert.equal((await t.call('GET', path + '/outline', 'user_stranger')).status, 404)
})

it('reads one lesson whole, and names the lessons there are when asked for one that is not', async () => {
  const base = path
  const outline = (await t.call('GET', base + '/outline', user)).body
  const first = outline.lessons[0]
  const lesson = await t.call('GET', `${base}/lessons/${first.id}`, user)
  assert.equal(lesson.status, 200)
  assert.equal(lesson.body.lesson.id, first.id)
  assert.equal(lesson.body.lesson.pages.length, first.pages.length)
  assert.ok('input' in lesson.body.lesson.pages[0])
  const missing = await t.call('GET', `${base}/lessons/no-such-lesson`, user)
  assert.equal(missing.status, 404)
  for (const id of outline.lessons.map((l: { id: string }) => l.id)) assert.ok(missing.body.error.includes(id))
})
