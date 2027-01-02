import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sql } from 'drizzle-orm'
import { keyOf } from '@syntax-platform/mcp/teach'
import { setup } from './helpers.ts'
import { introduction } from './introduction.ts'

const text = (body: string) => ({ kind: 'text', input: { body } })
const ask = (label: string) => ({ kind: 'choose-one', input: { prompt: `What does \`print("${label}")\` show?`, choices: [{ id: 'a', label }, { id: 'b', label: `"${label}"`, hint: 'The quotes only mark where the text starts and stops.' }], answer: 'a', why: `Only what is between the quotes shows: ${label}.` } })
const order = { kind: 'put-in-order', input: { prompt: 'Print them from A to C.', items: ['Ana', 'Ben', 'Cat'].map(name => ({ id: name.toLowerCase(), label: `print("${name}")` })), why: 'Lines run from top to bottom.' } }
const finish = (word: string) => ({ kind: 'run-code', input: { prompt: `Finish the program, so that it shows \`${word}\`.`, language: 'python', code: 'print("___")', holes: [{ answer: word, others: [{ put: 'Bye', say: 'It showed `Bye`: what stands between the quotes is what comes out.' }] }], why: `\`print\` shows what stands between the quotes, and that is ${word}.` } })
const gaps = finish('Hi')
const pages = [ask('Hi'), ask('Bye'), text('`print` shows a line of text, and only what stands between the quotes, because the quotes just mark where the text starts and stops. Lines run in turn, from the top, so the first `print` in the program is the first line on the screen.'), order, gaps]
const opening = [introduction, order, ask('Hi'), text('`print` shows a line of text, and only what stands between the quotes, because the quotes just mark where the text starts and stops. Lines run in turn, from the top, so the first `print` in the program is the first line on the screen.'), gaps]
const base = { subject: 'coding', topic: 'Python', learner: 'has never written code' }
const plan = { ...base, level: 'beginner', key: keyOf('coding', 'beginner'), name: 'First Python', goal: 'Write a small program that talks back.', description: 'Write programs that talk back to you.', learn: ['Why it works', 'How to use it'], lessons: ['Make It Talk', 'Say Two Things'].map(name => ({ name, can: 'print a message', asks: 'Where did the quotes go?', teach: 'print and quotes', trap: 'the quotes show too', words: [] })) }

/** The pages of a new course's first lesson that the AI wrote, without the one Syntax makes of what they will learn. */
const own = (course: any) => course.lessons[0].pages.filter((page: any) => page.id !== 'what-you-learn')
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
  // A course is made with plan_course and write_lesson alone: a person may have allowed no other tool, and an AI sent to
  // one stops with half a course. So a saved lesson is mended through write_lesson too, and no answer names another.
  assert.doesNotMatch(one.body.text, /edit_course/)
  const said = '`print` shows only what stands between the quotes. The quotes mark where the text starts and stops.'
  const mended = await send(lessons, { lessonId: 'make-it-talk', pages: [{ at: 3, input: { body: said } }] })
  assert.equal(mended.status, 200, JSON.stringify(mended.body))
  assert.equal(mended.body.nextLessonId, 'say-two-things')
  assert.equal(own((await call('GET', `/api/courses/${kept.courseId}`, as)).body.course)[3].input.body, said)
  const two = await send(lessons, { lessonId: 'say-two-things', pages: [finish('Yes'), ...pages] })
  assert.match(two.body.text, /Every planned lesson is made/)
  assert.doesNotMatch(two.body.text, /edit_course/)
  assert.equal(two.body.nextLessonId, null)

  const { body: read } = await call('GET', `/api/courses/${kept.courseId}`, as)
  assert.deepEqual(read.course.lessons.map((lesson: any) => [lesson.id, lesson.pages.length]), [['make-it-talk', 6], ['say-two-things', 6]])
  // Syntax makes the page of what they will learn from the plan, after the AI's first page.
  assert.deepEqual(read.course.lessons[0].pages[1].input, { title: 'What You’ll Learn', body: '- Why it works\n- How to use it' })
  assert.equal(read.course.description, plan.description)

  // More lessons for the same course: what is written stays, and its words are known.
  const more = await send('/api/plans', { ...plan, courseId: kept.courseId, lessons: [{ name: 'Ask a Question', can: 'read what somebody types', asks: 'Where does the answer go?', teach: 'input', trap: 'the answer is text', words: [] }] })
  assert.match(more.body.text, /lessonId "ask-a-question"/)
  assert.equal((await send(lessons, { lessonId: 'ask-a-question', pages: [finish('Yes'), ...pages] })).body.version, 4)
  await close()
})

