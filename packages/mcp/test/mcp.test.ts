// The package on its own, with a stand-in course server: what it does when the server misbehaves.
// The whole way, from a real AI client to the database, is tested in server/test/mcp.
import assert from 'node:assert/strict'
import { it } from 'node:test'
import { createMcp, type Answered } from '../src/index.ts'
import { touchedPages } from '../src/card.ts'

const logged: string[] = []
const serverThat = (act: () => Promise<Answered>) => createMcp({
  signIn: async bearer => bearer === 'good'
    ? { ok: true, connection: { id: 'c1', aiName: 'Claude', seen() {}, act } }
    : { ok: false, reason: 'the access token has expired; refresh it' },
  site: 'https://app.test', signInAt: 'https://api.test/.well-known/oauth-protected-resource/mcp', origins: ['https://app.test'],
  cardHtml: async () => '<html></html>', log: (_level, event) => logged.push(event),
})

async function talk(mcp: ReturnType<typeof createMcp>, messages: object[]) {
  const headers: Record<string, string> = { authorization: 'Bearer good', 'content-type': 'application/json', accept: 'application/json, text/event-stream' }
  const send = (message: object) => mcp(new Request('https://api.test/mcp', { method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', id: 1, ...message }) }))
  const started = await send({ method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'x', version: '1' } } })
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
