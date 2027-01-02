import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sql } from 'drizzle-orm'
import { keyOf } from '@syntax-platform/mcp/teach'
import { setup, spoken } from './helpers.ts'

const text = (body: string) => spoken({ kind: 'text', input: { body } })
const ask = (label: string) => spoken({ kind: 'choose-one', input: { prompt: `What does \`print("${label}")\` show?`, choices: [{ id: 'a', label }, { id: 'b', label: `"${label}"`, hint: 'The quotes only mark where the text starts and stops.' }], answer: 'a', why: `Only what is between the quotes shows: ${label}.` } })
const order = { say: 'Put them in turn.', kind: 'put-in-order', input: { prompt: 'Print them from A to C.', items: ['Ana', 'Ben', 'Cat'].map(name => ({ id: name.toLowerCase(), label: `print("${name}")` })), why: 'Lines run from top to bottom.' } }
const finish = (word: string) => spoken({ kind: 'run-code', input: { prompt: `Finish the program, so that it shows \`${word}\`.`, language: 'python', code: 'print("___")', holes: [{ answer: word, others: [{ put: 'Bye', say: 'It showed `Bye`: what stands between the quotes is what comes out.' }] }], why: `\`print\` shows what stands between the quotes, and that is ${word}.` } })
const gaps = finish('Hi')
const pages = [ask('Hi'), ask('Bye'), text('`print` shows a line of text, and only what stands between the quotes, because the quotes just mark where the text starts and stops. Lines run in turn, from the top, so the first `print` in the program is the first line on the screen.'), order, gaps]
const opening = [text('Python is a language for writing programs. A program is a list of instructions the computer follows, one line at a time.'), text('This course starts with printing, then names that keep a value, then a program that decides.'), ask('Hi'), text('`print` shows a line of text, and only what stands between the quotes, because the quotes just mark where the text starts and stops. Lines run in turn, from the top, so the first `print` in the program is the first line on the screen.'), gaps]
const base = { subject: 'coding', topic: 'Python', learner: 'has never written code' }
const plan = { ...base, level: 'beginner', key: keyOf('coding', 'beginner'), name: 'First Python', goal: 'Write a small program that talks back.', lessons: ['Make It Talk', 'Say Two Things'].map(name => ({ name, can: 'print a message', asks: 'Where did the quotes go?', teach: 'print and quotes', trap: 'the quotes show too', words: [] })) }

/** What the person said when they were asked. */
const answers = { experience: 'new', length: 'short' }

async function ai() {
  const t = await setup()
  const { tokens } = await t.connect('u1')
  const as = tokens.access_token as string
  const send = async (path: string, body: unknown, who = as) => {
    const first = await t.call('POST', path, who, body)
    // A lesson that is right comes back once for its explanations. These tests keep them as they are.
    return /## The Second Look/.test(first.body.next ?? '') ? t.call('POST', path, who, body) : first
  }
  return { ...t, as, send }
}

