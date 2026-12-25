// The card a person sees is the one packed in the release of the MCP their connection uses. When it cannot show a
// passage, the server neither makes one nor tells the AI about it. This stays true when a newer release moves in.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { keyOf } from '@syntax-platform/course/plan'
import { sampleCourse, setupHttp } from './setup.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

const LONG = Array.from({ length: 20 }, (_, i) => `The river moves stone number ${i + 1} a little further down.`).join(' ')
const lessons = ['First Look', 'Second Look'].map(name => ({ name, can: 'find a fact in a text', teach: 'how to look back', trap: 'reading too fast', words: [] }))
const plan = { subject: 'maths', topic: 'word problems', learner: 'reads well', key: keyOf('maths'), name: 'Crack Long Word Problems', goal: 'Read a long word problem closely and find what it asks.', lessons }

for (const channel of ['stable', 'beta'] as const) {
  const card = readFileSync(fileURLToPath(new URL('../card.html', import.meta.resolve(`mcp-${channel}`))), 'utf8')
  const shown = /["'`]passage["'`]/.test(card)

  test(`tools from ${channel}, whose card ${shown ? 'shows' : 'cannot show'} a passage, ${shown ? 'are' : 'are never'} given one`, async () => {
    const user = `reader-${channel}`
    const token = (await t.connect(user, 'Claude', { channel })).tokens.access_token as string
    const client = new Client({ name: 'syntax-test-client', version: '0.1.0' })
    await client.connect(new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${token}` } } }))
    const told = async (name: string, input: Record<string, unknown>) => JSON.stringify((await client.callTool({ name, arguments: input })).content)

    assert.equal(/passage/.test(await told('list_kinds', {})), shown, 'list_kinds')
    assert.equal(/- passage:/.test(await told('plan_course', plan)), shown, 'the kinds in a plan')
    assert.doesNotMatch(await told('plan_course', { subject: 'maths', topic: 'word problems', learner: 'reads well', request: 'ready' }), /`passage`|"passage"/)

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
}