test('a second course with a name the person already has is saved beside the first', async () => {
  const { send, call, as, close } = await ai()
  for (const id of ['first-python', 'first-python-2']) {
    const { body: kept } = await send('/api/plans', { ...plan, ...answers })
    const { body: saved } = await send(`/api/plans/${kept.courseId}/lessons`, { lessonId: 'make-it-talk', pages: opening })
    assert.equal(saved.error, undefined)
    assert.equal((await call('GET', `/api/courses/${kept.courseId}`, as)).body.course.id, id)
  }
  await close()
})

test('"nothing to change" is taken as the answer to the second look, also where Syntax had found something', async () => {
  const { call, as, close } = await ai()
  const key = /"key": "([^"]+)"/.exec((await call('POST', '/api/plans', as, base)).body.text)![1]
  const { body: kept } = await call('POST', '/api/plans', as, { ...plan, key, ...answers })
  const lessons = `/api/plans/${kept.courseId}/lessons`
  const asked = (await call('POST', lessons, as, { lessonId: 'make-it-talk', pages: opening })).body
  assert.match(asked.next, /syntaxFound|marked/)
  const saved = await call('POST', lessons, as, { lessonId: 'make-it-talk', explained: [] })
  assert.ok(saved.status < 400, JSON.stringify(saved.body))
  await close()
})

test('a course takes three calls after the person answers: the plan with their answers, the lesson, and its second look', async () => {
  const { call, as, close } = await ai()
  const calls: string[] = []
  const post = (path: string, body: object) => { calls.push(path.includes('lessons') ? 'write_lesson' : 'plan_course'); return call('POST', path, as, body) }
  const asked = await post('/api/plans', base)
  assert.equal(asked.body.courseId, undefined)
  assert.match(asked.body.text, /Do you want to make this a Syntax course[\s\S]*call plan_course once[\s\S]*## How Long[\s\S]*## The Plan to Send/)
  const key = /"key": "([^"]+)"/.exec(asked.body.text)![1]
  // A name with a colon is kept, and the answer says how to change it later.
  const { body: kept } = await post('/api/plans', { ...plan, name: 'Python: First Steps', level: undefined, key, ...answers })
  assert.ok(kept.courseId, JSON.stringify(kept))
  assert.match(kept.text, /"Python: First Steps" is two names in one\. The plan is kept with it\. To rename it, send the whole plan again with plan_course/)
  // A chat that stops here leaves a plan the person can go on with, and list_courses says how.
  const listed = (await call('GET', '/api/courses', as)).body
  assert.deepEqual(listed.unfinished.map((one: { courseId: string; lessonId: string }) => [one.courseId, one.lessonId]), [[kept.courseId, 'make-it-talk']])
  assert.match(listed.unfinished[0].next, /its draft is kept\. To go on, call plan_course with courseId/)
  const lessons = `/api/plans/${kept.courseId}/lessons`
  const clean = opening.map((page, n) => (n === 3 ? text('`print` shows only what stands between the quotes. The quotes mark where the text starts and stops.') : page))
  assert.match((await post(lessons, { lessonId: 'make-it-talk', pages: clean })).body.next, /## The Second Look/)
  const saved = await post(lessons, { lessonId: 'make-it-talk', explained: [] })
  assert.equal(saved.status, 200, JSON.stringify(saved.body))
  assert.deepEqual(calls, ['plan_course', 'plan_course', 'write_lesson', 'write_lesson'])
  assert.equal((await call('GET', '/api/courses', as)).body.unfinished, undefined)
  await close()
})

test('a lesson that is right is kept, and saved once its explanations were written again', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  const write = (sent: object[]) => call('POST', `/api/plans/${kept.courseId}/lessons`, as, { lessonId: 'make-it-talk', pages: sent })
  const first = await write(opening)
  assert.equal(first.status, 422)
  assert.match(first.body.error, /The questions are right, and they are kept/)
  assert.match(first.body.next, /## The Second Look[\s\S]*## Your Explanations/)
  assert.deepEqual((await call('GET', '/api/courses', as)).body.courses, [])
  const at = opening.findIndex(page => (page as { kind: string }).kind === 'text')
  const body = 'Java is a language for telling a computer what to do. People use it to make games and apps. By the end you will write one yourself.'
  const second = await write([{ at, input: { body } }])
  assert.equal(second.status, 200, JSON.stringify(second.body))
  const { course } = (await call('GET', `/api/courses/${kept.courseId}`, as)).body
  assert.equal(own(course).length, opening.length)
  assert.equal(own(course)[at].input.body, body)
  await close()
})

