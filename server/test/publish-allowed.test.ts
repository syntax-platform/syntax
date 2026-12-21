// The owner's way to publish (blueprint mcp.md): Publish and Allow in the card give this AI one
// publication of one course for 30 minutes; the AI then publishes; Take Back in the card unpublishes.
import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { sampleCourse, setupHttp } from './helpers.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

async function cardHost(accessToken: string) {
  const transport = new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${accessToken}` } } })
  const client = new Client({ name: 'card-host', version: '1' }, { capabilities: { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } } as any })
  await client.connect(transport)
  return { client, close: async () => { await transport.terminateSession().catch(() => undefined); await client.close() } }
}
const text = (result: any) => String(result.content[0].text)

it('publishes only after the person allows it in the card, keeps their name, and takes it back', async () => {
  const ann = 'user_publish_ann'
  const ai = await t.connect(ann, 'Claude')
  const host = await cardHost(ai.tokens.access_token)
  const made = await host.client.callTool({ name: 'create_course', arguments: { course: sampleCourse('publish-way') } })
  const courseId = (made.structuredContent as { courseId: string }).courseId

  // Not allowed yet: refused with the way forward.
  const early = await host.client.callTool({ name: 'publish_course', arguments: { courseId, shownName: 'Ann' } })
  assert.equal(early.isError, true)
  assert.match(text(early), /not allowed you to publish.*press Publish in the card/is)

  // The person, in the card, allows it: the answer is the publishing guide.
  const allowed = await host.client.callTool({ name: 'allow_publish', arguments: { courseId } })
  assert.notEqual(allowed.isError, true)
  assert.match(text(allowed), /Description.*Subject.*Cover.*Shown name.*publish_course/s)
  assert.equal((await t.call('GET', `/api/courses/${courseId}/session`, ann)).body.course.mayPublish, true)

  // The AI publishes, naming the person, who had no public name yet.
  const published = await host.client.callTool({ name: 'publish_course', arguments: { courseId, shownName: 'Ann Lee' } })
  assert.notEqual(published.isError, true, text(published))
  assert.match(text(published), /as release 1, shown under "Ann Lee"/)
  assert.equal(((published._meta as any).syntax).courseStatus, 'published')

  // Once only: a second publish needs a new Allow. A later name never replaces the person's own.
  const again = await host.client.callTool({ name: 'publish_course', arguments: { courseId } })
  assert.equal(again.isError, true)
  assert.equal((await t.call('POST', `/api/courses/${courseId}/allow-publish`, ann)).status, 403)
  await host.client.callTool({ name: 'allow_publish', arguments: { courseId } })
  const renamed = await host.client.callTool({ name: 'publish_course', arguments: { courseId, shownName: 'Someone Else' } })
  assert.match(text(renamed), /shown under "Ann Lee"/)

  // Take Back, from the card.
  const back = await host.client.callTool({ name: 'take_back', arguments: { courseId } })
  assert.notEqual(back.isError, true)
  assert.equal((await t.call('GET', `/api/courses/${courseId}`, ann)).body.status, 'draft')
  await host.close()
})

it('never lets another AI use a permission, or an AI grant one', async () => {
  const bea = 'user_publish_bea'
  const one = await cardHost((await t.connect(bea, 'Claude')).tokens.access_token)
  const two = await cardHost((await t.connect(bea, 'ChatGPT')).tokens.access_token)
  const made = await one.client.callTool({ name: 'create_course', arguments: { course: sampleCourse('publish-other') } })
  const courseId = (made.structuredContent as { courseId: string }).courseId
  await one.client.callTool({ name: 'allow_publish', arguments: { courseId } })
  const other = await two.client.callTool({ name: 'publish_course', arguments: { courseId, shownName: 'Bea' } })
  assert.equal(other.isError, true)
  // A host that draws no cards does not see the card's tools.
  const plain = new Client({ name: 'plain', version: '1' })
  const transport = new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${(await t.connect(bea, 'Plain')).tokens.access_token}` } } })
  await plain.connect(transport)
  const names = (await plain.listTools()).tools.map(tool => tool.name)
  assert.ok(names.includes('publish_course') && !names.includes('allow_publish') && !names.includes('take_back'))
  await transport.terminateSession()
  await plain.close()
  await one.close()
  await two.close()
})
