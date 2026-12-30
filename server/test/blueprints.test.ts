// A course from a blueprint: chapters, a lesson at a time in order, what was taught handed on, and every promise the
// server makes about saving (plan/authoring/DESIGN.md, section 7).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { eq } from 'drizzle-orm'
import { coursePlans } from '../src/db/schema.ts'
import { keyOf } from '@syntax-platform/mcp/teach'
import { setup } from './helpers.ts'

const text = (body: string) => ({ kind: 'text', input: { body } })
const ask = (label: string) => ({ kind: 'choose-one', input: { prompt: `What does \`print("${label}")\` show?`, choices: [{ id: 'a', label }, { id: 'b', label: `"${label}"`, hint: 'The quotes only mark where the text starts and stops.' }], answer: 'a', why: `Only what is between the quotes shows: ${label}.` } })
const gaps = { kind: 'fill-gaps', input: { prompt: 'Print Hi.', language: 'python', text: '___("Hi")', answers: ['print'], extra: ['say'], mistakes: [{ put: 'say', say: 'Python has no `say`. The word that shows text is `print`.' }] } }
const shows = text('`print("Hi")` shows Hi: `print` shows a line of text, and only what stands between the quotes. Lines run in turn, from the top.')
const opening = [text('Python is a language for writing programs. A program is a list of instructions the computer follows, one line at a time.'), shows, ask('Hi'), gaps]
const more = [shows, ask('Bye'), gaps]
const base = { subject: 'code', topic: 'Python', learner: 'has never written code' }
const blueprint = {
  ...base, level: 'beginner', request: 'ready', key: keyOf('code', 'beginner'), name: 'First Python', goal: 'Write a small program that talks back.',
  outcomes: ['print text', 'keep a value under a name'],
  chapters: [{ name: 'Meet Python', can: 'print a line of text', outcomes: [1] }, { name: 'Keep a Value', can: 'keep a number under a name', outcomes: [2] }, { name: 'Talk Back', can: 'write a program that answers' }],
}
const lesson = (chapter: number, name: string, pages: object[], more: object = {}) => ({ chapter, name, taught: [`${name.toLowerCase()} taught`], pages, ...more })

async function ai() {
  const t = await setup()
  const { tokens } = await t.connect('u1')
  const as = tokens.access_token as string
  const send = (path: string, body: unknown, who = as) => t.call('POST', path, who, body)
  return { ...t, as, send }
}
/** Writes to a course's lessons. */
const writer = (send: (path: string, body: unknown, who?: string) => Promise<any>, courseId: string) => (body: object, who?: string) => send(`/api/blueprints/${courseId}/lessons`, body, who)