test('a page that says several things goes to the second look at once, and is refused if it stays so', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  const write = (sent: object[]) => call('POST', `/api/plans/${kept.courseId}/lessons`, as, { lessonId: 'make-it-talk', pages: sent })
  // The telling page after the first tries: a long opening is refused before the second look, for coming late to something to do.
  const at = opening.map(page => (page as { kind: string }).kind).lastIndexOf('text')
  const long = { kind: 'text', input: { body: 'Java prints what you ask it to print on the screen. '.repeat(13) } }
  const first = await write(opening.map((page, n) => (n === at ? { ...page, ...long } : page)))
  assert.match(first.body.next, /## The Second Look[\s\S]*"syntaxFound":\["This page tells 143 words[^"]*This page says several things\. Give each its own page/)
  const second = await write([{ at, input: { body: long.input.body } }])
  assert.match(second.body.error, /^\d+ of \d+ pages are fine, and they are kept/)
  assert.match(JSON.stringify(second.body.problems), /143 words/)
  assert.equal((await write([{ at, input: { body: 'Java prints what you ask it to print, because `println` sends text to the screen.' } }])).status, 200)
  await close()
})

test('a page a learner could not finish is set aside with what is wrong, and the rest of the lesson is saved', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  const path = `/api/plans/${kept.courseId}/lessons`
  const broken = { kind: 'run-code', input: { prompt: 'Finish it, so that it shows Hi.', language: 'python', code: 'print(___)', holes: [{ answer: '"Hi"', others: [{ put: 'Hi', say: 'Without quotes, Python looks for a name Hi.' }] }] } }
  const first = await call('POST', path, as, { lessonId: 'make-it-talk', pages: [...opening, broken] })
  assert.match(first.body.next, /## The Second Look/, JSON.stringify(first.body))
  const done = await call('POST', path, as, { lessonId: 'make-it-talk', explained: [{ at: 3, page: '`print` shows the text between the quotes. The quotes only mark where it starts and stops, so they do not show.' }] })
  assert.equal(done.status, 200, JSON.stringify(done.body))
  const { course: saved } = (await call('GET', `/api/courses/${kept.courseId}`, as)).body
  assert.equal(own(saved).length, opening.length, JSON.stringify(own(saved).at(-1)))
  assert.match(done.body.text, /saved without one page a learner could not finish yet[\s\S]*send this lesson again whole with write_lesson[\s\S]*Page 5 \(run-code\): [\s\S]*Hi/)
  assert.doesNotMatch(done.body.text, /edit_course/)
  // It goes back in through write_lesson, the one tool the course was made with.
  const mended = { ...broken, input: { ...broken.input, code: 'print("___")', holes: [{ answer: 'Hi', others: [{ put: 'Bye', say: 'It showed `Bye`: what stands between the quotes is what comes out.' }] }] } }
  const back = await call('POST', path, as, { lessonId: 'make-it-talk', pages: [...own(saved), mended] })
  assert.equal(back.status, 200, JSON.stringify(back.body))
  const { course } = (await call('GET', `/api/courses/${kept.courseId}`, as)).body
  assert.equal(own(course).length, opening.length + 1)
  assert.equal(course.lessons[0].pages.filter((page: any) => page.id === 'what-you-learn').length, 1)
  await close()
})

test('a refused lesson says first how many pages are kept, and brings every problem at once', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  const misshaped = { kind: 'choose-one', input: { prompt: 'Which shows Hi?', choices: 'a, b', answer: 'a' } }
  const sent = await call('POST', `/api/plans/${kept.courseId}/lessons`, as, { lessonId: 'make-it-talk', pages: [text('A **KeyError** and an **index** and a **dictionary** meet.'), ...opening.slice(1), misshaped] })
  assert.equal(sent.status, 422)
  assert.match(sent.body.error, /^4 of 6 pages are fine, and they are kept\./)
  const codes = sent.body.problems.map((problem: { code: string }) => problem.code)
  assert.ok(codes.includes('many-new-words') && codes.some((code: string) => code.startsWith('shape-')), codes.join(' '))
  await close()
})

