import assert from 'node:assert/strict'
import { test } from 'node:test'
import { keyOf } from '@syntax-platform/course/plan'
import { setup } from './helpers.ts'

const text = (body: string) => ({ kind: 'text', input: { body } })
const ask = (label: string) => ({ kind: 'choose-one', input: { prompt: `What does \`print("${label}")\` show?`, choices: [{ id: 'a', label }, { id: 'b', label: `"${label}"`, hint: 'The quotes only mark where the text starts and stops.' }], answer: 'a', why: 'Only what is between the quotes shows.' } })
const order = { kind: 'put-in-order', input: { prompt: 'Print them from A to C.', items: ['Ana', 'Ben', 'Cat'].map(name => ({ id: name.toLowerCase(), label: `print("${name}")` })), why: 'Lines run from top to bottom.' } }
const gaps = { kind: 'fill-gaps', input: { prompt: 'Print Hi.', language: 'python', text: '___("Hi")', answers: ['print'], extra: ['say'], mistakes: [{ put: 'say', say: 'Python has no `say`. The word that shows text is `print`.' }] } }
const pages = [text('`print` shows a line of text.'), ask('Hi'), text('Lines run in turn, from the top.'), order, gaps]
const base = { subject: 'code', topic: 'Python', learner: 'has never written code' }
const plan = { ...base, key: keyOf('code'), name: 'First Python', goal: 'Write a small program that talks back.', lessons: ['Make It Talk', 'Say Two Things'].map(name => ({ name, can: 'print a message', teach: 'print and quotes', words: [] })) }

async function ai() {
  const t = await setup()
  const { tokens } = await t.connect('u1')
  const as = tokens.access_token as string
  return { ...t, as, send: (path: string, body: unknown, who = as) => t.call('POST', path, who, body) }
}

test('a course is planned, then written a lesson at a time, each answer saying what is next', async () => {
  const { send, call, as, close } = await ai()
  const first = await send('/api/plans', base)
  assert.equal(first.body.courseId, null)
  assert.match(first.body.text, /# Teach code[\s\S]*# Python/)
  // Lessons sent before the teaching was read come back with it, and nothing is kept.
  assert.equal((await send('/api/plans', { ...plan, key: undefined })).body.courseId, null)

  const { body: kept } = await send('/api/plans', plan)
  assert.match(kept.text, /lessonId "make-it-talk"/)
  // A plan is not a course yet: nobody sees an empty one.
  assert.deepEqual((await call('GET', '/api/courses', as)).body.courses, [])

  const lessons = `/api/plans/${kept.courseId}/lessons`
  assert.match((await send(lessons, { lessonId: 'nothing', pages })).body.error, /The next one is "make-it-talk"/)
  const one = await send(lessons, { lessonId: 'make-it-talk', pages })
  assert.equal(one.status, 200, JSON.stringify(one.body))
  assert.match(one.body.text, /1 of 2 lessons made[\s\S]*say-two-things/)
  assert.match((await send(lessons, { lessonId: 'make-it-talk', pages })).body.error, /edit_course/)
  const same = await send(lessons, { lessonId: 'say-two-things', pages })
  assert.equal(same.status, 422)
  assert.equal(same.body.problems[0].code, 'same-shape')
  const two = await send(lessons, { lessonId: 'say-two-things', pages: [...pages, text('That is all you need to make a program talk.')] })
  assert.match(two.body.text, /Every planned lesson is made/)

  const { body: read } = await call('GET', `/api/courses/${kept.courseId}`, as)
  assert.deepEqual(read.course.lessons.map((lesson: any) => [lesson.id, lesson.pages.length]), [['make-it-talk', 5], ['say-two-things', 6]])
  assert.equal(read.course.description, plan.goal)

  // More lessons for the same course: what is written stays, and its words are known.
  const more = await send('/api/plans', { ...plan, courseId: kept.courseId, lessons: [{ name: 'Ask a Question', can: 'read what somebody types', teach: 'input', words: [] }] })
  assert.match(more.body.text, /lessonId "ask-a-question"/)
  assert.equal((await send(lessons, { lessonId: 'ask-a-question', pages: [ask('Hi'), ...pages] })).body.version, 3)
  await close()
})

test('lessons sent at once land in the order of the plan, whichever is saved first', async () => {
  const { send, call, as, close } = await ai()
  const three = { ...plan, lessons: [...plan.lessons, { ...plan.lessons[0], name: 'Say Three Things' }] }
  const { body: kept } = await send('/api/plans', three)
  const lessons = `/api/plans/${kept.courseId}/lessons`
  for (const [lessonId, extra] of [['say-three-things', []], ['make-it-talk', [ask('Bo')]], ['say-two-things', [text('One more line, and it is done.')]]] as const) {
    assert.equal((await send(lessons, { lessonId, pages: [...pages, ...extra] })).status, 200)
  }
  const { body } = await call('GET', `/api/courses/${kept.courseId}`, as)
  assert.deepEqual(body.course.lessons.map((lesson: any) => lesson.id), ['make-it-talk', 'say-two-things', 'say-three-things'])
  await close()
})

test('every problem of a lesson comes at once, and a plan is its owner\'s alone', async () => {
  const { send, connect, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  const lessons = `/api/plans/${kept.courseId}/lessons`
  const { body } = await send(lessons, { lessonId: 'make-it-talk', pages: [text('The JVM runs it.'), { kind: 'choose-one', input: { ...ask('Hi').input, why: undefined } }] })
  assert.deepEqual(body.problems.map((problem: any) => [problem.at, problem.code]), [['pages', 'lesson-short'], ['pages', 'only-picks'], ['pages[0]', 'word-unexplained'], ['pages[1].input.why', 'no-reason']])
  const other = (await connect('u2')).tokens.access_token
  assert.equal((await send(lessons, { lessonId: 'make-it-talk', pages }, other)).status, 404)
  assert.equal((await send('/api/plans', { ...plan, courseId: kept.courseId }, other)).status, 404)
  await close()
})
