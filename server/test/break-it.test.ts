import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, it } from 'node:test'
import WebSocket from 'ws'
import { createCourse, recoverRuns } from '../src/courses.ts'
import type { Db } from '../src/db/index.ts'
import { ensureUser } from '../src/users.ts'
import { sampleCourse, setText, setupHttp, token } from './helpers.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

function openWs(url: string) {
  const ws = new WebSocket(url)
  const queue: any[] = []
  const waiters: (() => void)[] = []
  let closeInfo: { code: number; reason: string } | null = null
  ws.on('message', data => {
    queue.push(JSON.parse(String(data)))
    waiters.splice(0).forEach(w => w())
  })
  ws.on('close', (code, reason) => {
    closeInfo = { code, reason: String(reason) }
    waiters.splice(0).forEach(w => w())
  })
  const opened = new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve())
    ws.once('error', reject)
  })
  const next = async (predicate: (m: any) => boolean, label = 'message') => {
    const deadline = Date.now() + 5000
    for (;;) {
      const idx = queue.findIndex(predicate)
      if (idx >= 0) return queue.splice(idx, 1)[0]
      if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}; got: ${JSON.stringify(queue)}`)
      await new Promise<void>(resolve => {
        const timer = setTimeout(resolve, 100)
        waiters.push(() => { clearTimeout(timer); resolve() })
      })
    }
  }
  const waitClose = async () => {
    const deadline = Date.now() + 5000
    while (!closeInfo) {
      if (Date.now() > deadline) throw new Error('Timed out waiting for close')
      await new Promise<void>(resolve => {
        const timer = setTimeout(resolve, 100)
        waiters.push(() => { clearTimeout(timer); resolve() })
      })
    }
    return closeInfo
  }
  const send = async (msg: object) => {
    await opened
    ws.send(JSON.stringify(msg))
  }
  const close = () => new Promise<void>(resolve => {
    if (ws.readyState === WebSocket.CLOSED) return resolve()
    ws.once('close', () => resolve())
    ws.close()
  })
  return { send, next, waitClose, close }
}

it('1. isolates two accounts using the exact same course short id', async () => {
  const ann = 'user_break_ann'
  const bob = 'user_break_bob'
  await t.call('PUT', '/api/maker', ann, { displayName: 'Ann' })
  await t.call('PUT', '/api/maker', bob, { displayName: 'Bob' })

  const a = await t.call('POST', '/api/courses', ann, { course: sampleCourse('shared-slug') })
  const b = await t.call('POST', '/api/courses', bob, { course: sampleCourse('shared-slug') })
  assert.equal(a.status, 201)
  assert.equal(b.status, 201)
  assert.notEqual(a.body.id, b.body.id)

  // Neither can read, edit or remove the other's course.
  assert.equal((await t.call('GET', `/api/courses/${b.body.id}`, ann)).status, 404)
  assert.equal((await t.call('GET', `/api/courses/${a.body.id}`, bob)).status, 404)
  assert.equal((await t.call('DELETE', `/api/courses/${b.body.id}`, ann)).status, 404)
})

it('2. handles two connections and the person all editing at once without losing writes', async () => {
  const ann = 'user_break_conc'
  const made = await t.call('POST', '/api/courses', ann, { course: sampleCourse('conc-1') })
  const id = made.body.id as string
  const ai1 = (await t.connect(ann, 'Claude')).tokens.access_token
  const ai2 = (await t.connect(ann, 'ChatGPT')).tokens.access_token

  // With baseVersion 1: exactly one wins, the other two get 409 stale_version.
  const raced = await Promise.all([
    t.call('POST', `/api/courses/${id}/ops`, ann, { baseVersion: 1, ops: [setText('rise-over-run', 'intro', 'Person')] }),
    t.call('POST', `/api/courses/${id}/ops`, ai1, { baseVersion: 1, ops: [setText('steeper', 'compare', 'Claude')] }),
    t.call('POST', `/api/courses/${id}/ops`, ai2, { baseVersion: 1, ops: [{ op: 'course.rename', args: { name: 'ChatGPT' } }] }),
  ])
  assert.deepEqual(raced.map(r => r.status).sort(), [200, 409, 409])
  assert.equal(raced.filter(r => r.status === 409).every(r => r.body.code === 'stale_version'), true)

  // Without baseVersion: all three serialize cleanly on disjoint parts, producing versions 3, 4, 5.
  const queued = await Promise.all([
    t.call('POST', `/api/courses/${id}/ops`, ann, { ops: [setText('rise-over-run', 'intro', 'Person 2')] }),
    t.call('POST', `/api/courses/${id}/ops`, ai1, { ops: [setText('steeper', 'compare', 'Claude 2')] }),
    t.call('POST', `/api/courses/${id}/ops`, ai2, { ops: [{ op: 'course.rename', args: { name: 'All Three' } }] }),
  ])
  assert.deepEqual(queued.map(r => r.status), [200, 200, 200])
  assert.deepEqual(queued.map(r => r.body.version).sort((x, y) => x - y), [3, 4, 5])
  const final = (await t.call('GET', `/api/courses/${id}`, ann)).body
  assert.equal(final.version, 5)
  assert.equal(final.course.name, 'All Three')
  assert.equal(final.course.lessons[0].pages[0].input.body, 'Person 2')
  assert.equal(final.course.lessons[1].pages[0].input.body, 'Claude 2')
})

it('3. deduplicates the same request sent twice concurrently and sequentially', async () => {
  const ann = 'user_break_idem'
  const [c1, c2] = await Promise.all([
    t.call('POST', '/api/courses', ann, { course: sampleCourse('idem-1'), requestId: 'req-create-1' }),
    t.call('POST', '/api/courses', ann, { course: sampleCourse('idem-1'), requestId: 'req-create-1' }),
  ])
  assert.equal(c1.status, 201)
  assert.equal(c2.status, 201)
  assert.equal(c1.body.id, c2.body.id)

  const id = c1.body.id as string
  const [e1, e2] = await Promise.all([
    t.call('POST', `/api/courses/${id}/ops`, ann, { ops: [setText('steeper', 'compare', 'Once')], requestId: 'req-edit-1' }),
    t.call('POST', `/api/courses/${id}/ops`, ann, { ops: [setText('steeper', 'compare', 'Once')], requestId: 'req-edit-1' }),
  ])
  assert.equal(e1.status, 200)
  assert.equal(e2.status, 200)
  assert.deepEqual(e1.body, e2.body)
  assert.equal((await t.call('GET', `/api/courses/${id}`, ann)).body.version, 2)
})

it('3b. a doubled request that waited for the first gets its course, and not a name already in use', async () => {
  // PGlite runs one thing at a time, so what Postgres does with two at once is put in order here: the first one is saved
  // after the second has looked for it and before the second's own transaction.
  const ann = { kind: 'person' as const, id: 'user_break_twice' }
  const course = sampleCourse('twice')
  let first: Awaited<ReturnType<typeof createCourse>> | undefined
  const late = new Proxy(t.db, {
    get(db, name) {
      if (name !== 'transaction') return Reflect.get(db, name, db)
      return async (...work: Parameters<Db['transaction']>) => {
        first = await createCourse(t.db, ann, course, 'req-twice')
        return db.transaction(...work)
      }
    },
  })
  const second = await createCourse(late, ann, course, 'req-twice')
  assert.ok(first?.ok)
  assert.deepEqual(second, first)
  const other = await createCourse(t.db, ann, course, 'req-another')
  assert.ok(!other.ok && other.code === 'id_taken')
})

it('3c. makes a new person once, however many of their requests arrive together', async () => {
  for (let i = 0; i < 40; i++) await Promise.all(Array.from({ length: 8 }, () => ensureUser(t.db, `user_break_new_${i}`)))
})

it('3d. keeps an AI app connected when it refreshes several times at once', async () => {
  let { tokens } = await t.connect('user_break_refresh')
  for (let turn = 0; turn < 60; turn++) {
    const answers = await Promise.all([1, 2, 3].map(async () => {
      const answer = await t.app.request('/oauth/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: tokens.refresh_token }) })
      return await answer.json() as typeof tokens
    }))
    assert.deepEqual(answers, [answers[0], answers[0], answers[0]])
    tokens = answers[0]!
    assert.match(tokens.access_token, /^sat_/)
  }
})

it('4. catches up a browser tab that drops halfway through a run and reconnects', async () => {
  const ann = 'user_break_drop'
  const made = await t.call('POST', '/api/courses', ann, { course: sampleCourse('drop-1') })
  const id = made.body.id as string
  const ai = (await t.connect(ann, 'Claude')).tokens.access_token
  const jwt = await token(ann)

  const tab = openWs(t.wsUrl)
  await tab.send({ type: 'hello', token: jwt, courseId: id, since: 1 })
  await tab.next(m => m.type === 'ready')
  await t.call('POST', `/api/courses/${id}/ops`, ai, { ops: [setText('rise-over-run', 'intro', 'Step 1')] }, { 'x-syntax-run': 'run-drop' })
  assert.equal((await tab.next(m => m.type === 'change')).version, 2)
  await tab.close()

  // While dropped, AI makes another edit and stops partway.
  await t.call('POST', `/api/courses/${id}/ops`, ai, { ops: [setText('steeper', 'compare', 'Step 2')] }, { 'x-syntax-run': 'run-drop' })
  await t.call('PUT', `/api/courses/${id}/runs/run-drop`, ai, { status: 'stopped', summary: 'Connection lost' }, { 'x-syntax-run': 'run-drop' })

  // Reconnect with since: 2 -> receives missed version 3 immediately and sees stopped status in /runs.
  const tab2 = openWs(t.wsUrl)
  try {
    await tab2.send({ type: 'hello', token: jwt, courseId: id, since: 2 })
    const ready = await tab2.next(m => m.type === 'ready')
    assert.equal(ready.version, 3)
    assert.deepEqual(ready.runs, [])
    const missed = await tab2.next(m => m.type === 'change')
    assert.equal(missed.version, 3)
  } finally {
    await tab2.close()
  }
  const runs = await t.call('GET', `/api/courses/${id}/runs`, ann)
  assert.equal(runs.body.runs[0].status, 'stopped')
})

it('5. refuses an AI edit queued while the connection is disconnected', async () => {
  const ann = 'user_break_disc'
  const made = await t.call('POST', '/api/courses', ann, { course: sampleCourse('disc-1') })
  const id = made.body.id as string
  const ai = await t.connect(ann, 'Claude')
  const connId = (await t.call('GET', '/api/connections', ann)).body.connections[0].id as string

  // Hold the per-course queue with a slow person edit, queue an AI edit behind it, and revoke the connection meanwhile.
  const originalTx = t.db.transaction.bind(t.db)
  let releasePerson!: () => void
  let personInTx!: () => void
  const entered = new Promise<void>(r => (personInTx = r))
  const gate = new Promise<void>(r => (releasePerson = r))
  let holdFirst = true
  ;(t.db as any).transaction = async (...args: any[]) => {
    if (holdFirst) {
      holdFirst = false
      personInTx()
      await gate
    }
    return originalTx(...(args as [any]))
  }

  try {
    const personEdit = t.call('POST', `/api/courses/${id}/ops`, ann, { ops: [setText('rise-over-run', 'intro', 'Person first')] })
    await entered
    // AI's HTTP request passes auth middleware while connection is still active, then waits on serialize(id).
    const aiEdit = t.call('POST', `/api/courses/${id}/ops`, ai.tokens.access_token, { ops: [setText('steeper', 'compare', 'Should be refused')] })
    await new Promise(r => setTimeout(r, 30))
    const revoked = await t.call('DELETE', `/api/connections/${connId}`, ann)
    assert.equal(revoked.status, 200)
    releasePerson()

    const [pRes, aRes] = await Promise.all([personEdit, aiEdit])
    assert.equal(pRes.status, 200)
    assert.equal(aRes.status, 401)
    assert.equal(aRes.body.code, 'not_signed_in')
    const doc = (await t.call('GET', `/api/courses/${id}`, ann)).body
    assert.equal(doc.version, 2)
    assert.equal(doc.course.lessons[1].pages[0].input.body, 'Bigger slope, steeper line.')
  } finally {
    releasePerson?.()
    ;(t.db as any).transaction = originalTx
  }
})

it('6. refuses to overwrite a person edit when undoing an AI run that touched the same page', async () => {
  const ann = 'user_break_undo'
  const made = await t.call('POST', '/api/courses', ann, { course: sampleCourse('undo-conflict') })
  const id = made.body.id as string
  const ai = (await t.connect(ann, 'Claude')).tokens.access_token

  await t.call('POST', `/api/courses/${id}/ops`, ai, { ops: [setText('steeper', 'compare', 'AI draft')] }, { 'x-syntax-run': 'run-conflict' })
  await t.call('POST', `/api/courses/${id}/ops`, ann, { ops: [setText('steeper', 'compare', 'Person perfected this')] })

  const undone = await t.call('POST', '/api/runs/run-conflict/undo', ann)
  assert.equal(undone.status, 200)
  assert.deepEqual(undone.body.undone, [])
  assert.equal(undone.body.kept.length, 1)
  assert.equal(undone.body.kept[0].id, id)
  assert.match(undone.body.kept[0].reason, /later edit/i)
  const doc = (await t.call('GET', `/api/courses/${id}`, ann)).body
  assert.equal(doc.course.lessons[1].pages[0].input.body, 'Person perfected this')
})

it('7. accepts a large valid course and rejects a request above the 8 MB limit with 413', async () => {
  const ann = 'user_break_size'
  // 20 lessons x 20 pages = 400 pages, valid and well within limits.
  const big = {
    schemaVersion: 1,
    kind: 'course',
    id: 'big-course',
    name: 'Big Course',
    lessons: Array.from({ length: 20 }, (_, li) => ({
      id: `lesson-${li + 1}`,
      name: `Lesson ${li + 1}`,
      pages: Array.from({ length: 20 }, (_, pi) => ({
        id: `page-${pi + 1}`,
        kind: 'text',
        input: { body: `Lesson ${li + 1} page ${pi + 1}: ${'x'.repeat(200)}` },
      })),
    })),
  }
  const ok = await t.call('POST', '/api/courses', ann, { course: big })
  assert.equal(ok.status, 201, ok.body.error)

  // Over 8 MB payload is refused cleanly with 413 bad_input.
  const huge = 'a'.repeat(8 * 1024 * 1024 + 1024)
  const res = await fetch(t.base + '/api/courses', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${await token(ann)}` },
    body: JSON.stringify({ course: { ...sampleCourse('too-big'), description: huge } }),
  })
  assert.equal(res.status, 413)
  const body = (await res.json()) as any
  assert.equal(body.code, 'bad_input')
})

