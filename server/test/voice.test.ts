import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test } from 'node:test'
import { aloud, saidOf } from '@syntax-platform/course/aloud'
import { startVoice } from '../src/voice.ts'
import { setup } from './helpers.ts'

const course = (body: string) => ({
  schemaVersion: 1, kind: 'course', id: 'halves', name: 'Halves',
  lessons: [{ id: 'one', name: 'One', pages: [
    { id: 'says', kind: 'text', input: { body } },
    { id: 'asks', kind: 'choose-one', input: { prompt: 'What is half of $4x$?', choices: [{ id: 'a', label: '$2x$' }, { id: 'b', label: '$8x$', hint: 'That is twice as much.' }], answer: 'a', why: 'Half of four is two.' } },
  ] }],
})
const saids = (text: string) => aloud(text).map(saidOf)

/** A voice that says how often it was asked, and may be out of order. */
async function voice() {
  const asked: string[] = []
  const state = { broken: false }
  const server = createServer((req, res) => {
    let body = ''
    req.on('data', part => { body += part }).on('end', () => {
      if (state.broken) return res.writeHead(500).end('no')
      const { words } = JSON.parse(body) as { words: string[] }
      asked.push(words.join('\n'))
      res.end(JSON.stringify({ audio: Buffer.from(words.join(' ')).toString('base64'), words: words.map((_, n) => [n, n + 1]), mouth: '0099' }))
    })
  })
  await new Promise<void>(ok => server.listen(0, '127.0.0.1', ok))
  return { asked, state, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => server.close() }
}
const until = async (done: () => Promise<boolean> | boolean) => {
  for (let tries = 0; tries < 60; tries++) { if (await done()) return; await new Promise(ok => setTimeout(ok, 100)) }
  assert.fail('It never happened.')
}

test('a course gets its recordings by itself, each sentence once, and a page is whole without them', async () => {
  const { call, db, close, app } = await setup()
  const speaker = await voice()
  const stop = startVoice(db, speaker.url)
  try {
    const first = 'Cut a cake in two. Each part is a half.'
    const ask = (sentences: string[]) => call('POST', '/api/voice', undefined, { sentences })
    assert.deepEqual((await ask(saids(first))).body.recordings, [null, null])

    const made = await call('POST', '/api/courses', 'user_a', { course: course(first) })
    assert.equal(made.status, 201, JSON.stringify(made.body))
    await until(async () => (await ask(saids(first))).body.recordings.every(Boolean))
    const all = [...saids('What is half of $4x$?'), ...saids('Half of four is two.'), ...saids('That is twice as much.'), ...saids('Correct.')]
    await until(async () => (await ask(all)).body.recordings.every(Boolean))

    const [one] = (await ask(saids(first))).body.recordings
    assert.deepEqual([one.words.length, one.mouth], [5, '0099'])
    const sound = await app.request(`/api/voice/${one.id}`)
    assert.equal(sound.headers.get('content-type'), 'audio/mp4')
    assert.match(sound.headers.get('cache-control') ?? '', /immutable/)
    assert.equal(await sound.text(), 'Cut a cake in two.')

    // Only what is new is said again.
    const before = speaker.asked.length
    const edit = await call('POST', `/api/courses/${made.body.id}/ops`, 'user_a', { ops: [{ op: 'page.set', args: { lessonId: 'one', pageId: 'says', input: { body: 'Cut a cake in two. Both parts are as big.' } } }], baseVersion: 1 })
    assert.equal(edit.status, 200, JSON.stringify(edit.body))
    await until(async () => (await ask(saids('Both parts are as big.'))).body.recordings.every(Boolean))
    assert.deepEqual(speaker.asked.slice(before), saids('Both parts are as big.'))
  } finally {
    stop(); speaker.close(); await close()
  }
})

test('a voice that fails changes nothing for the course, and a stranger learns nothing', async () => {
  const { call, db, close } = await setup()
  const speaker = await voice()
  speaker.state.broken = true
  const stop = startVoice(db, speaker.url)
  try {
    const made = await call('POST', '/api/courses', 'user_a', { course: course('It stands here.') })
    assert.equal(made.status, 201)
    await new Promise(ok => setTimeout(ok, 2200))
    assert.equal((await call('GET', `/api/courses/${made.body.id}`, 'user_a')).status, 200)
    assert.deepEqual((await call('POST', '/api/voice', undefined, { sentences: saids('It stands here.') })).body.recordings, [null])
    assert.equal((await call('POST', '/api/voice', undefined, { sentences: 'all' })).status, 400)
    assert.equal((await call('GET', `/api/voice/${'0'.repeat(32)}`)).status, 404)
  } finally {
    stop(); speaker.close(); await close()
  }
})