test('a course is planned, then written a lesson at a time, each answer saying what is next', async () => {
  const { send, call, as, close } = await ai()
  const first = await send('/api/plans', { ...base, ...answers })
  assert.equal(first.body.courseId, undefined)
  assert.equal(first.body.key, `${keyOf('coding', 'beginner')}.short.new`)
  assert.match(first.body.text, /## The Core[\s\S]*## The Order a First Course Climbs[\s\S]*## The Plan to Send/)
  // Lessons sent before the teaching was read come back with it, and nothing is kept.
  assert.equal((await send('/api/plans', { ...plan, ...answers, key: undefined })).body.courseId, undefined)

  const { body: kept } = await send('/api/plans', plan)
  assert.match(kept.text, /lessonId "make-it-talk"/)
  assert.equal(kept.nextLessonId, 'make-it-talk')
  // A plan is not a course yet: nobody sees an empty one.
  assert.deepEqual((await call('GET', '/api/courses', as)).body.courses, [])

  const lessons = `/api/plans/${kept.courseId}/lessons`
  assert.match((await send(lessons, { lessonId: 'nothing', pages })).body.error, /The next one is "make-it-talk"/)
  const one = await send(lessons, { lessonId: 'make-it-talk', pages: opening })
  assert.equal(one.status, 200, JSON.stringify(one.body))
  assert.equal(one.body.nextLessonId, 'say-two-things')
  assert.equal((await send('/api/plans', { ...base, courseId: kept.courseId })).body.nextLessonId, one.body.nextLessonId)
  assert.match(one.body.text, /1 of 2 lessons made[\s\S]*say-two-things/)
  assert.match((await send(lessons, { lessonId: 'make-it-talk', pages: opening })).body.error, /edit_course/)
  const two = await send(lessons, { lessonId: 'say-two-things', pages: [finish('Yes'), ...pages] })
  assert.match(two.body.text, /Every planned lesson is made/)
  assert.equal(two.body.nextLessonId, null)

  const { body: read } = await call('GET', `/api/courses/${kept.courseId}`, as)
  assert.deepEqual(read.course.lessons.map((lesson: any) => [lesson.id, lesson.pages.length]), [['make-it-talk', 5], ['say-two-things', 6]])
  assert.equal(read.course.description, plan.goal)

  // More lessons for the same course: what is written stays, and its words are known.
  const more = await send('/api/plans', { ...plan, courseId: kept.courseId, lessons: [{ name: 'Ask a Question', can: 'read what somebody types', asks: 'Where does the answer go?', teach: 'input', trap: 'the answer is text', words: [] }] })
  assert.match(more.body.text, /lessonId "ask-a-question"/)
  assert.equal((await send(lessons, { lessonId: 'ask-a-question', pages: [finish('Yes'), ...pages] })).body.version, 3)
  await close()
})

test('a lesson that is right is kept, and saved once its explanations were written again', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  const write = (sent: object[]) => call('POST', `/api/plans/${kept.courseId}/lessons`, as, { lessonId: 'make-it-talk', pages: sent })
  const first = await write(opening)
  assert.equal(first.status, 422)
  assert.match(first.body.error, /The questions are right, and they are kept/)
  assert.match(first.body.next, /## The Second Look[\s\S]*## The Voice[\s\S]*## Your Explanations/)
  assert.deepEqual((await call('GET', '/api/courses', as)).body.courses, [])
  const at = opening.findIndex(page => (page as { kind: string }).kind === 'text')
  const body = 'Java is a language for telling a computer what to do. People use it to make games and apps.'
  const second = await write([{ at, input: { body } }])
  assert.equal(second.status, 200, JSON.stringify(second.body))
  const { course } = (await call('GET', `/api/courses/${kept.courseId}`, as)).body
  assert.equal(course.lessons[0].pages.length, opening.length)
  assert.equal(course.lessons[0].pages[at].input.body, body)
  await close()
})

test('an explanation that is too long goes to the second look at once, and is refused if it stays so', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  const write = (sent: object[]) => call('POST', `/api/plans/${kept.courseId}/lessons`, as, { lessonId: 'make-it-talk', pages: sent })
  const at = opening.findIndex(page => (page as { kind: string }).kind === 'text')
  const long = { say: 'Something new this time.', kind: 'text', input: { body: 'Java prints what you ask it to print on the screen. '.repeat(13) } }
  const first = await write(opening.map((page, n) => (n === at ? { ...page, ...long } : page)))
  assert.match(first.body.next, /## The Second Look[\s\S]*"mend":\["(?:This page tells|This is) 143 words/)
  const second = await write([{ at, input: { body: long.input.body } }])
  assert.match(second.body.error, /not ready/)
  assert.match(JSON.stringify(second.body.problems), /143 words/)
  assert.equal((await write([{ at, input: { body: 'Java prints what you ask it to print, because `println` sends text to the screen.' } }])).status, 200)
  await close()
})

test('lessons sent at once land in the order of the plan, whichever is saved first', async () => {
  const { send, call, as, close } = await ai()
  const three = { ...plan, lessons: [...plan.lessons, { ...plan.lessons[0], name: 'Say Three Things' }] }
  const { body: kept } = await send('/api/plans', three)
  const lessons = `/api/plans/${kept.courseId}/lessons`
  for (const [lessonId, extra] of [['make-it-talk', []], ['say-three-things', []], ['say-two-things', [finish('Yes')]]] as const) {
    assert.equal((await send(lessons, { lessonId, pages: lessonId === 'make-it-talk' ? opening : [...extra, ...pages] })).status, 200)
  }
  const { body } = await call('GET', `/api/courses/${kept.courseId}`, as)
  assert.deepEqual(body.course.lessons.map((lesson: any) => lesson.id), ['make-it-talk', 'say-two-things', 'say-three-things'])
  await close()
})

test('a refused lesson is mended with only the page that changes', async () => {
  const { send, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  const lessons = `/api/plans/${kept.courseId}/lessons`
  const refused = await send(lessons, { lessonId: 'make-it-talk', pages: [opening[0], opening[1], opening[2], { say: 'Your turn now.', kind: 'choose-one', input: { ...ask('Yo').input, why: undefined } }, gaps] })
  assert.equal(refused.status, 422)
  assert.match(refused.body.next, /each with its number: "at": 3 /)
  assert.match((await send(lessons, { lessonId: 'make-it-talk', pages: [{ kind: 'text', input: { body: 'x' } }] })).body.error, /from 0 to 4/)
  const mended = await send(lessons, { lessonId: 'make-it-talk', pages: [{ at: 3, kind: 'choose-one', input: { why: 'Quotes mark the text.' } }] })
  assert.equal(mended.status, 200, JSON.stringify(mended.body))
  await close()
})

test('a page that goes on with the last program is saved whole, and follows when that one is mended', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/plans', { ...plan, ...answers, lessons: plan.lessons.slice(0, 1) })
  const lessons = `/api/plans/${kept.courseId}/lessons`
  const next = spoken({ kind: 'run-code', goesOn: true, add: 'name = "Ana"', change: [{ line: 1, to: 'print("Hi", 2 + 3)' }], input: { prompt: 'What does this program print?', mistakes: [{ entry: 'Hi 2 + 3', say: 'There are no quotes round 2 + 3, so Python works it out first.' }], why: 'Python works 2 + 3 out, and puts a space between the two.' } })
  const nowhere = await send(lessons, { lessonId: 'make-it-talk', pages: [{ ...opening[0], goesOn: true }, ...opening.slice(1)] })
  assert.match(nowhere.body.error, /Page 0 has "goesOn", and there is no page before it/)

  const broken = { ...gaps, input: { ...(gaps as any).input, code: 'print("___"' } }
  const refused = await send(lessons, { lessonId: 'make-it-talk', pages: [...opening.slice(0, -1), broken, next] })
  assert.equal(refused.status, 422)
  const mended = await send(lessons, { lessonId: 'make-it-talk', pages: [{ at: 4, input: { code: '# Say it\nprint("___")' } }, { at: 5, change: [{ line: 2, to: 'print("Hi", 2 + 3)' }] }] })
  assert.equal(mended.status, 200, JSON.stringify(mended.body))
  const saved = (await call('GET', `/api/courses/${kept.courseId}`, as)).body.course.lessons[0].pages.at(-1)
  assert.equal(saved.input.code, '# Say it\nprint("Hi", 2 + 3)\nname = "Ana"')
  assert.equal('goesOn' in saved || 'change' in saved, false)
  await close()
})

test('a course begun in one chat goes on in another, and is never sent whole again', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  await send(`/api/plans/${kept.courseId}/lessons`, { lessonId: 'make-it-talk', pages: opening })
  const { body: outline } = await call('GET', `/api/courses/${kept.courseId}/outline`, as)
  assert.match(outline.warnings[0].message, /1 planned lesson is not written yet: Say Two Things/)
  const on = await send('/api/plans', { ...base, courseId: kept.courseId })
  assert.equal(on.body.courseId, kept.courseId)
  assert.match(on.body.text, /lessonId "say-two-things"/)
  const { course } = (await call('GET', `/api/courses/${kept.courseId}`, as)).body
  assert.match((await send(`/api/courses/${kept.courseId}/ops`, { ops: [{ op: 'course.replace', args: { course } }] })).body.error, /Do not send the course again/)
  assert.match((await send('/api/courses', { course: { ...course, id: 'big', lessons: ['a', 'b', 'c', 'd'].map(id => ({ ...course.lessons[0], id })) } })).body.error, /4 lessons at once/)
  await close()
})

