// What is different in one AI app: the bullets for it, with the first answer about a plan. The rest is the same everywhere.
import assert from 'node:assert/strict'
import { it } from 'node:test'
import { DOES, INSTRUCTIONS, PROVIDERS } from '../src/guidance.ts'
import { APP_NAMES, appCalled } from '../src/apps.ts'
import { createMcp, type Answered } from '../src/index.ts'
import { newSession, readSession } from '../src/session.ts'

const PLAN = { subject: 'coding', topic: 'Java', learner: 'a beginner' }
const TEACHING = 'How Java is taught.'

interface Listed { name: string; description: string; inputSchema: object }

/** One app connects, by the older way or the newer, lists the tools and calls plan_course with these arguments. */
async function plan(client: string, args: object, { now = false, refused = false, courseId = null as string | null } = {}) {
  const logged: Record<string, unknown>[] = []
  const act = async (): Promise<Answered> => refused ? { ok: false, status: 422, error: 'A weak plan.' } : { ok: true, answer: { courseId, text: TEACHING } }
  const mcp = createMcp({ signIn: async () => ({ ok: true, connection: { id: 'c1', aiName: 'Gem', seen() {}, act } }), site: 'https://app.test', signInAt: '', origins: [], cardHtml: async () => '', log: (_level, _event, fields) => void logged.push(fields) })
  const send = async (method: string, params: object, headers: Record<string, string> = {}) => {
    const response = await mcp(new Request('https://api.test/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }))
    const text = await response.text()
    return { headers: response.headers, result: JSON.parse(/^data: (.*)$/m.exec(text)?.[1] ?? text).result }
  }
  const clientInfo = { name: client, version: '1.0.0' }
  const call = { name: 'plan_course', arguments: { ...PLAN, ...args } }
  if (now) {
    const _meta = { 'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientCapabilities': {}, 'io.modelcontextprotocol/clientInfo': clientInfo }
    const headers = (method: string) => ({ 'mcp-protocol-version': '2026-07-28', 'mcp-method': method })
    const { result: { instructions } } = await send('server/discover', { _meta }, headers('server/discover'))
    const { result: { tools } } = await send('tools/list', { _meta }, headers('tools/list'))
    return { instructions, tools: tools as Listed[], logged, result: (await send('tools/call', { ...call, _meta }, { ...headers('tools/call'), 'mcp-name': 'plan_course' })).result }
  }
  const started = await send('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo })
  const session = { 'mcp-session-id': started.headers.get('mcp-session-id')! }
  const { result: { tools } } = await send('tools/list', {}, session)
  return { instructions: started.result.instructions, tools: tools as Listed[], logged, result: (await send('tools/call', call, session)).result }
}

it('knows an app by the whole name it gives, and no command line by its maker', () => {
  for (const [name, app] of [['openai-mcp', 'chatgpt'], ['ChatGPT', 'chatgpt'], ['claude-ai', 'claude'], ['Anthropic/ClaudeAI', 'claude'], ['Gemini', 'gemini'], ['Grok', 'grok']] as const) assert.equal(appCalled(name), app, name)
  for (const name of ['claude-code', 'gemini-cli-mcp-client', 'codex-mcp-client', 'cursor-vscode', 'x', '', undefined, 7]) assert.equal(appCalled(name), null, String(name))
})

it('knows Gemini by the name it signed in with, as its web app connects only as "mcp"', () => {
  assert.equal(appCalled('mcp', 'Google'), 'gemini')
  assert.equal(appCalled('claude-ai', 'Google'), 'claude')
  assert.equal(appCalled('claude-code', 'Claude Code'), null)
})

it('keeps the app in the session id, and still reads the ids of older chats', () => {
  for (const app of [...APP_NAMES, null]) assert.equal(readSession(newSession(true, app).id)?.app, app)
  assert.deepEqual(readSession(`syn1-text-${'a'.repeat(32)}`), { id: `syn1-text-${'a'.repeat(32)}`, drawsCards: false, app: null })
  assert.equal(readSession(`syn1-text-other-${'a'.repeat(32)}`), null)
})

const CLIENTS = [['openai-mcp', 'chatgpt'], ['claude-ai', 'claude'], ['Gemini', 'gemini'], ['Grok', 'grok']] as const

for (const now of [false, true]) {
  const way = now ? 'without a session' : 'with a session'
  it(`tells every app the same about itself and its tools, ${way}`, async () => {
    const some = await plan('some-app', {}, { now })
    assert.equal(some.instructions, INSTRUCTIONS)
    for (const tool of some.tools) assert.equal(tool.description, DOES[tool.name as keyof typeof DOES])
    for (const [client] of CLIENTS) {
      const { instructions, tools } = await plan(client, {}, { now })
      assert.deepEqual([instructions, tools], [some.instructions, some.tools], client)
    }
  })

  it(`gives an app its own bullets until a plan is sent, and an app it does not know none, ${way}`, async () => {
    const text = async (client: string, args: object, more: { refused?: boolean; courseId?: string } = {}) => {
      const { result } = await plan(client, args, { now, ...more })
      if (!more.refused) assert.equal(result.structuredContent.text, client === 'openai-mcp' ? undefined : result.content[0].text, 'the data repeats the words only where the AI may not see them')
      return result.content[0].text as string
    }
    for (const [client, app] of CLIENTS) {
      const own = `${TEACHING}\n\n## For You\n\n${PROVIDERS[app]}`
      assert.equal(await text(client, { request: 'open' }), own)
      assert.equal(await text(client, { request: 'ready' }), own)
      assert.equal(await text(client, { courseId: 'c1' }, { courseId: 'c1' }), own, 'a new chat has not read them')
      assert.equal(await text(client, { key: 'k', name: 'Java', goal: 'write a small till', description: 'Work out a new case alone.', lessons: [{ name: 'One' }] }, { courseId: 'c1' }), TEACHING)
      assert.equal(await text(client, { request: 'open' }, { refused: true }), 'A weak plan.')
    }
    assert.equal(await text('some-app', { request: 'ready' }), TEACHING)
  })
}

it('logs what software connected, so the names here can be checked against real ones', async () => {
  const { logged } = await plan('Gemini', {})
  assert.ok(logged.some(fields => fields.app === 'gemini' && fields.client === 'Gemini 1.0.0'))
})

it('answers ChatGPT when it calls without the session it was given, and still refuses others that do', async () => {
  const mcp = createMcp({ signIn: async () => ({ ok: true, connection: { id: 'c1', aiName: 'GPT', seen() {}, act: async () => ({ ok: true, answer: { text: TEACHING } }) } }), site: 'https://app.test', signInAt: '', origins: [], cardHtml: async () => '', log() {} })
  const call = (_meta?: object) => mcp(new Request('https://api.test/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'plan_course', arguments: PLAN, _meta } }) }))
  const answered = await call({ 'openai/session': 'x' })
  assert.equal(answered.status, 200)
  assert.match(await answered.text(), /How Java is taught/)
  assert.equal((await call()).status, 400)
})
