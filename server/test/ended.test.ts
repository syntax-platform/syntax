// A course saved with a page of a type whose code is gone is read as one that stays, and can still be changed (N186, N240).
import assert from 'node:assert/strict'
import { after, before, it } from 'node:test'
import { eq, sql } from 'drizzle-orm'
import { courses } from '../src/db/schema.ts'
import { sampleCourse, setText, setup } from './helpers.ts'

let t: Awaited<ReturnType<typeof setup>>
before(async () => (t = await setup()))
after(() => t.close())

it('opens and can be changed, whatever the page was when it was saved', async () => {
  const made = await t.call('POST', '/api/courses', 'user_old', { course: sampleCourse() })
  const path = `/api/courses/${made.body.id}`
  const old = { id: 'old', kind: 'choose-points', input: { prompt: 'Which point is on the line?', x: { min: 0, max: 5 }, y: { min: 0, max: 5 }, curves: [{ expr: 'x' }], points: [{ x: 1, y: 1, right: true }, { x: 2, y: 3 }, { x: 4, y: 2 }] } }
  await t.db.execute(sql`update courses set document = jsonb_insert(document, '{lessons,0,pages,0}', ${JSON.stringify(old)}::jsonb) where id = ${made.body.id}`)
  const read = await t.call('GET', path, 'user_old')
  assert.deepEqual(read.body.course.lessons[0].pages.slice(0, 1).map((page: { id: string; kind: string }) => [page.id, page.kind]), [['old', 'choose-one']])
  const edited = await t.call('POST', `${path}/ops`, 'user_old', { ops: [setText('rise-over-run', 'intro', 'Rise over run.')] })
  assert.equal(edited.status, 200)
  const [row] = await t.db.select({ kind: sql<string>`${courses.document} #>> '{lessons,0,pages,0,kind}'` }).from(courses).where(eq(courses.id, made.body.id))
  assert.equal(row?.kind, 'choose-one')
})
