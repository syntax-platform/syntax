// The MCP on its own, speaking to a course server over HTTP: what it sends, and what it never does.
// scripts/mcp/prove.mjs does the whole of it with real servers, Beta's and Stable's.
import assert from 'node:assert/strict'
import { afterEach, it, mock } from 'node:test'
import { remoteConnection, signInWith } from '../src/remote.ts'

const remote = { server: 'https://api.test', site: 'https://app.test' }
type Sent = { method: string; path: string; run: string | null; bearer: string | null; body: any }

function serverThat(answer: (sent: Sent) => [number, unknown]) {
  const sent: Sent[] = []
  mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    const headers = new Headers(init.headers)
    const one = { method: init.method!, path: url.replace(remote.server, ''), run: headers.get('x-syntax-run'), bearer: headers.get('authorization'), body: init.body ? JSON.parse(String(init.body)) : undefined }
    sent.push(one)
    const [status, body] = answer(one)
    return Response.json(body, { status })
  })
  return sent
}
afterEach(() => mock.restoreAll())

it('sends an edit as the person, in the words an older server knows, and says when the work is done', async () => {
  const sent = serverThat(() => [200, { version: 2 }])
  const pages = [{ id: 'p1', kind: 'text', input: {} }, { id: 'p2', kind: 'text', input: {} }]
  const done = await remoteConnection(remote, 'tok').act('edit_course', { courseId: 'a b', ops: [{ op: 'lesson.add', args: { id: 'l', name: 'L', pages } }] }, 'ai', 'run1')
  assert.equal(done.ok, true)
  assert.deepEqual(sent.map(({ method, path, run, bearer }) => [method, path, run, bearer]), [
    ['POST', '/api/courses/a%20b/ops', 'run1', 'Bearer tok'],
    ['PUT', '/api/courses/a%20b/runs/run1', null, 'Bearer tok'],
  ])
  assert.ok(!('courseId' in sent[0]!.body))
  assert.ok(!JSON.stringify(sent[0]!.body).includes('"pages"'), 'Stable 0.2.1 adds a lesson one page at a time')
})

it('asks for several kinds one at a time, and passes a refusal on', async () => {
  const sent = serverThat(({ path }) => path.endsWith('/nope') ? [404, { code: 'not_found', error: 'No kind "nope".' }] : [200, { kind: path.split('/').pop() }])
  const { act } = remoteConnection(remote, 'tok')
  assert.deepEqual(await act('read_lesson_types', { types: 'plot, text' }, 'ai', 'r'), { ok: true, answer: { lessonTypes: [{ kind: 'plot' }, { kind: 'text' }] } })
  assert.equal(sent.length, 2)
  const refused = await act('read_lesson_types', { types: 'plot, nope' }, 'ai', 'r')
  assert.ok(!refused.ok && refused.status === 404 && refused.error === 'No kind "nope".')
})

it('never does what only the person may, even for a card, and says where they do it', async () => {
  const sent = serverThat(() => [200, {}])
  for (const name of ['allow_publish', 'take_back', 'person_edit'] as const) {
    const done = await remoteConnection(remote, 'tok').act(name, { courseId: 'c1' }, 'person', 'r')
    assert.ok(!done.ok && done.status === 403 && done.error.includes('https://app.test/create?course=c1'), name)
  }
  assert.equal(sent.length, 0)
})

it('tells an ended connection from a server that is not there', async () => {
  serverThat(() => [401, { code: 'not_signed_in', error: 'x' }])
  const ended = await signInWith(remote, 'old')
  assert.ok(!ended.ok && ended.status === undefined)
  mock.restoreAll()
  mock.method(globalThis, 'fetch', async () => { throw new TypeError('fetch failed') })
  const away = await signInWith(remote, 'good')
  assert.ok(!away.ok && away.status === 503)
  const edit = await remoteConnection(remote, 'good').act('edit_course', { courseId: 'c', ops: [] }, 'ai', 'r')
  assert.ok(!edit.ok && /Read the course again/.test(edit.next!))
})
