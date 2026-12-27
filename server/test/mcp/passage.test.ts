// The card a person sees is the one of the MCP their connection uses: Stable's is packed with it, Beta's is built from
// this repository and shows every kind there is. When a card cannot show a passage, the server neither makes one nor
// tells the AI about it. This stays true when Stable's moves up.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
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
const plan = { subject: 'writing', topic: 'Reading a story', learner: 'reads well', key: keyOf('writing', levelOf({ subject: 'writing', learner: 'reads well' })), name: 'Reading a River Story', goal: 'Read a short text closely and find what it says.', lessons }

for (const channel of ['stable', 'beta'] as const) {
  const shown = channel === 'beta' || /["'`]passage["'`]/.test(readFileSync(fileURLToPath(new URL('../card.html', import.meta.resolve('mcp-stable'))), 'utf8'))

  test(`tools from ${channel}, whose card ${shown ? 'shows' : 'cannot show'} a passage, ${shown ? 'are' : 'are never'} given one`, async () => {
    const user = `reader-${channel}`
    const token = (await t.connect(user, 'Claude', { channel })).tokens.access_token as string
    const client = new Client({ name: 'syntax-test-client', version: '0.1.0' })
    await client.connect(new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${token}` } } }))
    const told = async (name: string, input: Record<string, unknown>) => JSON.stringify((await client.callTool({ name, arguments: input })).content)

    assert.equal(/passage/.test(await told('list_lesson_types', {})), shown, 'list_lesson_types')
    // Its type cannot be made new for now, and a course that exists can still be added to.
    const { body: stories } = await t.call('POST', '/api/courses', user, { course: { ...sampleCourse(`stories-${channel}`), subject: 'English' } })
    assert.equal(/- passage:/.test(await told('plan_course', { ...plan, courseId: stories.id })), shown, 'the kinds in a plan')
    assert.doesNotMatch(await told('plan_course', { courseId: stories.id, subject: 'writing', topic: 'Reading a story', learner: 'reads well', request: 'ready' }), /`passage`|"passage"/)

    const { body: made } = await t.call('POST', '/api/courses', user, { course: sampleCourse(`river-${channel}`) })
    const page = { id: 'long', kind: 'text', input: { title: 'The River', body: LONG } }
    const said = await told('edit_course', { courseId: made.id, baseVersion: made.version, summary: 'Added a text', ops: [{ op: 'page.add', args: { lessonId: 'rise-over-run', page } }] })
    const { pages } = (await t.call('GET', `/api/courses/${made.id}`, user)).body.course.lessons[0]
    const saved = pages.find((one: { id: string }) => one.id === 'long')
    if (shown) assert.equal(saved?.kind, 'passage', said)
    else {
      assert.equal(saved, undefined, 'a text page this long is refused, as it was before there were passages')
      assert.doesNotMatch(said, /passage/)
    }
    await client.close()
  })

  test(`the card of ${channel} leaves out no page of a course it is sent, and its AI cannot save the words over the page`, async () => {
    const rules = channel === 'beta' ? new URL('./', import.meta.resolve('@syntax-platform/course')) : new URL('../node_modules/@syntax-platform/course/dist/', import.meta.resolve('mcp-stable'))
    const packed = (file: string) => import(new URL(file, rules).href)
    const [{ LessonEngine }, { courseLessonTypes, courseKinds: packedTypes = courseLessonTypes }] = await Promise.all([packed('index.js'), packed('parts/index.js')])
    const user = `keeper-${channel}`
    const course = sampleCourse(`kept-${channel}`)
    course.lessons[0]!.pages.push({ id: 'story', kind: 'passage', input: { title: 'The River', text: LONG } } as never)
    const { body: made } = await t.call('POST', '/api/courses', user, { course })
    const token = (await t.connect(user, 'Claude', { channel })).tokens.access_token as string
    const client = new Client({ name: 'syntax-test-client', version: '0.1.0' }, { capabilities: { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } } as never })
    await client.connect(new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${token}` } } }))
    const call = async (name: string, input: Record<string, unknown>) => await client.callTool({ name, arguments: input }) as { isError?: boolean; content: { text: string }[]; _meta?: { syntax?: { pages: { page: { id: string } }[] } } }

    const sent = (await call('read_course', { courseId: made.id }))._meta!.syntax!.pages.map(({ page }) => page)
    const read = JSON.parse((await call('read_lesson', { courseId: made.id, lessonId: 'rise-over-run' })).content[0]!.text)
    for (const pages of [sent, read.lesson.pages]) {
      assert.ok(pages.some((page: { id: string }) => page.id === 'story'))
      assert.deepEqual(new LessonEngine(pages, packedTypes()).skipped, [])
    }
    const story = read.lesson.pages.find((page: { id: string }) => page.id === 'story')
    if (!shown) {
      assert.match(story.input.body, /The river moves stone number 1 .*This page cannot be played here/s)
      assert.equal(read.asSaved[0].input.text, LONG)
      const back = await call('edit_course', { courseId: made.id, ops: [{ op: 'page.set', args: { lessonId: 'rise-over-run', pageId: 'story', kind: 'text', input: story.input } }] })
      assert.equal(back.isError, true)
      assert.match(back.content[0]!.text, /Leave it out/)
    } else assert.equal(read.asSaved, undefined)
    // A finished kind that Stable's tools have never heard of is kept, not refused.
    const gap = { id: 'gap', kind: 'fill-gaps', input: { prompt: 'Say where it goes.', text: 'The stone goes ___ the river.', answers: ['down'], extra: ['up'], mistakes: [{ put: 'up', say: 'Water runs the other way.' }], why: 'The water pushes it along.' } }
    const added = await call('edit_course', { courseId: made.id, ops: [{ op: 'page.add', args: { lessonId: 'rise-over-run', page: gap } }] })
    assert.ok(!added.isError, added.content[0]!.text)
    const { pages } = (await t.call('GET', `/api/courses/${made.id}`, user)).body.course.lessons[0]
    assert.equal(pages.find((page: { id: string }) => page.id === 'story').input.text, LONG)
    await client.close()
  })
}