test('a later lesson is checked as a later lesson, not as the opening', async () => {
  const { send, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  const lessons = `/api/plans/${kept.courseId}/lessons`
  assert.equal((await send(lessons, { lessonId: 'make-it-talk', pages: opening })).status, 200)
  const later = await send(lessons, { lessonId: 'say-two-things', pages: [text('In this lesson you will learn what print does.'), ...pages] })
  assert.equal(later.status, 422)
  assert.ok(later.body.problems.some((problem: { code: string }) => problem.code === 'about-the-course'), JSON.stringify(later.body.problems))
  await close()
})

test('every problem of a lesson comes at once, and a plan is its owner\'s alone', async () => {
  const { send, connect, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  const lessons = `/api/plans/${kept.courseId}/lessons`
  const { body } = await send(lessons, { lessonId: 'make-it-talk', pages: [text('The JVM runs it.'), { say: 'Your turn now.', kind: 'choose-one', input: { ...ask('Hi').input, why: undefined } }] })
  assert.deepEqual(body.problems.map((problem: any) => [problem.at, problem.code]), [['pages', 'only-picks'], ['pages[0]', 'word-unexplained'], ['pages[1].why', 'no-reason']])
  const other = (await connect('u2')).tokens.access_token
  assert.equal((await send(lessons, { lessonId: 'make-it-talk', pages: opening }, other)).status, 404)
  assert.equal((await send('/api/plans', { ...plan, courseId: kept.courseId }, other)).status, 404)
  await close()
})

test('a page whose own words cannot be true is refused, with what is wrong, and mended alone', async () => {
  const { send, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  const lessons = `/api/plans/${kept.courseId}/lessons`
  const sum = { say: 'Work out what it prints.', kind: 'keypad', input: { prompt: 'Three tickets cost 4 each. What does it print?', sameAs: '12', form: 'number', whyRight: '3 × 4 = 14.', mistakes: [{ entry: '7', say: 'That adds. Each ticket costs 4.' }] } }
  const refused = await send(lessons, { lessonId: 'make-it-talk', pages: [...opening, sum] })
  assert.equal(refused.status, 422)
  assert.deepEqual(refused.body.problems.map(({ at, code, message }: any) => [at, code, message]), [['pages[5].whyRight', 'false-sum', 'This says 3 × 4 = 14, and it is 12.']])
  assert.match(refused.body.next, /"at": 5/)
  const resume = () => send('/api/plans', { courseId: kept.courseId })
  const retry = await resume()
  assert.equal(retry.body.nextLessonId, 'make-it-talk')
  assert.match(retry.body.text, /"at": 5/)
  const data = JSON.parse(retry.body.text.split('\n').at(-1))
  assert.deepEqual(data.problems, refused.body.problems)
  assert.deepEqual(data.pages.map((page: { at: number }) => page.at), [5])
  assert.equal(data.pages[0].input.whyRight, sum.input.whyRight)
  assert.equal((await send(lessons, { lessonId: 'make-it-talk', pages: [{ at: 5, kind: 'keypad', input: { whyRight: '3 × 4 = 12.' } }] })).status, 200)
  assert.equal((await resume()).body.nextLessonId, 'say-two-things')
  await close()
})

test('a plan that was saved under an older name of its subject goes on', async () => {
  const { send, db, close } = await ai()
  const { body: { courseId } } = await send('/api/plans', plan)
  await db.execute(sql`update course_plans set plan = jsonb_set(plan, '{subject}', '"code"') where course_id = ${courseId}`)
  const again = await send('/api/plans', { courseId })
  assert.match(again.body.text, /## Rules for Code/)
  assert.equal((await send(`/api/plans/${courseId}/lessons`, { lessonId: 'make-it-talk', pages: opening })).status, 200)
  await close()
})

test('a long course resumes across units without losing the goal or consuming a refused unit', async () => {
  const { send, close } = await ai()
  try {
    const units = ['Trace a loop', 'Write a loop']
    const { body: { courseId } } = await send('/api/plans', { ...plan, units, lessons: plan.lessons.slice(0, 1) })
    const write = (lessonId: string, content: object[]) => send(`/api/plans/${courseId}/lessons`, { lessonId, pages: content })
    const first = await write('make-it-talk', opening)
    assert.equal(first.body.nextUnit, units[0])
    assert.doesNotMatch(first.body.text, /Every planned lesson is made/)
    const resume = () => send('/api/plans', { courseId })
    const next = await resume()
    assert.equal(next.body.nextUnit, units[0])
    assert.ok(next.body.text.includes(plan.goal))
    const start = (unit: string, name: string) => send('/api/plans', { courseId, unit, lessons: [{ ...plan.lessons[1], name }] })
    assert.equal((await start(units[1]!, 'Skip Ahead')).status, 409)
    assert.equal((await start(units[0]!, 'Introduction')).status, 422)
    assert.equal((await resume()).body.nextUnit, units[0])
    const second = await start(units[0]!, 'Trace a Loop')
    assert.equal(second.body.nextLessonId, 'trace-a-loop')
    assert.equal((await resume()).body.nextLessonId, 'trace-a-loop')
    assert.equal((await write(second.body.nextLessonId, [finish('Yes'), ...pages])).body.nextUnit, units[1])
    const last = await start(units[1]!, 'Write a Loop')
    const done = await write(last.body.nextLessonId, pages)
    assert.equal(done.body.nextUnit, undefined)
    assert.equal(done.body.nextLessonId, null)
    assert.match(done.body.text, /Every planned lesson is made/)
    assert.equal((await resume()).body.nextLessonId, null)
  } finally { await close() }
})

test('what is only said is kept where it fits, and never costs the lesson', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  const said = { ...text('Python is a language for writing programs. A program is a list of instructions the computer follows, one line at a time.'), point: 'list of instructions' }
  const stuck = { ...ask('Hi'), help: { ask: 'What do the quotes do?', point: 'snakes' } }
  const one = await send(`/api/plans/${kept.courseId}/lessons`, { lessonId: 'make-it-talk', pages: [said, opening[1], stuck, ...opening.slice(3)] })
  assert.equal(one.status, 200, JSON.stringify(one.body))
  assert.match(one.body.text, /Page 3: .*"snakes" is not on this page/)
  const read = async () => (await call('GET', `/api/courses/${kept.courseId}`, as)).body
  const { course, version } = await read(), [page] = course.lessons[0].pages
  assert.deepEqual([page.say, page.point, course.lessons[0].pages[2].help], [said.say, said.point, { ask: 'What do the quotes do?' }])

  const edit = await call('POST', `/api/courses/${kept.courseId}/ops`, as, { baseVersion: version, ops: [{ op: 'page.set', args: { lessonId: 'make-it-talk', pageId: page.id, say: 'Think of a recipe.', point: 'line 7' } }] })
  assert.equal(edit.status, 200, JSON.stringify(edit.body))
  assert.match(edit.body.change.summary, /"line 7" is not on this page/)
  const now = (await read()).course.lessons[0].pages[0]
  assert.deepEqual([now.say, now.point], ['Think of a recipe.', undefined])
  await close()
})
