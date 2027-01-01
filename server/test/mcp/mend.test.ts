// A small AI mends a refusal on its next try, so a wrong input is never a server error and the answer says where.
import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { sampleCourse, setupHttp } from './setup.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
let client: Client
let courseId: string
before(async () => {
  t = await setupHttp()
  const { tokens } = await t.connect('u1')
  courseId = (await t.call('POST', '/api/courses', 'u1', { course: sampleCourse() })).body.id
  client = new Client({ name: 'mend', version: '1' })
  await client.connect(new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${tokens.access_token}` } } }))
})
after(async () => {
  await client.close()
  await t.close()
})

async function refused(name: string, args: Record<string, unknown>): Promise<string> {
  const result = await client.callTool({ name, arguments: args })
  const { text } = (result.content as { text: string }[])[0]!
  assert.equal(result.isError, true, `${JSON.stringify(args)} was accepted`)
  assert.doesNotMatch(text, /Something went wrong/, JSON.stringify(args))
  return text
}

const lessonId = 'rise-over-run'
const batch = (...calls: unknown[]) => ({ op: 'batch', args: { calls } })

it('names the place in a broken edit, and what to send', async () => {
  const cases: [unknown, RegExp][] = [
    [{ op: 'page.add', args: { lessonId } }, /ops\[0\]\.args\.page: Missing\. Send an object\. page\.add takes \{ lessonId, page, at\? \}/],
    [{ op: 'page.add', args: { lessonId, page: null } }, /ops\[0\]\.args\.page: Wrong kind of value/],
    [{ op: 'page.add' }, /ops\[0\]\.args: Missing\. page\.add takes/],
    [{ op: 'page.add', args: 'x' }, /ops\[0\]\.args: Not an object/],
    [{ op: 'lesson.add', args: null }, /ops\[0\]\.args: Not an object/],
    [{ op: 'lesson.add', args: { id: 'more', name: 'More', pages: [null] } }, /ops\[0\]\.args\.pages\[0\]: Wrong kind of value\. Send an object/],
    [{ op: 'batch' }, /ops\[0\]\.args\.calls: Missing/],
    [batch(null), /ops\[0\]\.args\.calls\[0\]: Not an edit/],
    [batch(batch({ op: 'page.remove', args: { lessonId } })), /ops\[0\]\.args\.calls\[0\]\.args\.calls\[0\]\.args\.pageId: Missing\. Send text/],
    [{ op: 'page.paint', args: {} }, /ops\[0\]\.op: There is no operation "page\.paint"\. Send one of: course\.rename/],
    [{ op: 'page.remove', args: { lessonId: 'nope', pageId: 'intro' } }, /Send as lessonId one of: rise-over-run, steeper/],
    [{ op: 'page.remove', args: { lessonId, pageId: 'nope' } }, /Send as pageId one of: intro/],
  ]
  for (const [op, said] of cases) assert.match(await refused('edit_course', { courseId, ops: [op] }), said)
  assert.match(await refused('edit_course', { courseId }), /ops: Missing\. Send a list like/)
})

it('names the field of a tool that was filled in wrong', async () => {
  assert.match(await refused('read_outline', {}), /courseId: Missing\. Send text\. From list_courses\./)
  assert.match(await refused('read_lesson', { courseId, lessonId: 7 }), /lessonId: Wrong kind of value\. Send text/)
  assert.match(await refused('plan_course', { topic: 'Python', learner: 'new to code' }), /subject: Missing/)
  assert.match(await refused('write_lesson', { courseId }), /lessonId: Missing/)
  assert.match(await refused('create_course', {}), /course: Missing/)
})
