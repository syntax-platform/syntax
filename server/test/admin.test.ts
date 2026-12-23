// Running Syntax: who may, what a ban and a take-down really stop, that every change is recorded and can be undone, and
// how far an admin's AI gets by itself.
import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { sql } from 'drizzle-orm'
import { AI_CHANGES_AN_HOUR, adminDoor, type AdminDoor } from '../src/admin/door.ts'
import type { Admin } from '../src/admin/changes.ts'
import type { ChangeName } from '../src/admin/contract.ts'
import { publicMakerId } from '../src/users.ts'
import { ADMIN, ORIGIN, sampleCourse, setText, setup } from './helpers.ts'

let t: Awaited<ReturnType<typeof setup>>
let door: AdminDoor
before(async () => {
  t = await setup()
  door = adminDoor(t.db, { owners: [ADMIN], url: ORIGIN }, null)
})
after(() => t.close())

const ask = (action: string, input: object = {}, as = ADMIN) => t.call('POST', `/api/admin/${action}`, as, input)
const ai: Admin = { id: ADMIN, power: 'owner', ai: { connectionId: 'conn-ai', name: 'Claude' } }
async function person(id: string, name: string | null = id) {
  if (name) await t.call('PUT', '/api/maker', id, { displayName: name })
  else await t.call('GET', '/api/maker', id)
  return publicMakerId(id)
}
async function published(id: string, name = id) {
  await person(id)
  const { body } = await t.call('POST', '/api/courses', id, { course: { ...sampleCourse(), name } })
  assert.equal((await t.call('POST', `/api/courses/${body.id}/publish`, id, {})).status, 200)
  return body.id as string
}
const inCommunity = async (courseId: string) => (await t.call('GET', '/api/community?limit=100')).body.courses.some((c: any) => c.id === courseId)

it('has nothing for anyone who does not run Syntax', async () => {
  const personId = await person('user_plain')
  assert.deepEqual((await ask('who', {}, 'user_plain')).body, { power: null })
  for (const action of ['overview', 'find_people', 'ban_person', 'decide', 'nothing'])
    assert.equal((await ask(action, { personId }, 'user_plain')).status, 404)
  assert.equal((await t.call('POST', '/api/admin/overview')).status, 401)
  // An owner's own AI connection does not come in by the portal's door either.
  const { tokens } = await t.connect(ADMIN)
  assert.deepEqual((await ask('who', {}, tokens.access_token)).body, { power: null })
  assert.equal((await ask('overview', {}, tokens.access_token)).status, 404)
  assert.deepEqual((await ask('who')).body, { power: 'owner' })
})

it('lets an owner make an admin, and an admin nothing beyond that', async () => {
  const [bee, cat] = [await person('user_bee'), await person('user_cat')]
  assert.equal((await ask('set_admin', { personId: bee, admin: true })).body.done, true)
  assert.deepEqual((await ask('who', {}, 'user_bee')).body, { power: 'admin' })
  assert.equal((await ask('find_people', { show: 'admins' }, 'user_bee')).body.total, 2)
  assert.equal((await ask('set_admin', { personId: cat, admin: true }, 'user_bee')).status, 403)
  assert.equal((await ask('erase_person', { personId: cat, reason: 'testing' }, 'user_bee')).status, 403)
  // Not an owner, not themselves, and not another admin.
  assert.equal((await ask('ban_person', { personId: publicMakerId(ADMIN), reason: 'testing' }, 'user_bee')).status, 403)
  assert.equal((await ask('ban_person', { personId: bee, reason: 'testing' }, 'user_bee')).status, 403)
  await ask('set_admin', { personId: cat, admin: true })
  assert.equal((await ask('ban_person', { personId: cat, reason: 'testing' }, 'user_bee')).status, 403)
  // An admin still makes courses as before.
  await published('user_bee')
  // Taken away, it is gone at the next press.
  await ask('set_admin', { personId: bee, admin: false })
  assert.equal((await ask('overview', {}, 'user_bee')).status, 404)
})

