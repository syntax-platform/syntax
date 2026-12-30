// The two ways a host may speak: 2026-07-28, where each request says all there is to know, and the older ones with a session.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { PassThrough } from 'node:stream'
import { it } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { skillEntry } from '@modelcontextprotocol/server/ext/skills'
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio'
import { AjvJsonSchemaValidator } from '@modelcontextprotocol/server/validators/ajv'
import { MCP_APP_RESOURCE_URI } from '@syntax-platform/course/actions'
import type { Skill } from '../src/directions.ts'
import { createMcp, type Answered, type McpOptions } from '../src/index.ts'
import { newSession, serveStdio, toolServer } from '../src/local.ts'
import { answerData, answerText } from '../src/words.ts'
import { dayRunOf } from '../src/session.ts'

const NOW = '2026-07-28'
/** A course server's own skills: Syntax has none of its own. */
const SKILLS: Skill[] = [{ name: 'run-syntax', description: 'Use it first.', text: '---\nname: run-syntax\ndescription: Use it first.\n---\nLook first.\n', body: 'Look first.', files: [{ path: 'topics/java.md', text: '# Java\n' }] }]
const WITH_SKILLS = { more: { instructions: '', tools: [], skills: SKILLS, call: async () => ({ text: '' }) } }
const CARDS = { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } }
const course = { id: 'bees', name: 'Bees', lessons: [{ id: 'a', name: 'First', pages: [{ id: 'one', kind: 'text', input: { body: 'Hi' } }] }] }
const ANSWERS: Record<string, Record<string, unknown>> = {
  list_courses: { courses: [{ id: 'c1', name: 'Bees', description: null, lessons: 1, status: 'something new' }] },
  read_course: { version: 3, course, status: 'draft', publishedVersion: null, maker: null },
  read_outline: { version: 3, id: 'bees', name: 'Bees', lessons: [{ id: 'a', name: 'First', pages: [{ id: 'one', kind: 'text', task: 'Read' }] }], warnings: [] },
  read_lesson: { version: 3, lesson: course.lessons[0] },
  read_lesson_types: { lessonTypes: [{ kind: 'plot' }] },
  blueprint_course: { courseId: null, text: 'Call it again with key "x".' },
  write_lesson: { courseId: 'c1', version: 1, lessonId: 'a', chapter: 2, text: 'Now write the next lesson.' },
  edit_course: { version: 3, change: { ops: [{}] } },
  undo: { version: 3, change: { undoes: 2 } },
  undo_run: { undone: [{ id: 'c1', name: 'Bees' }], kept: [] },
  publish_course: { courseId: 'c1', number: 1, publishedVersion: 3, shownName: 'Ann', url: 'https://app.test/course/c1' },
}

