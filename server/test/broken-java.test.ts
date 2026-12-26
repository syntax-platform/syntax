import assert from 'node:assert/strict'
import { syncBuiltinESMExports } from 'node:module'
import { test } from 'node:test'
import threads from 'node:worker_threads'
import { rulesOf } from '@syntax-platform/course/languages'
import { keyOf } from '@syntax-platform/course/plan'
import { setup } from './helpers.ts'

test('when the compiler itself breaks, an AI is asked to try again, and the lesson is not kept', async t => {
  const { Worker } = threads
  const swap = (one: typeof Worker) => { threads.Worker = one; syncBuiltinESMExports() }
  swap(class extends Worker {
    constructor(file: string | URL, options?: ConstructorParameters<typeof Worker>[1]) {
      super(String(file).endsWith('apart-thread.js') ? new URL('./broken-java.mjs', import.meta.url) : file, options)
    }
  })
  t.after(() => swap(Worker))
  const said = t.mock.method(console, 'error', () => undefined)
  const { call, connect, close } = await setup()
  const as = (await connect('u1', 'Claude', { channel: 'beta' })).tokens.access_token as string
  const { body: kept } = await call('POST', '/api/plans', as, {
    subject: 'code', topic: 'Java', learner: 'has never written code', level: 'beginner', key: keyOf('code', 'beginner'), name: 'First Java', goal: 'Write a small till that adds up a sale.',
    lessons: [{ name: 'Give It Back', can: 'finish a method that gives a number back', asks: 'How does a number come back?', teach: '`return` hands it to the line that called', by: 'workspace: finish a method that adds up tickets', trap: 'counting from more than 5', words: [{ word: 'return', means: 'hands a value back' }] }],
  })
  assert.ok(kept.courseId, JSON.stringify(kept))
  const { status, body } = await call('POST', `/api/plans/${kept.courseId}/lessons`, as, { lessonId: 'give-it-back', pages: [{ kind: 'workspace', input: rulesOf('java').sample }] })
  assert.equal(status, 422, JSON.stringify(body))
  assert.equal(body.error, 'This lesson could not be checked just now. Try again in a minute.')
  assert.deepEqual(body.problems.map(({ code }: { code: string }) => code), ['work-not-checked'])
  assert.match(body.next, /as it is/)
  assert.doesNotMatch(JSON.stringify(body), /RangeError|out of bounds/)
  assert.deepEqual((await call('GET', '/api/courses', as)).body.courses, [])
  assert.match(String(said.mock.calls[0]?.arguments[0]?.cause), /array element access out of bounds/)
  await close()
})
