import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { eq } from 'drizzle-orm'
import { recoverRuns } from '../../src/courses.ts'
import { oauthTokens } from '../../src/db/schema.ts'
import { ORIGIN, sampleCourse, setText, setupHttp } from './setup.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

const INIT_BODY = JSON.stringify({
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'hostile', version: '0.1.0' } },
})

const MCP_HEADERS = (token: string, extra: Record<string, string> = {}) => ({
  authorization: `Bearer ${token}`,
  'content-type': 'application/json',
  accept: 'application/json, text/event-stream',
  ...extra,
})

async function initRawSession(base: string, token: string) {
  const res = await fetch(`${base}/mcp`, { method: 'POST', headers: MCP_HEADERS(token), body: INIT_BODY })
  assert.equal(res.status, 200, await res.text())
  const sessionId = res.headers.get('mcp-session-id')
  assert.ok(sessionId, 'expected mcp-session-id header')
  return sessionId
}

async function connectMcp(base: string, accessToken: string) {
  const transport = new StreamableHTTPClientTransport(new URL(`${base}/mcp`), {
    requestInit: { headers: { authorization: `Bearer ${accessToken}` } },
  })
  const client = new Client({ name: 'syntax-hardening-client', version: '0.1.0' })
  await client.connect(transport)
  return {
    client,
    transport,
    close: async () => {
      await transport.terminateSession().catch(() => undefined)
      await client.close().catch(() => undefined)
    },
  }
}

it('1. a session id is worth nothing to anyone else: another connection sending it gets a run of its own', async () => {
  const ann = await t.connect('user_hostile_ann', 'Claude')
  const annToo = await t.connect('user_hostile_ann', 'ChatGPT')
  const bob = await t.connect('user_hostile_bob', 'Gemini')
  const sessionId = await initRawSession(t.base, ann.tokens.access_token)
  const runWith = async (token: string, id: string) => {
    const res = await fetch(`${t.base}/mcp`, {
      method: 'POST',
      headers: MCP_HEADERS(token, { 'mcp-session-id': sessionId }),
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'create_course', arguments: { course: sampleCourse(id) } } }),
    })
    assert.equal(res.status, 200)
    return /"runId":"(mcp_[0-9a-f]{32})"/.exec(await res.text())![1]!
  }
  const annRun = await runWith(ann.tokens.access_token, 'session-ann')
  assert.equal(await runWith(ann.tokens.access_token, 'session-ann-2'), annRun, 'one session is one run')
  assert.notEqual(await runWith(annToo.tokens.access_token, 'session-ann-3'), annRun)
  assert.notEqual(await runWith(bob.tokens.access_token, 'session-bob'), annRun)
  // Naming Ann's run outright does not reach it either.
  const res = await fetch(`${t.base}/mcp`, {
    method: 'POST',
    headers: MCP_HEADERS(bob.tokens.access_token, { 'mcp-session-id': sessionId }),
    body: JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'undo_run', arguments: { runId: annRun } } }),
  })
  assert.match(await res.text(), /belongs to someone else/)
})

it('2. refuses what is not a session: an unknown id (404), no id (400) and a broken message (400)', async () => {
  const { tokens } = await t.connect('user_hostile_ids', 'Claude')
  const post = (body: string, extra = {}) => fetch(`${t.base}/mcp`, { method: 'POST', headers: MCP_HEADERS(tokens.access_token, extra), body })
  const list = JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} })
  // An id from before sessions carried everything themselves: the host starts again, as the spec says.
  assert.equal((await post(list, { 'mcp-session-id': '1b671a64-40d5-491e-99b0-da01ff1f3341' })).status, 404)
  assert.equal((await post(list)).status, 400)
  assert.equal((await post('{"jsonrpc":')).status, 400)
  assert.equal((await fetch(`${t.base}/mcp`, { headers: MCP_HEADERS(tokens.access_token) })).status, 405)
})

