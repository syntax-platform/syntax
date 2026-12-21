// "Connected" comes from the real MCP session: open from initialize, closed by DELETE, by an idle
// close, or when the person disconnects the AI. A held GET stream keeps it open with no idle close.
import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { events } from '../src/events.ts'
import { setupHttp } from './helpers.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp(undefined, { idleMs: 300 })))
after(() => t.close())

const HEADERS = (token: string, session?: string) => ({
  authorization: `Bearer ${token}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream',
  ...(session ? { 'mcp-session-id': session } : {}),
})
const INIT = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'claude-ai-like', version: '1' } } })
const connection = async (userId: string) => (await t.call('GET', '/api/connections', userId)).body.connections[0]
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

it('a host that sends POSTs only (as claude.ai does) is connected until the session idles out', async () => {
  const ai = await t.connect('user_presence_a')
  const pushed: unknown[] = []
  const listen = (update: { userId: string }) => update.userId === 'user_presence_a' && pushed.push(update)
  events.on('presence', listen)
  assert.equal((await connection('user_presence_a')).connected, false)
  const res = await fetch(`${t.base}/mcp`, { method: 'POST', headers: HEADERS(ai.tokens.access_token), body: INIT })
  assert.equal(res.status, 200)
  const now = await connection('user_presence_a')
  assert.equal(now.connected, true)
  assert.equal(typeof now.connectedSince, 'number')
  await sleep(500)
  assert.equal((await connection('user_presence_a')).connected, false)
  events.off('presence', listen)
  assert.deepEqual(pushed.map(p => (p as { connected: boolean }).connected), [true, false])
})

it('a held GET stream stays connected past the idle time, and DELETE ends it at once', async () => {
  const ai = await t.connect('user_presence_b')
  const transport = new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${ai.tokens.access_token}` } } })
  const client = new Client({ name: 'sdk-host', version: '1' })
  await client.connect(transport)
  await sleep(700)
  assert.equal((await connection('user_presence_b')).connected, true)
  await transport.terminateSession()
  await client.close()
  assert.equal((await connection('user_presence_b')).connected, false)
})

it('disconnecting the AI ends its presence', async () => {
  const ai = await t.connect('user_presence_c')
  await fetch(`${t.base}/mcp`, { method: 'POST', headers: HEADERS(ai.tokens.access_token), body: INIT })
  const { id } = await connection('user_presence_c')
  assert.equal((await t.call('DELETE', `/api/connections/${id}`, 'user_presence_c')).status, 200)
  assert.equal((await t.call('GET', '/api/connections', 'user_presence_c')).body.connections.length, 0)
  assert.equal((await import('../src/presence.ts')).connectedSince(id), null)
})

it('gives the time of the AI\'s last tool call, and pushes the first call after a quiet spell', async () => {
  const ai = await t.connect('user_presence_d')
  const pushed: { lastCallAt: number | null }[] = []
  const listen = (update: { userId: string; lastCallAt: number | null }) => update.userId === 'user_presence_d' && pushed.push(update)
  events.on('presence', listen)
  const transport = new StreamableHTTPClientTransport(new URL(`${t.base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${ai.tokens.access_token}` } } })
  const client = new Client({ name: 'sdk-host', version: '1' })
  await client.connect(transport)
  assert.equal((await connection('user_presence_d')).lastCallAt, null)
  await client.callTool({ name: 'list_courses', arguments: {} })
  await client.callTool({ name: 'list_courses', arguments: {} })
  const { lastCallAt } = await connection('user_presence_d')
  assert.equal(typeof lastCallAt, 'number')
  // Opened, then the first call; the second call came straight after, so it is not pushed.
  assert.deepEqual(pushed.map(p => p.lastCallAt === null), [true, false])
  events.off('presence', listen)
  await transport.terminateSession()
  await client.close()
})
