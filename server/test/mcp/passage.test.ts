// A text too long for a text page is made into a passage, and comes back from the server as it was saved.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { levelOf } from '@syntax-platform/course/plan'
import { keyOf } from '@syntax-platform/mcp/teach'
import { sampleCourse, setupHttp } from './setup.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

const LONG = Array.from({ length: 20 }, (_, i) => `The river moves stone number ${i + 1} a little further down.`).join(' ')
const lessons = ['First Look', 'Second Look'].map(name => ({ name, can: 'find a fact in a text', asks: 'Where does it say so?', teach: 'how to look back', trap: 'reading too fast', words: [] }))
const plan = { subject: 'writing', topic: 'Reading a story', learner: 'reads well', key: keyOf('writing', levelOf({ subject: 'writing', learner: 'reads well' })), name: 'Reading a River Story', goal: 'Read a short text closely and find what it says.', description: 'Work out a new case alone.', learn: ['Why it works', 'How to use it'], lessons }

async function reader(user: string) {
  const token = (await t.connect(user, 'Claude')).tokens.access_token as string
  const client = new Client({ name: 'syntax-test-client', version: '0.1.0' })
  await client.connect(new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${token}` } } }))
  const call = async (name: string, input: Record<string, unknown>) => (await client.callTool({ name, arguments: input }) as { content: { text: string }[] }).content[0]!.text
  return { client, call }
}

test('an AI is told of passages, and a long text page is saved as one', async () => {
  const user = 'reader'
  const { client, call } = await reader(user)
  assert.match(await call('list_lesson_types', {}), /passage/)
  // Its type cannot be made new for now, and a course that exists can still be added to.
  const { body: stories } = await t.call('POST', '/api/courses', user, { course: { ...sampleCourse('stories'), subject: 'English' } })
  assert.match(await call('plan_course', { ...plan, courseId: stories.id }), /- passage:/)

  const { body: made } = await t.call('POST', '/api/courses', user, { course: sampleCourse('river') })
  const page = { id: 'long', kind: 'text', say: 'This one is long. Read it slowly.', input: { title: 'The River', body: LONG } }
  const said = await call('edit_course', { courseId: made.id, baseVersion: made.version, summary: 'Added a text', ops: [{ op: 'page.add', args: { lessonId: 'rise-over-run', page } }] })
  const { pages } = (await t.call('GET', `/api/courses/${made.id}`, user)).body.course.lessons[0]
  assert.equal(pages.find((one: { id: string }) => one.id === 'long')?.kind, 'passage', said)

  const read = JSON.parse(await call('read_lesson', { courseId: made.id, lessonId: 'rise-over-run' }))
  assert.equal(read.lesson.pages.find((one: { id: string }) => one.id === 'long').input.text, LONG)
  await client.close()
})