test('the second look takes pages said again, goes back once with what is left, and then saves the lesson that was right', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  const path = `/api/plans/${kept.courseId}/lessons`
  const first = await call('POST', path, as, { lessonId: 'make-it-talk', pages: opening })
  const told = [...String(first.body.next).matchAll(/"at":(\d+),"text"/g)].map(([, at]) => Number(at))
  assert.ok(told.includes(3), first.body.next)
  const page = '`print` shows the text between the quotes. The quotes only mark where it starts and stops, so they do not show.'
  const again = await call('POST', path, as, { lessonId: 'make-it-talk', explained: [{ at: 3, page: `${page}\n---\nThese run in turn.` }] })
  assert.equal(again.status, 422)
  assert.match(again.body.next, /A new page has to make sense on its own/)
  assert.deepEqual((await call('GET', '/api/courses', as)).body.courses, [])
  const done = await call('POST', path, as, { lessonId: 'make-it-talk', explained: [{ at: 3, page }] })
  assert.equal(done.status, 200, JSON.stringify(done.body))
  const { course } = (await call('GET', `/api/courses/${kept.courseId}`, as)).body
  assert.equal(own(course).length, opening.length)
  assert.equal(own(course)[3].input.body, page)
  await close()
})

test('the second look reads the replies too, and takes one said again with the explanations', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  const path = `/api/plans/${kept.courseId}/lessons`
  const { body: first } = await call('POST', path, as, { lessonId: 'make-it-talk', pages: opening })
  const replies = JSON.parse(/## Your Replies\n\n[^\n]*\n\n(\[.*\])/.exec(first.next)![1]!) as { at: number; replies: { reply: string; text: string }[] }[]
  const { at, replies: [one] } = replies.find(page => page.replies.some(({ reply }) => reply.startsWith('why')))!
  const reason = replies.find(page => page.at === at)!.replies.find(({ reply }) => reply.startsWith('why')) ?? one!
  const say = 'Python prints what stands between the two quotes, and the quotes stay behind.'
  const done = await call('POST', path, as, { lessonId: 'make-it-talk', explained: [{ at: 3, page: '`print` shows the text between the quotes. The quotes only mark where it starts and stops, so they do not show.' }, { at, reply: reason.reply, say }] })
  assert.equal(done.status, 200, JSON.stringify(done.body))
  const { course } = (await call('GET', `/api/courses/${kept.courseId}`, as)).body
  assert.equal(own(course)[at].input[reason.reply], say)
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
  const refused = await send(lessons, { lessonId: 'make-it-talk', pages: [opening[0], opening[1], opening[2], { kind: 'choose-one', input: { ...ask('Yo').input, why: undefined } }, gaps] })
  assert.equal(refused.status, 422, JSON.stringify(refused.body).slice(0, 1500))
  assert.match(refused.body.next, /each with its number: "at": 3 /)
  assert.match((await send(lessons, { lessonId: 'make-it-talk', pages: [{ kind: 'text', input: { body: 'x' } }] })).body.error, /from 0 to 4/)
  const mended = await send(lessons, { lessonId: 'make-it-talk', pages: [{ at: 3, kind: 'choose-one', input: { why: 'Quotes mark the text.' } }] })
  assert.equal(mended.status, 200, JSON.stringify(mended.body))
  await close()
})

