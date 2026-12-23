// Fills Dev's own database with an invented, busy Syntax, so the admin portal can be looked at (docs/running/admin.md).
// It only ever writes to this checkout's .syntax-dev, and only while Dev is stopped.
//
//   node scripts/admin-sample.mjs
import { randomUUID } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { devHomeDir, lockDevHome } from './dev-home.mjs'
import { openDb } from '../server/src/db/index.ts'
import * as t from '../server/src/db/schema.ts'
import { eq } from '../server/node_modules/drizzle-orm/index.js'

const DAY = 86_400_000
const root = fileURLToPath(new URL('..', import.meta.url))
const busy = await lockDevHome(devHomeDir(root), 'admin-sample')
if (busy) {
  console.error(`Dev is running (${busy}). Stop it first, then run this again.`)
  process.exit(1)
}

// The same people every time.
let seed = 20261223
const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
const below = most => Math.floor(random() * most)
const now = Date.now()
const ago = days => new Date(now - days * DAY)
const dayOf = date => date.toISOString().slice(0, 10)

const NAMES = ['Amara Osei', 'Theo Lindqvist', 'Priya Raman', 'Mateo Cruz', 'Yuki Tanabe', 'Freya Holm', 'Idris Bello', 'Clara Weiss', 'Noor Haddad', 'Ravi Menon', 'Elsie Brandt', 'Kofi Mensah', 'Lucia Ferri', 'Omar Said', 'Hana Novak', 'Jonas Beck', 'Zara Malik', 'Pavel Orlov', 'Mina Park', 'Tomas Vega', 'Ada Winther', 'Samir Aziz', 'Greta Lund', 'Diego Salas']
const { db, close } = await openDb(path.join(devHomeDir(root), 'server'))

const people = Array.from({ length: 140 }, (_, at) => {
  const joined = 1 + below(at < 30 ? 170 : 110)
  return { id: `sample-${at}`, publicId: `sample${String(at).padStart(4, '0')}`, displayName: NAMES[at] ?? null, joined, keen: random() ** 2 }
})
await db.insert(t.users).values(people.map(({ id, publicId, displayName, joined }, at) => ({
  id, publicId, displayName, official: at === 0, role: at === 1 ? 'admin' : 'learner', createdAt: ago(joined), updatedAt: ago(joined),
  ...(at === 13 ? { bannedUntil: new Date(now + 5 * DAY), banReason: 'Published the same advert eleven times.' } : {}),
}))).onConflictDoNothing()

const files = readdirSync(path.join(root, 'courses')).filter(file => file.endsWith('.syntax'))
const documents = files.map(file => JSON.parse(readFileSync(path.join(root, 'courses', file), 'utf8')))
const days = [], finished = [], library = []
for (const { id, joined, keen } of people) {
  let last = null
  for (let day = Math.min(joined, 180); day >= 0; day--) {
    const weekend = [0, 6].includes(ago(day).getUTCDay()) ? 0.6 : 1
    if (random() > (0.08 + keen * 0.6) * weekend) continue
    days.push({ userId: id, day: dayOf(ago(day)) })
    last = ago(day + random() * 0.02)
    for (let lesson = below(3); lesson > 0; lesson--) {
      const course = documents[Math.floor(random() ** 1.7 * documents.length)]
      finished.push({ userId: id, courseId: course.id, lessonId: `${day}-${lesson}`, localDay: dayOf(ago(day)), finishedAt: last })
    }
  }
  if (last) await db.update(t.users).set({ lastSeenAt: last }).where(eq(t.users.id, id))
}
const inParts = async (table, rows) => { for (let at = 0; at < rows.length; at += 500) await db.insert(table).values(rows.slice(at, at + 500)).onConflictDoNothing() }
await inParts(t.userDays, days)
await inParts(t.lessonActivity, finished)
await inParts(t.lessonProgress, finished.map(({ userId, courseId, lessonId, finishedAt }) => ({ userId, courseId, lessonId, status: 'completed', completedAt: finishedAt })))

