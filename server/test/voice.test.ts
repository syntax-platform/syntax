import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test } from 'node:test'
import { sql } from 'drizzle-orm'
import { aloud, saidOf } from '@syntax-platform/course/aloud'
import { sounds } from '../src/db/schema.ts'
import { Voice } from '../src/voice.ts'
import { setup } from './helpers.ts'

const page = (id: string, body: string) => ({ id, kind: 'text', input: { body } })
const asks = { id: 'asks', kind: 'choose-one', input: { prompt: 'What is half of $4x$?', choices: [{ id: 'a', label: '$2x$' }, { id: 'b', label: '$8x$', hint: 'That is twice as much.' }], answer: 'a', why: 'Half of four is two.' } }
const course = (body: string, second = 'The second lesson.') => ({
  schemaVersion: 1, kind: 'course', id: 'halves', name: 'Halves',
  lessons: [{ id: 'one', name: 'One', pages: [page('says', body), asks] }, { id: 'two', name: 'Two', pages: [page('more', second), { ...asks, id: 'again' }] }],
})
const saids = (text: string) => aloud(text).map(saidOf)

/** A voice that says what it was asked for, and may be slow or out of order. */
async function speaker() {
  const asked: string[] = []
  const state = { broken: false, cannot: '', ms: 0, wakes: false }
  const server = createServer((req, res) => {
    if (req.method === 'GET') return res.writeHead(state.wakes ? 503 : 200).end('{}')
    let body = ''
    req.on('data', part => { body += part }).on('end', () => {
      if (state.broken || (state.cannot && body.includes(state.cannot))) return res.writeHead(500).end('no')
      const { words } = JSON.parse(body) as { words: string[] }
      asked.push(words.join(' '))
      setTimeout(() => res.end(JSON.stringify({ audio: Buffer.from(words.join(' ')).toString('base64'), words: words.map((_, n) => [n, n + 1]), mouth: '0099' })), state.ms)
    })
  })
  await new Promise<void>(ok => server.listen(0, '127.0.0.1', ok))
  const { port } = server.address() as AddressInfo
  const goes = () => new Promise<void>(ok => { server.close(() => ok()); server.closeAllConnections() })
  const comes = () => new Promise<void>(ok => server.listen(port, '127.0.0.1', ok))
  return { asked, state, goes, comes, url: `http://127.0.0.1:${port}`, close: () => { server.closeAllConnections(); server.close() } }
}
const until = async (done: () => Promise<boolean> | boolean) => {
  for (let tries = 0; tries < 80; tries++) { if (await done()) return; await new Promise(ok => setTimeout(ok, 50)) }
  assert.fail('It never happened.')
}
async function speaking() {
  const voice = await speaker()
  const t = await setup(undefined, voice.url)
  const ask = async (sentences: string[], as?: string, more: object = {}) => (await t.call('POST', '/api/voice', as, { sentences, ...more })).body as { recordings: ({ id: string; words: unknown[]; mouth: string } | null)[]; more: boolean }
  return { ...t, voice, ask, close: async () => { await t.close(); voice.close() } }
}