it('a ban stops making, AI and what was published, leaves learning, and ends by itself', async () => {
  const id = 'user_banned'
  const courseId = await published(id)
  const personId = publicMakerId(id)
  const { tokens } = await t.connect(id)
  assert.equal((await ask('ban_person', { personId, days: 3, reason: 'Spam in Community.' })).status, 200)
  assert.equal(await inCommunity(courseId), false)
  assert.equal((await t.call('GET', `/api/published/course/${courseId}`)).status, 404)
  assert.equal((await t.call('GET', `/api/makers/${personId}`)).status, 404)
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

it('takes a course down until an admin puts it back, whatever its maker does', async () => {
  const id = 'user_maker'
  const courseId = await published(id, 'Copied course')
  assert.equal((await ask('find_courses', { show: 'waiting', q: 'copied' })).body.total, 1)
  assert.equal((await ask('approve_course', { courseId })).status, 200)
  assert.equal((await ask('find_courses', { show: 'waiting', q: 'copied' })).body.total, 0)
  // A new release waits again.
  await t.call('POST', `/api/courses/${courseId}/ops`, id, { ops: [setText('steeper', 'compare', 'Something else.')] })
  await t.call('POST', `/api/courses/${courseId}/publish`, id, {})
  assert.equal((await ask('find_courses', { show: 'waiting', q: 'copied' })).body.total, 1)

  const { body: down } = await ask('take_down_course', { courseId, reason: 'Copied from a book.' })
  assert.equal(await inCommunity(courseId), false)
  const again = await t.call('POST', `/api/courses/${courseId}/publish`, id, {})
  assert.equal(again.status, 403)
  assert.match(again.body.error, /Copied from a book/)
  assert.equal((await ask('undo_action', { actionId: down.actionId })).status, 200)
  assert.equal(await inCommunity(courseId), true)
  assert.equal((await ask('undo_action', { actionId: down.actionId })).status, 409)
})

it('undoes only the newest change, and never loses a line of the record', async () => {
  const personId = await person('user_undo')
  const first = (await ask('ban_person', { personId, reason: 'First reason.' })).body
  await ask('lift_ban', { personId })
  const second = (await ask('ban_person', { personId, days: 2, reason: 'Second reason.' })).body
  assert.equal((await ask('undo_action', { actionId: first.actionId })).status, 409)
  assert.equal((await ask('undo_action', { actionId: second.actionId })).status, 200)
  const { items } = (await ask('list_actions')).body
  assert.equal(items[0].action, 'lift_ban')
  assert.equal(items.find((row: any) => row.actionId === second.actionId).undone, true)
  await assert.rejects(t.db.execute(sql`delete from admin_actions`))
  await assert.rejects(t.db.execute(sql`update admin_actions set reason = 'nothing happened'`))
})

it('a refused change leaves nothing behind', async () => {
  const personId = await person('user_atomic')
  const count = async () => (await ask('list_actions')).body.total
  const had = await count()
  assert.equal((await ask('lift_ban', { personId })).status, 409)
  assert.equal((await ask('ban_person', { personId })).status, 400)
  assert.equal(await count(), had)
})

it('an AI does small things, asks for serious ones, and never makes admins', async () => {
  const personId = await person('user_ai_target')
  const done = async (name: ChangeName, input: object, admin = ai) => {
    const result = await door.change(admin, name, input)
    assert.ok(result.ok, 'error' in result ? result.error : '')
    return result.answer
  }
  assert.equal((await done('ban_person', { personId, days: 7, reason: 'Spam.' })).done, true)
  assert.equal((await done('lift_ban', { personId })).done, true)

  const asked = await done('ban_person', { personId, reason: 'Spam again.' })
  assert.equal(asked.done, false)
  assert.equal((await ask('read_person', { personId })).body.person.bannedUntil, null)
  const requestId = (asked as { requestId: string }).requestId
  assert.deepEqual((await ask('list_requests')).body.items.map((r: any) => [r.requestId, r.targetName]), [[requestId, 'user_ai_target']])
  // The AI cannot agree with itself.
  assert.equal((await door.decide(ai, requestId, true)).ok, false)
  assert.equal((await ask('decide', { requestId, agree: true })).body.done, true)
  assert.equal((await ask('decide', { requestId, agree: true })).status, 409)
  const { person: now, actions } = (await ask('read_person', { personId })).body
  assert.equal(now.bannedForever, true)
  assert.deepEqual([actions[0].aiName, actions[0].byHand], ['Claude', true])

  for (const [name, input] of [['set_admin', { personId, admin: true }]] as const) assert.equal((await door.change(ai, name, input)).ok, false)
  assert.equal((await done('erase_person', { personId, reason: 'They asked.' })).done, false)
  // Undoing the lift of a ban with no end is that ban, so it is asked for too.
  const lifted = (await ask('lift_ban', { personId })).body
  assert.equal((await done('undo_action', { actionId: lifted.actionId })).done, false)
})

it('stops an AI that changes too much in an hour, whether it does or asks', async () => {
  const busy: Admin = { ...ai, ai: { connectionId: 'conn-busy', name: 'Claude' } }
  const personId = await person('user_busy')
  for (let i = 0; i < AI_CHANGES_AN_HOUR; i++) {
    const result = await door.change(busy, i % 3 === 2 ? 'erase_person' : i % 3 ? 'lift_ban' : 'ban_person', { personId, reason: 'Again.', days: 1 })
    assert.ok(result.ok)
  }
  const last = await door.change(busy, 'ban_person', { personId, reason: 'Again.', days: 1 })
  assert.equal(!last.ok && last.status, 429)
})

it('gives an AI no draft and no address, and an erased person leaves no name', async () => {
  const id = 'user_private'
  await person(id, 'Private Pat')
  const { body } = await t.call('POST', '/api/courses', id, { course: { ...sampleCourse(), name: 'My secret draft' } })
  const personId = publicMakerId(id)
  assert.equal((await door.read(ai, 'find_courses', { show: 'drafts' })).ok, false)
  assert.equal((await door.read(ai, 'inspect_course', { courseId: body.id })).ok, false)
  assert.doesNotMatch(JSON.stringify(await door.read(ai, 'read_person', { personId })), /secret draft|"account"|user_private/)
  assert.equal((await ask('read_person', { personId })).body.courses[0].name, 'My secret draft')

  assert.equal((await ask('erase_person', { personId, reason: 'They asked.' })).body.canUndo, false)
  assert.equal((await ask('read_person', { personId })).status, 404)
  const [line] = (await ask('list_actions')).body.items
  assert.deepEqual([line.action, line.target.name], ['erase_person', null])
})

it('counts who was here, and answers every question', async () => {
  await t.call('GET', '/api/progress', 'user_counted')
  const { body, status } = await ask('overview', { days: 7 })
  assert.equal(status, 200)
  assert.equal(body.days.length, 7)
  assert.equal(body.days.at(-1).active, body.people.today)
  assert.ok(body.people.today >= 5 && body.people.active.now >= body.people.today && body.people.total >= body.people.active.now)
  assert.equal(body.people.joined.before, 0)
  assert.ok(body.server.databaseBytes > 0)
  assert.equal((await ask('overview', { days: 8 })).status, 400)
  const found = (await ask('find_people', { q: 'USER_C', limit: 1 })).body
  assert.equal(found.items.length, 1)
  assert.ok(found.total >= 1)
  assert.equal((await ask('find_people', { q: '%' })).body.total, 0)
})

it('keeps a report until an admin is done with it', async () => {
  const id = '3f0e4b1e-7f0e-4c56-9a51-1b2c3d4e5f60'
  const report = { id, time: new Date().toISOString(), note: '', channel: 'stable', build: '0.3.0', route: '/library', browser: 'x', screen: '390x844', lines: [{ time: new Date().toISOString(), level: 'error', event: 'app.failed', route: '/library' }] }
  const send = (body: object) => t.call('POST', '/api/reports', undefined, body, { origin: ORIGIN })
  assert.equal((await send(report)).status, 201)
  assert.equal((await send({ ...report, id: '3f0e4b1e-7f0e-4c56-9a51-1b2c3d4e5f61', note: 'the page is stuck', about: id })).status, 201)
  const [only, ...more] = (await ask('list_reports')).body.items
  assert.deepEqual([only.words, only.page, only.lines.length, more.length], ['the page is stuck', '/library', 1, 0])
  assert.equal((await ask('finish_report', { reportId: id })).status, 200)
  assert.equal((await ask('list_reports')).body.total, 0)
  assert.equal((await ask('list_reports', { show: 'done' })).body.total, 1)
})

it('says which changes are your own, and keeps a course its maker took back out of an AI\'s sight', async () => {
  const dee = await person('user_dee')
  await ask('set_admin', { personId: dee, admin: true })
  const mine = async (as?: string) => (await ask('list_actions', {}, as)).body.items[0]
  assert.deepEqual([(await mine()).mine, (await mine()).on, (await mine('user_dee')).mine], [true, true, false])

  const courseId = await published('user_eva')
  assert.equal((await door.read(ai, 'inspect_course', { courseId })).ok, true)
  assert.equal((await t.call('POST', `/api/courses/${courseId}/unpublish`, 'user_eva', {})).status, 200)
  assert.equal((await door.read(ai, 'inspect_course', { courseId })).ok, false)
})

it('forgets a person\'s name in the record once their account is gone', async () => {
  const fay = await person('user_fay', 'Fay')
  await ask('ban_person', { personId: fay, reason: 'Adverts.' })
  const about = async () => (await ask('list_actions')).body.items.find((action: any) => action.target.id === fay && action.action === 'ban_person')
  assert.equal((await about()).target.name, 'Fay')
  assert.equal((await t.call('DELETE', '/api/account', 'user_fay')).status, 200)
  assert.equal((await about()).target.name, null)
})
