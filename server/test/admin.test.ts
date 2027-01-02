// What Syntax itself does about running Syntax: who is let through to the admin system, and what a ban and a take-down
// really stop. What an admin can do, and the record of it, is tested in syntax-platform/syntax-admin.
import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { sql } from 'drizzle-orm'
import { createServer } from 'node:http'
import { hearAdmin, openAdminSystem, type AdminSystem } from '../src/admin.ts'
import { events } from '../src/events.ts'
import { publicMakerId } from '../src/users.ts'
import { ADMIN, sampleCourse, setup } from './helpers.ts'

let t: Awaited<ReturnType<typeof setup>>
const asked: { method: string; path: string; token: string | null; body: string }[] = []
let system: AdminSystem = async request => {
  asked.push({ method: request.method, path: new URL(request.url).pathname, token: request.headers.get('authorization'), body: await request.text() })
  return Response.json({ fine: true }, { headers: { etag: '"1"', 'set-cookie': 'a=b' } })
}
before(async () => { t = await setup(async () => request => system(request)) })
after(() => t.close())

const ask = (action: string, as?: string, input: object = {}) => t.call('POST', `/api/admin/${action}`, as, input)
async function published(id: string) {
  await t.call('PUT', '/api/maker', id, { displayName: id })
  const { body } = await t.call('POST', '/api/courses', id, { course: sampleCourse() })
  assert.equal((await t.call('POST', `/api/courses/${body.id}/publish`, id, {})).status, 200)
  return body.id as string
}
const inCommunity = async (courseId: string) => (await t.call('GET', '/api/community?limit=100')).body.courses.some((c: any) => c.id === courseId)

it('has nothing for anyone who does not run Syntax, and hands on the calls of those who do', async () => {
  assert.equal((await ask('overview')).status, 401)
  assert.deepEqual((await ask('who', 'user_plain')).body, { power: null })
  assert.equal((await ask('overview', 'user_plain')).status, 404)
  // An owner's own AI connection does not come in by the portal's door either.
  const { tokens } = await t.connect(ADMIN)
  assert.deepEqual((await ask('who', tokens.access_token)).body, { power: null })
  assert.equal((await ask('overview', tokens.access_token)).status, 404)
  assert.equal(asked.length, 0)

  assert.deepEqual((await ask('who', ADMIN)).body, { power: 'owner' })
  assert.deepEqual((await ask('overview', ADMIN, { days: 7 })).body, { fine: true })
  const [call] = asked
  assert.deepEqual([call!.method, call!.path, call!.body], ['POST', '/portal/overview', '{"days":7}'])
  assert.match(call!.token!, /^Bearer /)
  const made = await t.app.request('/api/admin/overview', { method: 'POST', body: '{}', headers: { authorization: call!.token! } })
  assert.deepEqual([made.headers.get('etag'), made.headers.get('set-cookie')], ['"1"', null])

  await t.db.execute(sql`update users set role = 'admin' where id = 'user_plain'`)
  assert.deepEqual((await ask('who', 'user_plain')).body, { power: 'admin' })
  await t.db.execute(sql`update users set banned_until = now() + interval '1 day' where id = 'user_plain'`)
  assert.equal((await ask('overview', 'user_plain')).status, 403)
})

it('says so when the admin system is not answering, and has none of it where there is no such system', async () => {
  const working = system
  system = async () => { throw new Error('connect ECONNREFUSED 10.0.0.1:8080') }
  const { status, body } = await ask('overview', ADMIN)
  assert.equal(status, 503)
  assert.match(body.error, /starting again/)
  system = working
  const without = await setup()
  assert.deepEqual((await without.call('POST', '/api/admin/who', ADMIN, {})).body, { power: null })
  assert.equal((await without.call('POST', '/api/admin/overview', ADMIN, {})).status, 404)
  await without.close()
})

it('waits for an admin system that sleeps, and sends nothing twice', async () => {
  const got: string[] = []
  const server = createServer((req, res) => {
    let body = ''
    req.on('data', part => { body += part }).on('end', () => { got.push(`${req.method} ${req.url} ${body}`); if (req.url === '/breaks') req.socket.destroy(); else res.end('{}') })
  })
  const listens = (port: number) => new Promise<number>(ok => server.listen(port, '127.0.0.1', () => ok((server.address() as { port: number }).port)))
  const port = await listens(0)
  await new Promise(ok => server.close(ok))
  const sleeper = (await openAdminSystem(`http://127.0.0.1:${port}`, t.db, {} as never, [], ''))!
  const answer = sleeper(new Request('http://admin/portal/set_admin', { method: 'POST', body: '{"admin":true}' }))
  await new Promise(ok => setTimeout(ok, 700))
  await listens(port)
  assert.equal((await answer).status, 200)
  await assert.rejects(sleeper(new Request('http://admin/breaks', { method: 'POST', body: '1' })))
  assert.deepEqual(got, ['POST /portal/set_admin {"admin":true}', 'POST /breaks 1'])
  server.closeAllConnections(); server.close()
})

it('a ban stops making, AI and what was published, leaves learning, and ends by itself', async () => {
  const id = 'user_banned'
  const courseId = await published(id)
  const { tokens } = await t.connect(id)
  await t.db.execute(sql`update users set banned_until = now() + interval '3 days', ban_reason = 'Spam in Community.' where id = ${id}`)
  assert.equal(await inCommunity(courseId), false)
  assert.equal((await t.call('GET', `/api/published/course/${courseId}`)).status, 404)
  assert.equal((await t.call('GET', `/api/makers/${publicMakerId(id)}`)).status, 404)
  const refused = await t.call('POST', '/api/courses', id, { course: sampleCourse() })
  assert.equal(refused.status, 403)
  assert.match(refused.body.error, /banned.*until.*Spam in Community/)
  assert.equal((await t.call('GET', '/api/courses', tokens.access_token)).status, 403)
  assert.equal((await t.call('GET', '/api/progress', id)).status, 200)
  assert.equal((await t.call('GET', '/api/courses', id)).body.courses.length, 1)

  await t.db.execute(sql`update users set banned_until = now() - interval '1 second' where id = ${id}`)
  assert.equal(await inCommunity(courseId), true)
  assert.equal((await t.call('POST', '/api/courses', id, { course: sampleCourse() })).status, 201)
})

it('keeps a taken down course unpublished, whatever its maker does, and tells them why', async () => {
  const id = 'user_maker'
  const courseId = await published(id)
  await t.db.execute(sql`update courses set listed = false, taken_down_at = now(), taken_down_reason = 'Copied from a book.' where id = ${courseId}`)
  assert.equal(await inCommunity(courseId), false)
  const again = await t.call('POST', `/api/courses/${courseId}/publish`, id, {})
  assert.equal(again.status, 403)
  assert.match(again.body.error, /Copied from a book/)
})

it('hears only what it knows from the admin system', () => {
  const heard: string[] = []
  const hear = (id: string) => void heard.push(id)
  events.on('unpublished', hear)
  hearAdmin(JSON.stringify(['unpublished', 'c1']))
  hearAdmin(JSON.stringify(['error', 'would stop the server']))
  hearAdmin('not json')
  events.off('unpublished', hear)
  assert.deepEqual(heard, ['c1'])
})
