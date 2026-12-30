import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { publishCourse } from '../src/courses.ts'
import { exportSPKI, generateKeyPair } from 'jose'
import { verifyClerkToken } from '../src/auth.ts'
import { clearRecentRefreshesForTest } from '../src/oauth.ts'
import { auth, ORIGIN, sampleCourse, setText, setup, token } from './helpers.ts'

let t: Awaited<ReturnType<typeof setup>>
before(async () => {
  t = await setup()
  await t.call('PUT', '/api/maker', 'user_ann', { displayName: 'Ann' })
})
after(() => t.close())

async function made(owner = 'user_ann') {
  const res = await t.call('POST', '/api/courses', owner, { course: sampleCourse() })
  assert.equal(res.status, 201)
  return res.body.id as string
}

describe('auth', () => {
  it('refuses a call with no token, a token for another site and an expired token', async () => {
    const none = await t.app.request('/api/courses')
    assert.equal(none.status, 401)
    assert.match(none.headers.get('www-authenticate')!, /resource_metadata=".*oauth-protected-resource"/)
    const otherSite = await t.call('GET', '/api/courses', await token('user_ann', { azp: 'https://evil.test' }))
    assert.equal(otherSite.status, 401)
    const expired = await t.call('GET', '/api/courses', await token('user_ann', { expiresIn: -60 }))
    assert.equal(expired.status, 401)
    assert.match(expired.body.error, /expired/)
  })

  it('connects an AI like signing in, records it as the actor with its run, refreshes, and refuses it once removed', async () => {
    const id = await made()
    const { tokens, back } = await t.connect('user_ann')
    assert.equal(back.searchParams.get('state'), 'xyz')
    assert.match(tokens.access_token, /^sat_/)
    const ai = await t.call('POST', `/api/courses/${id}/ops`, tokens.access_token, { ops: [setText('steeper', 'compare', 'AI text')] }, { 'x-syntax-run': 'run-1' })
    assert.deepEqual([ai.body.change.actor.kind, ai.body.change.actor.id, ai.body.change.actor.runId, ai.body.change.actor.aiName], ['ai', 'user_ann', 'run-1', 'Claude'])
    const runs = await t.call('GET', `/api/courses/${id}/runs`, 'user_ann')
    assert.deepEqual(runs.body.runs.map((r: { id: string; status: string }) => [r.id, r.status]), [['run-1', 'working']])
    assert.equal((await t.call('GET', '/api/connections', tokens.access_token)).status, 403)

    const refresh = async (value: string) =>
      t.app.request('/oauth/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: value }) })
    const fresh = (await (await refresh(tokens.refresh_token)).json()) as any
    assert.match(fresh.access_token, /^sat_/)
    // Concurrent retry within the short grace window returns the exact same rotated token pair instead of disconnecting the AI.
    const concurrentRetry = await refresh(tokens.refresh_token)
    assert.equal(concurrentRetry.status, 200)
    assert.deepEqual(await concurrentRetry.json(), fresh)
    // Once the grace window expires, reusing the old refresh token is rejected with 400.
    clearRecentRefreshesForTest()
    assert.equal((await refresh(tokens.refresh_token)).status, 400)

    const [connection] = (await t.call('GET', '/api/connections', 'user_ann')).body.connections
    assert.deepEqual([connection.name, typeof connection.lastUsedAt], ['Claude', 'number'])
    assert.equal((await t.call('DELETE', `/api/connections/${connection.id}`, 'user_bob')).status, 404)
    assert.equal((await t.call('DELETE', `/api/connections/${connection.id}`, 'user_ann')).status, 200)
    const after = await t.call('GET', '/api/courses', fresh.access_token)
    assert.equal(after.status, 401)
    assert.equal((await refresh(fresh.refresh_token)).status, 400)

    const again = await t.connect('user_ann')
    const wrongApp = await t.app.request('/oauth/token', {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: again.tokens.refresh_token, client_id: 'not-the-app' }),
    })
    assert.equal(wrongApp.status, 400)
    const kept = await t.app.request('/oauth/token', {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: again.tokens.refresh_token, client_id: again.clientId }),
    })
    assert.equal(kept.status, 200)
    assert.match(((await kept.json()) as { access_token: string }).access_token, /^sat_/)
  })

  it('refuses a wrong PKCE verifier, an unregistered redirect, and a declined approval', async () => {
    const { clientId, params } = await t.connect('user_ann')
    const approved = await t.call('POST', '/api/connect', 'user_ann', { ...params, allow: true })
    const code = new URL(approved.body.redirect).searchParams.get('code')!
    const wrong = await t.app.request('/oauth/token', {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: 'x'.repeat(43), client_id: clientId, redirect_uri: params.redirect_uri }),
    })
    assert.equal(((await wrong.json()) as any).error, 'invalid_grant')
    const elsewhere = await t.app.request(`/oauth/authorize?${new URLSearchParams({ ...params, redirect_uri: 'https://evil.test/cb' })}`)
    // Never back to an address the app did not register: Syntax's own screen says what happened.
    assert.equal(elsewhere.status, 302)
    assert.equal(elsewhere.headers.get('location'), 'http://localhost:5189/connect?problem=invalid_request')
    const meta = (await (await t.app.request('/.well-known/oauth-authorization-server')).json()) as any
    const ok = await t.app.request(`/oauth/authorize?${new URLSearchParams(params)}`)
    assert.equal(ok.status, 302)
    assert.match(ok.headers.get('location')!, /^http:\/\/localhost:5189\/connect\?/)
    assert.equal(new URL(ok.headers.get('location')!).searchParams.get('server'), meta.issuer, 'the site is told which server asks')
    const declined = await t.call('POST', '/api/connect', 'user_ann', { ...params, allow: false })
    assert.equal(new URL(declined.body.redirect).searchParams.get('error'), 'access_denied')
    assert.deepEqual(meta.code_challenge_methods_supported, ['S256'])
  })

  it('hides a course from strangers, refuses viewers an edit, and opens it by link access', async () => {
    const id = await made()
    assert.equal((await t.call('GET', `/api/courses/${id}`, 'user_bob')).status, 404)
    assert.equal((await t.call('PUT', `/api/courses/${id}/link`, 'user_ann', { access: 'viewer' })).status, 200)
    assert.equal((await t.call('GET', `/api/courses/${id}`, 'user_bob')).body.role, 'viewer')
    assert.equal((await t.call('POST', `/api/courses/${id}/ops`, 'user_bob', { ops: [setText('steeper', 'compare', 'x')] })).status, 403)
    assert.equal((await t.call('PUT', `/api/courses/${id}/members`, 'user_ann', { userId: 'user_bob', role: 'editor' })).status, 200)
    assert.equal((await t.call('POST', `/api/courses/${id}/ops`, 'user_bob', { ops: [setText('steeper', 'compare', 'x')] })).status, 200)
    assert.equal((await t.call('POST', `/api/courses/${id}/publish`, 'user_bob')).status, 403)
    const forgot = await t.call('PUT', `/api/courses/${id}/members`, 'user_ann', { userId: 'user_bob' })
    assert.equal(forgot.status, 400)
    const members = await t.call('GET', `/api/courses/${id}/members`, 'user_ann')
    assert.ok(members.body.members.some((m: { userId: string; role: string }) => m.userId === 'user_bob' && m.role === 'editor'))
    const mine = await t.call('GET', '/api/courses', 'user_bob')
    assert.ok(mine.body.courses.some((c: { id: string; role: string }) => c.id === id && c.role === 'editor'))
  })
})

