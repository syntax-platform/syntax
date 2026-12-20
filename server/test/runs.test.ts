import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { sampleCourse, setText, setup } from './helpers.ts'

const owner = 'user_runs'
let t: Awaited<ReturnType<typeof setup>>
let ai: string, other: string
before(async () => {
  t = await setup()
  await t.call('PUT', '/api/maker', owner, { displayName: 'Ann' })
  ai = (await t.connect(owner)).tokens.access_token
  other = (await t.connect(owner, 'Other')).tokens.access_token
})
after(() => t.close())

const job = (id: string) => ({ 'x-syntax-run': id })
const rename = (name: string) => ({ op: 'course.rename', args: { name } })
const page = (text: string) => setText('steeper', 'compare', text)
const read = async (path: string) => (await t.call('GET', path, owner)).body
const make = async (run?: string) => {
  const created = await t.call('POST', '/api/courses', run ? ai : owner, { course: sampleCourse() }, run ? job(run) : {})
  assert.equal(created.status, 201)
  return '/api/courses/' + created.body.id
}
async function edit(path: string, as: string, op: object, run?: string) {
  const res = await t.call('POST', path + '/ops', as, { ops: [op] }, run ? job(run) : {})
  assert.equal(res.status, 200, res.body.error)
}
const undo = (id: string, as = owner) => t.call('POST', '/api/runs/' + id + '/undo', as, {}, job(id))

it('separates personal undo and redo from each connection, including a selected version', async () => {
  const path = await make()
  await edit(path, ai, rename('By AI'))
  await edit(path, owner, page('By hand'))
  assert.equal((await t.call('POST', path + '/undo', other)).status, 409)
  assert.equal((await t.call('POST', path + '/undo', ai, { version: 3 })).status, 403)
  assert.equal((await t.call('POST', path + '/undo', ai)).status, 200)
  assert.equal((await read(path)).course.name, 'Slopes')
  assert.equal((await read(path)).course.lessons[1].pages[0].input.body, 'By hand')
  assert.equal((await t.call('POST', path + '/redo', owner)).status, 409)
  await edit(path, other, rename('Other connection'))
  assert.equal((await t.call('POST', path + '/undo', owner)).status, 200)
  assert.equal((await read(path)).course.name, 'Other connection')
  assert.equal((await read(path)).course.lessons[1].pages[0].input.body, 'Bigger slope, steeper line.')
  assert.equal((await t.call('POST', path + '/redo', ai)).status, 422)
})

it('takes back three edits in one version and another course in the same call', async () => {
  const a = await make(), b = await make()
  const original = await read(a)
  await edit(a, ai, rename('First'), 'both')
  await edit(a, ai, page('Second'), 'both')
  await edit(a, ai, rename('Third'), 'both')
  await edit(b, ai, rename('Fourth'), 'both')
  await edit(b, owner, page('Keep this'))
  assert.equal((await read(a + '/runs')).runs.length, 1)
  assert.equal((await read(b + '/runs')).runs[0].aiName, 'Claude')
  assert.equal((await undo('both', other)).status, 403)
  assert.equal((await undo('both', 'user_else')).status, 403)
  assert.equal((await t.call('POST', a + '/ops', other, { ops: [rename('No')] }, job('both'))).status, 403)
  const result = await undo('both', ai)
  assert.equal(result.body.undone.length, 2)
  assert.deepEqual(result.body.kept, [])
  assert.deepEqual((await read(a)).course, original.course)
  assert.equal((await read(a)).version, 5)
  assert.equal((await read(b)).course.name, 'Slopes')
  assert.equal((await read(b)).course.lessons[1].pages[0].input.body, 'Keep this')
  assert.equal((await t.call('POST', a + '/undo', ai)).status, 409)
  assert.deepEqual((await undo('both')).body.undone, [])
  assert.equal((await read(a)).version, 5)
  assert.equal((await t.call('POST', a + '/redo', ai)).status, 200)
  assert.equal((await read(a)).course.name, 'Third')
  assert.equal((await undo('both')).body.undone.length, 1)
  assert.deepEqual((await read(a)).course, original.course)
  assert.equal((await t.call('POST', a + '/undo', ai)).status, 409)
})

it('keeps a whole conflicted course, including work between two AI edits', async () => {
  const a = await make(), b = await make(), c = await make()
  for (const path of [a, b, c]) {
    await edit(path, ai, page('First'), 'mixed')
    await edit(path, ai, rename('Second'), 'mixed')
  }
  await edit(a, owner, rename('Personal title'))
  await edit(b, owner, rename('Personal draft'))
  await edit(b, ai, rename('Final title'), 'mixed')
  const before = [await read(a), await read(b)]
  const result = await undo('mixed')
  assert.deepEqual(result.body.kept.map((x: { name: string }) => x.name).sort(), ['Final title', 'Personal title'])
  assert.deepEqual([await read(a), await read(b)], before)
  assert.equal(result.body.undone.length, 1)
  assert.equal((await read(c)).course.name, 'Slopes')
  assert.equal((await t.call('POST', a + '/undo', ai)).status, 422)
})

it('removes a new draft, keeps its release and lets only its owner restore it', async () => {
  const path = await make('new')
  const original = await read(path)
  await t.call('POST', path + '/publish', owner)
  await edit(path, ai, rename('Later draft'), 'new')
  const kept = await make('new')
  await edit(kept, owner, page('Personal work'))
  const result = await undo('new')
  assert.equal(result.body.undone.length, 1)
  assert.equal(result.body.kept.length, 1)
  assert.equal((await read(kept)).course.lessons[1].pages[0].input.body, 'Personal work')
  assert.equal((await t.call('GET', path, owner)).status, 404)
  assert.equal((await read('/api/courses')).courses.some((x: { id: string }) => x.id === original.id), false)
  assert.equal((await read('/api/removed')).courses[0].id, original.id)
  assert.deepEqual((await read('/api/published/course/' + original.id)).course, original.course)
  assert.equal((await t.call('POST', path + '/restore', ai)).status, 403)
  assert.equal((await t.call('POST', path + '/restore', 'user_else')).status, 404)
  assert.equal((await t.call('POST', path + '/restore', owner)).status, 200)
  assert.equal((await read(path)).course.name, 'Later draft')
  assert.deepEqual((await undo('new')).body.undone, [])
})