function setUp(more?: Partial<McpOptions>, aiName = 'Editor') {
  const acts: { name: string; input: Record<string, unknown>; runId: string }[] = []
  const connection = { id: 'c1', aiName, seen() {}, act: async (name: string, input: Record<string, unknown>, _by: string, runId: string): Promise<Answered> => {
    acts.push({ name, input, runId })
    return { ok: true, answer: ANSWERS[name] ?? {} }
  } }
  const mcp = createMcp({ signIn: async () => ({ ok: true, connection }), site: 'https://app.test', signInAt: '', origins: [], cardHtml: async () => '<html></html>', log() {}, ...more })
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    mcp(new Request('https://api.test/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }))
  /** One request as a 2026-07-28 host sends it. */
  async function ask(method: string, params: Record<string, unknown> = {}, { capabilities = {}, version = NOW, headers = {} }: { capabilities?: object; version?: string; headers?: Record<string, string> } = {}) {
    const name = params.name ?? params.uri
    const response = await post(
      { jsonrpc: '2.0', id: 7, method, params: { ...params, _meta: { 'io.modelcontextprotocol/protocolVersion': version, 'io.modelcontextprotocol/clientCapabilities': capabilities, 'io.modelcontextprotocol/clientInfo': { name: 'x', version: '1' } } } },
      { 'mcp-protocol-version': version, 'mcp-method': method, ...(['tools/call', 'resources/read', 'prompts/get'].includes(method) ? { 'mcp-name': String(name) } : {}), ...headers },
    )
    return { status: response.status, headers: response.headers, ...await response.json() as { result: any; error: any } }
  }
  const call = (name: string, args: object = {}, capabilities = {}) => ask('tools/call', { name, arguments: args }, { capabilities }).then(({ result }) => result)
  return { acts, connection, mcp, post, ask, call }
}
const read = async (response: Response) => JSON.parse(/^data: (.*)$/m.exec(await response.text())![1]!)

it('says what it is and what it can do without a session', async () => {
  const { result, status, headers } = await setUp().ask('server/discover')
  assert.equal(status, 200)
  assert.equal(headers.get('mcp-session-id'), null)
  assert.deepEqual(result.supportedVersions, [NOW])
  assert.deepEqual(result.capabilities, { tools: {}, resources: {} })
  assert.deepEqual((await setUp(WITH_SKILLS).ask('server/discover')).result.capabilities, { tools: {}, resources: {}, prompts: {}, extensions: { 'io.modelcontextprotocol/skills': {} } })
  assert.match(result.instructions, /^Syntax makes courses/)
  assert.equal(result._meta['io.modelcontextprotocol/serverInfo'].name, 'syntax')
})

it('keeps the browser course MCP free of skills, prompts, and skill files', async () => {
  const { ask } = setUp()
  const resources = (await ask('resources/list')).result.resources
  assert.deepEqual(resources.map((resource: { uri: string }) => resource.uri), [MCP_APP_RESOURCE_URI])
  for (const method of ['skills/list', 'prompts/list']) {
    assert.equal((await ask(method)).error.code, -32601, method)
  }
  assert.equal((await ask('resources/read', { uri: 'skill://lesson/SKILL.md' })).error.code, -32602)
})

it('says of every list and file how long it may be kept, and by whom', async () => {
  const course = setUp(), admin = setUp(WITH_SKILLS)
  for (const [method, params] of [['server/discover', {}], ['tools/list', {}], ['resources/list', {}]] as const) {
    const { result } = await course.ask(method, params)
    assert.deepEqual([result.resultType, result.ttlMs, result.cacheScope], ['complete', 3_600_000, 'private'], method)
  }
  for (const [method, params] of [['prompts/list', {}], ['resources/read', { uri: 'skill://run-syntax/SKILL.md' }], ['skills/list', {}], ['skills/get', { uri: 'skill://run-syntax/SKILL.md' }]] as const) {
    assert.equal((await admin.ask(method, params)).result.cacheScope, 'private', `${method} of a server with skills of its own`)
  }
})

it('refuses what is wrong with the code and status the specification gives it', async () => {
  const { ask, post } = setUp()
  const cases: [string, Promise<{ status: number; error: any }>, number, number][] = [
    ['another version', ask('tools/list', {}, { version: '2030-01-01' }), 400, -32022],
    ['another method in the header', ask('tools/list', {}, { headers: { 'mcp-method': 'prompts/list' } }), 400, -32020],
    ['another name in the header', ask('tools/call', { name: 'read_outline' }, { headers: { 'mcp-name': 'undo' } }), 400, -32020],
    ['a method there is not', ask('ping'), 404, -32601],
    ['a file there is not', ask('resources/read', { uri: 'skill://nothing/SKILL.md' }), 200, -32602],
  ]
  for (const [what, answer, status, code] of cases) {
    const got = await answer
    assert.deepEqual([got.status, got.error?.code], [status, code], what)
  }
  const bare = await post({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }, { 'mcp-protocol-version': NOW, 'mcp-method': 'tools/list' })
  assert.deepEqual([bare.status, (await bare.json() as any).error.code], [400, -32602])
  const torn = await post('{"jsonrpc"', { 'mcp-protocol-version': NOW, 'mcp-method': 'tools/list' })
  assert.deepEqual([torn.status, (await torn.json() as any).error.code], [400, -32700])
})

it('reads a name that the header carries in Base64', async () => {
  const uri = 'skill://é'
  const { error } = await setUp().ask('resources/read', { uri }, { headers: { 'mcp-name': `=?base64?${Buffer.from(uri).toString('base64')}?=` } })
  assert.match(error.message, /nothing at skill:\/\/é/)
})

it('serves the older hosts as before, and a session from before a deploy goes on', async () => {
  for (const version of ['2025-06-18', '2025-11-25']) {
    const { post, acts } = setUp(undefined, 'Claude')
    const started = await post({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: version, capabilities: {}, clientInfo: { name: 'x', version: '1' } } })
    assert.match(started.headers.get('mcp-session-id')!, /^syn1-text-claude-[0-9a-f]{32}$/, 'the name it signed in with says it is Claude')
    const { result } = await read(started)
    assert.equal(result.protocolVersion, version)
    assert.deepEqual(result.capabilities, { tools: {}, resources: {} })
    assert.equal(result.resultType, undefined)
    const id = 'syn1-card-0123456789abcdef0123456789abcdef'
    const headers = { 'mcp-session-id': id, 'mcp-protocol-version': version }
    const list = (await read(await post({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, headers))).result
    assert.ok(list.tools.some((tool: any) => tool.name === 'person_edit'), 'the session id says that it draws cards')
    assert.equal(list.ttlMs, undefined)
    const wrote = (await read(await post({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'write_lesson', arguments: { courseId: 'c1', lessonId: 'a' } } }, headers))).result
    assert.deepEqual([wrote.structuredContent.runId, acts.at(-1)!.runId], [dayRunOf('c1', 'c1'), dayRunOf('c1', 'c1')], 'a new session is not a new run')
  }
  const { post } = setUp()
  assert.equal((await post({ jsonrpc: '2.0', id: 1, method: 'tools/list' })).status, 400)
  assert.equal((await post({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, { 'mcp-session-id': 'gone' })).status, 404)
})

it('works with a client made before 2026-07-28, which checks each answer against its shape', async () => {
  const { mcp } = setUp()
  const client = new Client({ name: 'older', version: '1' })
  await client.connect(new StreamableHTTPClientTransport(new URL('https://api.test/mcp'), { fetch: (url, init) => mcp(new Request(url, init)) }) as Parameters<Client['connect']>[0])
  const { tools } = await client.listTools()
  for (const { name } of tools) assert.ok((await client.callTool({ name, arguments: { courseId: 'c1', lessonId: 'a', runId: 'day_x' } })).structuredContent, name)
  await client.close()
})

it('lists each skill of a course server with all its files, as the SDK itself would, and serves the bytes it promised', async () => {
  const { ask } = setUp(WITH_SKILLS)
  const { skills } = (await ask('skills/list')).result
  assert.equal(skills.length, SKILLS.length)
  for (const skill of SKILLS) {
    const files = Object.fromEntries([['SKILL.md', skill.text], ...(skill.files ?? []).map(file => [file.path, file.text])])
    const own = await skillEntry(skill.name, files)
    const listed = skills.find((one: any) => one.uri === own.uri)
    const byUri = (a: any, b: any) => a.uri.localeCompare(b.uri)
    assert.deepEqual({ ...listed, resources: [...listed.resources].sort(byUri) }, { ...own, resources: [...own.resources as any[]].sort(byUri) })
    assert.deepEqual((await ask('skills/get', { uri: own.uri })).result.skill, listed)
    for (const { uri, digest, size } of listed.resources) {
      const bytes = Buffer.from((await ask('resources/read', { uri })).result.contents[0].text)
      assert.deepEqual([`sha256:${createHash('sha256').update(bytes).digest('hex')}`, bytes.length], [digest, size], uri)
    }
  }
  assert.ok(skills.some((skill: any) => skill.resources.length > 1))
  const listed = (await ask('resources/list')).result.resources.map((one: any) => one.uri)
  assert.ok(listed.includes('skill://run-syntax/topics/java.md'))
})

it('lists the tools in one order, and the card\'s own only to a host that draws cards', async () => {
  const { ask } = setUp()
  const names = async (capabilities = {}) => (await ask('tools/list', {}, { capabilities })).result.tools.map((tool: any) => tool.name)
  assert.deepEqual(await names(), await names())
  const drawn = await names(CARDS)
  assert.ok(drawn.includes('person_edit') && !(await names()).includes('person_edit'))
  assert.deepEqual(drawn.filter((name: string) => !['read_course', 'person_edit', 'allow_publish', 'take_back'].includes(name)), await names())
})

it('gives every tool a title, true hints, and data that keeps to the shape it promised', async () => {
  const { ask, call } = setUp()
  const { tools } = (await ask('tools/list')).result
  assert.deepEqual(tools.filter((tool: any) => tool.annotations.destructiveHint).map((tool: any) => tool.name).sort(), ['edit_course', 'undo', 'undo_run'])
  assert.deepEqual(tools.filter((tool: any) => tool.annotations.openWorldHint).map((tool: any) => tool.name), ['publish_course'])
  for (const { name, title, outputSchema } of tools) {
    assert.match(title, /^[A-Z][a-z]+( [A-Z][a-z]+)*$/)
    const result = await call(name, { courseId: 'c1', lessonId: 'a', runId: 'day_x' })
    assert.ok(result.structuredContent, `${name} says nothing to an app that reads only data`)
    const checked = new AjvJsonSchemaValidator().getValidator(outputSchema)(result.structuredContent)
    assert.ok(checked.valid, `${name}: ${checked.errorMessage}`)
    assert.deepEqual(Object.keys(result.structuredContent).filter(key => !(key in outputSchema.properties)), [], `${name} answers with more than it said`)
  }
})

it('gives an app that reads only data what it needs to go on', async () => {
  const { call } = setUp()
  assert.match((await call('blueprint_course', { subject: 'code' })).structuredContent.text, /key "x"/)
  const wrote = (await call('write_lesson', { courseId: 'c1', chapter: 1 })).structuredContent
  assert.deepEqual([wrote.courseId, wrote.version, wrote.chapter, wrote.lessonId, wrote.open, wrote.next], ['c1', 1, 2, 'a', 'https://app.test/create?course=c1', 'Now write the next lesson.'])
  assert.equal((await call('publish_course', { courseId: 'c1' })).structuredContent.url, 'https://app.test/course/c1')
})

it('gives the chapter and lesson to write in the data, and the link again when a lesson starts the course', () => {
  const said = (answer: object) => JSON.stringify(answerData('write_lesson', { courseId: 'c1' }, answer, undefined, 'day_1'))
  const saved = { courseId: 'c1', version: 3, lessonId: 'loops', chapter: 2, text: 'Saved. Continue.' }
  assert.equal(said(saved), JSON.stringify({ courseId: 'c1', chapter: 2, lessonId: 'loops', next: saved.text }))
  assert.equal(answerText('write_lesson', saved, undefined), `Saved.\n\n${saved.text}`)
  for (const answer of [{ ...saved, version: 1 }, { ...saved, chapter: null }]) assert.match(said(answer), /"courseId":"c1".*"runId":"day_1"/)
})

it('gives a host that draws cards the course beside the answer, and the person their own tools', async () => {
  const { call, acts } = setUp()
  const drawn = await call('edit_course', { courseId: 'c1', ops: [{ op: 'page.set', args: { lessonId: 'a', pageId: 'one' } }] }, CARDS)
  assert.equal(drawn._meta.syntax.courseName, 'Bees')
  assert.ok(drawn._meta.syntax.was['a/one'])
  assert.equal((await call('person_edit', { courseId: 'c1', ops: [] }, CARDS)).isError, undefined)
  const before = acts.length
  assert.equal((await call('person_edit', { courseId: 'c1', ops: [] })).isError, true)
  assert.equal(acts.length, before)
})

it('makes one day\'s work on one course a run', () => {
  const noon = new Date('2026-12-24T12:00:00Z')
  const run = dayRunOf('c1', 'bees', noon)
  assert.match(run, /^[A-Za-z0-9_-]{1,64}$/)
  assert.equal(dayRunOf('c1', 'bees', new Date('2026-12-24T23:59:00Z')), run)
  for (const other of [dayRunOf('c2', 'bees', noon), dayRunOf('c1', 'ants', noon), dayRunOf('c1', 'bees', new Date('2026-12-25T00:01:00Z'))]) assert.notEqual(other, run)
  assert.notEqual(dayRunOf('c1', undefined, noon), dayRunOf('c1', undefined, noon))
})

it('never picks a run to take back by itself, and says how much one holds', async () => {
  const { call, acts } = setUp(undefined, 'Claude')
  const unnamed = await call('undo_run')
  assert.equal(unnamed.isError, true)
  assert.match(unnamed.content[0].text, /Send the runId.*all Claude did to one course in one day.*a course made that day goes too/)
  assert.equal(acts.length, 0)

  const wrote = await call('write_lesson', { courseId: 'c1', lessonId: 'a' })
  const { runId } = wrote.structuredContent
  assert.equal(acts[0]!.runId, runId)
  assert.match(wrote.content[0].text, new RegExp(`runId: ${runId} \\(for undo_run: all Claude did to this course that day`))
  assert.equal((await call('edit_course', { courseId: 'c1', ops: [] })).structuredContent.runId, runId)

  const undone = await call('undo_run', { runId })
  assert.equal(acts.at(-1)!.input.runId, runId)
  assert.equal(undone.structuredContent.runId, runId)
  assert.match(undone.content[0].text, /That was all Claude did to this course that day \(UTC\), in any chat\./)
})

it('says of a course made whole that its run is only the making of it', async () => {
  const made = (await setUp().call('create_course', { course: {} })).content[0].text
  assert.match(made, /runId: made_[0-9a-f]{32} \(for undo_run: only the making of this course\)/)
})

it('says where the right run is when a run is not theirs, and not whether it exists', async () => {
  const mcp = createMcp({ signIn: async () => ({ ok: true, connection: { id: 'c1', aiName: 'Claude', seen() {}, act: async () => ({ ok: false, status: 403, error: 'This job belongs to someone else.' }) } }), site: 'https://app.test', signInAt: '', origins: [], cardHtml: async () => '', log() {} })
  const _meta = { 'io.modelcontextprotocol/protocolVersion': NOW, 'io.modelcontextprotocol/clientCapabilities': {} }
  const response = await mcp(new Request('https://api.test/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': NOW, 'mcp-method': 'tools/call', 'mcp-name': 'undo_run' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'undo_run', arguments: { runId: 'day_x' }, _meta } }) }))
  const { result } = (await response.json()) as any
  assert.equal(result.isError, true)
  assert.match(result.content[0].text, /^Nothing was taken back: that is not a run of yours\.\nSend the runId that the answer to your own change gave\..*with undo\.$/)
})

