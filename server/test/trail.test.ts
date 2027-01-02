import assert from 'node:assert/strict'
import { test } from 'node:test'
import { eq, sql } from 'drizzle-orm'
import { chainInWords, chainOf } from '@syntax-platform/course/trail'
import { keyOf } from '@syntax-platform/mcp/teach'
import { courses, courseTrail } from '../src/db/schema.ts'
import { sweepTrails } from '../src/trail.ts'
import { setup, spoken } from './helpers.ts'

const ask = (label: string) => spoken({ kind: 'choose-one', input: { prompt: `What does \`print("${label}")\` show?`, choices: [{ id: 'a', label }, { id: 'b', label: `"${label}"`, hint: 'The quotes only mark where the text starts and stops.' }], answer: 'a', why: `Only what is between the quotes shows: ${label}.` } })
const finish = spoken({ kind: 'run-code', input: { prompt: 'Finish the program, so that it shows `Hi`.', language: 'python', code: 'print("___")', holes: [{ answer: 'Hi', others: [{ put: 'Bye', say: 'It showed `Bye`: what stands between the quotes is what comes out.' }] }], why: '`print` shows what stands between the quotes, and that is Hi.' } })
const text = (body: string) => spoken({ kind: 'text', input: { body } })
const pages = [text('Python is a language for writing programs. A program is a list of instructions the computer follows, one line at a time. By the end you will write one that talks back.'), ask('Hi'), text('`print` shows a line of text, and only what stands between the quotes, because the quotes just mark where the text starts and stops. Lines run in turn, from the top, so the first `print` in the program is the first line on the screen.'), finish]
const base = { subject: 'coding', topic: 'Python', learner: 'has never written code' }
const plan = { ...base, level: 'beginner', key: keyOf('coding', 'beginner'), name: 'First Python', goal: 'Write a small program that talks back.', description: 'Write programs that talk back to you.', learn: ['Why it works', 'How to use it'], lessons: ['Make It Talk', 'Say Two Things'].map(name => ({ name, can: 'print a message', asks: 'Where did the quotes go?', teach: 'print and quotes', trap: 'the quotes show too', words: [] })) }

async function made() {
  const t = await setup()
  const as = (await t.connect('u1', 'Gemini')).tokens.access_token as string
  await t.call('POST', '/api/plans', as, { ...base, experience: 'new', length: 'short', asked: 'teach me python' })
  const refused = await t.call('POST', '/api/plans', as, { ...plan, goal: undefined })
  assert.equal(refused.status, 422, JSON.stringify(refused.body).slice(0, 300))
  const { body: kept } = await t.call('POST', '/api/plans', as, plan)
  const write = (sent: unknown) => t.call('POST', `/api/plans/${kept.courseId}/lessons`, as, { lessonId: 'make-it-talk', pages: sent })
  return { ...t, as, courseId: kept.courseId as string, write }
}

