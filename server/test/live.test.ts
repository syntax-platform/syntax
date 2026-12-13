import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { courseChanges } from '../src/db/schema.ts'
import { Live, type LiveSocket } from '../src/live.ts'
import { auth, sampleCourse, setText, setup, token } from './helpers.ts'

let t: Awaited<ReturnType<typeof setup>>
let live: Live
before(async () => {
  t = await setup()
  await t.call('PUT', '/api/maker', 'user_ann', { displayName: 'Ann' })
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

function within<T>(promise: Promise<T>, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out`)), 5000)
    promise.then(
      value => {
        clearTimeout(timer)
        resolve(value)
      },
      error => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

/** Pauses the first read of the change log, so a test can disconnect or edit while a tab is joining. */
function pauseChangeReads(db: { select: (...args: any[]) => any }) {
  const original = db.select.bind(db)
  let first = true
  let open: () => void = () => {}
  let release: () => void = () => {}
  const opened = new Promise<void>(resolve => {
    open = resolve
  })
  const gate = new Promise<void>(resolve => {
    release = resolve
  })
  db.select = (...args: any[]) => {
    const hit = { on: false }
    const wrap = (builder: any): any =>
      new Proxy(builder, {
        get(target, prop, recv) {
          if (prop === 'then') {
            const then = target.then
            if (typeof then !== 'function') return undefined
            return (resolve: (value: unknown) => unknown, reject: (error: unknown) => unknown) => {
              const run = () => then.call(target, resolve, reject)
              if (!hit.on) return run()
              const wait = first ? ((first = false), open(), gate) : Promise.resolve()
              return wait.then(run, reject)
            }
          }
          const value = Reflect.get(target, prop, recv)
          if (typeof value !== 'function') return value
          return (...inner: any[]) => {
            if (prop === 'from' && inner[0] === courseChanges) hit.on = true
            const next = value.apply(target, inner)
            return next && typeof next === 'object' && typeof next.then === 'function' ? wrap(next) : next
          }
        },
      })
    return wrap(original(...args))
  }
  return {
    opened,
    release: () => release(),
    restore: () => {
      db.select = original
    },
  }
}

it('drops a tab that disconnects while it is still joining', async () => {
  const id = await course()
  const hold = pauseChangeReads(t.db)
  const early = socket()
  try {
    const joining = early.send({ type: 'hello', token: await token('user_ann'), courseId: id, since: 0 })
    await within(hold.opened, 'change read')
    early.leave()
    hold.release()
    await within(joining, 'join')
    const late = socket()
    await late.send({ type: 'hello', token: await token('user_ann'), courseId: id, since: 1 })
    assert.equal((await late.next('ready')).people.length, 1)
    late.leave()
  } finally {
    hold.release()
    hold.restore()
    early.leave()
  }
})

it('sends missed changes in order when an edit lands while a tab is joining', async () => {
  const id = await course()
  const hold = pauseChangeReads(t.db)
  const late = socket()
  try {
    const joining = late.send({ type: 'hello', token: await token('user_ann'), courseId: id, since: 0 })
    await within(hold.opened, 'change read')
    await t.call('POST', `/api/courses/${id}/ops`, 'user_ann', { ops: [setText('steeper', 'compare', 'While joining')] })
    hold.release()
    await within(joining, 'join')
    assert.equal((await late.next('ready')).version, 2)
    assert.equal((await late.next('change')).version, 1)
    assert.equal((await late.next('change')).version, 2)
    assert.equal(late.got.some(message => message.type === 'change'), false)
  } finally {
    hold.release()
    hold.restore()
    late.leave()
  }
})

it('keeps a tab open when its token is only a few seconds past expiry', async () => {
  const id = await course()
  const s = socket()
  try {
    await s.send({ type: 'hello', token: await token('user_ann', { expiresIn: -3 }), courseId: id, since: 1 })
    const ready = await Promise.race([
      s.next('ready'),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`no ready, closed ${JSON.stringify(s.closed())}`)), 3000)),
    ])
    assert.equal(ready.role, 'owner')
    await new Promise(resolve => setTimeout(resolve, 200))
    assert.equal(s.closed(), undefined)
  } finally {
    s.leave()
  }
})

it('joins only once when two greetings arrive together', async () => {
  const courseId = await course()
  const hello = { type: 'hello', courseId, token: await token('user_ann') }
  const tab = socket()
  await Promise.all([tab.send(hello), tab.send(hello)])
  tab.leave()
  const observer = socket()
  await observer.send(hello)
  assert.equal((await observer.next('ready')).people.length, 1)
  observer.leave()
})

it('keeps other rooms subscribed when one service stops', async () => {
  const courseId = await course()
  const tab = socket()
  await tab.send({ type: 'hello', courseId, token: await token('user_ann') })
  new Live(t.db, auth).close()
  await t.call('POST', `/api/courses/${courseId}/publish`, 'user_ann')
  assert.ok(tab.got.some(message => message.type === 'published'))
  tab.leave()
})