test('a course gets all its sound by itself, the first lesson first, and only what is new after a change', async () => {
  const { call, app, voice, ask, close } = await speaking()
  try {
    const first = 'Cut a cake in two. Each part is a half.'
    assert.deepEqual(await ask(saids(first)), { recordings: [null, null], more: false })
    const made = await call('POST', '/api/courses', 'user_a', { course: course(first) })
    assert.equal(made.status, 201, JSON.stringify(made.body))
    const all = [...saids(first), ...saids('Half of four is two. That is twice as much.'), ...saids("That's correct."), ...saids('The second lesson.')]
    await until(async () => (await ask(all)).recordings.every(Boolean))
    assert.ok(voice.asked.indexOf('Each part is a half.') < voice.asked.indexOf('The second lesson.'))
    assert.equal(new Set(voice.asked).size, voice.asked.length)
    // A question is the learner's own to read.
    assert.ok(!voice.asked.some(one => one.includes('What is half')))

    const [one] = (await ask(saids(first))).recordings
    assert.deepEqual([one!.words.length, one!.mouth], [5, '0099'])
    const sound = await app.request(`/api/voice/${one!.id}`)
    assert.equal(sound.headers.get('content-type'), 'audio/mp4')
    assert.match(sound.headers.get('cache-control') ?? '', /immutable/)
    assert.equal(await sound.text(), 'Cut a cake in two.')

    await until(() => voice.asked.includes("That's not it."))
    await new Promise(ok => setTimeout(ok, 100))
    const before = voice.asked.length
    const edit = await call('POST', `/api/courses/${made.body.id}/ops`, 'user_a', { ops: [{ op: 'page.set', args: { lessonId: 'one', pageId: 'says', input: { body: 'Cut a cake in two. Both parts are as big.' } } }], baseVersion: 1 })
    assert.equal(edit.status, 200, JSON.stringify(edit.body))
    await until(async () => (await ask(saids('Both parts are as big.'))).recordings.every(Boolean))
    assert.deepEqual(voice.asked.slice(before), ['Both parts are as big.'])
  } finally { await close() }
})

test('a sentence nobody has said is made when it is asked for, and the answer waits for the first', async () => {
  const { voice, ask, close } = await speaking()
  voice.state.ms = 60
  try {
    const all = ['One.', 'Two.', 'Three.']
    const first = await ask(all, 'user_a')
    assert.deepEqual([first.recordings.map(Boolean), first.more], [[true, false, false], true])
    const second = await ask(all.slice(1), 'user_a')
    assert.deepEqual([second.recordings.map(Boolean), second.more], [[true, false], true])
    const third = await ask(all.slice(2), 'user_a')
    assert.deepEqual([third.recordings.map(Boolean), third.more], [[true], false])
  } finally { await close() }
})

test('the page in front of somebody comes before the next one, and that before a course just saved', async () => {
  const { voice, ask, close } = await speaking()
  voice.state.ms = 300
  try {
    const next = await ask(['Next one.', 'Next two.'], 'user_a', { ahead: true })
    assert.deepEqual(next, { recordings: [null, null], more: true })
    await until(() => voice.asked.length === 1)
    await ask(['Here one.', 'Here two.'], 'user_b')
    await until(() => voice.asked.length === 4)
    assert.deepEqual(voice.asked, ['Next one.', 'Here one.', 'Here two.', 'Next two.'])
  } finally { await close() }
})

test('making costs, so a stranger has only what a published course says, and nobody has more than an hour holds', async () => {
  const { call, voice, ask, close } = await speaking()
  try {
    const secret = 'Nobody published this.'
    assert.deepEqual(await ask(saids(secret)), { recordings: [null], more: false })
    const made = await call('POST', '/api/courses', 'user_a', { course: course('Some of it is here.') })
    const { id } = made.body
    await until(() => voice.asked.includes('Some of it is here.'))
    assert.equal((await ask(['Anything.'], undefined, { courseId: id })).more, false)
    await call('PUT', '/api/maker', 'user_a', { displayName: 'Ann' })
    const release = await call('POST', `/api/courses/${id}/publish`, 'user_a', { version: 1 })
    assert.equal(release.status, 200, JSON.stringify(release.body))
    assert.equal((await ask(['Anything.'], undefined, { courseId: id })).more, false)

    const many = (n: number) => Array.from({ length: 100 }, (_, i) => `Number ${n} ${i}.`)
    for (let n = 0; n < 4; n++) assert.equal((await ask(many(n), 'user_b', { ahead: true })).more, true)
    assert.equal((await ask(['One too many.'], 'user_b')).more, false)
    assert.ok((await ask(['Mine.'], 'user_c')).recordings[0])
  } finally { await close() }
})

