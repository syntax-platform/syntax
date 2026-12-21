import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { aiConnections, oauthTokens } from '../src/db/schema.ts'
import { DEAD_CONNECTION_QUIET_MS, removeDeadConnections } from '../src/oauth.ts'
import { oldWayIn } from '../src/retiring.ts'
import { setup } from './helpers.ts'

let t: Awaited<ReturnType<typeof setup>>
before(async () => {
  t = await setup()
})
after(() => t.close())

const DAY = 86_400_000

describe('an old way in', () => {
  const at = (now: number) => {
    const app = new Hono()
    app.get('/old', c => oldWayIn(c, 'older-channel-key', now) ?? c.json({ ok: true }))
    return app.request('/old')
  }

  it('works with Deprecation and Sunset headers until the cut-off, then is refused with what to do', async () => {
    const before = await at(Date.parse('2027-01-20T23:59:59Z'))
    assert.equal(before.status, 200)
    assert.equal(before.headers.get('deprecation'), `@${Date.parse('2026-12-21T00:00:00Z') / 1000}`)
    assert.equal(before.headers.get('sunset'), 'Thu, 21 Jan 2027 00:00:00 GMT')

    const cut = await at(Date.parse('2027-01-21T00:00:00Z'))
    assert.equal(cut.status, 410)
    assert.match(((await cut.json()) as { error: string }).error, /no longer reads/)
  })
})

describe('connections that stopped working', () => {
  it('removes one with no live token after the quiet window, tells the person once, and lets them dismiss it', async () => {
    const working = await t.connect('user_cy', 'Claude')
    const dead = await t.connect('user_cy', 'ChatGPT')
    const list = (await t.call('GET', '/api/connections', 'user_cy')).body.connections as { id: string; name: string }[]
    const deadId = list.find(item => item.name === 'ChatGPT')!.id
    const workingId = list.find(item => item.name === 'Claude')!.id
    assert.ok(working.tokens.refresh_token && dead.tokens.refresh_token)

    const later = Date.now() + DEAD_CONNECTION_QUIET_MS + DAY
    // Its tokens ran out: nothing it holds still works.
    await t.db.update(oauthTokens).set({ expiresAt: new Date(Date.now() - 1) }).where(eq(oauthTokens.connectionId, deadId))
    // Unused, but holding a refresh token that still works: kept.
    await t.db.update(oauthTokens).set({ expiresAt: new Date(later + DAY) }).where(eq(oauthTokens.connectionId, workingId))

    assert.equal(await removeDeadConnections(t.db), 0, 'used today: kept, whatever its tokens')
    assert.equal(await removeDeadConnections(t.db, later), 1)
    assert.equal(await removeDeadConnections(t.db, later), 0, 'a second server taking the same turn removes nothing')

    const listed = (await t.call('GET', '/api/connections', 'user_cy')).body
    assert.deepEqual(listed.connections.map((item: { name: string }) => item.name), ['Claude'])
    assert.deepEqual(listed.removed.map((item: { id: string; name: string }) => [item.id, item.name]), [[deadId, 'ChatGPT']])
    const [row] = await t.db.select().from(aiConnections).where(eq(aiConnections.id, deadId))
    assert.equal(row!.revokedAt?.getTime(), later)

    assert.equal((await t.call('DELETE', `/api/connections/${deadId}`, 'user_dee')).status, 404, 'only its person can dismiss it')
    assert.equal((await t.call('DELETE', `/api/connections/${deadId}`, 'user_cy')).status, 200)
    assert.deepEqual((await t.call('GET', '/api/connections', 'user_cy')).body.removed, [])
    assert.equal((await t.call('DELETE', `/api/connections/${deadId}`, 'user_cy')).status, 404)
  })
})