it('3. never locks an account out, however many sessions its apps leave open', async () => {
  const { tokens } = await t.connect('user_hostile_flood', 'Claude')
  const first = await initRawSession(t.base, tokens.access_token)
  for (let i = 0; i < 40; i++) await initRawSession(t.base, tokens.access_token)
  const still = await fetch(`${t.base}/mcp`, {
    method: 'POST',
    headers: MCP_HEADERS(tokens.access_token, { 'mcp-session-id': first }),
    body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
  })
  assert.equal(still.status, 200)
})

it('4. rejects a huge body on /mcp with 413 bad_input', async () => {
  const ann = 'user_hostile_huge'
  const ai = await t.connect(ann, 'Claude')
  const huge = 'x'.repeat(8 * 1024 * 1024 + 2048)
  const res = await fetch(`${t.base}/mcp`, {
    method: 'POST',
    headers: MCP_HEADERS(ai.tokens.access_token),
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { pad: huge } }),
  })
  assert.equal(res.status, 413)
  assert.equal(((await res.json()) as any).code, 'bad_input')
})

it('5. refuses a wrong Origin header on /mcp with 403 and allows configured origins', async () => {
  const ann = 'user_hostile_origin'
  const ai = await t.connect(ann, 'Claude')

  const evil = await fetch(`${t.base}/mcp`, {
    method: 'POST',
    headers: MCP_HEADERS(ai.tokens.access_token, { origin: 'https://evil.example' }),
    body: INIT_BODY,
  })
  assert.equal(evil.status, 403)
  assert.equal(((await evil.json()) as any).code, 'not_allowed')

  const good = await fetch(`${t.base}/mcp`, {
    method: 'POST',
    headers: MCP_HEADERS(ai.tokens.access_token, { origin: ORIGIN }),
    body: INIT_BODY,
  })
  assert.equal(good.status, 200)
  const sid = good.headers.get('mcp-session-id')!
  await fetch(`${t.base}/mcp`, { method: 'DELETE', headers: MCP_HEADERS(ai.tokens.access_token, { 'mcp-session-id': sid }) })
})

it('6. handles two AIs editing one course simultaneously over /mcp', async () => {
  const ann = 'user_hostile_two_ai'
  const made = await t.call('POST', '/api/courses', ann, { course: sampleCourse('two-ai-mcp') })
  const courseId = made.body.id as string
  const ai1 = await t.connect(ann, 'Claude')
  const ai2 = await t.connect(ann, 'ChatGPT')
  const mcp1 = await connectMcp(t.base, ai1.tokens.access_token)
  const mcp2 = await connectMcp(t.base, ai2.tokens.access_token)
  try {
    // With baseVersion 1: one wins, one gets a clear stale_version tool error.
    const [r1, r2] = await Promise.all([
      mcp1.client.callTool({ name: 'edit_course', arguments: { courseId, baseVersion: 1, ops: [setText('rise-over-run', 'intro', 'By Claude')] } }),
      mcp2.client.callTool({ name: 'edit_course', arguments: { courseId, baseVersion: 1, ops: [setText('steeper', 'compare', 'By ChatGPT')] } }),
    ])
    const errors = [r1, r2].filter(r => r.isError)
    const wins = [r1, r2].filter(r => !r.isError)
    assert.equal(wins.length, 1)
    assert.equal(errors.length, 1)
    assert.match((errors[0]!.content as any)[0].text, /read_outline.*baseVersion 2/i)

    // Without baseVersion: both serialize cleanly on disjoint pages.
    const [q1, q2] = await Promise.all([
      mcp1.client.callTool({ name: 'edit_course', arguments: { courseId, ops: [setText('rise-over-run', 'intro', 'Final Claude')] } }),
      mcp2.client.callTool({ name: 'edit_course', arguments: { courseId, ops: [setText('steeper', 'compare', 'Final ChatGPT')] } }),
    ])
    assert.notEqual(q1.isError, true)
    assert.notEqual(q2.isError, true)
    const course = (await t.call('GET', `/api/courses/${courseId}`, ann)).body
    assert.equal(course.version, 4)
    assert.equal(course.course.lessons[0].pages[0].input.body, 'Final Claude')
    assert.equal(course.course.lessons[1].pages[0].input.body, 'Final ChatGPT')
  } finally {
    await mcp1.close()
    await mcp2.close()
  }
})