it('makes only the types of course that are open, and leaves the others that exist alone', async () => {
  const ai = (await t.connect('user_ann')).tokens.access_token
  const tides = { subject: 'science', topic: 'Tides', learner: 'a sailor', request: 'open' }
  const closed = await t.call('POST', '/api/blueprints', ai, tides)
  assert.equal(closed.status, 422)
  assert.match(closed.body.error, /only makes maths, computer science and SNC2D science/)
  assert.match(closed.body.next, /Tell the person/)
  assert.equal((await t.call('POST', '/api/blueprints', ai, { ...tides, subject: 'maths', topic: 'Percentages' })).status, 200)
  assert.equal((await t.call('POST', '/api/courses', ai, { course: { ...sampleCourse(), subject: 'Science' } })).status, 422)

  // The person's own science course, made before: they may keep it, and their AI may add to it.
  const own = await t.call('POST', '/api/courses', 'user_ann', { course: { ...sampleCourse(), subject: 'Science' } })
  assert.equal(own.status, 201)
  assert.equal((await t.call('POST', '/api/blueprints', ai, { ...tides, courseId: own.body.id })).status, 200)
})

describe('request ids', () => {
  it('repeats creation and a page move without repeating a write, even after later changes', async () => {
    const course = sampleCourse()
    course.lessons[0]!.pages.push({ id: 'second', kind: 'text', input: { body: 'Another page.' } })
    const create = () => t.call('POST', '/api/courses', 'user_ann', { course, requestId: 'start_1' })
    const [a, b] = await Promise.all([create(), create()])
    assert.equal(a.status, 201)
    assert.deepEqual(a.body, b.body)
    const url = `/api/courses/${a.body.id}`
    const move = () => t.call('POST', url + '/ops', 'user_ann', {
      baseVersion: 1, requestId: 'move-1',
      ops: [{ op: 'page.move', args: { lessonId: 'rise-over-run', pageId: 'intro', to: 1 } }],
    })
    const [first, second] = await Promise.all([move(), move()])
    assert.equal(first.body.version, 2)
    assert.equal((await t.call('GET', url, 'user_ann')).body.course.lessons[0].pages[0].id, 'second')
    assert.deepEqual(second.body, first.body)
    const edit = await t.call('POST', url + '/ops', 'user_ann', { ops: [setText('steeper', 'compare', 'Later')] })
    assert.equal(edit.body.version, 3)
    assert.deepEqual((await move()).body, first.body)
    assert.deepEqual((await create()).body, a.body)
    const changes = await t.call('GET', url + '/changes?after=1', 'user_ann')
    assert.equal(changes.body.changes.length, 2)
    const other = await t.call('POST', '/api/courses', 'user_bob', { course: sampleCourse(), requestId: 'start_1' })
    assert.notEqual(other.body.id, a.body.id)
  })

  it('repeats undo and redo, keeps failed ids free, and separates courses and writers', async () => {
    const url = `/api/courses/${await made()}`
    const write = (route: string, requestId: string) => t.call('POST', url + route, 'user_ann', { requestId })
    assert.equal((await write('/undo', 'undo')).status, 409)
    const edit = { requestId: 'edit', ops: [setText('steeper', 'compare', 'Changed')] }
    assert.equal((await t.call('POST', url + '/ops', 'user_ann', edit)).body.version, 2)
    const undo = await write('/undo', 'undo')
    assert.equal(undo.body.version, 3)
    assert.deepEqual((await write('/undo', 'undo')).body, undo.body)
    const redo = await write('/redo', 'redo')
    assert.equal(redo.body.version, 4)
    assert.deepEqual((await write('/redo', 'redo')).body, redo.body)
    assert.deepEqual((await write('/undo', 'undo')).body, undo.body)
    await t.call('PUT', url + '/members', 'user_ann', { userId: 'user_bob', role: 'editor' })
    assert.equal((await t.call('POST', url + '/ops', 'user_bob', edit)).status, 409)
    assert.equal((await t.call('POST', `/api/courses/${await made()}/ops`, 'user_ann', edit)).body.version, 2)
  })

  it('lets the same connection retry but keeps its answer private from another connection', async () => {
    const first = (await t.connect('user_ann')).tokens.access_token
    const second = (await t.connect('user_ann')).tokens.access_token
    const create = { requestId: 'from-a-tool', course: { ...sampleCourse(), subject: 'Math' } }
    const made = await t.call('POST', '/api/courses', first, create)
    assert.equal(made.status, 201)
    assert.deepEqual((await t.call('POST', '/api/courses', first, create)).body, made.body)
    assert.equal((await t.call('POST', '/api/courses', second, create)).status, 409)
    const url = `/api/courses/${made.body.id}/ops`
    const edit = { requestId: 'x'.repeat(64), ops: [setText('steeper', 'compare', 'Changed')] }
    const saved = await t.call('POST', url, first, edit)
    assert.equal(saved.status, 200)
    assert.deepEqual((await t.call('POST', url, first, edit)).body, saved.body)
    assert.equal((await t.call('POST', url, second, edit)).status, 409)
  })

  it('rejects malformed ids before any change', async () => {
    const url = `/api/courses/${await made()}`
    for (const requestId of ['', 'a b', null, 3, 'x'.repeat(65)]) {
      for (const path of ['/api/courses', url + '/ops', url + '/undo', url + '/redo']) {
        const reply = await t.call('POST', path, 'user_ann', { requestId, course: sampleCourse() })
        assert.equal(reply.status, 400)
        assert.match(reply.body.error, /requestId/)
      }
    }
  })
})

