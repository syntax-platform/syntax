// What is different in one AI app: its instructions, its tool descriptions and what it adds to an answer, over one core.
import assert from 'node:assert/strict'
import { it } from 'node:test'
import { ACTIONS } from '@syntax-platform/course/actions'
import { OPEN_NAMES } from '@syntax-platform/course'
import { DOES, INSTRUCTIONS } from '../src/directions.ts'
import { PLAN_LESSONS } from '@syntax-platform/course/plan'
import { howToPlan } from '../src/teach.ts'
import { APP_NAMES, appCalled, APPS } from '../src/apps.ts'
import { createMcp, type Answered } from '../src/index.ts'
import { newSession, readSession } from '../src/session.ts'

const PLAN = { subject: 'code', topic: 'Java', learner: 'a beginner' }
const CORE = 'How Java is taught.'

interface Listed { name: string; description: string; inputSchema: object }

/** One app connects, by the older way or the newer, lists the tools and calls plan_course with these arguments. */
async function plan(client: string, args: object, { now = false, refused = false, courseId = null as string | null } = {}) {
  const logged: Record<string, unknown>[] = []
  const act = async (): Promise<Answered> => refused ? { ok: false, status: 422, error: 'A weak plan.' } : { ok: true, answer: { courseId, text: CORE } }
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
  for (const [name, app] of [['openai-mcp', 'chatgpt'], ['ChatGPT', 'chatgpt'], ['claude-ai', 'claude'], ['Anthropic/ClaudeAI', 'claude'], ['Gemini', 'gemini']] as const) assert.equal(appCalled(name), app, name)
  for (const name of ['claude-code', 'gemini-cli-mcp-client', 'codex-mcp-client', 'cursor-vscode', 'x', '', undefined, 7]) assert.equal(appCalled(name), null, String(name))
})

it('knows Gemini by the name it signed in with, as its web app connects only as "mcp"', () => {
  assert.equal(appCalled('mcp', 'Google'), 'gemini')
  assert.equal(appCalled('claude-ai', 'Google'), 'claude')
  assert.equal(appCalled('claude-code', 'Claude Code'), null)
})

it('hands Claude and Gemini the examples of each skill, and ChatGPT and every other app only the rules', () => {
  const bad = (app?: string) => (howToPlan({ ...PLAN, subject: 'maths', topic: 'percentages', level: 'middle-school', request: 'ready' }, app).match(/\*\*Bad\.\*\*/g) ?? []).length
  assert.ok(bad('Claude') > 5 && bad('Google') === bad('Claude'))
  for (const app of ['ChatGPT', 'Claude Code', undefined]) assert.equal(bad(app), 0, String(app))
})

it('keeps the app in the session id, and still reads the ids of older chats', () => {
  for (const app of [...APP_NAMES, null]) assert.equal(readSession(newSession(true, app).id)?.app, app)
  assert.deepEqual(readSession(`syn1-text-${'a'.repeat(32)}`), { id: `syn1-text-${'a'.repeat(32)}`, drawsCards: false, app: null })
  assert.equal(readSession(`syn1-text-other-${'a'.repeat(32)}`), null)
})

for (const now of [false, true]) {
  const way = now ? 'without a session' : 'with a session'
  it(`gives each app its own words over the same tools, and an app it does not know the core, ${way}`, async () => {
    const core = await plan('some-app', {}, { now })
    assert.equal(core.instructions, INSTRUCTIONS)
    for (const tool of core.tools) assert.equal(tool.description, DOES[tool.name as keyof typeof DOES])
    for (const [client, app] of [['openai-mcp', 'chatgpt'], ['Gemini', 'gemini'], ['claude-ai', 'claude']] as const) {
      const { instructions, tools } = await plan(client, {}, { now })
      assert.equal(instructions, APPS[app].instructions ?? INSTRUCTIONS, app)
      assert.deepEqual(tools, core.tools.map(tool => ({ ...tool, description: APPS[app].tools[tool.name] ?? tool.description })), app)
    }
  })

  it(`adds what an app needs to the teaching, and never to a question, a plan that is saved or goes on, or a refusal, ${way}`, async () => {
    const text = async (client: string, args: object, { refused = false, courseId = null as string | null } = {}) => {
      const { result } = await plan(client, args, { now, refused, courseId })
      if (!refused) assert.equal(result.structuredContent.text, client === 'openai-mcp' ? undefined : result.content[0].text, 'the data repeats the words only where the AI may not see them')
      return result.content[0].text as string
    }
    for (const request of ['open', 'school']) assert.equal(await text('Gemini', { request }), CORE)
    assert.equal(await text('Gemini', { request: 'ready' }), `${CORE}\n\n${APPS.gemini.withTeaching}`)
    assert.equal(await text('Gemini', { request: 'open', courseId: 'c1' }), `${CORE}\n\n${APPS.gemini.withTeaching}`, 'nobody is asked about a course they have')
    assert.equal(await text('claude-ai', { request: 'ready' }), CORE)
    assert.equal(await text('Gemini', { key: 'k', name: 'Java', goal: 'write a small till', lessons: [{ name: 'One' }] }, { courseId: 'c1' }), CORE)
    assert.equal(await text('Gemini', { key: 'wrong', request: 'open', lessons: [{ name: 'One' }] }), `${CORE}\n\n${APPS.gemini.withTeaching}`, 'lessons sent without the key get the teaching again')
    assert.equal(await text('Gemini', { courseId: 'c1', request: 'ready' }, { courseId: 'c1' }), CORE, 'a plan that goes on is not planned again')
    assert.equal(await text('Gemini', { request: 'open' }, { refused: true }), 'A weak plan.')
  })
}

