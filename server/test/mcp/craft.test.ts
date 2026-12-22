// An AI's course has to teach, not only work. A person's own course is never held to this.
import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { setupHttp } from './setup.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

const read = (id: string) => ({ id, kind: 'text', input: { body: 'A loop runs its body again.' } })
const ask = (id: string, hint?: string) => ({
  id, kind: 'choose-one',
  input: { prompt: 'What is printed last?', answer: 'four', why: 'At 5 the test fails.', choices: [{ id: 'four', label: 'The four' }, { id: 'five', label: 'The five', ...(hint ? { hint } : {}) }] },
})
const course = (id: string, pages: object[]) => ({ id, name: 'Loops', lessons: [{ id: 'one', name: 'One', pages }] })

it('refuses a poor course and a poor edit with every line to fix, and saves a good one lesson at a time', async () => {
  const ann = 'user_craft_ann'
  const client = new Client({ name: 'small-ai', version: '1' })
  await client.connect(new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${(await t.connect(ann)).tokens.access_token}` } } }))
  const call = async (name: string, args: object) => {
    const result = await client.callTool({ name, arguments: args as any }) as any
    return { refused: !!result.isError, text: result.content[0].text as string, ...result.structuredContent }
  }

  const poor = await call('create_course', { course: course('poor', [read('a'), read('b'), ask('c')]) })
  assert.equal(poor.refused, true)
  assert.match(poor.text, /two pages of reading in a row.*Put a page to do between them/)
  assert.match(poor.text, /"The five" is wrong, and nothing tells the learner why.*Give each wrong choice a "hint"/)
  assert.match(poor.text, /Nothing was saved/)
  assert.equal((await t.call('GET', '/api/courses', ann)).body.courses.length, 0)

  const good = await call('create_course', { course: course('good', [ask('a', 'Does the body run at 5?'), read('b')]) })
  assert.equal(good.refused, false, good.text)
  const { courseId } = good

  const badLesson = await call('edit_course', { courseId, ops: [{ op: 'lesson.add', args: { id: 'two', name: 'Two', pages: [ask('a'), ask('b')] } }] })
  assert.equal(badLesson.refused, true)
  assert.equal(badLesson.text.match(/nothing tells the learner why/g)!.length, 2, 'both pages at once, not one a try')

  const added = await call('edit_course', { courseId, ops: [{ op: 'lesson.add', args: { id: 'two', name: 'Two', pages: [ask('a', 'Follow it.'), read('b'), ask('c', 'Look at 5.')] } }] })
  assert.equal(added.refused, false, added.text)
  const saved = (await t.call('GET', `/api/courses/${courseId}`, ann)).body.course
  assert.deepEqual(saved.lessons[1].pages.map((p: { id: string }) => p.id), ['a', 'b', 'c'])
  // The history holds the edits every older Syntax can read.
  const { changes } = (await t.call('GET', `/api/courses/${courseId}/changes?after=1`, ann)).body
  assert.deepEqual(changes[0].ops.map((op: { op: string }) => op.op), ['lesson.add', 'page.add', 'page.add'])

  // Several kinds in one look-up, and a wrong one named.
  const kinds = JSON.parse((await call('read_kind', { kind: 'choose-one, read-code' })).text)
  assert.deepEqual(kinds.kinds.map((k: { kind: string }) => k.kind), ['choose-one', 'read-code'])
  assert.match((await call('read_kind', { kind: 'choose-one, essay' })).text, /no page kind "essay"/)
  await client.close()
})

it("never refuses a person's own course for how it teaches, or an AI's small fix to one", async () => {
  const bea = 'user_craft_bea'
  const made = await t.call('POST', '/api/courses', bea, { course: course('hers', [read('a'), read('b'), ask('c')]) })
  assert.equal(made.status, 201)
  const ai = (await t.connect(bea)).tokens.access_token
  const fixed = await t.call('POST', `/api/courses/${made.body.id}/ops`, ai, { ops: [{ op: 'course.rename', args: { name: 'Loops, Again' } }] })
  assert.equal(fixed.status, 200)
})
