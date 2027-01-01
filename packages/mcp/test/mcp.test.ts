// The package on its own, with a stand-in course server: what it does when the server misbehaves.
// The whole way, from a real AI client to the database, is tested in server/test/mcp.
import assert from 'node:assert/strict'
import { it } from 'node:test'
import { MCP_APP_RESOURCE_URI } from '@syntax-platform/course/actions'
import { createMcp, type Answered } from '../src/index.ts'
import { touchedPages } from '../src/card.ts'
import { CORE } from '../src/guidance.ts'

const logged: string[] = []
const serverThat = (act: () => Promise<Answered>) => createMcp({
  signIn: async bearer => bearer === 'good'
    ? { ok: true, connection: { id: 'c1', aiName: 'Claude', seen() {}, act } }
    : { ok: false, reason: 'the access token has expired; refresh it' },
  site: 'https://app.test', signInAt: 'https://api.test/.well-known/oauth-protected-resource/mcp', origins: ['https://app.test'],
  cardHtml: async () => '<html></html>', log: (_level, event) => logged.push(event),
})

async function talk(mcp: ReturnType<typeof createMcp>, messages: object[], start: object = {}) {
  const headers: Record<string, string> = { authorization: 'Bearer good', 'content-type': 'application/json', accept: 'application/json, text/event-stream' }
  const send = (message: object) => mcp(new Request('https://api.test/mcp', { method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', id: 1, ...message }) }))
  const started = await send({ method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'x', version: '1' }, ...start } })
  headers['mcp-session-id'] = started.headers.get('mcp-session-id')!
  const answers = []
  for (const message of messages) answers.push(JSON.parse((/^data: (.*)$/m.exec(await (await send(message)).text()))![1]!))
  return answers
}

it('tells the AI to try again when the server fails, without telling it how the server is built', async () => {
  const mcp = serverThat(async () => { throw new Error('connect ECONNREFUSED postgres://syntax:hunter2@db') })
  const [{ result }] = await talk(mcp, [{ method: 'tools/call', params: { name: 'edit_course', arguments: { courseId: 'x', ops: [] } } }])
  assert.equal(result.isError, true)
  assert.match(result.content[0].text, /it was logged.*Try the same call once more/)
  assert.doesNotMatch(JSON.stringify(result), /postgres|ECONNREFUSED/)
  assert.ok(logged.includes('mcp.tool_failed'))
})

it('names the tools there are when a call names one there is not', async () => {
  const [{ result }] = await talk(serverThat(async () => ({ ok: true, answer: {} })), [{ method: 'tools/call', params: { name: 'publish_course_direct', arguments: {} } }])
  assert.match(result.content[0].text, /Only the person decides to publish.*The tools are: list_courses/)
})

it('sends an expired sign-in back with where to sign in', async () => {
  const res = await serverThat(async () => ({ ok: true, answer: {} }))(new Request('https://api.test/mcp', { method: 'POST', headers: { authorization: 'Bearer old' }, body: '{}' }))
  assert.equal(res.status, 401)
  assert.equal(res.headers.get('www-authenticate'), 'Bearer resource_metadata="https://api.test/.well-known/oauth-protected-resource/mcp"')
})

it('finds the pages an edit wrote, inside batches and moves too, and ignores nonsense', () => {
  assert.deepEqual(touchedPages([
    { op: 'batch', args: { calls: [{ op: 'page.set', args: { lessonId: 'a', pageId: '1' } }, { op: 'page.move', args: { lessonId: 'a', toLessonId: 'b', pageId: '2' } }] } },
    { op: 'lesson.add', args: { id: 'c', firstPage: { id: '3' } } }, null, 'x', { op: 'page.add' }, { op: 'course.rename', args: { name: 'n' } },
  ]).map(p => `${p.lessonId}/${p.pageId}`), ['a/1', 'b/2', 'c/3'])
})

it('serves the card, and tells it how a changed page was before', async () => {
  const page = (prompt: string) => ({ id: 'one', kind: 'text', input: { body: prompt } })
  const read = (body: string, version: number) => ({ version, status: 'draft', publishedVersion: null, maker: null, course: { id: 'bees', name: 'Bees', colour: 'blue', lessons: [{ id: 'a', name: 'First', pages: [page(body), { ...page('Same'), id: 'two' }] }] } })
  let edited = false
  const mcp = createMcp({
    signIn: async () => ({ ok: true, connection: { id: 'c1', aiName: 'Claude', seen() {}, act: async name => {
      if (name === 'edit_course') { edited = true; return { ok: true, answer: { version: 2 } } }
      return { ok: true, answer: read(edited ? 'After' : 'Before', edited ? 2 : 1) }
    } } }),
    site: 'https://app.test', signInAt: '', origins: [], cardHtml: async () => '<html>card</html>', log() {},
  })
  const cards = { capabilities: { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } } }
  const [card, edit] = await talk(mcp, [
    { method: 'resources/read', params: { uri: MCP_APP_RESOURCE_URI } },
    { method: 'tools/call', params: { name: 'edit_course', arguments: { courseId: 'x', baseVersion: 1, ops: [{ op: 'page.set', args: { lessonId: 'a', pageId: 'one', input: { body: 'After' } } }] } } },
  ], cards)
  assert.equal(card.result.contents[0].text, '<html>card</html>')
  const { was, look, pages } = edit.result._meta.syntax
  assert.deepEqual(Object.keys(was), ['a/one'])
  assert.equal(was['a/one'].input.body, 'Before')
  assert.equal(pages[0].page.input.body, 'After')
  assert.deepEqual(look, { id: 'bees', colour: 'blue' })
})

