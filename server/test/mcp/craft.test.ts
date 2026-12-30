// An AI's course has to teach, not only work. A person's own course is never held to this.
import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { setupHttp } from './setup.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

const read = (id: string) => ({ id, kind: 'text', input: { body: 'A loop asks its question again after every round, and runs once more while the answer is yes. So something inside has to change each time, because an answer that never changes never lets the loop end.' } })
const ask = (id: string, hint?: string, prompt = 'What is printed last?') => ({
  id, kind: 'choose-one',
  input: { prompt, answer: 'four', why: 'At 5 the test fails.', choices: [{ id: 'four', label: 'The four' }, { id: 'five', label: 'The five', ...(hint ? { hint } : {}) }] },
})
const course = (id: string, pages: object[]) => ({ id, name: 'Loops', subject: 'Computing', lessons: [{ id: 'one', name: 'One', pages }] })

it('saves an AI\'s course that teaches in its own way, and refuses only what is wrong, with every line to fix', async () => {
  const ann = 'user_craft_ann'
  const client = new Client({ name: 'small-ai', version: '1' })
  await client.connect(new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${(await t.connect(ann)).tokens.access_token}` } } }))
  const call = async (name: string, args: object) => {
    const result = await client.callTool({ name, arguments: args as any }) as any
    return { refused: !!result.isError, text: result.content[0].text as string, ...result.structuredContent }
  }
  // Three pages of reading in a row, a wrong choice with no reply: guesses about teaching, which never block a save.
  const plain = await call('create_course', { course: course('plain', [read('a'), read('b'), read('c'), ask('d'), ask('e', 'Follow it.')]) })
  assert.equal(plain.refused, false, plain.text)
  // An answer that is not one of the choices is wrong whatever the teaching, and both pages are named at once.
  const lost = (id: string) => ({ ...ask(id, 'Look at 5.'), input: { ...ask(id, 'Look at 5.').input, answer: 'six' } })
  const wrong = await call('edit_course', { courseId: plain.courseId, ops: [{ op: 'lesson.add', args: { id: 'two', name: 'Two', pages: [lost('a'), lost('b')] } }] })
  assert.equal(wrong.refused, true)
  assert.match(wrong.text, /pages\[0\]\.input\.answer: "answer" is "six", which is not a choice/)
  assert.equal((await t.call('GET', `/api/courses/${plain.courseId}`, ann)).body.course.lessons.length, 1)

  const added = await call('edit_course', { courseId: plain.courseId, ops: [{ op: 'lesson.add', args: { id: 'two', name: 'Two', pages: [ask('a', 'Follow it.'), read('b'), ask('c', 'Look at 5.', 'What is the biggest number shown?')] } }] })
  assert.equal(added.refused, false, added.text)
  const { changes } = (await t.call('GET', `/api/courses/${plain.courseId}/changes?after=1`, ann)).body
  assert.deepEqual(changes[0].ops.map((op: { op: string }) => op.op), ['lesson.add', 'page.add', 'page.add'])

  // Several kinds in one look-up, and a wrong one named.
  const several = JSON.parse((await call('read_lesson_types', { types: 'choose-one, read-code' })).text)
  assert.deepEqual(several.lessonTypes.map((k: { kind: string }) => k.kind), ['choose-one', 'read-code'])
  assert.match((await call('read_lesson_types', { types: 'choose-one, essay' })).text, /no lesson type "essay"/)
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
    return { refused: !!result.isError, text: result.content[0].text as string, data: result.structuredContent, card: result._meta?.syntax }
  }
  const about = { subject: 'maths', topic: 'Counting rusty nails', learner: 'a 12 year old', asked: 'Why does my bike rust?' }
  const key = /key "([^"]+)"/.exec((await call('blueprint_course', about)).text)![1]
  const blueprint = { ...about, key, name: 'Rusty Nail Counts', goal: 'Count how many nails rust, and what share of them.', chapters: [
    { name: 'What Rust Needs', can: 'say which nails will rust' }, { name: 'Share That Rusts', can: 'say what share of nails rust' },
  ] }
  const kept = await call('blueprint_course', blueprint)
  assert.equal(kept.refused, false, kept.text)
  const courseId = kept.data.courseId as string
  assert.equal(kept.data.chapter, 1)
  const shed = (id: string, prompt?: string, scene = 'Orange rust grows on nails in a wet shed.') => ({ ...ask(id, 'You looked at the iron alone. Where is the water?', prompt), before: [{ text: scene }] })
  const steps = { id: 'steps', kind: 'put-in-order', input: { prompt: 'How does it happen?', items: ['Rain falls', 'Iron stays wet', 'Rust grows'].map((label, n) => ({ id: `s${n}`, label })), why: 'Water comes first.' } }
  const first = await call('write_lesson', { courseId, chapter: 1, name: 'The Wet Shed', endsChapter: true, taught: ['rust needs iron, water and air'], pages: [read('open'), read('next'), shed('a'), steps, shed('b', 'Which nail stays grey longest?', 'Two nails lie in a dry box and two rust in a bucket.')] })
  assert.equal(first.refused, false, first.text)
  assert.deepEqual([first.data.chapter, first.data.lessonId], [2, 'the-wet-shed'])
  assert.match(first.data.next, /^Saved "The Wet Shed" in chapter 1[\s\S]*Taught so far: rust needs iron, water and air/)
  assert.deepEqual([first.card.active.lessonId, first.card.active.pageId], ['the-wet-shed', 'open'])

  // A new chat knows the course and nothing else, and is told how to write the next lesson.
  const later = await call('blueprint_course', { courseId })
  assert.match(later.text, /courseId "[^"]+", 2 chapters, 1 lesson written[\s\S]*## Write this now\n\nChapter 2 of 2: "Share That Rusts"/)

  // Only the page that was refused is sent again, with "at" as it was named.
  const sum = { id: 'sum', kind: 'keypad', input: { prompt: 'Six nails of 10 rust. How many stay grey?', sameAs: '10 - 6', form: 'number', whyRight: '10 - 6 = 3.' } }
  const write = (pages: object[]) => call('write_lesson', { courseId, chapter: 2, name: 'How Many Rust', taught: ['what is left is the whole minus the part'], endsChapter: true, pages })
  const refused = await write([shed('b'), steps, read('a'), sum, { ...steps, id: 'd' }])
  assert.equal(refused.refused, true)
  assert.match(refused.text, /- pages\[3\]\.whyRight[\s\S]*Send only page 3, with "at" as shown/)
  assert.match((await write([{ at: 5, ...sum }])).text, /from 0 to 4/)
  const done = await write([{ at: 3, input: { whyRight: '10 - 6 = 4.' } }])
  assert.equal(done.refused, false, done.text)
  assert.match(done.text, /Every chapter has saved lessons and is ready for review/)
  const { lessons } = (await t.call('GET', `/api/courses/${courseId}`, cat)).body.course
  assert.deepEqual(lessons[1].pages.map((page: { id: string }) => page.id), ['b', 'steps', 'a', 'sum', 'd'])
  assert.equal(JSON.stringify(lessons).includes('"at"'), false)
  const { entries } = (await t.call('GET', `/api/courses/${courseId}/session`, cat)).body
  assert.ok(entries.some((entry: { kind: string; text: string }) => entry.kind === 'asked' && entry.text.includes('Why does my bike rust?')))

  // All its lessons are one run, as each answer said, so the course made that day goes whole.
  const run = /runId: (\S+) \(for undo_run: all .+ did to this course that day/.exec(first.text)![1]!
  assert.match((await call('undo_run', { runId: run })).text, /^Undid 1 course\.\nThat was all .+ did to this course that day/)
  assert.equal((await t.call('GET', `/api/courses/${courseId}`, cat)).status, 404)
  await client.close()
})

it('resumes SNC2D optics in a fresh browser client and finishes only after the required unit', async () => {
  const owner = 'user_optics'
  const connect = async (name: string) => {
    const client = new Client({ name, version: '1' })
    await client.connect(new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), {
      requestInit: { headers: { authorization: `Bearer ${(await t.connect(owner)).tokens.access_token}` } },
    }))
    return client
  }
  let client = await connect('openai-mcp')
  async function call(name: string, args: Record<string, unknown>): Promise<Record<string, unknown> & { text: string }> {
    const result = await client.callTool({ name, arguments: args })
    const content = result.content as { text: string }[]
    assert.ok(!result.isError, content[0]?.text)
    return { ...result.structuredContent as Record<string, unknown>, text: content[0]!.text }
  }
  try {
    const about = { subject: 'science', topic: 'SNC2D optics rays', learner: 'Grade 10, knows right angles', request: 'ready' }
    const { key } = await call('blueprint_course', about)
    assert.equal(typeof key, 'string')
    const blueprint = { ...about, key, name: 'Tracing Rays', goal: 'Trace a reflected ray when only the angle to the surface is given.',
      constraints: ['Flat mirrors only'], outcomes: ['Measure an angle from the normal', 'Find the reflected angle from the surface angle'], chapters: [
      { name: 'The Normal', can: 'measure a ray from the normal', outcomes: [1] },
      { name: 'The Reflected Ray', can: 'find the reflected angle from the angle to the surface', outcomes: [2] },
    ] }
    const kept = await call('blueprint_course', blueprint)
    const { courseId } = kept
    assert.equal(typeof courseId, 'string')
    assert.equal(kept.chapter, 1)
    const explain = (body: string) => ({ kind: 'text', body })
    const angle = (prompt: string, answer: number, slip: number, whyRight: string) => ({
      kind: 'keypad', prompt, sameAs: String(answer), form: 'number', whyRight,
      mistakes: [{ entry: String(slip), say: 'That angle is measured from the surface. The surface and normal meet at 90 degrees.' }],
    })
    const first = await call('write_lesson', { courseId, chapter: 1, name: 'The Normal', endsChapter: true, assesses: [{ outcome: 1, page: 2 }], taught: ['the normal is at right angles to the mirror', 'angles are measured from the normal'], pages: [
      explain('Draw a line at right angles to a mirror where a ray strikes it. This line is the normal. A ray straight along it makes a zero degree angle with the normal.'),
      explain('To draw the path out, you need the angle in. You will learn to find it even when a diagram labels the angle to the mirror.'),
      angle('A ray is 20 degrees above the mirror. How many degrees separate it from the normal?', 70, 20, 'The ray splits a right angle. Removing 20 degrees leaves 70 degrees.'),
    ] })
    assert.equal(first.chapter, 2)
    assert.doesNotMatch(first.text, /Every chapter has saved lessons and is ready for review/)
    await client.close()
    client = await connect('Claude')
    const resume = await call('blueprint_course', { courseId })
    assert.equal(resume.chapter, 2)
    assert.match(resume.text, /Flat mirrors only/)
    assert.match(resume.text, /Taught so far: the normal is at right angles to the mirror; angles are measured from the normal/)
    const done = await call('write_lesson', { courseId, chapter: 2, name: 'The Reflected Ray', taught: ['the reflected ray leaves at the same angle to the normal'], assesses: [{ outcome: 2, page: 2 }], endsChapter: true, pages: [
      explain('A ray arrives 15 degrees from the normal. Draw the outgoing ray 15 degrees from the normal on the other side. These two angles always match on a flat mirror.'),
      angle('A ray arrives 35 degrees from the normal. How many degrees from the normal does it leave?', 35, 55, 'The incoming angle is already measured from the normal. The outgoing angle equals it.'),
      angle('A beam reaches a flat mirror at 60 degrees to its surface. What is the angle of reflection in degrees?', 30, 60, 'The incoming ray is 30 degrees from the normal. Reflection preserves that angle.'),
    ] })
    assert.equal(done.chapter, null)
    assert.match(done.text, /Chapter 2 is ready for review[\s\S]*Every chapter has saved lessons and is ready for review/)
    const saved = (await t.call('GET', `/api/courses/${courseId}`, owner)).body.course
    assert.deepEqual(saved.lessons.map(({ id }: { id: string }) => id), ['the-normal', 'the-reflected-ray'])
  } finally { await client.close() }
})

it('rejects a Python-only task in JavaScript and accepts a corrected two-page lesson through browser tools', async () => {
  const client = new Client({ name: 'openai-mcp', version: '1' })
  await client.connect(new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), {
    requestInit: { headers: { authorization: `Bearer ${(await t.connect('user_js_runtime')).tokens.access_token}` } },
  }))
  const call = async (name: string, args: Record<string, unknown>): Promise<Record<string, unknown> & { text: string; failed: boolean }> => {
    const result = await client.callTool({ name, arguments: args })
    return { ...result.structuredContent as Record<string, unknown>, failed: !!result.isError, text: (result.content as { text: string }[])[0]!.text }
  }
  try {
    const about = { subject: 'code', topic: 'JavaScript', request: 'ready', learner: 'Knows numbers and addition' }
    const { key } = await call('blueprint_course', about)
    const kept = await call('blueprint_course', { ...about, key, name: 'Prices in JavaScript', goal: 'Print the total price including delivery.', chapters: [{ name: 'Add Delivery', can: 'print a sum' }, { name: 'Discounts', can: 'subtract a discount' }] })
    assert.ok(!kept.failed, kept.text)
    assert.match(kept.text, /language: javascript, above.*?, why$/m)
    assert.doesNotMatch(kept.text, /worked:/)
    const task = { courseId: kept.courseId, chapter: 1, name: 'Add Delivery', endsChapter: true, taught: ['console.log prints the result of an addition'] }
    const draft = await call('write_lesson', { ...task, pages: [
      { kind: 'text', body: 'In JavaScript, `console.log(8 + 2)` prints 10. JavaScript adds 8 and 2 before it prints the result.' },
      { kind: 'write-code', language: 'python', prompt: 'Print the total of `price` and 3 for delivery.', above: 'price = 12', code: 'print(price)', solution: 'print(price + 3)', why: 'Delivery adds 3 to the price before the total is printed.', tests: [{ prints: '15' }, { when: { price: 6 }, prints: '9' }] },
    ] })
    assert.ok(draft.failed, draft.text)
    assert.match(draft.text, /in python/)
    const fixed = await call('write_lesson', { ...task, pages: [
      { at: 1, language: 'javascript', above: 'let price = 12', code: 'console.log(price)', solution: 'console.log(price + 3)' },
    ] })
    assert.ok(!fixed.failed, fixed.text)
    assert.equal(fixed.chapter, 2)
    const teach = 'The price is 12. A discount of 2 would leave 10 because the customer pays 2 less. The starter code still prints the full price.'
    const guided = await call('write_lesson', { courseId: kept.courseId, chapter: 2, name: 'Discounts', taught: ['subtract the discount before printing'], pages: [
      { kind: 'write-code', language: 'javascript', teach, prompt: 'Print the price after a discount of 4.', above: 'let price = 12', code: 'console.log(price)', solution: 'console.log(price - 4)', tests: [{ prints: '8' }, { when: { price: 7 }, prints: '3' }], why: 'The discount reduces the price by 4.' },
    ] })
    assert.ok(!guided.failed, guided.text)
    const saved = (await t.call('GET', `/api/courses/${kept.courseId}`, 'user_js_runtime')).body.course
    assert.equal(saved.lessons[1].pages[0].input.teach, teach)
  } finally { await client.close() }
})
