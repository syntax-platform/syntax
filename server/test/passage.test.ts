// A long text page an AI sends becomes a passage, and every way in says so. A person's stays as they made it. Sent by
// the command, which shows no card: what an AI app gets depends on its tools (mcp/passage.test.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { levelOf } from '@syntax-platform/course/plan'
import { keyOf } from '@syntax-platform/mcp/teach'
import { sampleCourse, setup, spoken } from './helpers.ts'

const LONG = Array.from({ length: 20 }, (_, i) => `The river moves stone number ${i + 1} a little further down.`).join(' ')
const COMMAND = { 'x-syntax-actor': 'cli' }
const page = { id: 'long', kind: 'text', say: 'This one is long. Read it slowly.', input: { title: 'The River', body: LONG } }
const add = { ops: [{ op: 'page.add', args: { lessonId: 'rise-over-run', page } }], summary: 'Added a text' }

test('an edit by an AI turns a long text page and says so first, and a person\'s is left alone', async () => {
  const t = await setup()
  const { body: made } = await t.call('POST', '/api/courses', 'u1', { course: sampleCourse('long-text') })
  const as = (await t.connect('u1')).tokens.access_token as string
  const kind = async () => (await t.call('GET', `/api/courses/${made.id}`, 'u1')).body.course.lessons[0].pages.find((one: { id: string }) => one.id === 'long')

  const own = await t.call('POST', `/api/courses/${made.id}/ops`, 'u1', add)
  assert.equal(own.status, 200, JSON.stringify(own.body))
  assert.equal((await kind()).kind, 'text')
  await t.call('POST', `/api/courses/${made.id}/ops`, 'u1', { ops: [{ op: 'page.remove', args: { lessonId: 'rise-over-run', pageId: 'long' } }] })

  const sent = await t.call('POST', `/api/courses/${made.id}/ops`, as, add, COMMAND)
  assert.equal(sent.status, 200, JSON.stringify(sent.body))
  assert.deepEqual(await kind(), { id: 'long', kind: 'passage', say: page.say, input: { title: 'The River', text: LONG } })
  assert.match(JSON.stringify(sent.body), /200 words is too long for a text page, so this is now a passage\. Shorten or split it to keep text pages\. Added a text/)
  await t.close()
})

// Its type cannot be made new for now, and a course that exists can still be added to.
test('a planned lesson with a long text page is kept, with the page named', async () => {
  const t = await setup()
  const { body: made } = await t.call('POST', '/api/courses', 'u1', { course: { ...sampleCourse('stories'), subject: 'English' } })
  const as = (await t.connect('u1')).tokens.access_token as string
  const ask = (label: string, mark?: string) => ({ kind: 'choose-one', ...(mark ? { mark } : {}), input: { prompt: `What does the river do with stone ${label}?`, choices: [{ id: 'a', label: 'Moves it down' }, { id: 'b', label: 'Leaves it', hint: 'Read what it does to each stone.' }], answer: 'a', why: `The text says where stone ${label} goes.` } })
  const order = { kind: 'put-in-order', input: { prompt: 'Which stone comes first, second and third?', items: ['One', 'Two', 'Three'].map(label => ({ id: label.toLowerCase(), label })), why: 'They are named in turn.' } }
  const count = { kind: 'keypad', input: { prompt: 'The river moves stone 6. What is the number of the stone it moves next?', sameAs: '7', form: 'number', whyRight: 'The text names the stones in turn.', mistakes: [{ entry: '5', say: 'That stone was moved before it.' }] } }
  const plan = { courseId: made.id, subject: 'writing', topic: 'Reading a story', learner: 'reads well', key: keyOf('writing', levelOf({ subject: 'writing', learner: 'reads well' })), name: 'Reading a River Story', goal: 'Read a short text closely and find what it says.', description: 'Work out a new case alone.', learn: ['Why it works', 'How to use it'], lessons: ['First Look', 'Second Look'].map(name => ({ name, can: 'find a fact in a text', asks: 'Where does it say so?', teach: 'how to look back', trap: 'reading too fast', words: [] })) }
  const { body: kept } = await t.call('POST', '/api/plans', as, plan, COMMAND)
  assert.ok(kept.courseId, kept.text ?? JSON.stringify(kept))
  const lesson = await t.call('POST', `/api/plans/${kept.courseId}/lessons`, as, { lessonId: 'first-look', pages: [ask('4'), { kind: 'text', input: { body: LONG } }, ask('5', 'stone number 5'), order, count].map(spoken) }, COMMAND)
  assert.equal(lesson.status, 200, JSON.stringify(lesson.body))
  assert.match(lesson.body.text, /Page 2: 200 words is too long for a text page/)
  await t.close()
})