it('puts a server\'s own tools first, and lets one of them stand in for a course tool', async () => {
  const seen: string[] = []
  const mcp = createMcp({
    signIn: async () => ({ ok: true, connection: { id: 'c1', aiName: 'Claude', seen: what => void seen.push(what), act: async () => ({ ok: true, answer: {} }) } }),
    site: 'https://app.test', signInAt: 'https://api.test/x', origins: [], log() {}, name: 'syntax-admin',
    more: {
      instructions: 'You help run Syntax.',
      tools: [{ name: 'overview', description: 'How it is going.', inputSchema: { type: 'object' } }, { name: 'publish_course', description: 'Publish.', inputSchema: { type: 'object' } }],
      async call(name, input) {
        if (name === 'overview') throw new Error('postgres://secret')
        return { text: `${name} ${input.courseId}`, refused: input.courseId === 'no' }
      },
    },
  })
  const call = (name: string, args: object) => ({ method: 'tools/call', params: { name, arguments: args } })
  const [list, published, refused, broken] = await talk(mcp, [{ method: 'tools/list' }, call('publish_course', { courseId: 'a' }), call('publish_course', { courseId: 'no' }), call('overview', {})])
  const names = list.result.tools.map((tool: { name: string }) => tool.name)
  assert.equal(names[0], 'overview')
  assert.equal(names.filter((name: string) => name === 'publish_course').length, 1)
  assert.ok(names.includes('plan_course') && !names.includes('create_course'))
  assert.deepEqual([published.result.content[0].text, published.result.isError, refused.result.isError], ['publish_course a', undefined, true])
  assert.equal(broken.result.isError, true)
  assert.doesNotMatch(JSON.stringify(broken), /secret/)
  assert.ok(seen.includes('called'))
})

it('serves a server\'s own skills in every place an AI app looks for them', async () => {
  const skill = { name: 'run-syntax', description: 'Start here.', text: '---\nname: run-syntax\n---\nLook first.', body: 'Look first.' }
  const mcp = createMcp({
    signIn: async () => ({ ok: true, connection: { id: 'c1', aiName: 'Claude', seen() {}, act: async () => ({ ok: false, status: 500, error: 'not asked' }) } }),
    site: 'https://app.test', signInAt: '', origins: [], log() {}, name: 'syntax-admin',
    more: { instructions: '', tools: [], skills: [skill], call: async () => ({ text: '' }) },
  })
  const [prompts, prompt, file, wrong] = await talk(mcp, [
    { method: 'prompts/list' }, { method: 'prompts/get', params: { name: 'run-syntax' } }, { method: 'resources/read', params: { uri: 'skill://run-syntax/SKILL.md' } }, { method: 'prompts/get', params: { name: 'nothing' } },
  ])
  assert.deepEqual(prompts.result.prompts.map((one: { name: string }) => one.name), ['run-syntax'])
  assert.equal(prompt.result.messages[0].content.text, 'Look first.')
  assert.equal(file.result.contents[0].text, skill.text)
  assert.ok(wrong.error)
})

it('gives what a good page is with a lesson that is read to be changed, and with no other reading', async () => {
  const mcp = serverThat(async () => ({ ok: true, answer: { version: 1, lesson: { id: 'a', name: 'First', pages: [] }, lessons: [] } }))
  const read = (name: string) => ({ method: 'tools/call', params: { name, arguments: { courseId: 'c1', lessonId: 'a' } } })
  const [lesson, outline] = await talk(mcp, [read('read_lesson'), read('read_outline')])
  assert.deepEqual([lesson.result.content.length, lesson.result.content.at(-1).text, outline.result.content.length], [2, CORE, 1])
})

it('says which tools only read, so that a host need not ask before each one', async () => {
  const [{ result }] = await talk(serverThat(async () => ({ ok: true, answer: {} })), [{ method: 'tools/list' }])
  const reading = result.tools.filter((tool: any) => tool.annotations.readOnlyHint).map((tool: any) => tool.name)
  assert.ok(reading.includes('read_outline') && reading.includes('read_lesson'))
  assert.ok(!reading.includes('edit_course') && !reading.includes('undo'))
})