it('names only tools the AI can see, each once', async () => {
  const seen = (await plan('some-app', {})).tools.map(tool => tool.name)
  for (const app of APP_NAMES) for (const name of Object.keys(APPS[app].tools)) assert.ok(seen.includes(name), `${app}: ${name}`)
  assert.deepEqual(Object.keys(APPS.chatgpt.tools).sort(), [...seen].sort())
})

it('says what each maker asks for: the tools in order at the start for ChatGPT, and no tool named for Gemini', () => {
  for (const tool of ['plan_course', 'write_lesson', 'edit_course']) assert.ok(APPS.chatgpt.instructions!.slice(0, 512).includes(tool), tool)
  assert.doesNotMatch(APPS.gemini.instructions!, /[a-z]_[a-z]/)
  for (const app of ['chatgpt', 'gemini'] as const) assert.match(APPS[app].instructions!, /reply .*@Syntax/, app)
  for (const app of APP_NAMES) assert.doesNotMatch(JSON.stringify(APPS[app]), /\b(?:MUST|ALWAYS|NEVER|CRITICAL|IMPORTANT)\b|\u2014/, app)
})

it('never says less or more than the course rules do: how many lessons, what to send first, and what school work needs', () => {
  const least = Number(/\*\*(\d)(?: to \d)? lessons/.exec(howToPlan({ subject: 'code', topic: 'Java', request: 'ready' }))![1])
  for (const app of ['chatgpt', 'gemini'] as const) {
    const { instructions, tools, withTeaching } = APPS[app]
    const lessons = Number(/plan (\d) lessons/.exec(withTeaching!)![1])
    assert.ok(lessons >= least && lessons <= PLAN_LESSONS, app)
    assert.match(tools.plan_course!, /only subject, topic, level, learner and request, and no lessons/, app)
    assert.ok(instructions!.includes(`nly ${OPEN_NAMES} can be made now`), app)
    assert.ok(tools.plan_course!.includes(OPEN_NAMES.replace(' and ', ' or ')), app)
    assert.match(instructions!, /the task sheet and the assignment itself, both pasted or attached.*never does it for them/, app)
    assert.match(tools.undo_run!, /day.*every chat.*A course made that day goes too/, app)
  }
})

it('logs what software connected, so the names here can be checked against real ones', async () => {
  const { logged } = await plan('Gemini', {})
  assert.ok(logged.some(fields => fields.app === 'gemini' && fields.client === 'Gemini 1.0.0'))
})

it('answers ChatGPT when it calls without the session it was given, and still refuses others that do', async () => {
  const mcp = createMcp({ signIn: async () => ({ ok: true, connection: { id: 'c1', aiName: 'GPT', seen() {}, act: async () => ({ ok: true, answer: { courseId: null, text: CORE } }) } }), site: 'https://app.test', signInAt: '', origins: [], cardHtml: async () => '', log() {} })
  const call = (_meta?: object) => mcp(new Request('https://api.test/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'plan_course', arguments: PLAN, _meta } }) }))
  const answered = await call({ 'openai/session': 'x' })
  assert.equal(answered.status, 200)
  assert.match(await answered.text(), /How Java is taught/)
  assert.equal((await call()).status, 400)
})
