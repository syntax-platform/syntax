import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { Live, type LiveSocket } from '../src/live.ts'
import { auth, sampleCourse, setText, setup, token } from './helpers.ts'

let t: Awaited<ReturnType<typeof setup>>
let live: Live
before(async () => {
  t = await setup()
  live = new Live(t.db, auth)
})
after(async () => {
  live.close()
  await t.close()
})

/** A socket that keeps what it was sent, so a test can wait for a message by type. */
function socket() {
  const got: any[] = []
  let closed: { code: number; reason: string } | undefined
  const waiters: (() => void)[] = []
  const fake: LiveSocket = {
    send: data => {
      got.push(JSON.parse(data))
      waiters.splice(0).forEach(w => w())
    },
    close: (code, reason) => {
      closed = { code, reason }
      waiters.splice(0).forEach(w => w())
    },
  }
  const handlers = live.connect(fake)
  const next = async (type: string) => {
    for (;;) {
      const index = got.findIndex(m => m.type === type)
      if (index >= 0) return got.splice(index, 1)[0]
      await new Promise<void>(resolve => waiters.push(resolve))
    }
  }
  return { send: (m: object) => handlers.message(JSON.stringify(m)), next, closed: () => closed, got, leave: handlers.closed }
}

async function course() {
  const made = await t.call('POST', '/api/courses', 'user_ann', { course: sampleCourse() })
  return made.body.id as string
}

it('refuses a socket without a good token', async () => {
  const s = socket()
  await s.send({ type: 'hello', token: 'nope', courseId: 'x' })
  assert.equal(s.closed()?.code, 4001)
})

it('sends ready, people, and every committed change with its actor; catches up a late tab', async () => {
  const id = await course()
  const ann = socket()
  await ann.send({ type: 'hello', token: await token('user_ann'), courseId: id, since: 1 })
  const ready = await ann.next('ready')
  assert.deepEqual([ready.version, ready.role, ready.people.length], [1, 'owner', 1])

  await t.call('POST', `/api/courses/${id}/ops`, 'user_ann', { ops: [setText('steeper', 'compare', 'Live')] })
  const change = await ann.next('change')
  assert.deepEqual([change.version, change.kind, change.actor.kind, change.actor.id], [2, 'edit', 'person', 'user_ann'])
  assert.equal(change.ops[0].op, 'page.set')
  await t.call('POST', `/api/courses/${id}/publish`, 'user_ann')
  assert.equal((await ann.next('published')).version, 2)

  await t.call('PUT', `/api/courses/${id}/members`, 'user_ann', { userId: 'user_bob', role: 'viewer' })
  const late = socket()
  await late.send({ type: 'hello', token: await token('user_bob'), courseId: id, since: 0 })
  assert.equal((await late.next('ready')).role, 'viewer')
  assert.deepEqual([(await late.next('change')).version, (await late.next('change')).version], [1, 2])
  assert.equal((await ann.next('people')).joined.userId, 'user_bob')

  await late.send({ type: 'here', lessonId: 'steeper', pageId: 'compare' })
  const moved = (await ann.next('people')).moved
  assert.deepEqual([moved.userId, moved.pageId], ['user_bob', 'compare'])

  await t.call('PUT', `/api/courses/${id}/members`, 'user_ann', { userId: 'user_bob', role: 'editor' })
  assert.equal((await late.next('role')).role, 'editor')
  await t.call('PUT', `/api/courses/${id}/members`, 'user_ann', { userId: 'user_bob', role: null })
  assert.equal((await late.next('role')).role, null)
  assert.equal(late.closed()?.code, 4003)
  assert.ok((await ann.next('people')).left)
})

it('keeps a tab that refreshes its token and drops one that sends someone else\'s', async () => {
  const id = await course()
  const s = socket()
  await s.send({ type: 'hello', token: await token('user_ann'), courseId: id })
  await s.next('ready')
  await s.send({ type: 'reauth', token: await token('user_ann') })
  assert.equal(s.closed(), undefined)
  await s.send({ type: 'reauth', token: await token('user_eve') })
  assert.equal(s.closed()?.code, 4001)
})
