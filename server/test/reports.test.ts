import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { it } from 'node:test'
import { maskNote, reportLine } from '@syntax-platform/course/reports'
import { timed } from '../src/db/timed.ts'
import { problemReports } from '../src/db/schema.ts'
import { log, setQuiet, withRequestId } from '../src/log.ts'
import { reportRoutes, sweepReports } from '../src/reports.ts'
import { openTestDb } from './helpers.ts'

const origin = 'http://localhost:5189'
const now = () => new Date().toISOString()
const line = (data: object) => reportLine({ time: now(), level: 'warn', event: 'server.refused', route: '/library', data: data as Record<string, unknown> })
const report = (more: object = {}) => ({
  id: randomUUID(), time: now(), note: '', channel: 'beta', build: 'abc', route: '/library', browser: 'Safari 26', screen: '390x844',
  lines: [line({ requestId: 'abcd1234', status: 500 })], ...more,
})

it('takes a report from Syntax only, once, and gives it to the holder of the key only', async () => {
  const { db, close } = await openTestDb()
  try {
    const key = randomUUID()
    const app = reportRoutes(db, [origin], key)
    const post = (data: unknown, from = origin) => app.request('/', { method: 'POST', headers: { origin: from, 'content-type': 'application/json' }, body: JSON.stringify(data) })
    const one = report()
    assert.equal((await post(one, 'http://other.test')).status, 403)
    assert.equal((await post({ ...one, lines: [{ ...one.lines[0], data: { note: 'two words' } }] })).status, 400)
    assert.equal((await post({ ...one, lines: [{ ...one.lines[0], data: { displayName: 'Ann' } }] })).status, 400)
    assert.equal((await post({ ...one, more: 1 })).status, 400)
    assert.equal((await post({ note: 'x'.repeat(70_000) })).status, 413)
    assert.equal((await post({ ...one, note: 'my email is a@b.test' })).status, 400)
    assert.equal((await post({ ...one, id: randomUUID(), about: one.id, note: maskNote('The page froze. Ask a@b.test') })).status, 201)
    assert.equal((await post(one)).status, 201)
    assert.equal((await post(one)).status, 201)
    assert.equal((await app.request('/')).status, 401)
    assert.equal((await reportRoutes(db, [origin], '').request('/')).status, 404)
    const { reports } = await (await app.request('/', { headers: { authorization: `Bearer ${key}` } })).json() as { reports: { received: number }[] }
    assert.equal(reports.length, 2)
    assert.deepEqual({ ...reports[0], received: 0 }, { ...one, received: 0 })
    assert.match(JSON.stringify(reports[1]), /"note":"the page \* \* \*"/)
    await sweepReports(db)
    assert.equal((await db.select().from(problemReports)).length, 2)
    await db.update(problemReports).set({ received: new Date(1) })
    await sweepReports(db)
    assert.equal((await db.select().from(problemReports)).length, 0)
    for (let i = 0; i < 20; i++) await post(null)
    assert.equal((await post(report())).status, 429)
  } finally { await close() }
})

it('leaves everything personal out of a line of the log', () => {
  assert.deepEqual(line({ status: 500, courseId: 'slope-of-a-line', path: '/api/me/progress', displayName: 'Ann', uid: 'user_1', query: 'bees', reason: 'Ann said hello', mail: 'a@b.test', list: ['Ann'], ok: false }).data,
    { status: 500, courseId: 'slope-of-a-line', path: '/api/me/progress', ok: false })
})

function heard(work: () => unknown): Promise<string> {
  const out: string[] = []
  const [write, was] = [process.stderr.write, process.env.SYNTAX_LOG_QUIET]
  setQuiet(false)
  process.stderr.write = ((text: string) => { out.push(text); return true }) as typeof process.stderr.write
  return Promise.resolve(work()).then(() => out.join('')).finally(() => { process.stderr.write = write; setQuiet(was === '1') })
}

it('names the request a slow query belongs to, and never the values it was given', async () => {
  const slow = { query: (_words: string, _values: unknown[]) => new Promise(done => setTimeout(done, 25)) }
  const said = await heard(() => withRequestId('press-1', () => timed({ connect: async () => slow, query: slow.query }, 10).connect().then(client => client.query('select * from users where name = $1', ['Ann']))))
  assert.match(said, /"event":"db.slow_query","requestId":"press-1","ms":\d+,"sql":"select \* from users where name = \$1"/)
  assert.doesNotMatch(said, /Ann/)
  const failed = await heard(() => log('error', 'http.error', { error: 'Error: Failed query: insert into makers values ($1)\nparams: Ann,\nsecret line\n    at run (a.ts:1)' }))
  assert.match(failed, /insert into makers/)
  assert.match(failed, /at run/)
  assert.doesNotMatch(failed, /Ann|secret/)
})
