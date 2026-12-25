// An AI's course has to teach, not only work. A person's own course is never held to this.
import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { setupHttp } from './setup.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

const read = (id: string) => ({ id, kind: 'text', input: { body: 'A loop runs its body again. When it reaches the last line it goes back to the first one, because its question is still answered with yes. As soon as the answer is no, it stops, and the program goes on below it.\n\nThat is why something inside has to change each time round. If nothing changes, the answer never does, so the loop never ends and nothing below it is ever reached.' } })
const ask = (id: string, hint?: string, prompt = 'What is printed last?') => ({
  id, kind: 'choose-one',
  input: { prompt, answer: 'four', why: 'At 5 the test fails.', choices: [{ id: 'four', label: 'The four' }, { id: 'five', label: 'The five', ...(hint ? { hint } : {}) }] },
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

  const poor = await call('create_course', { course: course('poor', [read('a'), read('b'), read('c'), ask('d'), ask('e', 'Follow it.')]) })
  assert.equal(poor.refused, true)
  assert.match(poor.text, /page 3 of reading in a row.*Put a page to do after/)
  assert.match(poor.text, /"The five" is wrong, and nothing tells the learner why.*Give each wrong choice a "hint"/)
  assert.match(poor.text, /Nothing was saved/)
  assert.equal((await t.call('GET', '/api/courses', ann)).body.courses.length, 0)

  const good = await call('create_course', { course: course('good', [ask('a', 'Does the body run at 5?'), read('b')]) })
  assert.equal(good.refused, false, good.text)
  const { courseId } = good

  const badLesson = await call('edit_course', { courseId, ops: [{ op: 'lesson.add', args: { id: 'two', name: 'Two', pages: [ask('a'), ask('b')] } }] })
  assert.equal(badLesson.refused, true)
  assert.equal(badLesson.text.match(/nothing tells the learner why/g)!.length, 2, 'both pages at once, not one a try')

  const added = await call('edit_course', { courseId, ops: [{ op: 'lesson.add', args: { id: 'two', name: 'Two', pages: [ask('a', 'Follow it.'), read('b'), ask('c', 'Look at 5.', 'What is the biggest number shown?')] } }] })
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
  const made = await t.call('POST', '/api/courses', bea, { course: course('hers', [read('a'), read('b'), read('c'), ask('d')]) })
  assert.equal(made.status, 201)
  const ai = (await t.connect(bea)).tokens.access_token
  const fixed = await t.call('POST', `/api/courses/${made.body.id}/ops`, ai, { ops: [{ op: 'course.rename', args: { name: 'Loops, Again' } }] })
  assert.equal(fixed.status, 200)
})

it('takes an AI from its request to a finished course, telling it each next step in words and as data', async () => {
  const cat = 'user_craft_cat'
  const client = new Client({ name: 'small-ai', version: '1' })
  await client.connect(new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${(await t.connect(cat)).tokens.access_token}` } } }))
  const call = async (name: string, args: object) => {
    const result = await client.callTool({ name, arguments: args as any }) as any
    return { refused: !!result.isError, text: result.content[0].text as string, next: result.structuredContent?.next as string | undefined, card: result._meta?.syntax }
  }
  const about = { subject: 'science', topic: 'Rust', learner: 'a 12 year old', asked: 'Why does my bike rust?' }
  const key = /key "([^"]+)"/.exec((await call('plan_course', about)).text)![1]
  const plan = { ...about, key, name: 'Why Things Rust', goal: 'Say what makes iron rust, and how to stop it.', lessons: [
    { name: 'The Orange Bike', can: 'say what rust needs', teach: 'rust needs iron, water and air', trap: 'dry iron rusts too', words: [{ word: 'rust', means: 'the orange crust iron grows when wet' }] },
    { name: 'Keep It Out', can: 'choose a way to stop it', teach: 'paint and oil keep water off', trap: 'wiping it once is enough', words: [] },
  ] }
  const kept = await call('plan_course', plan)
  const courseId = /courseId "([^"]+)"/.exec(kept.text)![1]
  const shed = (id: string, prompt?: string, scene = 'A bike stands in a wet shed.') => ({ ...ask(id, 'You looked at the iron alone. Where is the water?', prompt), before: [{ text: `${scene} Orange rust grows on iron that is wet.` }] })
  const steps = { id: 'steps', kind: 'put-in-order', input: { prompt: 'How does it happen?', items: ['Rain falls', 'Iron stays wet', 'Rust grows'].map((label, n) => ({ id: `s${n}`, label })), why: 'Water comes first.' } }
  const first = await call('write_lesson', { courseId, lessonId: 'the-orange-bike', pages: [shed('a'), steps, shed('b', 'Which nail stays grey longest?', 'Two nails lie in a dry box and two in a full bucket.'), read('c'), { ...steps, id: 'd' }] })
  assert.equal(first.refused, false, first.text)
  assert.match(first.next!, /lessonId "keep-it-out"/)
  assert.ok(first.text.includes(first.next!))
  assert.deepEqual([first.card.active.lessonId, first.card.active.pageId], ['the-orange-bike', 'a'])

  // A new chat knows the course and nothing else, and is told how to write the lesson that is left.
  const later = await call('plan_course', { ...about, courseId })
  assert.match(later.text, /1 of 2 lessons made\. Go on with it now/)
  assert.match(later.text, /# Write this now\n\nLesson 2, "Keep It Out" \(lessonId "keep-it-out"\)/)
  assert.ok(later.text.includes(`key "${key}"`), 'and how to plan other lessons in their place')

  // Only the page that was refused is sent again.
  const silent = ask('c')
  const write = (pages: object[]) => call('write_lesson', { courseId, lessonId: 'keep-it-out', pages })
  const refused = await write([shed('b'), steps, read('a'), silent, { ...steps, id: 'd' }])
  assert.match(refused.text, /- pages\[3\]\.choices.*only the pages that change, each with its number: "at": 3 /s)
  assert.match((await write([{ ...shed('c'), id: undefined }])).text, /Say which page each of these is/)
  assert.match((await write([{ at: 5, ...shed('c') }])).text, /from 0 to 4/)
  assert.match((await write([{ at: 3, ...shed('c') }])).text, /Every planned lesson is made/)
  const { lessons } = (await t.call('GET', `/api/courses/${courseId}`, cat)).body.course
  assert.deepEqual(lessons[1].pages.map((page: { id: string }) => page.id), ['b', 'steps', 'a', 'c', 'd'])
  assert.equal(JSON.stringify(lessons).includes('"at"'), false)
  const { entries } = (await t.call('GET', `/api/courses/${courseId}/session`, cat)).body
  assert.ok(entries.some((entry: { kind: string; text: string }) => entry.kind === 'asked' && entry.text.includes('Why does my bike rust?')))

  // All its lessons are one run, as each answer said, so the course made that day goes whole.
  const run = /runId: (\S+) \(for undo_run: all .+ did to this course that day/.exec(first.text)![1]!
  assert.match((await call('undo_run', { runId: run })).text, /^Undid 1 course\.\nThat was all .+ did to this course that day/)
  assert.equal((await t.call('GET', `/api/courses/${courseId}`, cat)).status, 404)
  await client.close()
})
