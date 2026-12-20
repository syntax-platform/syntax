import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import WebSocket from 'ws'
import { sampleCourse, setText, setupHttp, token } from './helpers.ts'

let t: Awaited<ReturnType<typeof setupHttp>>
before(async () => (t = await setupHttp()))
after(() => t.close())

function openWs(url: string) {
  const ws = new WebSocket(url)
  const queue: any[] = []
  const waiters: (() => void)[] = []
  ws.on('message', data => {
    queue.push(JSON.parse(String(data)))
    waiters.splice(0).forEach(w => w())
  })
  const opened = new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve())
    ws.once('error', reject)
  })
  const next = async (predicate: (m: any) => boolean) => {
    const deadline = Date.now() + 5000
    for (;;) {
      const idx = queue.findIndex(predicate)
      if (idx >= 0) return queue.splice(idx, 1)[0]
      if (Date.now() > deadline) throw new Error(`Timed out; got: ${JSON.stringify(queue)}`)
      await new Promise<void>(resolve => {
        const timer = setTimeout(resolve, 100)
        waiters.push(() => { clearTimeout(timer); resolve() })
      })
    }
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
  return { send, next, close }
}

it('saves a person edit via a person-only edit token, broadcasts live, blocks AI forgery and survives undo_run', async () => {
  const ann = 'user_card_edit_ann'
  const bob = 'user_card_edit_bob'
  const ai = (await t.connect(ann, 'Claude')).tokens.access_token

  // Claude creates course A and starts a run on it; Ann also owns course B.
  const madeA = await t.call('POST', '/api/courses', ai, { course: sampleCourse('card-edit-a') }, { 'x-syntax-run': 'run-card-1' })
  assert.equal(madeA.status, 201)
  const idA = madeA.body.id as string
  const madeB = await t.call('POST', '/api/courses', ann, { course: sampleCourse('card-edit-b') })
  const idB = madeB.body.id as string

  // AI token CANNOT mint a person edit token (403); stranger gets 404.
  assert.equal((await t.call('POST', `/api/courses/${idA}/edit-token`, ai)).status, 403)
  assert.equal((await t.call('POST', `/api/courses/${idA}/edit-token`, bob)).status, 404)

  // Signed-in person mints a short-lived spe_ token scoped to course A.
  const minted = await t.call('POST', `/api/courses/${idA}/edit-token`, ann)
  assert.equal(minted.status, 200)
  const editToken = minted.body.token as string
  assert.match(editToken, /^spe_/)
  assert.equal(minted.body.opsUrl, `${t.base}/api/courses/${idA}/ops`)

  // Sandboxed MCP App iframes (origin null or host sandbox) pass CORS preflight on /ops only.
  const preflight = await fetch(`${t.base}/api/courses/${idA}/ops`, {
    method: 'OPTIONS',
    headers: { Origin: 'https://sandbox.claudemcpcontent.com', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization,content-type' },
  })
  assert.equal(preflight.headers.get('access-control-allow-origin'), '*')

  // spe_ token is refused on another course, on publish, on connections, on edit-token, and on /mcp.
  assert.equal((await t.call('POST', `/api/courses/${idB}/ops`, editToken, { ops: [setText('steeper', 'compare', 'No')] })).status, 403)
  assert.equal((await t.call('POST', `/api/courses/${idA}/publish`, editToken, {})).status, 403)
  assert.equal((await t.call('GET', '/api/connections', editToken)).status, 403)
  assert.equal((await t.call('POST', `/api/courses/${idA}/edit-token`, editToken)).status, 403)
  assert.equal((await t.call('POST', '/mcp', editToken, {})).status, 403)

  // Watch course A live as Create would.
  const ws = openWs(t.wsUrl)
  try {
    await ws.send({ type: 'hello', token: await token(ann), courseId: idA, since: 1 })
    await ws.next(m => m.type === 'ready')

    // Person edits words in the card using the spe_ token -> lands as actor.kind = 'person', no runId.
    const saved = await t.call('POST', `/api/courses/${idA}/ops`, editToken, {
      baseVersion: 1,
      ops: [setText('steeper', 'compare', 'Person words from card')],
      summary: 'Edited in card',
    })
    assert.equal(saved.status, 200)
    assert.equal(saved.body.version, 2)
    assert.equal(saved.body.change.actor.kind, 'person')
    assert.equal(saved.body.change.actor.id, ann)
    assert.equal(saved.body.change.actor.runId, undefined)
    assert.equal(saved.body.change.actor.connectionId, undefined)

    // Create's live room hears the person's change immediately.
    const liveChange = await ws.next(m => m.type === 'change' && m.version === 2)
    assert.equal(liveChange.actor.kind, 'person')

    // AI sending stale baseVersion 1 gets 409 stale_version, so it cannot silently overwrite the person's edit.
    const stale = await t.call('POST', `/api/courses/${idA}/ops`, ai, {
      baseVersion: 1,
      ops: [setText('rise-over-run', 'intro', 'AI edit')],
    }, { 'x-syntax-run': 'run-card-1' })
    assert.equal(stale.status, 409)
    assert.equal(stale.body.code, 'stale_version')

    // AI re-reads and edits a different page at baseVersion 2: person's words stay intact.
    const aiEdit = await t.call('POST', `/api/courses/${idA}/ops`, ai, {
      baseVersion: 2,
      ops: [setText('rise-over-run', 'intro', 'AI intro edit')],
    }, { 'x-syntax-run': 'run-card-1' })
    assert.equal(aiEdit.status, 200)

    // Undoing the AI's run refuses to delete the course because the person added work; person's words survive!
    const undone = await t.call('POST', '/api/runs/run-card-1/undo', ann)
    assert.equal(undone.status, 200)
    assert.equal(undone.body.kept.length, 1)
    const final = (await t.call('GET', `/api/courses/${idA}`, ann)).body
    assert.equal(final.course.lessons[1].pages[0].input.body, 'Person words from card')
  } finally {
    await ws.close()
  }
})