test('a course starts from a blueprint: the teaching first, then chapters, and no course until a lesson is written', async () => {
  const { send, call, as, close } = await ai()
  const first = await send('/api/blueprints', base)
  assert.equal(first.body.courseId, null)
  assert.equal(first.body.key, keyOf('code', 'beginner'))
  assert.match(first.body.text, /^Nothing is saved yet[\s\S]*## The blueprint[\s\S]*## This subject[\s\S]*# Python/)
  assert.equal((await send('/api/blueprints', { ...base, request: 'open' })).body.key, undefined)
  // Chapters sent before the teaching was read come back with it, and nothing is kept.
  assert.equal((await send('/api/blueprints', { ...blueprint, key: undefined })).body.courseId, null)

  const { body: kept } = await send('/api/blueprints', blueprint)
  assert.equal(kept.chapter, 1)
  assert.match(kept.text, /^The blueprint is saved: "First Python"[\s\S]*Next: write_lesson \{"courseId":"[^"]+","chapter":1/)
  assert.match(kept.text, /Open with a small case the learner can understand/)
  assert.deepEqual((await call('GET', '/api/courses', as)).body.courses, [])
  await close()
})

test('a course whose lessons stand alone: the reply says so, the course opens every lesson, and nothing earlier counts as taught', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/blueprints', { ...blueprint, order: 'standalone' })
  assert.match(kept.text, /Every lesson stands alone: a learner may start with any of them/)
  assert.match(kept.text, /Taught so far: nothing\. This lesson stands alone/)
  const write = writer(send, kept.courseId)
  assert.equal((await write(lesson(1, 'Print a Line', opening))).status, 200)
  // The order travels beside the course, so a Syntax from before it is not handed a course it would refuse.
  const knows = (await call('GET', `/api/courses/${kept.courseId}?knows=level,chapters,order`, as)).body
  assert.equal(knows.order, 'standalone')
  assert.equal(knows.course.order, undefined)
  const older = (await call('GET', `/api/courses/${kept.courseId}?knows=level,chapters`, as)).body
  assert.equal(older.order, undefined)
  assert.equal(older.course.order, undefined)
  // The second lesson asks about print without a page of its own explaining it, though lesson 1 did: it is noted.
  const two = await write(lesson(1, 'Print Again', [ask('Bye'), gaps]))
  assert.equal(two.status, 200, JSON.stringify(two.body))
  assert.match(two.body.text, /no page before it in this lesson explains, and every lesson of this course stands alone/)
  // Changing the blueprint's order on a course that exists changes the course.
  const changed = await send('/api/blueprints', { courseId: kept.courseId, ...blueprint, key: undefined, order: 'open' })
  assert.match(changed.body.text, /Every lesson is open, and the course is still one path/)
  assert.equal((await call('GET', `/api/courses/${kept.courseId}?knows=level,chapters,order`, as)).body.order, 'open')
  await close()
})

test('a blueprint that says nothing of order opens lessons in order', async () => {
  const { send, close } = await ai()
  const { body: kept } = await send('/api/blueprints', blueprint)
  assert.match(kept.text, /Lessons open in order: each one opens when the one before it is done/)
  await close()
})

test('a blueprint covers every outcome the person asked for, each chapter has a name of its own', async () => {
  const { send, close } = await ai()
  const { body } = await send('/api/blueprints', { ...blueprint, chapters: [blueprint.chapters[0], { ...blueprint.chapters[0], outcomes: [3] }] })
  assert.deepEqual(body.problems.map((problem: any) => problem.code).sort(), ['chapter-same-name', 'outcome-unknown', 'outcome-unplaced'])
  assert.match(body.next, /Nothing was saved/)
  await close()
})

test('lessons are written in order, a chapter at a time, each answer handing on what was taught', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/blueprints', blueprint)
  const write = writer(send, kept.courseId)
  // A later chapter waits until the one before it has a lesson.
  assert.match((await write(lesson(2, 'Names', more))).body.error, /Chapter 1, "Meet Python", comes first/)
  assert.match((await write(lesson(9, 'Names', more))).body.error, /send "chapter" from 1 to 3/)
  assert.match((await write({ chapter: 1, pages: opening })).body.error, /"name" and "taught"/)

  const one = await write(lesson(1, 'Print a Line', opening, { later: ['input'], endsChapter: true, assesses: [{ outcome: 1, page: 0 }] }))
  assert.equal(one.status, 200, JSON.stringify(one.body))
  assert.equal(one.body.chapter, 1)
  assert.match(one.body.text, /still needs practice for outcome 1/)
  const resumed = await send('/api/blueprints', { courseId: kept.courseId })
  assert.match(resumed.body.text, /print text \(practice needed\)/)
  assert.equal((await write(lesson(2, 'Names', more))).status, 422)

  const end = await write(lesson(1, 'Print Another Line', more, { endsChapter: true, assesses: [{ outcome: 1, page: 1 }] }))
  assert.equal(end.body.chapter, 2)
  assert.match(end.body.text, /Chapter 1 is ready for review/)
  assert.match(end.body.text, /Taught so far: print a line taught; print another line taught\.[\s\S]*Shown, for later: input/)
  const two = await write(lesson(2, 'Keep a Number', more, { endsChapter: true, assesses: [{ outcome: 2, page: 1 }] }))
  assert.match(two.body.text, /Chapter 3 of 3: "Talk Back"/)
  // A lesson written back in a finished chapter goes at that chapter's end, before the next chapter's lessons.
  assert.equal((await write(lesson(1, 'Print Two Lines', more))).status, 200)
  const { body: read } = await call('GET', `/api/courses/${kept.courseId}?knows=level,chapters`, as)
  assert.deepEqual(read.course.lessons.map((one: any) => one.id), ['print-a-line', 'print-another-line', 'print-two-lines', 'keep-a-number'])
  assert.deepEqual(read.chapters.map((one: any) => [one.name, one.lessons]), [['Meet Python', ['print-a-line', 'print-another-line', 'print-two-lines']], ['Keep a Value', ['keep-a-number']]])
  assert.equal(read.course.description, blueprint.goal)

  // The last chapter, finished, ends the course with the look over it.
  const last = await write(lesson(3, 'Answer Back', more, { endsChapter: true }))
  assert.equal(last.body.chapter, null)
  assert.match(last.body.text, /Every chapter has saved lessons and is ready for review[\s\S]*print text; keep a value under a name[\s\S]*press Publish/)
  assert.equal((await call('GET', `/api/courses/${kept.courseId}/outline`, as)).body.warnings.some((one: any) => one.code === 'plan-not-finished'), false)
  await close()
})