it('8. marks an active run stopped partway when the server restarts mid-run', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'syntax-restart-'))
  try {
    const ann = 'user_break_restart'
    const first = await setupHttp(dir)
    const made = await first.call('POST', '/api/courses', ann, { course: sampleCourse('restart-1') })
    const id = made.body.id as string
    const ai = (await first.connect(ann, 'Claude')).tokens.access_token
    await first.call('POST', `/api/courses/${id}/ops`, ai, { ops: [setText('steeper', 'compare', 'Before crash')] }, { 'x-syntax-run': 'run-mid' })
    const beforeRestart = await first.call('GET', `/api/courses/${id}/runs`, ann)
    assert.equal(beforeRestart.body.runs[0].status, 'working')
    await first.close()

    // Server boots again on the same database and runs recoverRuns().
    const second = await setupHttp(dir)
    try {
      const recovered = await recoverRuns(second.db)
      assert.equal(recovered, 1)
      const afterRestart = await second.call('GET', `/api/courses/${id}/runs`, ann)
      assert.equal(afterRestart.body.runs[0].status, 'stopped')
      assert.equal(typeof afterRestart.body.runs[0].endedAt, 'number')
      const doc = await second.call('GET', `/api/courses/${id}`, ann)
      assert.equal(doc.body.course.lessons[1].pages[0].input.body, 'Before crash')
    } finally {
      await second.close()
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

it('9. keeps two browser tabs in sync and closes both when the course is removed', async () => {
  const ann = 'user_break_tabs'
  const made = await t.call('POST', '/api/courses', ann, { course: sampleCourse('tabs-1') })
  const id = made.body.id as string
  const jwt = await token(ann)

  const tab1 = openWs(t.wsUrl)
  const tab2 = openWs(t.wsUrl)
  try {
    await tab1.send({ type: 'hello', token: jwt, courseId: id, since: 1 })
    await tab1.next(m => m.type === 'ready')
    await tab2.send({ type: 'hello', token: jwt, courseId: id, since: 1 })
    const ready2 = await tab2.next(m => m.type === 'ready')
    assert.equal(ready2.people.length, 2)
    assert.ok((await tab1.next(m => m.type === 'people' && m.joined)).joined)

    // Edit from tab 1 -> both tabs receive version 2.
    await t.call('POST', `/api/courses/${id}/ops`, ann, { ops: [setText('steeper', 'compare', 'Tab 1 edit')] })
    assert.equal((await tab1.next(m => m.type === 'change')).version, 2)
    assert.equal((await tab2.next(m => m.type === 'change')).version, 2)

    // Remove the course -> both tabs get role: null and close 4003.
    await t.call('DELETE', `/api/courses/${id}`, ann)
    assert.equal((await tab1.next(m => m.type === 'role')).role, null)
    assert.equal((await tab2.next(m => m.type === 'role')).role, null)
    assert.equal((await tab1.waitClose()).code, 4003)
    assert.equal((await tab2.waitClose()).code, 4003)
  } finally {
    await tab1.close()
    await tab2.close()
  }
})