describe('changes', () => {
  it('works a keypad page before saving, refuses a broken question and undoes the add', async () => {
    const id = await made()
    const url = `/api/courses/${id}`
    const lessonId = 'rise-over-run'
    const page = { id: 'sum', kind: 'keypad', input: { prompt: 'Add.', sameAs: '2+3' } }
    const add = { op: 'page.add', args: { lessonId, page } }
    const saved = await t.call('POST', url + '/ops', 'user_ann', { ops: [add] })
    assert.equal(saved.status, 200, saved.body.error)
    const read = await t.call('GET', url, 'user_ann')
    const input = read.body.course.lessons[0].pages[1].input
    assert.ok(input.worked.shown.length)
    assert.deepEqual(saved.body.change.ops[0].args.page.input, input)

    const bad = { op: 'page.set', args: { lessonId, pageId: 'sum', input: { prompt: 'Add.', sameAs: '2+' } } }
    const refused = await t.call('POST', url + '/ops', 'user_ann', { ops: [setText(lessonId, 'intro', 'Changed'), bad] })
    assert.equal(refused.status, 422)
    assert.match(refused.body.error, /rise-over-run.*sum.*sameAs/)
    assert.equal(refused.body.problems[0].code, 'keypad-syntax')
    assert.ok(refused.body.problems[0].fix)
    const undo = await t.call('POST', url + '/undo', 'user_ann', {})
    assert.equal(undo.body.version, 3)
    assert.deepEqual((await t.call('GET', url, 'user_ann')).body.course.lessons, sampleCourse().lessons)
  })

  it('works the first page of a new lesson and follows its kind through changes in the same batch', async () => {
    const id = await made()
    const firstPage = { id: 'sum', kind: 'keypad', input: { prompt: 'Add.', sameAs: '3+1' } }
    const ops = [
      { op: 'lesson.add', args: { id: 'more', name: 'More', firstPage } },
      { op: 'page.set', args: { lessonId: 'more', pageId: 'sum', input: { prompt: 'Add.', sameAs: '4+1' } } },
      { op: 'page.add', args: { lessonId: 'more', page: { id: 'text', kind: 'text', input: { body: 'Read.' } } } },
      { op: 'page.move', args: { lessonId: 'more', pageId: 'sum', toLessonId: 'steeper', to: 0 } },
      { op: 'page.set', args: { lessonId: 'steeper', pageId: 'sum', input: { prompt: 'Add.', sameAs: '5+1' } } },
    ]
    const edit = await t.call('POST', `/api/courses/${id}/ops`, 'user_ann', { ops })
    assert.equal(edit.status, 200, edit.body.error)
    assert.deepEqual(edit.body.change.ops[1].args.input.worked.shown, ['5'])
    const read = await t.call('GET', `/api/courses/${id}`, 'user_ann')
    assert.deepEqual(read.body.course.lessons[1].pages[0].input.worked.shown, ['6'])
  })

  it('works new courses and nested edits and ignores invented or stale answers', async () => {
    const input = { prompt: 'Make three.', line: '? = 3', tiles: ['2', '3'] }
    const page = { id: 'pick', kind: 'build-from-tiles', input }
    const lesson = { id: 'numbers', name: 'Numbers', pages: [page] }
    const course = { ...sampleCourse(), lessons: [lesson] }
    const create = await t.call('POST', '/api/courses', 'user_ann', { course })
    assert.equal(create.status, 201, create.body.error)
    const url = `/api/courses/${create.body.id}/ops`
    const pageNow = async () => (await t.call('GET', `/api/courses/${create.body.id}`, 'user_ann')).body.course.lessons[0].pages[0].input.worked
    const original = await pageNow()
    assert.ok(original.right.length)
    const set = (line: string, worked: unknown) => ({
      op: 'page.set', args: { lessonId: lesson.id, pageId: page.id, input: { ...input, line, worked } },
    })
    const edit = await t.call('POST', url, 'user_ann', {
      ops: [{ op: 'batch', args: { calls: [set(input.line, {}), set('? = 2', original)] } }],
    })
    assert.equal(edit.status, 200, edit.body.error)
    assert.deepEqual(edit.body.change.ops[0].args.calls[0].args.input.worked, original)
    assert.notDeepEqual((await pageNow()).right, original.right)
    const bad = await t.call('POST', url, 'user_ann', { ops: [set('? = 5', original)] })
    assert.equal(bad.status, 422)
    assert.match(bad.body.error, /numbers.*pick.*no answer/)
    assert.equal(bad.body.problems[0].code, 'tiles-no-answer')
    const replace = await t.call('POST', url, 'user_ann', { ops: [{ op: 'course.replace', args: { course } }] })
    assert.equal(replace.status, 200, replace.body.error)
    assert.deepEqual(await pageNow(), original)
  })

  it('leaves an unknown lesson type for the course checker', async () => {
    const course = sampleCourse()
    course.lessons[0]!.pages[0]!.kind = '__proto__'
    const refused = await t.call('POST', '/api/courses', 'user_ann', { course })
    assert.equal(refused.status, 422)
    assert.match(refused.body.error, /No kind/)
  })

  it('refuses a stale baseVersion with 409 and a bad op with 422 and the core fix', async () => {
    const id = await made()
    const first = await t.call('POST', `/api/courses/${id}/ops`, 'user_ann', { baseVersion: 1, ops: [setText('rise-over-run', 'intro', 'v2')] })
    assert.equal(first.body.version, 2)
    const stale = await t.call('POST', `/api/courses/${id}/ops`, 'user_ann', { baseVersion: 1, ops: [setText('rise-over-run', 'intro', 'v3')] })
    assert.equal(stale.status, 409)
    assert.equal(stale.body.code, 'stale_version')
    assert.match(stale.body.error, /read_outline.*baseVersion 2/)
    const broken = await t.call('POST', `/api/courses/${id}/ops`, 'user_ann', { ops: [null] })
    assert.equal(broken.status, 422)
    assert.match(broken.body.error, /Each operation needs/)
    const bad = await t.call('POST', `/api/courses/${id}/ops`, 'user_ann', { ops: [setText('no-such-lesson', 'intro', 'x')] })
    assert.equal(bad.status, 422)
    assert.match(bad.body.error, /There is no lesson "no-such-lesson"\. Lessons are: rise-over-run, steeper/)
    const changes = await t.call('GET', `/api/courses/${id}/changes?after=0`, 'user_ann')
    assert.deepEqual(changes.body.changes.map((c: { version: number; kind: string }) => [c.version, c.kind]), [[1, 'create'], [2, 'edit']])
  })

  it('undoes after another person edited elsewhere, redoes, and refuses with a plain reason when the part is gone', async () => {
    const id = await made()
    await t.call('PUT', `/api/courses/${id}/members`, 'user_ann', { userId: 'user_bob', role: 'editor' })
    await t.call('POST', `/api/courses/${id}/ops`, 'user_ann', { ops: [setText('rise-over-run', 'intro', 'Ann wrote this')] })
    await t.call('POST', `/api/courses/${id}/ops`, 'user_bob', { ops: [setText('steeper', 'compare', 'Bob wrote this')] })
    const undo = await t.call('POST', `/api/courses/${id}/undo`, 'user_ann', {})
    assert.equal(undo.status, 200)
    assert.deepEqual([undo.body.change.kind, undo.body.change.undoes], ['undo', 2])
    const now = async () => (await t.call('GET', `/api/courses/${id}`, 'user_ann')).body.course.lessons
    assert.equal((await now())[0].pages[0].input.body, 'A slope is rise over run.')
    assert.equal((await now())[1].pages[0].input.body, 'Bob wrote this')
    assert.equal((await t.call('POST', `/api/courses/${id}/undo`, 'user_ann', { version: 2 })).status, 409)
    assert.equal((await t.call('POST', `/api/courses/${id}/redo`, 'user_ann')).status, 200)
    assert.equal((await now())[0].pages[0].input.body, 'Ann wrote this')
    assert.equal((await t.call('POST', `/api/courses/${id}/redo`, 'user_ann')).status, 409)
    const again = await t.call('POST', `/api/courses/${id}/undo`, 'user_ann', {})
    const back = await t.call('POST', `/api/courses/${id}/undo`, 'user_ann', { version: again.body.version })
    assert.deepEqual([back.body.change.kind, back.body.change.undoes], ['redo', again.body.version])
    assert.equal((await now())[0].pages[0].input.body, 'Ann wrote this')

    await t.call('POST', `/api/courses/${id}/ops`, 'user_bob', { ops: [{ op: 'lesson.remove', args: { lessonId: 'rise-over-run' } }] })
    const refused = await t.call('POST', `/api/courses/${id}/undo`, 'user_ann', {})
    assert.equal(refused.status, 422)
    assert.match(refused.body.error, /can no longer be undone, because later changes touched the same part: .*no lesson "rise-over-run"/)
  })

  it('keeps a summary on a change and lets an AI run say what it is doing, then end', async () => {
    const id = await made()
    const key = (await t.connect('user_ann')).tokens.access_token
    const ai = { 'x-syntax-run': 'run-7' }
    assert.equal((await t.call('PUT', `/api/courses/${id}/runs/run-7`, key, { summary: 'Writing lesson 2' }, ai)).status, 200)
    const done = await t.call('POST', `/api/courses/${id}/ops`, key, { ops: [setText('steeper', 'compare', 'x')], summary: 'Changed the text on page 1' }, ai)
    assert.deepEqual([done.body.change.summary, done.body.change.actor.runId], ['Changed the text on page 1', 'run-7'])
    await t.call('PUT', `/api/courses/${id}/members`, 'user_ann', { userId: 'user_bob', role: 'editor' })
    assert.equal((await t.call('PUT', `/api/courses/${id}/runs/run-7`, 'user_bob', { status: 'finished' })).status, 403)
    await t.call('PUT', `/api/courses/${id}/runs/run-7`, key, { status: 'finished', summary: 'Rewrote lesson 2' }, ai)
    const [run] = (await t.call('GET', `/api/courses/${id}/runs`, 'user_bob')).body.runs
    assert.deepEqual([run.status, run.summary, run.actorKind, typeof run.endedAt], ['finished', 'Rewrote lesson 2', 'ai', 'number'])
  })

  it('does not let an earlier publish overwrite a newer one', async () => {
    const id = await made()
    const original = t.db.transaction.bind(t.db)
    let first = true
    let release: () => void = () => {}
    let opened: () => void = () => {}
    const gate = new Promise<void>(resolve => {
      release = resolve
    })
    const started = new Promise<void>(resolve => {
      opened = resolve
    })
    // Pause before the transaction opens, so the database lock cannot hide a queue bug.
    t.db.transaction = async (work, config) => {
      if (first) {
        first = false
        opened()
        await gate
      }
      return original(work, config)
    }
    try {
      const older = publishCourse(t.db, id, 'user_ann')
      await started
      const edit = t.call('POST', `/api/courses/${id}/ops`, 'user_ann', { ops: [{ op: 'course.rename', args: { name: 'Later' } }] })
      // The edit is given a moment to commit. If publish is outside the edit queue, it does, and the second publish then writes the new course while the first write is still waiting.
      const edited = await Promise.race([edit.then(result => result.status), new Promise<number>(resolve => setTimeout(() => resolve(0), 1000))])
      const newer = publishCourse(t.db, id, 'user_ann')
      const newerVersion = await Promise.race([
        newer.then(result => (result.ok ? result.publishedVersion : 0)),
        new Promise<number>(resolve => setTimeout(() => resolve(0), 1000)),
      ])
      release()
      assert.equal((await older).ok, true)
      assert.equal((await edit).status, 200)
      assert.equal((await newer).ok, true)
      const published = await t.call('GET', `/api/published/course/${id}`)
      assert.deepEqual([published.body.version, published.body.course.name], [2, 'Later'])
    } finally {
      release()
      t.db.transaction = original
    }
  })

  it('requires the owner to publish in person even when their connection can edit', async () => {
    const id = await made()
    const path = `/api/courses/${id}`
    const { tokens } = await t.connect('user_ann')
    for (const actor of ['ai', 'cli', 'person']) {
      const refused = await t.call('POST', `${path}/publish`, tokens.access_token, undefined, { 'x-syntax-actor': actor })
      assert.equal(refused.status, 403)
      assert.equal(refused.body.error, 'Only the person can publish. Ask them to press Publish in Syntax.')
    }
    assert.equal((await t.call('GET', path, 'user_ann')).body.publishedVersion, null)
    assert.equal((await t.call('GET', `/api/published/course/${id}`)).status, 404)

    const published = await t.call('POST', `${path}/publish`, 'user_ann')
    assert.equal(published.status, 200)
    assert.equal(published.body.publishedVersion, 1)
  })

  it('publishes a copy that learners read while editing goes on', async () => {
    const id = await made()
    assert.equal((await t.call('GET', `/api/published/course/${id}`)).status, 404)
    assert.equal((await t.call('POST', `/api/courses/${id}/publish`, 'user_ann')).body.publishedVersion, 1)
    await t.call('POST', `/api/courses/${id}/ops`, 'user_ann', { ops: [{ op: 'course.rename', args: { name: 'Later' } }] })
    const published = await t.call('GET', `/api/published/course/${id}`)
    assert.deepEqual([published.body.version, published.body.course.name], [1, 'Slopes'])
  })

  it('serves the reference and checks a course without writing', async () => {
    const reference = await t.call('GET', '/api/reference')
    assert.ok(reference.body.ops.some((o: { op: string }) => o.op === 'page.set'))
    assert.ok((await t.call('GET', '/api/reference/text')).body.input)
    const page = (input: unknown) => ({ id: 'c', name: 'C', lessons: [{ id: 'l', name: 'L', pages: [{ id: 'p', kind: 'text', input }] }] })
    assert.equal((await t.call('POST', '/api/check-course', undefined, { course: page({ body: 'Hi' }) })).body.ok, true)
    const bad = await t.call('POST', '/api/check-course', undefined, { course: page({}) })
    assert.equal(bad.body.ok, false)
    assert.match(bad.body.problems[0].at, /^lessons\[0\]\.pages\[0\]\.input/)
    assert.ok(bad.body.problems[0].fix)
  })

  it('refuses an invalid new course with where and what to fix', async () => {
    const res = await t.call('POST', '/api/courses', 'user_ann', { course: { ...sampleCourse(), id: 'Not An Id' } })
    assert.equal(res.status, 422)
    assert.match(res.body.error, /at id: An id is lowercase/)
    assert.equal(res.body.problems[0].code, 'shape-invalid-format')
    assert.ok(res.body.problems[0].fix)
  })
})

