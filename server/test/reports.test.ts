import { it } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { openDb } from '../src/db/index.ts'
import { problemReports } from '../src/db/schema.ts'
import { reportRoutes, sweepReports } from '../src/reports.ts'

it('limits writes, protects reads, deduplicates retries and removes expired reports', async () => {
  const { db, close } = await openDb()
  try {
    const origin = 'http://localhost:5189'
    const key = randomUUID()
    const app = reportRoutes(db, origin, key)
    const headers = { authorization: 'Bearer ' + key }
    const id = randomUUID()
    const report = { id, kind: 'manual', note: 'page jumps', frames: [], lines: [
      { at: Date.now(), session: 'sx-abcdef-1234', page: 'home', course: 0, lesson: 0,
        browser: 'Firefox', theme: 'light', width: 390, height: 844, kind: 'manual' },
    ] }
    const post = (data: unknown, source = origin) => app.request('/', {
      method: 'POST', headers: { origin: source, 'content-type': 'application/json' }, body: JSON.stringify(data),
    })
    assert.equal((await reportRoutes(db, '', '').request('/')).status, 404)
    assert.equal((await post(report, 'http://other.test')).status, 403)
    assert.equal((await post({ ...report, note: 'person@example.invalid' })).status, 400)
    assert.equal((await post({ ...report, lines: [{ ...report.lines[0], url: 'private' }] })).status, 400)
    assert.equal((await post('x'.repeat(262145))).status, 413)
    assert.equal((await post(report)).status, 201)
    assert.equal((await post(report)).status, 201)
    assert.equal((await app.request('/')).status, 401)
    assert.equal((await app.request('/' + id)).status, 401)
    assert.deepEqual(await (await app.request('/' + id, { headers })).json(), report)
    assert.equal((await db.select().from(problemReports)).length, 1)
    await db.update(problemReports).set({ received: new Date(1) })
    assert.deepEqual(await (await app.request('/', { headers })).json(), [])
    assert.equal((await app.request('/' + id, { headers })).status, 404)
    await sweepReports(db)
    assert.equal((await db.select().from(problemReports)).length, 0)
    for (let i = 0; i < 55; i++) await post(null)
    assert.equal((await post(report)).status, 429)
  } finally { await close() }
})