it('speaks both revisions on standard input and output, with the tools in both', async () => {
  const envelope = { 'io.modelcontextprotocol/protocolVersion': NOW, 'io.modelcontextprotocol/clientCapabilities': {} }
  for (const [first, then] of [
    [{ method: 'server/discover', params: { _meta: envelope } }, { _meta: envelope }],
    [{ method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'x', version: '1' } } }, {}],
  ] as const) {
    const { connection, acts } = setUp()
    const session = newSession(false)
    const input = new PassThrough(), output = new PassThrough()
    const served = serveStdio(() => toolServer(session, connection, { site: 'https://app.test', log() {} }), { transport: new StdioServerTransport(input, output) })
    const lines = output[Symbol.asyncIterator]()
    let rest = ''
    const say = async (message: object) => {
      input.write(JSON.stringify({ jsonrpc: '2.0', id: 1, ...message }) + '\n')
      while (!rest.includes('\n')) rest += String((await lines.next()).value)
      const [line, ...after] = rest.split('\n')
      rest = after.join('\n')
      return JSON.parse(line!)
    }
    assert.deepEqual((await say(first)).result.capabilities, { tools: {}, resources: {} })
    assert.ok((await say({ method: 'tools/list', params: then })).result.tools.some((tool: { name: string }) => tool.name === 'blueprint_course'))
    await say({ method: 'tools/call', params: { ...then, name: 'undo_run', arguments: { runId: 'day_x' } } })
    assert.equal(acts.at(-1)!.input.runId, 'day_x')
    await served.close()
  }
})

it('refuses a whole course sent again to change a part of it', async () => {
  const { call, acts } = setUp()
  const refused = await call('edit_course', { courseId: 'c1', ops: [{ op: 'course.replace', args: { course: {} } }] })
  assert.equal(refused.isError, true)
  assert.match(refused.content[0].text, /Nothing was saved.*page\.set/)
  assert.equal(acts.length, 0)
})
