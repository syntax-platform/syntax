// End-to-end story against a real HTTP + WebSocket server:
// two accounts, one AI each, make, watch live, publish, unpublish, take back, restore, disconnect.
// Run with: node server/scripts/play-story.ts
import assert from 'node:assert/strict'
import WebSocket from 'ws'
import { ADMIN, sampleCourse, setText, setupHttp, token } from '../test/helpers.ts'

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
  const next = async (predicate: (m: any) => boolean, label: string) => {
    const deadline = Date.now() + 5000
    for (;;) {
      const idx = queue.findIndex(predicate)
      if (idx >= 0) return queue.splice(idx, 1)[0]
      if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}`)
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

const t = await setupHttp()
try {
  const ann = 'user_story_ann'
  const bob = 'user_story_bob'
  const syntax = 'user_story_syntax'

  // 1. Two accounts set maker names; only Syntax gets the official check mark.
  const annMaker = (await t.call('PUT', '/api/maker', ann, { displayName: 'Ann' })).body
  const bobMaker = (await t.call('PUT', '/api/maker', bob, { displayName: 'Bob' })).body
  await t.call('PUT', '/api/maker', syntax, { displayName: 'Syntax Team' })
  await t.call('PUT', `/api/makers/${syntax}/official`, ADMIN, { official: true })
  const syntaxMaker = (await t.call('PUT', '/api/maker', syntax, { displayName: 'Syntax' })).body
  assert.equal(annMaker.official, false)
  assert.equal(bobMaker.official, false)
  assert.equal(syntaxMaker.official, true)
  console.log('1. Accounts ready: Ann, Bob (unofficial), Syntax (official check).')

  // 2. One AI connection each: Claude for Ann, ChatGPT for Bob.
  const claude = await t.connect(ann, 'Claude')
  const chatgpt = await t.connect(bob, 'ChatGPT')
  console.log('2. Connected Claude (Ann) and ChatGPT (Bob) via OAuth 2.1 + PKCE.')

  // 3. Ann watches her account live with zero polling; Claude makes and edits a course in run-1.
  const annAccountWs = openWs(t.wsUrl)
  const annJwt = await token(ann)
  await annAccountWs.send({ type: 'hello', token: annJwt, scope: 'account' })
  await annAccountWs.next(m => m.type === 'ready', 'account ready')

  const annCreated = await t.call('POST', '/api/courses', claude.tokens.access_token, {
    course: { ...sampleCourse('story-slopes'), name: 'Ann Slopes', author: 'Syntax' },
  }, { 'x-syntax-run': 'run-ann-1' })
  assert.equal(annCreated.status, 201)
  const annCourseId = annCreated.body.id as string

  // Bob's ChatGPT makes a course with the exact same short id: isolated.
  const bobCreated = await t.call('POST', '/api/courses', chatgpt.tokens.access_token, {
    course: { ...sampleCourse('story-slopes'), name: 'Bob Slopes' },
  }, { 'x-syntax-run': 'run-bob-1' })
  assert.equal(bobCreated.status, 201)
  assert.equal((await t.call('GET', `/api/courses/${bobCreated.body.id}`, ann)).status, 404)

  const annCourseWs = openWs(t.wsUrl)
  await annCourseWs.send({ type: 'hello', token: annJwt, courseId: annCourseId, since: 1 })
  await annCourseWs.next(m => m.type === 'ready', 'course ready')

  await t.call('POST', `/api/courses/${annCourseId}/ops`, claude.tokens.access_token, {
    ops: [setText('steeper', 'compare', 'Written live by Claude.')],
    summary: 'Wrote steeper comparison',
  }, { 'x-syntax-run': 'run-ann-1' })
  const liveRun = await annCourseWs.next(m => m.type === 'run' && m.run.lessonId === 'steeper', 'live run')
  assert.equal(liveRun.run.pageId, 'compare')
  assert.equal(liveRun.run.status, 'working')
  await annCourseWs.next(m => m.type === 'change' && m.version === 2, 'live change')
  await t.call('PUT', `/api/courses/${annCourseId}/runs/run-ann-1`, claude.tokens.access_token, {
    status: 'finished',
    summary: 'Finished Ann Slopes',
  }, { 'x-syntax-run': 'run-ann-1' })
  await annCourseWs.next(m => m.type === 'run' && m.run.status === 'finished', 'live run finished')
  console.log('3. Claude built Ann Slopes and Bob/ChatGPT built Bob Slopes; live room announced place and finish.')

  // 4. Only Ann can publish; Claude is refused. Public profile shows Ann (official: false), never document.author.
  assert.equal((await t.call('POST', `/api/courses/${annCourseId}/publish`, claude.tokens.access_token, {})).status, 403)
  const pub = await t.call('POST', `/api/courses/${annCourseId}/publish`, ann, { note: 'First release' })
  assert.equal(pub.status, 200)
  await annCourseWs.next(m => m.type === 'published', 'live published')
  const profile = (await t.call('GET', `/api/makers/${annMaker.id}`)).body
  assert.equal(profile.maker.name, 'Ann')
  assert.equal(profile.maker.official, false)
  assert.equal(profile.courses.length, 1)
  console.log('4. Claude refused publish (403); Ann published and public profile lists Ann Slopes under Ann.')

  // 5. Ann unpublishes -> hidden from public profile and release route.
  assert.equal((await t.call('POST', `/api/courses/${annCourseId}/unpublish`, ann)).status, 200)
  await annCourseWs.next(m => m.type === 'unpublished', 'live unpublished')
  assert.equal((await t.call('GET', `/api/makers/${annMaker.id}`)).body.courses.length, 0)
  assert.equal((await t.call('GET', `/api/published/course/${annCourseId}`)).status, 404)
  console.log('5. Ann unpublished; public profile is now empty and live room announced unpublished.')

  // 6. Ann takes back Claude's run -> course goes to Removed, then Ann restores it.
  const undone = await t.call('POST', '/api/runs/run-ann-1/undo', ann)
  assert.equal(undone.status, 200)
  assert.equal(undone.body.undone.length, 1)
  assert.equal((await t.call('GET', `/api/courses/${annCourseId}`, ann)).status, 404)
  assert.equal((await t.call('POST', `/api/courses/${annCourseId}/restore`, ann)).status, 200)
  assert.equal((await t.call('GET', `/api/courses/${annCourseId}`, ann)).status, 200)
  console.log('6. Ann took back Claude run (moved to Removed) and restored the course.')

  // 7. Claude starts a second run; Ann disconnects Claude -> run stops and token is refused at once.
  await t.call('PUT', `/api/courses/${annCourseId}/runs/run-ann-2`, claude.tokens.access_token, {
    status: 'working',
    lessonId: 'rise-over-run',
    pageId: 'intro',
  }, { 'x-syntax-run': 'run-ann-2' })
  const conns = (await t.call('GET', '/api/connections', ann)).body.connections
  assert.equal(conns.length, 1)
  await t.call('DELETE', `/api/connections/${conns[0].id}`, ann)
  await annAccountWs.next(m => m.type === 'run' && m.run.id === 'run-ann-2' && m.run.status === 'stopped', 'stopped on disconnect')
  await annAccountWs.next(m => m.type === 'connection_revoked' && m.connectionId === conns[0].id, 'connection revoked')
  assert.equal((await t.call('POST', `/api/courses/${annCourseId}/ops`, claude.tokens.access_token, {
    ops: [setText('steeper', 'compare', 'After disconnect')],
  })).status, 401)
  console.log('7. Ann disconnected Claude; active run stopped immediately, live room notified, token refused (401).')

  await annCourseWs.close()
  await annAccountWs.close()
  console.log('ALL STORY CHECKS PASSED.')
} finally {
  await t.close()
}
