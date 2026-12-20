// End-to-end Row E proof:
// 1. Disconnect in Create -> live room hears `connection_revoked` + `run { status: 'stopped' }`,
//    MCP session closes immediately, further AI calls fail with 401, and draft stays intact.
// 2. AI stops partway / goes quiet -> server stops the run after idleMs with no polling and
//    broadcasts `status: 'stopped'` on both course and account live rooms.
// 3. Offline and recover -> a dropped live socket catches up every missed change on reconnect.
import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import WebSocket from 'ws'
import { snapshotFromPayload } from '../../src/site/create/aiWindow/mcpBridge.ts'
import { sampleCourse, setText, setupHttp, token } from './helpers.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp(undefined, { idleMs: 150 })))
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

async function connectMcp(accessToken: string) {
  const transport = new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), {
    requestInit: { headers: { authorization: `Bearer ${accessToken}` } },
  })
  const client = new Client({ name: 'row-e-client', version: '0.1.0' })
  await client.connect(transport)
  return { client, transport }
}

it('Row E: disconnect stops AI immediately, idle stop notifies both rooms, and offline reconnect catches up', async () => {
  const ann = 'user_row_e_ann'
  await t.call('PUT', '/api/maker', ann, { displayName: 'Ann' })
  const jwt = await token(ann)
  const accountWs = openWs(t.wsUrl)
  await accountWs.send({ type: 'hello', token: jwt, scope: 'account' })
  await accountWs.next(m => m.type === 'ready', 'account ready')

  // 1. Disconnect in Create while Claude is working.
  const ai1 = await t.connect(ann, 'Claude')
  const connId1 = (await t.call('GET', '/api/connections', ann)).body.connections[0].id as string
  const mcp1 = await connectMcp(ai1.tokens.access_token)
  const create1 = await mcp1.client.callTool({ name: 'create_course', arguments: { course: sampleCourse('row-e-1') } })
  const snap1 = snapshotFromPayload(create1).snapshot!
  assert.equal(snap1.state, 'working')

  // Create disconnects Claude.
  assert.equal((await t.call('DELETE', `/api/connections/${connId1}`, ann)).status, 200)
  const stoppedOnDisconnect = await accountWs.next(m => m.type === 'run' && m.run.id === snap1.runId && m.run.status === 'stopped', 'run stopped on disconnect')
  assert.equal(stoppedOnDisconnect.run.status, 'stopped')
  const revokedMsg = await accountWs.next(m => m.type === 'connection_revoked' && m.connectionId === connId1, 'connection_revoked')
  assert.equal(revokedMsg.connectionId, connId1)

  // Claude's live MCP session is rejected at once, while the draft remains intact.
  await assert.rejects(() => mcp1.client.callTool({ name: 'list_courses', arguments: {} }))
  assert.equal((await t.call('GET', `/api/courses/${snap1.courseId}`, ann)).status, 200)
  await mcp1.client.close().catch(() => undefined)

  // 2. AI goes quiet mid-run -> server marks run `stopped` after idleMs with no polling and announces to both rooms.
  const ai2 = await t.connect(ann, 'ChatGPT')
  const mcp2 = await connectMcp(ai2.tokens.access_token)
  const create2 = await mcp2.client.callTool({ name: 'create_course', arguments: { course: sampleCourse('row-e-2') } })
  const snap2 = snapshotFromPayload(create2).snapshot!
  const courseWs = openWs(t.wsUrl)
  await courseWs.send({ type: 'hello', token: jwt, courseId: snap2.courseId!, since: 1 })
  await courseWs.next(m => m.type === 'ready', 'course ready')

  // Wait past idleMs (150ms) without closing mcp2.
  const stoppedCourse = await courseWs.next(m => m.type === 'run' && m.run.id === snap2.runId && m.run.status === 'stopped', 'course room idle stop')
  const stoppedAccount = await accountWs.next(m => m.type === 'run' && m.run.id === snap2.runId && m.run.status === 'stopped', 'account room idle stop')
  assert.equal(stoppedCourse.run.status, 'stopped')
  assert.equal(stoppedAccount.run.status, 'stopped')
  assert.equal((await t.call('GET', `/api/courses/${snap2.courseId}/runs`, ann)).body.runs[0].status, 'stopped')
  await mcp2.client.close().catch(() => undefined)

  // 3. Offline and recover: course room drops while a new MCP session edits, then reconnects with since: 1.
  await courseWs.close()
  const mcp3 = await connectMcp(ai2.tokens.access_token)
  await mcp3.client.callTool({
    name: 'edit_course',
    arguments: { courseId: snap2.courseId!, baseVersion: 1, ops: [setText('steeper', 'compare', 'Written while offline')] },
  })
  const reconnected = openWs(t.wsUrl)
  try {
    await reconnected.send({ type: 'hello', token: jwt, courseId: snap2.courseId!, since: 1 })
    const readyAgain = await reconnected.next(m => m.type === 'ready', 'reconnected ready')
    assert.equal(readyAgain.version, 2)
    const caughtUp = await reconnected.next(m => m.type === 'change' && m.version === 2, 'caught up v2')
    assert.equal(caughtUp.actor.aiName, 'ChatGPT')
  } finally {
    await reconnected.close()
    await mcp3.transport.terminateSession().catch(() => undefined)
    await mcp3.client.close().catch(() => undefined)
    await accountWs.close()
  }
})