describe('the website calling from its own address', () => {
  it('lets in the website origins and no others', async () => {
    const ask = (origin: string) =>
      t.app.request('/api/courses', { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization,content-type' } })
    const allowed = await ask(ORIGIN)
    assert.equal(allowed.headers.get('access-control-allow-origin'), ORIGIN)
    assert.match(allowed.headers.get('access-control-allow-headers') ?? '', /Authorization/i)
    const other = await ask('https://elsewhere.example')
    assert.equal(other.headers.get('access-control-allow-origin'), null)
  })

  it('replaces a whole course with course.replace, and undo brings the old one back', async () => {
    const made = await t.call('POST', '/api/courses', 'user_ann', { course: sampleCourse() })
    const id = made.body.id as string
    const next = { ...sampleCourse(), name: 'Slopes Made Again' }
    const replaced = await t.call('POST', `/api/courses/${id}/ops`, 'user_ann', { ops: [{ op: 'course.replace', args: { course: next } }] })
    assert.equal(replaced.status, 200)
    assert.equal((await t.call('GET', `/api/courses/${id}`, 'user_ann')).body.course.name, 'Slopes Made Again')
    assert.equal((await t.call('POST', `/api/courses/${id}/undo`, 'user_ann')).status, 200)
    assert.equal((await t.call('GET', `/api/courses/${id}`, 'user_ann')).body.course.name, sampleCourse().name)
  })
})

describe('more than one signing key', () => {
  it('accepts a token signed by any of the keys given, and still refuses one signed by none', async () => {
    const other = await exportSPKI((await generateKeyPair('RS256')).publicKey)
    const good = await token('user_ann')
    assert.equal((await verifyClerkToken(good, { ...auth, jwtKey: `${other}\n${auth.jwtKey}` })).ok, true)
    assert.equal((await verifyClerkToken(good, { ...auth, jwtKey: other })).ok, false)
  })
})

it('refuses a broken undo request without undoing the latest edit', async () => {
  const path = '/api/courses/' + await made()
  const user = 'user_ann'
  await t.call('POST', path + '/ops', user, { ops: [setText('steeper', 'compare', 'Keep')] })
  for (const body of ['{', 'null', '[]', '1', '"oops"']) {
    const res = await t.app.request(path + '/undo', {
      method: 'POST', headers: { authorization: 'Bearer ' + await token(user) }, body,
    })
    assert.equal(res.status, 400)
  }
  assert.equal((await t.call('GET', path, user)).body.version, 2)
  assert.equal((await t.call('POST', path + '/undo', user)).status, 200)
})

it('returns a refusal for null registration details', async () => {
  assert.equal((await t.call('POST', '/oauth/register', undefined, null)).status, 400)
})

it('bounds requests before any handler can make a change', async () => {
  const path = '/api/courses/' + await made()
  const body = 'x'.repeat(8 * 1024 * 1024 + 1)
  for (const route of ['/oauth/register', '/oauth/token', '/api/check-course', '/api/connect', '/api/courses',
    path + '/ops', path + '/undo', path + '/redo', path + '/publish', path + '/members', path + '/runs/a', path + '/link']) {
    const method = /\/(members|runs\/a|link)$/.test(route) ? 'PUT' : 'POST'
    const result = await t.app.request(route, { method, body })
    assert.equal(result.status, 413, route)
  }
})