test('a stranger has a sentence of a published course made when it is gone', async () => {
  const { call, db, voice, ask, close } = await speaking()
  try {
    const { body: { id } } = await call('POST', '/api/courses', 'user_a', { course: course('Some of it is here.') })
    await call('PUT', '/api/maker', 'user_a', { displayName: 'Ann' })
    await call('POST', `/api/courses/${id}/publish`, 'user_a', { version: 1 })
    await until(() => voice.asked.includes("That's not it."))
    await new Promise(ok => setTimeout(ok, 100))
    await db.execute(sql`delete from sounds`)
    assert.ok((await ask(saids('Some of it is here.'), undefined, { courseId: id })).recordings[0])
  } finally { await close() }
})

test('what nobody asked for in two months is removed, and what is asked for stays', async () => {
  const { db, voice, ask, close } = await speaking()
  try {
    await ask(['Old.'], 'user_a'); await ask(['Used.'], 'user_a')
    await db.execute(sql`update sounds set asked_at = now() - interval '61 days'`)
    await ask(['Used.'])
    const other = new Voice(db, voice.url)
    // Asking keeps a sentence, so the wait counts them and asks for none.
    await until(async () => (await db.select({ id: sounds.id }).from(sounds)).length === 1)
    other.stop()
    assert.ok(!(await ask(['Old.'])).recordings[0])
    assert.ok((await ask(['Used.'])).recordings[0])
  } finally { await close() }
})

test('a voice that fails holds nobody up, and goes on when it is back', async () => {
  const { call, voice, ask, close } = await speaking()
  voice.state.broken = true
  try {
    const made = await call('POST', '/api/courses', 'user_a', { course: course('It stands here.') })
    assert.equal((await call('GET', `/api/courses/${made.body.id}`, 'user_a')).status, 200)
    const waiting = ask(['Back soon.'], 'user_a')
    await until(async () => (await ask(['Never mind.'])).more === false)
    voice.state.broken = false
    assert.ok((await waiting).recordings[0])
    assert.equal((await call('POST', '/api/voice', undefined, { sentences: 'all' })).status, 400)
    assert.equal((await call('GET', `/api/voice/${'0'.repeat(32)}`)).status, 404)
  } finally { await close() }
})

test('a voice that sleeps is waited for while it wakes, and says every sentence once it is there', async () => {
  const { voice, ask, close } = await speaking()
  try {
    await voice.goes()
    // Nobody is held longer than usual, and told to ask again.
    assert.deepEqual(await ask(['First.', 'Second.'], 'user_a'), { recordings: [null, null], more: true })
    await voice.comes()
    assert.ok((await ask(['First.', 'Second.'], 'user_a')).recordings[0])
  } finally { await close() }
})

test('the page somebody opens while the voice wakes is said before what was asked ahead', async () => {
  const { voice, ask, close } = await speaking()
  voice.state.wakes = true
  try {
    await ask(['Next one.', 'Next two.'], 'user_a', { ahead: true })
    await new Promise(ok => setTimeout(ok, 100))
    const here = ask(['Here one.'], 'user_a')
    await new Promise(ok => setTimeout(ok, 100))
    assert.deepEqual(voice.asked, [])
    voice.state.wakes = false
    assert.ok((await here).recordings[0])
    await until(() => voice.asked.length === 3)
    assert.deepEqual(voice.asked, ['Here one.', 'Next one.', 'Next two.'])
  } finally { await close() }
})

test('a sentence the voice cannot say keeps nobody from the others', async () => {
  const { voice, ask, close } = await speaking()
  voice.state.cannot = 'Mute'
  try {
    await until(async () => { await ask(['Mute.'], 'user_a', { ahead: true }); return !(await ask(['Mute.'], 'user_a', { ahead: true })).more })
    await new Promise(ok => setTimeout(ok, 4100))
    voice.state.ms = 200
    const both = await ask(['Mute.', 'Spoken.'], 'user_a')
    assert.deepEqual([both.recordings.map(Boolean), both.more], [[false, true], false])
  } finally { await close() }
})
