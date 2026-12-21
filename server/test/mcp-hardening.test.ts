import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { eq } from 'drizzle-orm'
import { recoverRuns } from '../src/courses.ts'
import { oauthTokens } from '../src/db/schema.ts'
import { ORIGIN, sampleCourse, setText, setupHttp } from './helpers.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp(undefined, { maxSessionsPerUser: 4 })))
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

it('1. hides a session id from another account (404) and refuses another connection (403)', async () => {
  const ann = 'user_hostile_ann'
  const bob = 'user_hostile_bob'
  const annAi1 = await t.connect(ann, 'Claude')
  const annAi2 = await t.connect(ann, 'ChatGPT')
  const bobAi = await t.connect(bob, 'Gemini')

  const sessionId = await initRawSession(t.base, annAi1.tokens.access_token)
  const listBody = JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} })

  // Another account gets 404 (does not leak that the session exists).
  const bobTry = await fetch(`${t.base}/mcp`, {
    method: 'POST',
    headers: MCP_HEADERS(bobAi.tokens.access_token, { 'mcp-session-id': sessionId }),
    body: listBody,
  })
  assert.equal(bobTry.status, 404)
  assert.equal(((await bobTry.json()) as any).code, 'not_found')

  // Another connection of the same account gets 403.
  const otherConn = await fetch(`${t.base}/mcp`, {
    method: 'POST',
    headers: MCP_HEADERS(annAi2.tokens.access_token, { 'mcp-session-id': sessionId }),
    body: listBody,
  })
  assert.equal(otherConn.status, 403)
  assert.equal(((await otherConn.json()) as any).code, 'not_allowed')

  // Clean up session.
  await fetch(`${t.base}/mcp`, { method: 'DELETE', headers: MCP_HEADERS(annAi1.tokens.access_token, { 'mcp-session-id': sessionId }) })
})

it('2. closes an abandoned session by itself (a host that never holds a stream or sends DELETE, as claude.ai)', async () => {
  const shortIdle = await setupHttp(undefined, { idleMs: 120 })
  try {
    const ai = await shortIdle.connect('user_hostile_idle', 'Claude')
    const sessionId = await initRawSession(shortIdle.base, ai.tokens.access_token)
    await new Promise(r => setTimeout(r, 260))
    const retry = await fetch(`${shortIdle.base}/mcp`, {
      method: 'POST',
      headers: MCP_HEADERS(ai.tokens.access_token, { 'mcp-session-id': sessionId }),
      body: JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'tools/list', params: {} }),
    })
    assert.equal(retry.status, 404)
  } finally {
    await shortIdle.close()
  }
})

it('3. evicts oldest idle MCP session for stateless hosts and caps active streaming sessions with 429 too_many', async () => {
  const ann = 'user_hostile_flood'
  const ai = await t.connect(ann, 'Claude')
  const openIds: string[] = []
  const streamControllers: AbortController[] = []
  try {
    for (let i = 0; i < 4; i++) {
      openIds.push(await initRawSession(t.base, ai.tokens.access_token))
    }
    // Idle sessions (no open GET stream, like ChatGPT / Claude) evict oldest-first instead of blocking the user.
    const evictedId = openIds.shift()!
    openIds.push(await initRawSession(t.base, ai.tokens.access_token))
    const evictedCheck = await fetch(`${t.base}/mcp`, {
      method: 'POST',
      headers: MCP_HEADERS(ai.tokens.access_token, { 'mcp-session-id': evictedId }),
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
    })
    assert.equal(evictedCheck.status, 404)

    // Hold an active GET stream open on every slot so none are idle; the 5th session must return 429 too_many.
    for (const id of openIds) {
      const ac = new AbortController()
      streamControllers.push(ac)
      const streamRes = await fetch(`${t.base}/mcp`, {
        method: 'GET',
        headers: { authorization: `Bearer ${ai.tokens.access_token}`, accept: 'text/event-stream', 'mcp-session-id': id },
        signal: ac.signal,
      })
      assert.equal(streamRes.status, 200)
    }
    const fifth = await fetch(`${t.base}/mcp`, {
      method: 'POST',
      headers: MCP_HEADERS(ai.tokens.access_token),
      body: INIT_BODY,
    })
    assert.equal(fifth.status, 429)
    assert.equal(((await fifth.json()) as any).code, 'too_many')

    // Closing one active stream and deleting its session frees a slot.
    streamControllers.pop()!.abort()
    const del = await fetch(`${t.base}/mcp`, {
      method: 'DELETE',
      headers: MCP_HEADERS(ai.tokens.access_token, { 'mcp-session-id': openIds.pop()! }),
    })
    assert.ok(del.status < 300)
    openIds.push(await initRawSession(t.base, ai.tokens.access_token))
  } finally {
    for (const ac of streamControllers) ac.abort()
    for (const id of openIds) {
      await fetch(`${t.base}/mcp`, { method: 'DELETE', headers: MCP_HEADERS(ai.tokens.access_token, { 'mcp-session-id': id }) })
    }
  }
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

it('7. tells the client to re-initialize (404) after a server restart, with nothing left working', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'syntax-mcp-restart-'))
  try {
    const ann = 'user_hostile_restart'
    const first = await setupHttp(dir)
    const ai = await first.connect(ann, 'Claude')
    const mcp1 = await connectMcp(first.base, ai.tokens.access_token)
    const createRes = await mcp1.client.callTool({ name: 'create_course', arguments: { course: sampleCourse('mcp-restart') } })
    const courseId = (createRes.structuredContent as { courseId: string }).courseId
    const oldSessionId = mcp1.transport.sessionId!
    await mcp1.client.close().catch(() => undefined)
    await first.close()

    // Restart server on the same PGlite directory and recover interrupted runs.
    const second = await setupHttp(dir)
    try {
      assert.equal(await recoverRuns(second.db), 0)
      const oldCall = await fetch(`${second.base}/mcp`, {
        method: 'POST',
        headers: MCP_HEADERS(ai.tokens.access_token, { 'mcp-session-id': oldSessionId }),
        body: JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/list', params: {} }),
      })
      assert.equal(oldCall.status, 404)
      const oldBody = (await oldCall.json()) as any
      assert.equal(oldBody.code, 'not_found')
      assert.match(oldBody.error, /start a new session/i)

      // The run had settled; the client can start a fresh session and read its course.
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
  await t.db.update(oauthTokens).set({ expiresAt: Date.now() - 1000 }).where(eq(oauthTokens.connectionId, connId))

  // Wait — we only want the access token expired, not the refresh token!
  // Let's restore refresh token expiry so refresh_token grant succeeds.
  await t.db.update(oauthTokens).set({ expiresAt: Date.now() + 60_000 }).where(eq(oauthTokens.kind, 'refresh'))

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