test('resuming reopens a chapter when its practice page changes under the same ID', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/blueprints', blueprint)
  const courseId = kept.courseId
  const write = writer(send, courseId)
  try {
    const first = await write(lesson(1, 'Print a Line', opening, { endsChapter: true, assesses: [{ outcome: 1, page: 2 }] }))
    assert.equal(first.body.chapter, 2)
    const { body } = await call('GET', `/api/courses/${courseId}`, as)
    const activity = body.course.lessons[0].pages[2]
    const edited = await send(`/api/courses/${courseId}/ops`, { ops: [{
      op: 'page.set', args: { lessonId: 'print-a-line', pageId: activity.id, input: ask('Different output').input },
    }] }, 'u1')
    assert.equal(edited.status, 200, JSON.stringify(edited.body))

    const revived = await send('/api/blueprints', { courseId })
    assert.equal(revived.body.chapter, 1)
    assert.match(revived.body.text, /print text \(practice needed\)/)
  } finally { await close() }
})

test('the resume tool carries queued units forward from a course saved before blueprints', async () => {
  const { db, send, close } = await ai()
  try {
    const { body: kept } = await send('/api/blueprints', blueprint)
    const courseId = kept.courseId
    await writer(send, courseId)(lesson(1, 'Print a Line', opening))
    const where = eq(coursePlans.courseId, courseId)
    const [row] = await db.select().from(coursePlans).where(where)
    const { chapters, outcomes, taught, ...old } = row!.plan
    const lessons = old.lessons.map(({ chapter, ...lesson }) => lesson)
    await db.update(coursePlans).set({ plan: { ...old, unit: 'First Program', units: ['Values', 'Decisions'], lessons } }).where(where)

    const resumed = await send('/api/blueprints', { courseId })
    assert.equal(resumed.body.chapter, 2)
    assert.match(resumed.body.text, /Chapter 2 of 3: "Values"/)
    assert.match(resumed.body.text, /1 lesson written/)
  } finally { await close() }
})

test('the same lesson sent again, as after a lost answer, gives back what was saved and the next step', async () => {
  const { send, close } = await ai()
  const { body: kept } = await send('/api/blueprints', blueprint)
  const write = writer(send, kept.courseId)
  const saved = await write(lesson(1, 'Print a Line', opening))
  const again = await write(lesson(1, 'Print a Line', opening))
  assert.equal(again.status, 200)
  assert.equal(again.body.version, saved.body.version)
  assert.match(again.body.text, /"Print a Line" was saved already/)
  const replacement = [text('This is a different opening.'), ...opening.slice(1)]
  assert.equal((await write(lesson(1, 'Print a Line', replacement))).status, 409)
  assert.match((await write(lesson(1, 'Print a Line', more))).body.error, /a lesson called "Print a Line" already/)
  await close()
})

test('a refused lesson is mended with only the page named, "at" taken exactly as sent', async () => {
  const { send, close } = await ai()
  const { body: kept } = await send('/api/blueprints', blueprint)
  const write = writer(send, kept.courseId)
  const sum = { kind: 'keypad', input: { prompt: 'Three tickets cost 4 each. What does `print(3 * 4)` show?', sameAs: '12', form: 'number', whyRight: '3 × 4 = 14.' } }
  const refused = await write(lesson(1, 'Print a Line', [...opening, sum]))
  assert.equal(refused.status, 422)
  assert.deepEqual(refused.body.problems.map(({ at, code }: any) => [at, code]), [['pages[4].whyRight', 'false-sum']])
  assert.match(refused.body.next, /Send only page 4, with "at" as shown[\s\S]*"chapter":1,"name":"Print a Line"/)
  assert.match((await write(lesson(1, 'Print a Line', [{ at: 9, input: {} }]))).body.error, /from 0 to 4/)
  // In a new chat, going on gives the refusal and the refused page to mend.
  const on = await send('/api/blueprints', { courseId: kept.courseId })
  assert.match(on.body.text, /A lesson was refused: "Print a Line", chapter 1/)
  assert.deepEqual(JSON.parse(on.body.text.split('\n').at(-1)).pages.map((page: any) => page.at), [4])
  const mended = await write(lesson(1, 'Print a Line', [{ at: 4, input: { whyRight: '3 × 4 = 12.' } }]))
  assert.equal(mended.status, 200, JSON.stringify(mended.body))
  await close()
})