const makers = [2, 3, 5, 7, 9, 13, 16]
for (const [at, document] of documents.entries()) {
  const id = `sample-made-${at}`, owner = people[makers[at % makers.length]].id, made = ago(4 + at * 6)
  const theirs = { ...document, id, name: ['Reading Charts', 'Clock Arithmetic', 'How Orbits Work', 'Logic Gates', 'Counting Choices', 'Why Songs Repeat', 'Sorting by Hand', 'Springs', 'The Unit Circle'][at] ?? document.name }
  const down = at === 5, draft = at === 7
  await db.insert(t.courses).values({
    id, ownerId: owner, document: theirs, version: 1, listed: !down && !draft, publishedVersion: draft ? null : 1, createdAt: made, updatedAt: made,
    ...(down ? { takenDownAt: ago(2), takenDownReason: 'Copied from a paid book.' } : {}),
  }).onConflictDoNothing()
  if (!draft) await db.insert(t.releases).values({ docType: 'course', docId: id, number: 1, version: 1, document: theirs, note: at === 0 ? 'Two new lessons, and clearer answers.' : null, publishedAt: made, publishedBy: owner, reviewedAt: at < 2 ? null : made }).onConflictDoNothing()
  for (const person of people.slice(0, 60)) if (random() < 0.3) library.push({ userId: person.id, courseId: id, source: 'community' })
}
await inParts(t.userLibrary, library)

const apps = ['Claude', 'ChatGPT', 'Cursor'].map((name, at) => ({ id: `sample-app-${at}`, name, redirectUris: ['http://localhost/callback'], createdAt: ago(90) }))
await db.insert(t.oauthClients).values(apps).onConflictDoNothing()
await db.insert(t.aiConnections).values(people.slice(0, 34).map((person, at) => ({
  id: `sample-link-${at}`, userId: person.id, clientId: apps[at % 7 < 4 ? 0 : at % 7 < 6 ? 1 : 2].id, createdAt: ago(1 + below(60)), lastUsedAt: ago(random() * 9),
  scope: at === 1 ? 'admin' : 'courses', channel: at % 9 === 2 ? 'beta' : 'stable',
}))).onConflictDoNothing()
await db.insert(t.problemReports).values([
  { id: 'sample-report-1', received: ago(0.1), kind: 'log', body: { note: 'The slider jumps back when I let go of it.', route: '/course/unit-circle/lesson/turning', build: '0.4.2', lines: [{ time: '2026-12-23T09:14:02Z', level: 'warn', event: 'lesson.pointer_lost', route: '/course/unit-circle/lesson/turning' }, { time: '2026-12-23T09:14:03Z', level: 'info', event: 'lesson.answer', route: '/course/unit-circle/lesson/turning' }] } },
  { id: 'sample-report-2', received: ago(1.4), kind: 'log', body: { route: '/library', build: '0.4.2', lines: [{ time: '2026-12-22T18:40:41Z', level: 'error', event: 'server.no_answer', route: '/library' }] } },
]).onConflictDoNothing()

const person = at => ({ targetKind: 'person', targetId: people[at].publicId, targetName: people[at].displayName })
const course = (at, name) => ({ targetKind: 'course', targetId: `sample-made-${at}`, targetName: name })
await db.insert(t.adminActions).values([
  { id: randomUUID(), at: ago(0.05), adminId: people[1].id, action: 'approve_course', ...course(2, 'How Orbits Work'), back: null },
  { id: randomUUID(), at: ago(0.2), adminId: people[1].id, connectionId: 'sample-link-1', aiName: 'Claude', action: 'ban_person', ...person(13), reason: 'Published the same advert eleven times.', back: { action: 'lift_ban', input: { personId: people[13].publicId } } },
  { id: randomUUID(), at: ago(1.1), adminId: people[1].id, action: 'set_official', ...person(0), back: { action: 'set_official', input: { personId: people[0].publicId, official: false } } },
  { id: randomUUID(), at: ago(2), adminId: people[1].id, connectionId: 'sample-link-1', aiName: 'Claude', action: 'take_down_course', ...course(5, 'Why Songs Repeat'), reason: 'Copied from a paid book.', back: { action: 'put_back_course', input: { courseId: 'sample-made-5' } } },
])
await db.insert(t.adminRequests).values([
  { id: randomUUID(), askedAt: ago(0.02), expiresAt: new Date(now + 2.9 * DAY), adminId: people[1].id, connectionId: 'sample-link-1', aiName: 'Claude', action: 'ban_person', input: { personId: people[16].publicId, reason: 'Three courses taken down in one week for the same copied text.' }, targetName: people[16].displayName },
])
await close()
console.log(`Done: ${people.length} people, ${days.length} days, ${finished.length} lessons. Start Dev and open /admin.`)
process.exit(0)
