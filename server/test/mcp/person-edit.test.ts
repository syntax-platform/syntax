import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import WebSocket from 'ws'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { sampleCourse, setText, setupHttp, token } from './setup.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

function openWs(url: string) {
  const ws = new WebSocket(url)
  const queue: any[] = []
  const waiters: (() => void)[] = []
  ws.on('message', data => {
    queue.push(JSON.parse(String(data)))
    waiters.splice(0).forEach(w => w())
  })
  const opened = new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve())
    ws.once('error', reject)
  })
  const next = async (predicate: (m: any) => boolean) => {
    const deadline = Date.now() + 5000
    for (;;) {
      const idx = queue.findIndex(predicate)
      if (idx >= 0) return queue.splice(idx, 1)[0]
      if (Date.now() > deadline) throw new Error(`Timed out; got: ${JSON.stringify(queue)}`)
      await new Promise<void>(resolve => {
        const timer = setTimeout(resolve, 100)
        waiters.push(() => { clearTimeout(timer); resolve() })
      })
    }
  }
  const send = async (msg: object) => {
    await opened
    ws.send(JSON.stringify(msg))
  }
  const close = () => new Promise<void>(resolve => {
    if (ws.readyState === WebSocket.CLOSED) return resolve()
    ws.once('close', () => resolve())
    ws.close()
  })
  return { send, next, close }
}

/** An MCP client that says it draws cards, as Claude and ChatGPT do (the MCP Apps extension). */
async function connectCardHost(accessToken: string, drawsCards = true) {
  const transport = new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), {
    requestInit: { headers: { authorization: `Bearer ${accessToken}` } },
  })
  const client = new Client(
    { name: 'card-host', version: '0.1.0' },
    { capabilities: drawsCards ? { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } } as any : {} },
  )
  await client.connect(transport)
  return { client, close: async () => { await transport.terminateSession().catch(() => undefined); await client.close().catch(() => undefined) } }
}

it("saves a person's edit from the card through the app-only person_edit tool, as theirs, live, and kept by undo_run", async () => {
  const ann = 'user_card_edit_ann'
  const bob = 'user_card_edit_bob'
  const annAi = (await t.connect(ann, 'Claude')).tokens.access_token
  const bobAi = (await t.connect(bob, 'Claude')).tokens.access_token
  const host = await connectCardHost(annAi)
  const plain = await connectCardHost(annAi, false)
  const bobHost = await connectCardHost(bobAi)
  const ws = openWs(t.wsUrl)
  try {
    // Listed, hidden from the model, only to a host that draws cards.
    const tool = (await host.client.listTools()).tools.find(x => x.name === 'person_edit')
    assert.deepEqual((tool?._meta as any)?.ui?.visibility, ['app'])
    assert.equal((await plain.client.listTools()).tools.some(x => x.name === 'person_edit'), false)

    // The AI makes the course in its run; the run settles when the call does.
    const made = await host.client.callTool({ name: 'create_course', arguments: { course: sampleCourse('card-edit-a') } })
    const snap = (made._meta as any).syntax
    const courseId = snap.courseId as string
    assert.equal(snap.state, 'finished')
    assert.equal(snap.urls.ops, undefined)

    await ws.send({ type: 'hello', token: await token(ann), courseId, since: 1 })
    await ws.next(m => m.type === 'ready')

    // The card saves the person's words: recorded as the person's, outside the run.
    const saved = await host.client.callTool({
      name: 'person_edit',
      arguments: { courseId, baseVersion: 1, ops: [setText('steeper', 'compare', 'Person words from card')] },
    })
    assert.notEqual(saved.isError, true, JSON.stringify(saved.content))
    assert.equal((saved._meta as any).syntax.version, 2)
    const live = await ws.next(m => m.type === 'change' && m.version === 2)
    assert.equal(live.actor.kind, 'person')
    assert.equal(live.actor.runId, undefined)
    assert.match(live.summary, /in the card in Claude/)

    // Only words: a page's kind, or anything else, is refused.
    const kind = await host.client.callTool({ name: 'person_edit', arguments: { courseId, ops: [{ op: 'page.set', args: { lessonId: 'steeper', pageId: 'compare', kind: 'read', input: {} } }] } })
    assert.equal(kind.isError, true)
    const other = await host.client.callTool({ name: 'person_edit', arguments: { courseId, ops: [{ op: 'lesson.remove', args: { lessonId: 'steeper' } }] } })
    assert.equal(other.isError, true)
    // Someone else's course is not theirs to edit.
    const stranger = await bobHost.client.callTool({ name: 'person_edit', arguments: { courseId, ops: [setText('steeper', 'compare', 'Bob')] } })
    assert.equal(stranger.isError, true)

    // The AI with a stale version is refused, so it cannot write over the person's words.
    const stale = await host.client.callTool({ name: 'edit_course', arguments: { courseId, baseVersion: 1, ops: [setText('rise-over-run', 'intro', 'AI edit')] } })
    assert.equal(stale.isError, true)
    assert.match((stale.content as any)[0].text, /version 2/)

    // It may change another page, and taking that back leaves the person's words alone.
    const edited = await host.client.callTool({ name: 'edit_course', arguments: { courseId, baseVersion: 2, ops: [setText('rise-over-run', 'intro', 'AI edit')] } })
    assert.notEqual(edited.isError, true, JSON.stringify(edited.content))
    const back = await host.client.callTool({ name: 'undo_run', arguments: { runId: (edited.structuredContent as any).runId } })
    assert.match((back.content as any)[0].text, /Undid 1 course/)
    const kept = (await t.call('GET', `/api/courses/${courseId}`, ann)).body.course
    assert.notEqual(kept.lessons[0].pages[0].input.body, 'AI edit')
    assert.equal(kept.lessons[1].pages[0].input.body, 'Person words from card')

    // Undoing never guesses a run. Undoing the one that made the course keeps it, because the person's work is in it.
    const unnamed = await host.client.callTool({ name: 'undo_run', arguments: {} })
    assert.equal(unnamed.isError, true)
    assert.match((unnamed.content as any)[0].text, /Send the runId/)
    const undone = await host.client.callTool({ name: 'undo_run', arguments: { runId: (made.structuredContent as any).runId } })
    assert.match((undone.content as any)[0].text, /Kept 1/)
    const final = (await t.call('GET', `/api/courses/${courseId}`, ann)).body
    assert.equal(final.course.lessons[1].pages[0].input.body, 'Person words from card')

    // The old edit key and its route are gone.
    const gone = await fetch(`${t.base}/api/courses/${courseId}/edit-token`, { method: 'POST', headers: { authorization: `Bearer ${await token(ann)}` } })
    assert.equal(gone.status, 404)
  } finally {
    await ws.close()
    await host.close()
    await plain.close()
    await bobHost.close()
  }
})