test('the trail of a course holds what was asked, each refusal and what changed after it, in order', async () => {
  const { call, close, courseId, write, as } = await made()
  const wrong = pages.map((page, n) => (n === 1 ? { ...page, input: { ...(page as any).input, answer: 'z' } } : page))
  assert.equal((await write(wrong)).status, 422)
  await write([{ at: 1, input: { answer: 'a' } }])
  const saved = await write([{ at: 0, input: { body: 'Python is a language for telling a computer what to do. People use it to make games and apps, and by the end you will write a small one of your own.' } }])
  assert.equal(saved.status, 200, JSON.stringify(saved.body).slice(0, 500))

  const answer = await call('GET', `/api/courses/${courseId}/trail`, 'u1')
  assert.equal(answer.status, 200)
  const { trail } = answer.body
  assert.deepEqual(trail.entries.map((entry: any) => [entry.kind, entry.end]), [['asked', undefined], ['plan-refused', undefined], ['plan', undefined], ['lesson', 'refused'], ['lesson', 'second-look'], ['lesson', 'saved']])
  assert.equal(trail.entries[0].asked, 'teach me python')
  assert.ok(trail.entries.every((entry: any) => entry.ai === 'Gemini' && /^\S+ [\da-f]{8}$/.test(entry.guidance)))
  // The first try is whole, and the ones after it hold only what differs.
  assert.deepEqual(trail.entries.slice(3).map((entry: any) => entry.pages.map((page: any) => page.at)), [[0, 1, 2, 3], [1], [0]])
  assert.doesNotMatch(JSON.stringify(trail), /u1|connection/)

  const { course } = (await call('GET', `/api/courses/${courseId}`, as)).body
  const chain = chainOf(course, trail)
  const page = chain.lessons[0]!.pages[1]!
  assert.deepEqual(page.story.map(step => step.what), ['refused', 'changed'])
  assert.deepEqual(page.story[1]!.changes, [{ field: 'Answer', before: 'z', after: 'a' }])
  assert.equal(chain.lessons[1]!.state, 'not-written')
  assert.match(chainInWords(chain), /The person asked: teach me python[\s\S]*The plan was refused[\s\S]*### Page 2 \(choose-one\)[\s\S]*Before: z\n {4}After: a/)
  await close()
})

test('only the owner and an admin read a trail, and it is no part of a course that is shared', async () => {
  const { call, close, courseId, write, as, db } = await made()
  const at = `/api/courses/${courseId}/trail`
  // A plan that is no course yet has one too: it is where an AI that gave up is seen.
  assert.equal((await call('GET', at, 'u1')).status, 200)
  await write(pages)
  assert.equal((await write(pages)).status, 200)
  await call('PUT', `/api/courses/${courseId}/link`, 'u1', { access: 'editor' })
  assert.equal((await call('GET', `/api/courses/${courseId}`, 'u2')).status, 200)
  for (const [who, status] of [['u2', 404], [as, 403], [undefined, 401]] as const) assert.equal((await call('GET', at, who)).status, status)
  assert.doesNotMatch(JSON.stringify((await call('GET', `/api/courses/${courseId}`, 'u2')).body), /guidance|has never written code/)
  assert.equal((await call('GET', `/api/courses/nothing/trail`, 'u1')).status, 404)
  // Somebody else's call about it leaves nothing in it.
  const held = async () => (await db.select().from(courseTrail).where(eq(courseTrail.courseId, courseId))).length
  const before = await held()
  const other = (await call('POST', `/api/plans/${courseId}/lessons`, 'u2', { lessonId: 5 })).status
  assert.ok(other >= 400)
  assert.equal(await held(), before)
  await close()
})

test('a trail goes when its course can no longer be put back, and when its owner goes', async () => {
  const { call, close, courseId, write, db } = await made()
  await write(pages)
  await write(pages)
  const held = async () => (await db.select().from(courseTrail)).length
  const all = await held()
  await call('DELETE', `/api/courses/${courseId}`, 'u1')
  assert.equal((await call('GET', `/api/courses/${courseId}/trail`, 'u1')).status, 404)
  await sweepTrails(db)
  assert.equal(await held(), all)
  await db.update(courses).set({ removedAt: new Date(Date.now() - 40 * 86_400_000) })
  await sweepTrails(db)
  assert.equal(await held(), 0)
  await close()

  const again = await made()
  await again.db.execute(sql`delete from users where id = 'u1'`)
  assert.equal((await again.db.select().from(courseTrail)).length, 0)
  await again.close()
})

test('a trail has an end, and the course goes on being made', async () => {
  const { close, courseId, write, db } = await made()
  await db.update(courseTrail).set({ size: 800_000 }).where(eq(courseTrail.courseId, courseId))
  await write(pages)
  assert.equal((await write(pages)).status, 200)
  const kinds = (await db.select().from(courseTrail).where(eq(courseTrail.courseId, courseId))).map(({ entry }) => entry.kind)
  assert.deepEqual(kinds.filter(kind => kind === 'full' || kind === 'lesson'), ['full'])
  await close()
})