test('a question about code nobody explained yet is saved, and the answer asks whether it was meant', async () => {
  const { send, close } = await ai()
  const { body: kept } = await send('/api/blueprints', blueprint)
  const unexplained = { kind: 'choose-one', input: { prompt: 'What does `print(len("cat"))` show?', choices: [{ id: 'a', label: '3' }, { id: 'b', label: 'cat' }], answer: 'a', why: 'len counts the letters.' } }
  const saved = await writer(send, kept.courseId)(lesson(1, 'Print a Line', [...opening, unexplained]))
  assert.equal(saved.status, 200, JSON.stringify(saved.body))
  assert.match(saved.body.text, /One thing to check before you go on:\n- pages\[4\]: This page asks about `len`, which no page before it explains, and this course starts at beginner\. If that is what you meant, carry on\./)
  await close()
})

test('a course goes on in another chat from its id alone, and is its owner\'s alone', async () => {
  const { send, call, as, connect, close } = await ai()
  const { body: kept } = await send('/api/blueprints', blueprint)
  await writer(send, kept.courseId)(lesson(1, 'Print a Line', opening))
  const { body: outline } = await call('GET', `/api/courses/${kept.courseId}/outline`, as)
  assert.match(outline.warnings[0].message, /Chapter 1 of 3, "Meet Python", is not done/)
  const on = await send('/api/blueprints', { courseId: kept.courseId })
  assert.equal(on.body.chapter, 1)
  assert.match(on.body.text, /courseId "[^"]+", 3 chapters, 1 lesson written[\s\S]*Taught so far: print a line taught[\s\S]*## How a lesson is written/)
  const other = (await connect('u2')).tokens.access_token
  assert.equal((await writer(send, kept.courseId)(lesson(1, 'Mine', more), other)).status, 404)
  assert.equal((await send('/api/blueprints', { courseId: kept.courseId }, other)).status, 404)
  await close()
})

test('resume keeps the class constraints and the outcome numbers', async () => {
  const { send, close } = await ai()
  const { body: kept } = await send('/api/blueprints', { ...blueprint, constraints: ['Use integer inputs', 'Leave classes for later'] })
  const resumed = await send('/api/blueprints', { courseId: kept.courseId })
  assert.match(resumed.body.text, /Use integer inputs.*Leave classes for later/)
  assert.match(resumed.body.text, /1\. print text \(practice needed\)/)
  const removed = await send('/api/blueprints', {
    courseId: kept.courseId, outcomes: ['keep a value under a name'],
    chapters: [{ name: 'Keep a Value', can: 'keep a number under a name', outcomes: [1] }],
  })
  assert.equal(removed.status, 422)
  assert.ok(removed.body.problems.some((problem: { code: string }) => problem.code === 'outcome-changed'))
  await close()
})

test('a blueprint changes without losing a chapter that has lessons, and two courses of one name both save', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/blueprints', blueprint)
  await writer(send, kept.courseId)(lesson(1, 'Print a Line', opening))
  const dropped = await send('/api/blueprints', { courseId: kept.courseId, chapters: blueprint.chapters.slice(1) })
  assert.ok(dropped.body.problems.some((problem: any) => problem.code === 'chapter-has-lessons'), JSON.stringify(dropped.body))
  const added = await send('/api/blueprints', { courseId: kept.courseId, outcomes: [...blueprint.outcomes, 'ask a question'], chapters: [...blueprint.chapters, { name: 'Ask', can: 'ask a question', outcomes: [3] }] })
  assert.equal(added.status, 200, JSON.stringify(added.body))
  assert.match(added.body.text, /The blueprint is changed[\s\S]*4 chapters/)
  const { body: twin } = await send('/api/blueprints', blueprint)
  assert.equal((await writer(send, twin.courseId)(lesson(1, 'Print a Line', opening))).status, 200)
  const ids = (await call('GET', '/api/courses', as)).body.courses.map((course: any) => course.id)
  assert.equal(new Set(ids).size, 2)
  await close()
})

test('Claude is never handed a question about the level, and another app is', async () => {
  const t = await setup()
  const asked = async (name: string) => {
    const { tokens } = await t.connect('u1', name)
    return (await t.call('POST', '/api/blueprints', tokens.access_token as string, { subject: 'maths', topic: 'fractions', learner: 'not said', request: 'open' })).body.text as string
  }
  assert.doesNotMatch(await asked('Claude'), /\*\*Level/)
  assert.match(await asked('ChatGPT'), /\*\*Level:\*\*/)
  await t.close()
})