test('what a later answer finds for the first time refuses only a page that is wrong', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  const lessons = `/api/plans/${kept.courseId}/lessons`
  const long = 'A shop has a screen over its door that greets everybody who walks in, and the program behind that screen is one line long, as you can see it here. What does the line `print("Yo")` put on that screen when it runs for the first customer of the day?'
  const wordy = { kind: 'choose-one', input: { ...ask('Yo').input, prompt: long } }
  const at = (page: object) => ({ lessonId: 'make-it-talk', pages: [{ at: 3, kind: 'choose-one', ...page }] })
  const codes = (body: { problems?: { code: string }[] }) => (body.problems ?? []).map(({ code }) => code)

  const first = await send(lessons, { lessonId: 'make-it-talk', pages: [...opening.slice(0, 3), { ...wordy, input: { ...wordy.input, why: undefined } }, gaps] })
  assert.ok(codes(first.body).includes('question-long'), JSON.stringify(first.body))
  const again = await send(lessons, at({ input: { why: 'Quotes mark the text.' } }))
  assert.ok(codes(again.body).includes('question-long'), 'It was said before, so it still counts.')
  await close()

  const other = await ai(), { body: { courseId } } = await other.send('/api/plans', plan), there = `/api/plans/${courseId}/lessons`
  assert.equal((await other.send(there, { lessonId: 'make-it-talk', pages: [...opening.slice(0, 3), { kind: 'choose-one', input: { ...ask('Yo').input, why: undefined } }, gaps] })).status, 422)
  const wrong = await other.send(there, at({ input: { why: 'Quotes mark the text.', answer: 'z' } }))
  assert.equal(wrong.status, 422, 'A page nobody can finish is refused whenever it is found.')
  const saved = await other.send(there, at({ input: { answer: 'a', prompt: long } }))
  assert.equal(saved.status, 200, JSON.stringify(saved.body))
  const { body: { trail } } = await other.call('GET', `/api/courses/${courseId}/trail`, 'u1')
  assert.match(JSON.stringify(trail), /question-long/)
  await other.close()
})

test('a page that goes on with the last program is saved whole, and follows when that one is mended', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/plans', { ...plan, ...answers, lessons: plan.lessons.slice(0, 1) })
  const lessons = `/api/plans/${kept.courseId}/lessons`
  const next = ({ kind: 'run-code', goesOn: true, add: 'name = "Ana"', change: [{ line: 1, to: 'print("Hi", 2 + 3)' }], input: { prompt: 'What does this program print?', mistakes: [{ entry: 'Hi 2 + 3', say: 'There are no quotes round 2 + 3, so Python works it out first.' }], why: 'Python works 2 + 3 out, and puts a space between the two.' } })
  const nowhere = await send(lessons, { lessonId: 'make-it-talk', pages: [{ ...introduction, before: undefined, goesOn: true }, ...opening.slice(1)] })
  assert.match(nowhere.body.error, /Page 0 has "goesOn", and there is no page before it/)

  const broken = { ...gaps, input: { ...(gaps as any).input, code: 'print("___"' } }
  const refused = await send(lessons, { lessonId: 'make-it-talk', pages: [...opening.slice(0, -1), broken, next] })
  assert.equal(refused.status, 422, JSON.stringify(refused.body).slice(0, 1500))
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
  // Also beside a page that is wrong in itself, where it used to be told only after that one was mended.
  const both = await send(lessons, { lessonId: 'say-two-things', pages: [text('In this lesson you will learn what print does.'), ...pages, { kind: 'choose-one', input: { ...ask('Hi').input, answer: 'nowhere' } }] })
  assert.ok(both.body.problems.some((problem: { code: string }) => problem.code === 'about-the-course') && both.body.problems.some((problem: { code: string }) => problem.code !== 'about-the-course'), JSON.stringify(both.body.problems))
  await close()
})

