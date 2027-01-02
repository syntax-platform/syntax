// An AI's course has to teach, not only work. A person's own course is never held to this.
import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { setupHttp } from './setup.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

/** A lesson that is right comes back once for its explanations. These tests keep them as they are. */
const callTool = async (client: Client, name: string, args: object) => {
  const call = () => client.callTool({ name, arguments: args as Record<string, unknown> }) as Promise<any>
  const first = await call()
  return /## The Second Look/.test(first.content[0].text) ? call() : first
}

const read = (id: string) => ({ id, kind: 'text', input: { body: 'A loop asks its question again after every round, and runs once more while the answer is yes. So something inside has to change each time, because an answer that never changes never lets the loop end.' } })
const ask = (id: string, hint?: string, prompt = 'What is printed last?') => ({
  id, kind: 'choose-one',
  input: { prompt, answer: 'four', why: 'At 5 the test fails.', choices: [{ id: 'four', label: 'The four' }, { id: 'five', label: 'The five', ...(hint ? { hint } : {}) }] },
})
const course = (id: string, pages: object[]) => ({ id, name: 'Loops', subject: 'Computing', lessons: [{ id: 'one', name: 'One', pages }] })

it('refuses a poor course and a poor edit with every line to fix, and saves a good one lesson at a time', async () => {
  const ann = 'user_craft_ann'
  const client = new Client({ name: 'small-ai', version: '1' })
  await client.connect(new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${(await t.connect(ann)).tokens.access_token}` } } }))
  const call = async (name: string, args: object) => {
    const result = await callTool(client, name, args)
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
  // The history holds the edits spelled out.
  const { changes } = (await t.call('GET', `/api/courses/${courseId}/changes?after=1`, ann)).body
  assert.deepEqual(changes[0].ops.map((op: { op: string }) => op.op), ['lesson.add', 'page.add', 'page.add'])

  // Several kinds in one look-up, and a wrong one named.
  const several = JSON.parse((await call('read_lesson_types', { types: 'choose-one, run-code' })).text)
  assert.deepEqual(several.lessonTypes.map((k: { kind: string }) => k.kind), ['choose-one', 'run-code'])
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
    const result = await callTool(client, name, args)
    return { refused: !!result.isError, text: result.content[0].text as string, next: result.structuredContent?.next as string | undefined, card: result._meta?.syntax }
  }
  const about = { subject: 'maths', topic: 'Counting rusty nails', learner: 'a 12 year old', asked: 'Why does my bike rust?', experience: 'unsaid', length: 'short' }
  const key = /key "([^"]+)"/.exec((await call('plan_course', about)).text)![1]
  const plan = { ...about, key, name: 'Why Things Rust', goal: 'Say what makes iron rust, and how to stop it.', description: 'Work out a new case alone.', learn: ['Why it works', 'How to use it'], lessons: [
    { name: 'The Orange Bike', can: 'say what rust needs', asks: 'Why does only one bike rust?', teach: 'rust needs iron, water and air', trap: 'dry iron rusts too', words: [{ word: 'rust', means: 'the orange crust iron grows when wet' }] },
    { name: 'Keep It Out', can: 'choose a way to stop it', asks: 'Why does paint stop it?', teach: 'paint and oil keep water off', trap: 'wiping it once is enough', words: [] },
  ] }
  const kept = await call('plan_course', plan)
  const courseId = /courseId "([^"]+)"/.exec(kept.text)![1]
  const shed = (id: string, prompt?: string, scene = 'Orange rust grows on a bike in a wet shed.') => ({ ...ask(id, 'You looked at the iron alone. Where is the water?', prompt), before: [{ text: scene }] })
  const steps = { id: 'steps', kind: 'put-in-order', input: { prompt: 'How does it happen?', items: ['Rain falls', 'Iron stays wet', 'Rust grows'].map((label, n) => ({ id: `s${n}`, label })), why: 'Water comes first.' } }
  const open = {
    id: 'open', kind: 'introduction',
    before: [{ figure: { type: 'bars', title: 'Days until a nail rusts', unit: 'days', bars: [{ label: 'In rain', value: 3 }, { label: 'Kept dry', value: 60 }] } }],
    input: {
      title: 'Why Does Iron Rust?',
      case: 'A bike left out in the rain for a week turns orange, and the same bike kept in a dry shed stays grey.',
      what: 'That orange crust is **rust**. It grows on iron when water and air both reach it, and people paint bridges and oil tools to keep it off.',
      course: 'By the end you can say why one bike rusts and another does not, and how to stop it. We start with two nails, one wet and one dry.',
    },
  }
  const first = await call('write_lesson', { courseId, lessonId: 'the-orange-bike', pages: [open, read('next'), shed('a'), steps, shed('b', 'Which nail stays grey longest?', 'Two nails lie in a dry box and two rust in a bucket.')] })
  assert.equal(first.refused, false, first.text)
  assert.match(first.next!, /lessonId "keep-it-out"/)
  assert.ok(first.text.includes(first.next!))
  assert.deepEqual([first.card.active.lessonId, first.card.active.pageId], ['the-orange-bike', 'open'])

  // A new chat knows the course and nothing else, and is told how to write the lesson that is left.
  const later = await call('plan_course', { courseId })
  assert.match(later.text, /1 of 2 lessons made\. Write one lesson at a time/)
  assert.match(later.text, /## Write This Lesson Now\n\nLesson 2, "Keep It Out" \(lessonId "keep-it-out"\)/)
  assert.ok(later.text.includes(`key "${key!.split('.')[0]}"`), 'and how to plan other lessons in their place')

  // Only the page that was refused is sent again.
  const silent = ask('c')
  const write = (pages: object[]) => call('write_lesson', { courseId, lessonId: 'keep-it-out', pages })
  const refused = await write([shed('b'), steps, read('a'), silent, { ...steps, id: 'd' }])
  assert.match(refused.text, /- pages\[3\]\.choices.*only the pages that change, each with its number: "at": 3 /s)
  assert.match((await write([{ ...steps, id: undefined }])).text, /Say which page each of these is/)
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
    const result = await callTool(client, name, args)
    const content = result.content as { text: string }[]
    assert.ok(!result.isError, content[0]?.text)
    return { ...result.structuredContent as Record<string, unknown>, text: content[0]!.text }
  }
  try {
    const about = { subject: 'science', topic: 'SNC2D optics rays', learner: 'Grade 10, knows right angles', request: 'ready' }
    // Its parts have a lesson each, to be quick, which no length allows: so its key goes back without the length.
    const taught = await call('plan_course', { ...about, experience: 'some', length: 'long' })
    const key = (taught.key as string).split('.')[0]
    const plan = { ...about, key, name: 'Tracing Rays', goal: 'Trace a reflected ray when only the angle to the surface is given.', description: 'Work out a new case alone.', learn: ['Why it works', 'How to use it'] }
    const unit = 'Find the reflected angle from the angle to the surface'
    const kept = await call('plan_course', { ...plan, units: [unit], lessons: [{
      name: 'The Normal', can: 'measure a ray from the normal', teach: 'The normal is perpendicular to the surface.',
      asks: 'Which line do I measure from?', trap: 'measuring from the mirror', words: [],
    }] })
    const { courseId } = kept
    assert.equal(typeof courseId, 'string')
    assert.equal(kept.nextLessonId, 'the-normal')
    const explain = (body: string) => ({ kind: 'text', body })
    const angle = (prompt: string, answer: number, slip: number, whyRight: string) => ({
      kind: 'keypad', prompt, sameAs: String(answer), form: 'number', whyRight,
      mistakes: [{ entry: String(slip), say: 'That angle is measured from the surface. The surface and normal meet at 90 degrees.' }],
    })
    const first = await call('write_lesson', { courseId, lessonId: kept.nextLessonId, pages: [
      {
        kind: 'introduction', before: [{ figure: { type: 'bars', title: 'One ray at a mirror', unit: 'degrees', bars: [{ label: 'Coming in', value: 35 }, { label: 'Going out', value: 35 }] } }],
        title: 'How Does a Mirror Send Light?',
        case: 'Shine a torch at a bathroom mirror from the side, and the spot of light lands on the far wall, not back in your hand.',
        what: 'The mirror turns the light by a rule: it leaves at the same angle it came in. That rule is called **reflection**, and car mirrors work by it.',
        course: 'On a test you get a ray and its angle to the mirror, and you find where it goes. We start with the line the angles are measured from.',
      },
      explain('Draw a line at right angles to a mirror where a ray strikes it. This line is the normal. A ray straight along it makes a zero degree angle with the normal.'),
      angle('A ray is 20 degrees above the mirror. How many degrees separate it from the normal?', 70, 20, 'The ray splits a right angle. Removing 20 degrees leaves 70 degrees.'),
    ] })
    assert.equal(first.nextUnit, unit)
    assert.doesNotMatch(first.text, /Every planned lesson is made/)
    await client.close()
    client = await connect('Claude')
    const resume = await call('plan_course', { courseId })
    assert.equal(resume.nextUnit, unit)
    assert.equal(resume.key, key)
    const next = await call('plan_course', { courseId, unit, lessons: [{
      name: 'The Reflected Ray', can: 'find the angle of reflection', asks: 'How far does the ray turn away from the normal?',
      teach: 'The reflected ray makes the same angle with the normal as the incoming ray.', trap: 'copying the surface angle', words: [],
    }] })
    assert.equal(next.nextLessonId, 'the-reflected-ray')
    const done = await call('write_lesson', { courseId, lessonId: next.nextLessonId, pages: [
      explain('A ray arrives 15 degrees from the normal. Draw the outgoing ray 15 degrees from the normal on the other side. These two angles always match on a flat mirror.'),
      angle('A ray arrives 35 degrees from the normal. How many degrees from the normal does it leave?', 35, 55, 'The incoming angle is already measured from the normal. The outgoing angle equals it.'),
      angle('A beam reaches a flat mirror at 60 degrees to its surface. What is the angle of reflection in degrees?', 30, 60, 'The incoming ray is 30 degrees from the normal. Reflection preserves that angle.'),
    ] })
    assert.equal(done.nextLessonId, null)
    assert.equal(done.nextUnit, undefined)
    assert.match(done.text, /Every planned lesson is made/)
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
    const result = await callTool(client, name, args)
    return { ...result.structuredContent as Record<string, unknown>, failed: !!result.isError, text: (result.content as { text: string }[])[0]!.text }
  }
  try {
    const about = { subject: 'coding', topic: 'JavaScript', request: 'ready', learner: 'Knows numbers and addition', experience: 'new', length: 'short' }
    const { key } = await call('plan_course', about)
    const plan = { ...about, key, name: 'Prices in JavaScript', goal: 'Print the total price including delivery.', description: 'Work out a new case alone.', learn: ['Why it works', 'How to use it'] }
    const lesson = { name: 'Add Delivery', can: 'print a sum', asks: 'How do I show the total?', teach: 'console.log prints the result of the addition.', trap: 'printing only the price', words: [] }
    const send = (by: string) => call('plan_course', { ...plan, lessons: [{ ...lesson, by }] })
    const wrong = await send('run-code: add the delivery cost')
    assert.ok(wrong.failed, wrong.text)
    assert.match(wrong.text, /write-code/)
    const kept = await send('write-code: add the delivery cost')
    assert.ok(!kept.failed, kept.text)
    assert.match(kept.text, /- write-code: .*language: javascript, /)
    assert.doesNotMatch(kept.text, /- write-code: .*python/)
    const task = { courseId: kept.courseId, lessonId: kept.nextLessonId }
    const draft = await call('write_lesson', { ...task, pages: [
      {
        kind: 'introduction', before: [{ figure: { type: 'code', language: 'javascript', code: 'console.log(12 + 3)' } }],
        title: 'What Is JavaScript?',
        case: 'A lamp costs 12 dollars and delivery costs 3 more, and the shop page shows 15 before you pay.',
        what: 'A line of **JavaScript** works that out: it adds 12 and 3, then shows the total. JavaScript runs in every web page.',
        course: 'By the end you can write that line yourself, for any price. We start from a line that shows the price alone.',
      },
      { kind: 'write-code', language: 'python', prompt: 'Print the total of `price` and 3 for delivery.', above: 'price = 12', code: 'print(price)', solution: 'print(price + 3)', why: 'Delivery adds 3 to the price before the total is printed.', tests: [{ prints: '15' }, { when: { price: 6 }, prints: '9' }] },
    ] })
    assert.ok(draft.failed, draft.text)
    assert.match(draft.text, /in python/)
    const fixed = await call('write_lesson', { ...task, pages: [
      { at: 1, language: 'javascript', above: 'let price = 12', code: 'console.log(price)', solution: 'console.log(price + 3)' },
    ] })
    assert.ok(!fixed.failed, fixed.text)
    assert.equal(fixed.nextLessonId, null)
    const next = await call('plan_course', { ...plan, courseId: kept.courseId, lessons: [
      { ...lesson, name: 'Discounts', by: 'write-code: apply a discount', can: 'subtract the discount', teach: 'Subtract the discount from the price before printing.' },
    ] })
    assert.ok(!next.failed, next.text)
    const teach = 'The price is 12. A discount of 2 would leave 10 because the customer pays 2 less. The starter code still prints the full price.'
    const guided = await call('write_lesson', { courseId: kept.courseId, lessonId: next.nextLessonId, pages: [
      { kind: 'write-code', language: 'javascript', teach, prompt: 'Print the price after a discount of 4.', above: 'let price = 12', code: 'console.log(price)', solution: 'console.log(price - 4)', tests: [{ prints: '8' }, { when: { price: 7 }, prints: '3' }], why: 'The discount reduces the price by 4.' },
    ] })
    assert.ok(!guided.failed, guided.text)
    const saved = (await t.call('GET', `/api/courses/${kept.courseId}`, 'user_js_runtime')).body.course
    assert.equal(saved.lessons[1].pages[0].input.teach, teach)
  } finally { await client.close() }
})
