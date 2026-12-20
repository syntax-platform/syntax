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
  const next = async (predicate: (m: any) => boolean, label = 'message') => {
    const deadline = Date.now() + 5000
    for (;;) {
      const idx = queue.findIndex(predicate)
      if (idx >= 0) return queue.splice(idx, 1)[0]
      if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}; got: ${JSON.stringify(queue)}`)
      await new Promise<void>(resolve => {
        const timer = setTimeout(resolve, 200)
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

it('announces run progress with lesson and page, finish, unpublish and disconnect over real WebSockets without polling', async () => {
  const ann = 'user_live_runs_ann'
  await t.call('PUT', '/api/maker', ann, { displayName: 'Ann' })
  const made = await t.call('POST', '/api/courses', ann, { course: sampleCourse('live-run-1') })
  const courseId = made.body.id as string
  const ai = await t.connect(ann, 'Claude')

  const courseWs = openWs(t.wsUrl)
  const accountWs = openWs(t.wsUrl)
  try {
    const jwt = await token(ann)
    await courseWs.send({ type: 'hello', token: jwt, courseId, since: 1 })
    const courseReady = await courseWs.next(m => m.type === 'ready', 'course ready')
    assert.deepEqual(courseReady.runs, [])

    await accountWs.send({ type: 'hello', token: jwt, scope: 'account' })
    const accountReady = await accountWs.next(m => m.type === 'ready', 'account ready')
    assert.deepEqual(accountReady.runs, [])

    // AI edits a page during a run -> both rooms hear `run` with lessonId & pageId and course room hears `change`.
    const edit = await t.call('POST', `/api/courses/${courseId}/ops`, ai.tokens.access_token, {
      ops: [setText('steeper', 'compare', 'Live progress')],
      summary: 'Updated steeper page',
    }, { 'x-syntax-run': 'run-live-1' })
    assert.equal(edit.status, 200)

    const courseRun = await courseWs.next(m => m.type === 'run' && m.run.id === 'run-live-1', 'course run working')
    assert.equal(courseRun.run.status, 'working')
    assert.equal(courseRun.run.lessonId, 'steeper')
    assert.equal(courseRun.run.pageId, 'compare')
    assert.equal(courseRun.run.aiName, 'Claude')

    const accountRun = await accountWs.next(m => m.type === 'run' && m.run.id === 'run-live-1', 'account run working')
    assert.equal(accountRun.run.courseId, courseId)
    assert.equal(accountRun.run.lessonId, 'steeper')
    assert.equal(accountRun.run.pageId, 'compare')

    const courseChange = await courseWs.next(m => m.type === 'change' && m.version === 2, 'course change')
    assert.equal(courseChange.actor.aiName, 'Claude')

    // GET /api/runs?status=working lists the active run across courses.
    const workingRuns = await t.call('GET', '/api/runs?status=working', ann)
    assert.equal(workingRuns.status, 200)
    assert.equal(workingRuns.body.runs.length, 1)
    assert.equal(workingRuns.body.runs[0].id, 'run-live-1')

    // Finish the run -> both rooms hear `finished`.
    await t.call('PUT', `/api/courses/${courseId}/runs/run-live-1`, ai.tokens.access_token, {
      status: 'finished',
      summary: 'Finished updating steeper',
    }, { 'x-syntax-run': 'run-live-1' })
    const finished = await courseWs.next(m => m.type === 'run' && m.run.status === 'finished', 'course run finished')
    assert.equal(finished.run.summary, 'Finished updating steeper')

    // Publish and unpublish announce live.
    await t.call('POST', `/api/courses/${courseId}/publish`, ann, {})
    const pub = await courseWs.next(m => m.type === 'published', 'published')
    assert.deepEqual([pub.version, pub.number], [2, 1])
    await t.call('POST', `/api/courses/${courseId}/unpublish`, ann)
    await courseWs.next(m => m.type === 'unpublished', 'unpublished')

    // Start a second run, then disconnect Claude -> account room hears run `stopped` and `connection_revoked`.
    await t.call('PUT', `/api/courses/${courseId}/runs/run-live-2`, ai.tokens.access_token, {
      status: 'working',
      lessonId: 'rise-over-run',
      pageId: 'intro',
    }, { 'x-syntax-run': 'run-live-2' })
    const conns = await t.call('GET', '/api/connections', ann)
    const connId = conns.body.connections[0].id as string
    await t.call('DELETE', `/api/connections/${connId}`, ann)

    const stopped = await accountWs.next(m => m.type === 'run' && m.run.id === 'run-live-2' && m.run.status === 'stopped', 'run stopped on disconnect')
    assert.equal(stopped.run.status, 'stopped')
    const revoked = await accountWs.next(m => m.type === 'connection_revoked', 'connection_revoked')
    assert.equal(revoked.connectionId, connId)
  } finally {
    await courseWs.close()
    await accountWs.close()
  }
})
