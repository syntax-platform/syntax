// The voice of a course. When a course is saved, each of its sentences that has no recording yet is sent to the voice
// (server/voice/serve.py, at VOICE_URL) and its sound is kept. Nobody waits for it: a page asks for what there is, and is
// whole without it. Without VOICE_URL nothing is recorded.
import { createHash } from 'node:crypto'
import { desc, eq, inArray, isNull } from 'drizzle-orm'
import { allAloud } from '@syntax-platform/course/aloud'
import { Hono } from 'hono'
import type { Db } from './db/index.ts'
import { courses, recordings } from './db/schema.ts'
import { events } from './events.ts'
import { log } from './log.ts'
import { lessonTypes } from './tools.ts'

/** Changes when the voice does, so that every sentence is recorded again. */
const VOICE = 'kokoro-1/af_heart'
const idOf = (said: string) => createHash('sha256').update(`${VOICE}\n${said}`).digest('hex').slice(0, 32)
/** A page asks for its own sentences and the replies to its answer. */
const [MOST_ASKED, LONGEST] = [120, 1000]
/** An AI writes several lessons in a row. */
const SETTLES_MS = 1500
const TAKES_AT_MOST_MS = 60_000
/** So many, and then a course saved meanwhile has its turn. */
const AT_A_TIME = 10

interface Sound { audio: string; words: [number, number][]; mouth: string }
async function sound(url: string, said: string): Promise<Sound> {
  const answer = await fetch(url, { method: 'POST', body: JSON.stringify({ words: said.split('\n') }), signal: AbortSignal.timeout(TAKES_AT_MOST_MS) })
  if (!answer.ok) throw new Error(`The voice answered ${answer.status}: ${(await answer.text()).slice(0, 200)}`)
  return await answer.json() as Sound
}

/** Records what a course has to say and has no recording of, `most` at the most. Gives whether that was all. */
async function recordCourse(db: Db, url: string, courseId: string, most: number): Promise<boolean> {
  const [row] = await db.select({ document: courses.document }).from(courses).where(eq(courses.id, courseId))
  if (!row) return true
  const wanted = new Map(row.document.lessons.flatMap(({ pages }) => pages.flatMap(page => allAloud(page, lessonTypes))).map(said => [idOf(said), said]))
  const had = await db.select({ id: recordings.id }).from(recordings).where(eq(recordings.courseId, courseId))
  for (const { id } of had) wanted.delete(id)
  const keeps = async (sound: Omit<typeof recordings.$inferInsert, 'courseId'>) => {
    // The course may have been removed for good meanwhile, and then there is nothing to keep it with.
    await db.insert(recordings).values({ ...sound, courseId }).onConflictDoNothing()
    wanted.delete(sound.id)
  }
  // What another course says too is not recorded twice.
  const elsewhere = wanted.size ? await db.selectDistinctOn([recordings.id], { id: recordings.id }).from(recordings).where(inArray(recordings.id, [...wanted.keys()])) : []
  for (const { id } of elsewhere) {
    const [one] = await db.select({ id: recordings.id, audio: recordings.audio, words: recordings.words, mouth: recordings.mouth }).from(recordings).where(eq(recordings.id, id)).limit(1)
    if (one) await keeps(one)
  }
  const started = performance.now(), now = [...wanted].slice(0, most)
  for (const [id, said] of now) {
    const { audio, words, mouth } = await sound(url, said)
    await keeps({ id, audio: Buffer.from(audio, 'base64'), words, mouth })
  }
  if (now.length) log('info', 'voice.recorded', { courseId, sentences: now.length, left: wanted.size, ms: Math.round(performance.now() - started) })
  return !wanted.size
}

/** Records each course after it is saved, the one saved last before the others, and at the start those a stop has left unfinished. */
export function startVoice(db: Db, url: string) {
  const waiting = new Map<string, number>()
  let [stopped, busy] = [false, false]
  let timer: NodeJS.Timeout | undefined
  const next = async () => {
    if (busy || stopped) return
    const now = Date.now()
    const [ready, from] = [...waiting].filter(([, from]) => from <= now).sort((a, b) => b[1] - a[1])[0] ?? []
    if (ready === undefined || from === undefined) {
      clearTimeout(timer)
      if (waiting.size) timer = setTimeout(() => void next(), Math.max(50, Math.min(...waiting.values()) - now)).unref()
      return
    }
    waiting.delete(ready)
    busy = true
    await recordCourse(db, url, ready, AT_A_TIME).then(all => { if (!all && !waiting.has(ready)) waiting.set(ready, from) }, error => {
      log('warn', 'voice.failed', { courseId: ready, error: String(error) })
      // The voice may only be starting. It is asked again later, and the course is whole meanwhile.
      if (!waiting.has(ready)) waiting.set(ready, Date.now() + 60_000)
    })
    busy = false
    void next()
  }
  const saved = ({ courseId }: { courseId: string }) => { waiting.set(courseId, Date.now() + SETTLES_MS); void next() }
  events.on('course', saved)
  void db.select({ id: courses.id }).from(courses).where(isNull(courses.removedAt)).orderBy(desc(courses.updatedAt)).then(all => {
    for (const { id } of all) if (!waiting.has(id)) waiting.set(id, 0)
    void next()
  }, error => log('error', 'voice.start_failed', { error: String(error) }))
  return () => { stopped = true; clearTimeout(timer); events.off('course', saved) }
}

/** A page sends its sentences and gets what there is of them. Who can read a sentence can hear it, and nobody else can
 *  name its recording. */
export function voiceRoutes(db: Db) {
  const app = new Hono()
  app.post('/', async c => {
    const { sentences } = await c.req.json().catch(() => ({})) as { sentences?: unknown }
    if (!Array.isArray(sentences) || sentences.length > MOST_ASKED || !sentences.every(one => typeof one === 'string' && one.length <= LONGEST))
      return c.json({ code: 'bad_request', error: `sentences: up to ${MOST_ASKED} texts of at most ${LONGEST} characters.` }, 400)
    const ids = (sentences as string[]).map(idOf)
    const found = ids.length ? await db.selectDistinctOn([recordings.id], { id: recordings.id, words: recordings.words, mouth: recordings.mouth }).from(recordings).where(inArray(recordings.id, ids)) : []
    const byId = new Map(found.map(one => [one.id, one]))
    return c.json({ recordings: ids.map(id => byId.get(id) ?? null) })
  })
  app.get('/:id{[a-f0-9]{32}}', async c => {
    const [one] = await db.select({ audio: recordings.audio }).from(recordings).where(eq(recordings.id, c.req.param('id'))).limit(1)
    if (!one) return c.json({ code: 'not_found', error: 'There is no recording with this id.' }, 404)
    c.header('content-type', 'audio/mp4')
    c.header('cache-control', 'public, max-age=31536000, immutable')
    return c.body(new Uint8Array(one.audio))
  })
  return app
}
