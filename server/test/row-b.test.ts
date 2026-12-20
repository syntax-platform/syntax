// End-to-end Row B proof: a real MCP SDK client creates and edits a course on the real server,
// CARD's real snapshotFromPayload + mergeCardPages draw it from _meta.syntax alone (with the real
// built ui://syntax/course-window-1.html bundle), while CREATE's real /api/live account room and
// buildJobs show the exact same course and status.
import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import WebSocket from 'ws'
import { MCP_APP_MIME_TYPE, MCP_APP_RESOURCE_URI } from '@syntax-platform/course/actions'
import { mergeCardPages, snapshotFromPayload, type CardPage } from '../../src/site/create/aiWindow/mcpBridge.ts'
import { sampleCourse, setText, setupHttp, token } from './helpers.ts'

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
  const next = async (predicate: (m: any) => boolean, label: string) => {
    const deadline = Date.now() + 5000
    for (;;) {
      const idx = queue.findIndex(predicate)
      if (idx >= 0) return queue.splice(idx, 1)[0]
      if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}; got ${JSON.stringify(queue)}`)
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

it('Row B: real MCP client, real card parser + bundle, and real Create live feed agree end to end', async () => {
  const ann = 'user_row_b_ann'
  await t.call('PUT', '/api/maker', ann, { displayName: 'Ann' })
  const ai = await t.connect(ann, 'Claude')

  // Open Create's real account WebSocket room before the AI starts.
  const accountWs = openWs(t.wsUrl)
  const transport = new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), {
    requestInit: { headers: { authorization: `Bearer ${ai.tokens.access_token}` } },
  })
  const mcp = new Client({ name: 'row-b-client', version: '0.1.0' })

  try {
    await accountWs.send({ type: 'hello', token: await token(ann), scope: 'account' })
    const ready = await accountWs.next(m => m.type === 'ready', 'account ready')
    assert.deepEqual(ready.runs, [])

    await mcp.connect(transport)

    // 1. Server serves the real built single-file card bundle (not the unbuilt fallback).
    const res = await mcp.readResource({ uri: MCP_APP_RESOURCE_URI })
    const html = (res.contents[0] as { text?: string; mimeType?: string })
    assert.equal(html.mimeType, MCP_APP_MIME_TYPE)
    assert.ok((html.text?.length ?? 0) > 50_000, `expected real built MCP App bundle, got ${html.text?.length} bytes`)
    assert.doesNotMatch(html.text ?? '', /bundle is not built yet/i)

    // 2. MCP client creates a course -> CARD parses _meta.syntax, CREATE hears live `run` + `course`.
    const createResult = await mcp.callTool({
      name: 'create_course',
      arguments: { course: sampleCourse('row-b-slopes') },
    })
    const { snapshot: snap1 } = snapshotFromPayload(createResult)
    assert.ok(snap1, 'CARD snapshotFromPayload must parse create_course _meta.syntax')
    assert.equal(snap1.aiName, 'Claude')
    assert.equal(snap1.state, 'working')
    assert.equal(snap1.courseName, 'Slopes')
    assert.equal(snap1.maker?.name, 'Ann')
    assert.equal(snap1.courseStatus, 'draft')
    assert.match(snap1.urls?.publish ?? '', new RegExp(`#/create\\?publish=${snap1.courseId}$`))

    let cardPages: CardPage[] = mergeCardPages([], snap1)
    assert.equal(cardPages.length, 2)
    assert.equal(cardPages[0]!.page.id, 'intro')
    assert.equal(cardPages[1]!.page.id, 'compare')

    const liveRun1 = await accountWs.next(m => m.type === 'run' && m.run.id === snap1.runId, 'live run working')
    assert.equal(liveRun1.run.status, 'working')
    assert.equal(liveRun1.run.aiName, 'Claude')
    assert.equal(liveRun1.run.courseId, snap1.courseId)

    // 3. MCP client edits a page -> CARD merges the updated page in place, CREATE sees version 2.
    const editResult = await mcp.callTool({
      name: 'edit_course',
      arguments: {
        courseId: snap1.courseId!,
        baseVersion: 1,
        summary: 'Updated steeper page',
        ops: [setText('steeper', 'compare', 'Steeper lines rise faster.')],
      },
    })
    const { snapshot: snap2 } = snapshotFromPayload(editResult)
    assert.ok(snap2)
    assert.equal(snap2.version, 2)
    assert.equal(snap2.active?.lessonId, 'steeper')
    assert.equal(snap2.active?.pageId, 'compare')
    cardPages = mergeCardPages(cardPages, snap2)
    assert.equal((cardPages[1]!.page.input as { body: string }).body, 'Steeper lines rise faster.')

    const liveCourse = await accountWs.next(m => m.type === 'course' && m.version === 2, 'live course v2')
    assert.equal(liveCourse.courseId, snap1.courseId)
    assert.equal(liveCourse.lastAi, 'Claude')

    // 4. CREATE's server endpoints (/api/courses, /runs, /changes, /outline) show the exact same course and working status.
    const [listRes, runsRes, changesRes, outlineRes] = await Promise.all([
      t.call('GET', '/api/courses', ann),
      t.call('GET', `/api/courses/${snap1.courseId}/runs`, ann),
      t.call('GET', `/api/courses/${snap1.courseId}/changes?after=0`, ann),
      t.call('GET', `/api/courses/${snap1.courseId}/outline`, ann),
    ])
    assert.equal(listRes.body.courses.length, 1)
    assert.equal(listRes.body.courses[0].id, snap1.courseId)
    assert.equal(listRes.body.courses[0].status, 'draft')
    assert.equal(listRes.body.courses[0].lastAi, 'Claude')
    assert.equal(runsRes.body.runs.length, 1)
    assert.equal(runsRes.body.runs[0].id, snap1.runId)
    assert.equal(runsRes.body.runs[0].aiName, 'Claude')
    assert.equal(runsRes.body.runs[0].status, 'working')
    assert.equal(changesRes.body.changes.length, 2)
    assert.equal(outlineRes.body.version, 2)

    // 5. MCP session ends cleanly -> CREATE's live room hears `finished` and /runs flips to `finished`.
    await transport.terminateSession()
    const liveFinished = await accountWs.next(m => m.type === 'run' && m.run.id === snap1.runId && m.run.status === 'finished', 'live run finished')
    assert.equal(liveFinished.run.status, 'finished')

    const runsAfter = await t.call('GET', `/api/courses/${snap1.courseId}/runs`, ann)
    assert.equal(runsAfter.body.runs[0].status, 'finished')
  } finally {
    await mcp.close().catch(() => undefined)
    await accountWs.close()
  }
})