it('7. a conversation carries on through a server restart, in the same run, with nothing left working', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'syntax-mcp-restart-'))
  try {
    const ann = 'user_hostile_restart'
    const first = await setupHttp(dir)
    const ai = await first.connect(ann, 'Claude')
    const mcp1 = await connectMcp(first.base, ai.tokens.access_token)
    const createRes = await mcp1.client.callTool({ name: 'create_course', arguments: { course: sampleCourse('mcp-restart') } })
    const { courseId, runId } = createRes.structuredContent as { courseId: string; runId: string }
    const oldSessionId = mcp1.transport.sessionId!
    await mcp1.client.close().catch(() => undefined)
    await first.close()

    // Restart server on the same PGlite directory and recover interrupted runs.
    const second = await setupHttp(dir)
    try {
      assert.equal(await recoverRuns(second.db), 0)
      const carriedOn = await fetch(`${second.base}/mcp`, {
        method: 'POST',
        headers: MCP_HEADERS(ai.tokens.access_token, { 'mcp-session-id': oldSessionId }),
        body: JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'edit_course', arguments: { courseId, ops: [setText('steeper', 'compare', 'After the restart')] } } }),
      })
      assert.equal(carriedOn.status, 200)
      assert.match(await carriedOn.text(), new RegExp(`"runId":"${runId}"`))

      // The run settled with the call; a fresh session can read the course too.
      const runs = await second.call('GET', `/api/courses/${courseId}/runs`, ann)
      assert.equal(runs.body.runs[0].status, 'finished')

      const mcp2 = await connectMcp(second.base, ai.tokens.access_token)
      try {
        const readRes = await mcp2.client.callTool({ name: 'read_course', arguments: { courseId } })
        assert.notEqual(readRes.isError, true)
        assert.equal(JSON.parse((readRes.content as any)[0].text).id, courseId)
      } finally {
        await mcp2.close()
      }
    } finally {
      await second.close()
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

it('8. refuses an expired access token mid-session with 401 and lets the client resume after refresh', async () => {
  const ann = 'user_hostile_expire'
  const ai = await t.connect(ann, 'Claude')
  const sessionId = await initRawSession(t.base, ai.tokens.access_token)
  const listBody = JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} })

  // Expire the access token in the database.
  const connId = (await t.call('GET', '/api/connections', ann)).body.connections[0].id as string
  await t.db.update(oauthTokens).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(oauthTokens.connectionId, connId))

  // Wait: we only want the access token expired, not the refresh token!
  // Let's restore refresh token expiry so refresh_token grant succeeds.
  await t.db.update(oauthTokens).set({ expiresAt: new Date(Date.now() + 60_000) }).where(eq(oauthTokens.kind, 'refresh'))

  const expiredRes = await fetch(`${t.base}/mcp`, {
    method: 'POST',
    headers: MCP_HEADERS(ai.tokens.access_token, { 'mcp-session-id': sessionId }),
    body: listBody,
  })
  assert.equal(expiredRes.status, 401)
  assert.match(expiredRes.headers.get('www-authenticate') ?? '', /oauth-protected-resource/)
  const expiredBody = (await expiredRes.json()) as any
  assert.equal(expiredBody.code, 'not_signed_in')
  assert.match(expiredBody.error, /expired.*refresh/i)

  // Refresh the token via /oauth/token and resume the same MCP session.
  const form = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: ai.tokens.refresh_token,
    client_id: ai.clientId,
  })
  const refreshed = await (await fetch(`${t.base}/oauth/token`, { method: 'POST', body: form })).json() as any
  assert.match(refreshed.access_token, /^sat_/)

  const resumed = await fetch(`${t.base}/mcp`, {
    method: 'POST',
    headers: MCP_HEADERS(refreshed.access_token, { 'mcp-session-id': sessionId }),
    body: listBody,
  })
  assert.equal(resumed.status, 200)
  await fetch(`${t.base}/mcp`, { method: 'DELETE', headers: MCP_HEADERS(refreshed.access_token, { 'mcp-session-id': sessionId }) })
})
