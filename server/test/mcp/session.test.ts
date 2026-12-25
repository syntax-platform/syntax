import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import WebSocket from 'ws'
import { sampleCourse, setText, setupHttp, token } from './setup.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

async function connectMcp(accessToken: string) {
  const transport = new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${accessToken}` } } })
  const client = new Client({ name: 'session-test', version: '0.1.0' })
  await client.connect(transport)
  return { client, close: async () => { await transport.terminateSession().catch(() => undefined); await client.close().catch(() => undefined) } }
}
const text = (r: any) => String(r.content?.[0]?.text ?? '')
const json = (r: any) => JSON.parse(text(r))

it('keeps the session record: what was asked, changes, publishing and unpublishing, newest first', async () => {
  const ann = 'user_session_ann'
  const bob = 'user_session_bob'
  await t.call('PUT', '/api/maker', ann, { displayName: 'Ann' })
  const ai = await connectMcp((await t.connect(ann, 'Claude')).tokens.access_token)
  const bobAi = await connectMcp((await t.connect(bob, 'Claude')).tokens.access_token)
  const ws = new WebSocket(t.wsUrl)
  const heard: any[] = []
  ws.on('message', data => heard.push(JSON.parse(String(data))))
  await new Promise(resolve => ws.once('open', resolve))
  ws.send(JSON.stringify({ type: 'hello', token: await token(ann), scope: 'account' }))
  try {
    const made = await ai.client.callTool({ name: 'create_course', arguments: { course: sampleCourse('session-a'), asked: 'A short course on slopes.' } })
    const courseId = (made.structuredContent as any).courseId as string
    // Making it is one run and the day's edits are another. In a run the same request again is one note; a new one is kept.
    for (const words of ['Two', 'Two and a half']) await ai.client.callTool({ name: 'edit_course', arguments: { courseId, ops: [setText('steeper', 'compare', words)], asked: 'A short course on slopes.' } })
    await ai.client.callTool({ name: 'edit_course', arguments: { courseId, ops: [setText('steeper', 'compare', 'Three')], summary: 'Plainer words', asked: 'Make the words plainer.' } })

    // Never someone else's course: Bob's AI reads nothing of it.
    const other = await bobAi.client.callTool({ name: 'read_session', arguments: { courseId } })
    assert.equal(other.isError, true)

    let session = json(await ai.client.callTool({ name: 'read_session', arguments: { courseId } }))
    assert.equal(session.course.mayPublish, false)
    assert.deepEqual(session.entries.map((e: any) => e.kind), ['edit', 'asked', 'edit', 'edit', 'asked', 'run_started', 'create', 'asked', 'run_started'])
    assert.match(session.entries[0].text, /^Plainer words \(page.set steeper\/compare\)/)
    assert.match(session.entries[1].text, /Claude says the person asked: Make the words plainer\./)
    assert.equal(session.entries[0].position, 9)
    assert.equal(session.hasMore, false)

    // Then they publish and unpublish.
    assert.equal((await t.call('POST', `/api/courses/${courseId}/publish`, ann, {})).status, 200)
    assert.equal((await t.call('POST', `/api/courses/${courseId}/unpublish`, ann)).status, 200)
    session = json(await ai.client.callTool({ name: 'read_session', arguments: { courseId } }))
    assert.deepEqual(session.entries.slice(0, 2).map((e: any) => e.kind), ['unpublished', 'published'])

    // Reading further back with earlierPosition.
    const page = (await t.call('GET', `/api/courses/${courseId}/session?before=4`, ann)).body
    assert.deepEqual(page.entries.map((e: any) => e.position), [3, 2, 1])
    assert.equal(page.hasMore, false)

    // list_courses says how many pages and the newest run.
    const listed = json(await ai.client.callTool({ name: 'list_courses', arguments: {} })).courses[0]
    assert.equal(listed.pages, 2)
    assert.deepEqual(listed.run, { state: 'finished', aiName: 'Claude' })

    // Only the three tools that show the card name it.
    const tools = (await ai.client.listTools()).tools
    assert.deepEqual(tools.filter(x => (x._meta as any)?.ui?.resourceUri).map(x => x.name).sort(), ['edit_course', 'publish_course', 'write_lesson'])
  } finally {
    ws.close()
    await ai.close()
    await bobAi.close()
  }
})