test('every problem of a lesson comes at once, and a plan is its owner\'s alone', async () => {
  const { send, connect, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  const lessons = `/api/plans/${kept.courseId}/lessons`
  const { body } = await send(lessons, { lessonId: 'make-it-talk', pages: [text('The JVM runs it.'), { kind: 'choose-one', input: { ...ask('Hi').input, why: undefined } }] })
  assert.deepEqual(body.problems.map((problem: any) => [problem.at, problem.code]), [['pages', 'only-picks'], ['pages[0]', 'course-page'], ['pages[0]', 'word-unexplained'], ['pages[1].why', 'no-reason']])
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
  assert.equal(refused.status, 422, JSON.stringify(refused.body).slice(0, 1500))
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

test('help is kept where it fits, and never costs the lesson', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  const stuck = { ...ask('Hi'), help: { step: 'Look at what stands between the quotes.', point: 'snakes' } }
  const one = await send(`/api/plans/${kept.courseId}/lessons`, { lessonId: 'make-it-talk', pages: [...opening.slice(0, 2), stuck, ...opening.slice(3)] })
  assert.equal(one.status, 200, JSON.stringify(one.body))
  assert.match(one.body.text, /Page 3: .*"snakes" is not on this page/)
  const read = async () => { const { course, version } = (await call('GET', `/api/courses/${kept.courseId}`, as)).body; return { version, page: own(course)[2] } }
  const { version, page } = await read()
  assert.deepEqual(page.help, { step: stuck.help.step })

  const edit = await call('POST', `/api/courses/${kept.courseId}/ops`, as, { baseVersion: version, ops: [{ op: 'page.set', args: { lessonId: 'make-it-talk', pageId: page.id, help: { step: 'Read the quotes.', point: 'line 7' } } }] })
  assert.equal(edit.status, 200, JSON.stringify(edit.body))
  assert.match(edit.body.change.summary, /"line 7" is not on this page/)
  assert.deepEqual((await read()).page.help, { step: 'Read the quotes.' })
  await close()
})

test('a page where they write one part with the rest of the program there is made by Syntax, and the lesson is saved', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  const lessons = `/api/plans/${kept.courseId}/lessons`
  const loop = 'n = 3\nwhile n > 0:\n    print(n)\n    n = n - 1'
  const shown = text(`\`while\` asks its question again after every round, and runs the lines under it while the answer is yes. Here \`n\` goes 3, 2 and 1, and then the answer is no.\n\n\`\`\`python\n${loop}\n\`\`\``)
  const alone = { kind: 'write-code', input: { prompt: 'Write a program that shows 3, 2 and 1, one under the other.', language: 'python', code: '', solution: loop, tests: [{ prints: '3\n2\n1' }], why: '`while` runs its lines again until `n` is 0.' } }
  // The first lesson of a course has its second look first, and that answer says what Syntax added.
  const looked = await call('POST', lessons, as, { lessonId: 'make-it-talk', pages: [...opening, shown, alone] })
  const saved = await send(lessons, { lessonId: 'make-it-talk', pages: [...opening, shown, alone] })
  assert.equal(saved.status, 200, JSON.stringify(saved.body))
  assert.match(looked.body.next, /Page \d+: Syntax added this page, because no page had them write a loop with the rest of the program there\. It is the program of the page after it, with `while n > 0:` left for them to write\./)
  const pages = own((await call('GET', `/api/courses/${kept.courseId}`, as)).body.course)
  const made = pages.at(-2)
  assert.equal(made.kind, 'write-code')
  assert.equal(made.input.prompt, 'Write the missing line. It starts with `while`.')
  assert.equal(made.input.code, 'n = 3\n# Write this line\n    print(n)\n    n = n - 1')
  assert.deepEqual(pages.at(-1).input.solution, loop)
  await close()
})

test('a page Syntax can make waits while another fault is mended, and is made once it is', async () => {
  const { send, call, as, close } = await ai()
  const { body: kept } = await send('/api/plans', plan)
  const lessons = `/api/plans/${kept.courseId}/lessons`
  const loop = 'n = 3\nwhile n > 0:\n    print(n)\n    n = n - 1'
  const shown = text(`\`while\` asks its question again after every round, and runs the lines under it while the answer is yes. Here \`n\` goes 3, 2 and 1, and then the answer is no.\n\n\`\`\`python\n${loop}\n\`\`\``)
  const alone = { kind: 'write-code', input: { prompt: 'Write a program that shows 3, 2 and 1, one under the other.', language: 'python', code: '', solution: loop, tests: [{ prints: '3\n2\n1' }], why: '`while` runs its lines again until `n` is 0.' } }
  const silent = { ...ask('Yo'), input: { ...ask('Yo').input, choices: [{ id: 'a', label: 'Yo' }, { id: 'b', label: '"Yo"' }] } }
  const pages = [...opening, silent, shown, alone]
  const refused = await call('POST', lessons, as, { lessonId: 'make-it-talk', pages })
  assert.equal(refused.status, 422, JSON.stringify(refused.body).slice(0, 1500))
  const codes = refused.body.problems.map((problem: { code: string }) => problem.code)
  assert.ok(!codes.includes('alone-too-soon'), codes.join(', '))
  const looked = await call('POST', lessons, as, { lessonId: 'make-it-talk', pages: [{ at: opening.length, ...ask('Yo') }] })
  assert.match(looked.body.next ?? looked.body.text ?? '', /Syntax added this page, because no page had them write a loop/)
  const saved = await call('POST', lessons, as, { lessonId: 'make-it-talk', explained: [] })
  assert.equal(saved.status, 200, JSON.stringify(saved.body))
  const made = own((await call('GET', `/api/courses/${kept.courseId}`, as)).body.course).at(-2)
  assert.equal(made.input.code, 'n = 3\n# Write this line\n    print(n)\n    n = n - 1')
  await close()
})
