// The voice of a lesson. Any sentence a lesson can say has its sound made once, by server/voice/serve.py at VOICE_URL, and
// kept for everybody who says the same. Without VOICE_URL no lesson speaks, and every lesson is whole without it.
//
//   POST /api/voice { sentences, courseId?, ahead?: true }  ->  { recordings: [{ id, words, mouth } | null, ...], more }
//   GET  /api/voice/:id                                     ->  the sound, m4a
//
// `sentences` are saidOf() of the course package, and `recordings` stand in their order. What is there comes at once. Where
// nothing is there yet the answer waits for the first one, HOLDS_MS at the most. `more` says that those still null are being
// made: ask again at once, for these alone. Without `more` they will not come, and the page is not asked for again. `ahead`
// is for the page after this one: it never waits, and is made after all that somebody is waiting for. Whoever leaves the
// page ends the request, and what only they waited for goes behind the rest.
//
//   const known = new Map()
//   for (let left = sentences; left.length;) {
//     const { recordings, more } = await post('/api/voice', { sentences: left, courseId }, signal)
//     recordings.forEach((one, n) => one && known.set(left[n], one))     // play as soon as the next one is known
//     left = left.filter(one => !known.has(one))
//     if (!more) break
//   }
//
// Who may have a sentence made, since making costs: somebody signed in, NEW_AN_HOUR at the most, and anyone at all for what
// a published course says (`courseId`). What is there already is for everybody who knows the sentence.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { desc, eq, gt, inArray, lt, sql } from 'drizzle-orm'
import { allAloud } from '@syntax-platform/course/moments'
import type { CourseDoc } from '@syntax-platform/course'
import { Hono } from 'hono'
import { authenticate, type AuthConfig } from './auth.ts'
import type { Db } from './db/index.ts'
import { courses, sounds } from './db/schema.ts'
import { events } from './events.ts'
import { log } from './log.ts'
import { officialCourseById } from './officialCourses.ts'
import { readLatestReleaseWithOwner } from './releases.ts'
import { lessonTypes } from './tools.ts'
import { arrive, isBanned } from './users.ts'
import { askAwake } from './wakes.ts'

/** How it is said. Any change to the file makes every sentence again, as it is next asked for. */
const PROFILE = createHash('sha256').update(readFileSync(new URL('../voice/profile.json', import.meta.url))).digest('hex')
const idOf = (said: string) => createHash('sha256').update(`${PROFILE}\n${said}`).digest('hex').slice(0, 32)

/** A page asks for its own sentences and the replies to its answer. */
const [MOST_ASKED, LONGEST] = [120, 1000]
const HOLDS_MS = 8000
/** More than anybody learns in an hour: about 25 minutes of new speech. */
const NEW_AN_HOUR = 400
const HOUR_MS = 3_600_000
const DAY_MS = 24 * HOUR_MS
/** What nobody has asked for in so long is removed, and made again if somebody does. */
const KEPT_MS = 60 * DAY_MS
/** An AI writes several lessons in a row. */
const SETTLES_MS = 1500
const TAKES_AT_MOST_MS = 60_000
/** It sleeps while nobody uses it, and is paid by the time it is awake: this long after the last sentence it sleeps again. */
const WAKES_MS = 45_000
const SLEEPS_AFTER_MS = 10 * 60_000
/** Not heard from in so long, it may be asleep: Railway waits at least 5 minutes. */
const MAY_SLEEP_MS = 4 * 60_000
/** More than a busy day needs. Past it lessons have only the sound that is there, so nothing that goes wrong can spend the month. */
const AWAKE_A_DAY_MS = 6 * HOUR_MS
/** Past this, what is least needed is left to be made when somebody opens it. */
const MOST_WAITING = 5000
/** Somebody is waiting for it; they will in a moment; a course was saved, the first lesson before the second. */
const [NOW, SOON, SAVED] = [0, 1, 2]
const TRIES = 3
const LOOKS_MS = 300
const SHORT_REST_MS = 5000

interface Waiting { said: string; /** What matters more is lower, by the first number that differs. */ rank: readonly [band: number, place: number, turn: number]; tries: number }
const sooner = ({ rank: a }: Waiting, { rank: b }: Waiting) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
const chunks = <T>(all: readonly T[], size: number) => Array.from({ length: Math.ceil(all.length / size) }, (_, n) => all.slice(n * size, (n + 1) * size))

/** Nobody is at the other end: it starts, or starts again. That says nothing about the sentence. */
class NoVoice extends Error {}
async function soundOf(url: string, said: string) {
  const answer = await askAwake(url, { method: 'POST', body: JSON.stringify({ words: said.split('\n') }) }, { wakesMs: WAKES_MS, takesMs: TAKES_AT_MOST_MS })
    .catch(error => { throw error instanceof TypeError ? new NoVoice(String(error.cause ?? error)) : error })
  if (!answer.ok) throw new Error(`The voice answered ${answer.status}: ${(await answer.text()).slice(0, 200)}`)
  const { audio, words, mouth } = await answer.json() as { audio: string; words: [number, number][]; mouth: string }
  return { audio: Buffer.from(audio, 'base64'), words, mouth }
}

/** Until it can speak. It opens its door at once and answers 503 while it is still loading. */
async function wakes(url: string) {
  for (const until = Date.now() + WAKES_MS; ;) {
    const answer = await askAwake(url, {}, { wakesMs: until - Date.now(), takesMs: TAKES_AT_MOST_MS }).catch(error => { throw new NoVoice(String((error as Error).cause ?? error)) })
    await answer.body?.cancel()
    if (answer.status !== 503) return
    if (Date.now() > until) throw new NoVoice('It did not wake in time.')
    await new Promise(done => setTimeout(done, LOOKS_MS))
  }
}

/** Makes one sentence at a time, always the one that matters most just now. */
export class Voice {
  private readonly waiting = new Map<string, Waiting>()
  private readonly watching = new Set<() => void>()
  private readonly saves = new Map<string, NodeJS.Timeout>()
  /** What the voice could not say, until when it is not tried again. */
  private readonly refused = new Map<string, number>()
  private busy = false
  private heardAt = 0
  private stopped = false
  private turn = 0
  private failures = 0
  private restsUntil = 0
  /** It rests because nobody answered, so whoever asks next has it tried at once. */
  private absent = false
  private timer: NodeJS.Timeout | undefined
  private readonly awake = new Awake()
  private readonly sweeper: NodeJS.Timeout
  private readonly db: Db
  private readonly url: string

  constructor(db: Db, url: string) {
    this.db = db
    this.url = url
    events.on('course', this.saved)
    // A course that a stop has left unfinished. Older ones are made when somebody opens them.
    void db.select({ id: courses.id }).from(courses).where(gt(courses.updatedAt, new Date(Date.now() - DAY_MS))).orderBy(desc(courses.updatedAt)).limit(50)
      .then(all => all.forEach(({ id }) => this.saved({ courseId: id })), error => log('error', 'voice.start_failed', { error: String(error) }))
    const sweep = () => void db.delete(sounds).where(lt(sounds.askedAt, new Date(Date.now() - KEPT_MS))).catch(error => log('error', 'voice.sweep_failed', { error: String(error) }))
    sweep()
    this.sweeper = setInterval(sweep, DAY_MS).unref()
  }

  stop() {
    this.stopped = true
    for (const timer of [this.timer, ...this.saves.values()]) clearTimeout(timer)
    clearInterval(this.sweeper)
    this.awake.stop()
    events.off('course', this.saved)
    this.tell()
  }

  private readonly saved = ({ courseId }: { courseId: string }) => {
    clearTimeout(this.saves.get(courseId))
    this.saves.set(courseId, setTimeout(() => {
      this.saves.delete(courseId)
      void this.wantsCourse(courseId).catch(error => log('error', 'voice.course_failed', { courseId, error: String(error) }))
    }, SETTLES_MS).unref())
  }

  private async wantsCourse(courseId: string) {
    const [row] = await this.db.select({ document: courses.document, removedAt: courses.removedAt }).from(courses).where(eq(courses.id, courseId))
    if (!row || row.removedAt) return
    for (const [n, { pages }] of row.document.lessons.entries()) {
      const all = new Map(pages.flatMap(page => allAloud(page, lessonTypes)).map(said => [idOf(said), said]))
      for (const ids of chunks([...all.keys()], 500)) for (const { id } of await this.db.select({ id: sounds.id }).from(sounds).where(inArray(sounds.id, ids))) all.delete(id)
      this.wants([...all], SAVED + n)
    }
  }

  /** These are to be made, in this order. What already waits for less comes forward, and nothing goes back. */
  wants(all: readonly (readonly [id: string, said: string])[], band: number) {
    if (this.stopped || this.awake.enough()) return
    const turn = ++this.turn
    all.forEach(([id, said], place) => {
      if ((this.refused.get(id) ?? 0) > Date.now()) return
      const old = this.waiting.get(id), one: Waiting = { said, rank: [band, place, turn], tries: old?.tries ?? 0 }
      if (!old || sooner(one, old) < 0) this.waiting.set(id, one)
    })
    if (this.absent && band === NOW) this.restsUntil = 0
    if (this.waiting.size > MOST_WAITING) for (const [id] of [...this.waiting].sort(([, a], [, b]) => sooner(a, b)).slice(MOST_WAITING)) this.waiting.delete(id)
    void this.next()
  }

  /** Nobody waits for these any more. */
  leaves(ids: readonly string[]) {
    for (const id of ids) {
      const one = this.waiting.get(id)
      if (one?.rank[0] === NOW) this.waiting.set(id, { ...one, rank: [SOON, one.rank[1], one.rank[2]] })
    }
  }

  waits = (id: string) => this.waiting.has(id)
  /** Whether it is worth waiting for: a voice that failed a few times in a row is not. */
  comes = (id: string) => !this.stopped && this.restsUntil - Date.now() < SHORT_REST_MS && this.waiting.has(id)

  /** Waits until one of these is made, or none of them is coming. */
  async one(ids: readonly string[], signal: AbortSignal) {
    const until = Date.now() + HOLDS_MS
    while (!signal.aborted && Date.now() < until && ids.every(this.comes)) {
      await new Promise<void>(done => {
        const over = () => { clearTimeout(timer); this.watching.delete(over); signal.removeEventListener('abort', over); done() }
        const timer = setTimeout(over, until - Date.now())
        this.watching.add(over)
        signal.addEventListener('abort', over)
      })
    }
  }
  private tell() { for (const over of [...this.watching]) over() }

  private async next() {
    if (this.busy || this.stopped || !this.waiting.size) return
    if (this.awake.enough()) { this.waiting.clear(); return this.tell() }
    const rest = this.restsUntil - Date.now()
    if (rest > 0) { clearTimeout(this.timer); this.timer = setTimeout(() => void this.next(), rest).unref(); return }
    this.busy = true
    this.awake.asked()
    if (Date.now() - this.heardAt > MAY_SLEEP_MS) {
      try {
        await wakes(this.url)
      } catch (error) {
        this.isAbsent(error)
        return this.goesOn()
      }
    }
    // Chosen only now: while it woke, somebody may have opened a page.
    const first = [...this.waiting].reduce<[string, Waiting] | null>((best, other) => (best && sooner(other[1], best[1]) >= 0 ? best : other), null)
    if (!first || this.stopped) return this.goesOn()
    const [id, one] = first
    const started = performance.now()
    try {
      await this.db.insert(sounds).values({ id, ...await soundOf(this.url, one.said) }).onConflictDoNothing()
      this.waiting.delete(id)
      this.failures = 0
      this.heardAt = Date.now()
      this.awake.made()
      this.absent = false
      log('info', 'voice.made', { id, band: one.rank[0], letters: one.said.length, ms: Math.round(performance.now() - started), left: this.waiting.size })
    } catch (error) {
      if (error instanceof NoVoice) this.isAbsent(error)
      else {
        // It is tried again, and holds up none of the others. A sentence the voice cannot say is left alone for an hour.
        const { rank, said, tries } = this.waiting.get(id) ?? one
        if (tries + 1 < TRIES) this.waiting.set(id, { rank, said, tries: tries + 1 })
        else { this.waiting.delete(id); this.refused.set(id, Date.now() + HOUR_MS) }
        if (this.refused.size > MOST_WAITING) this.refused.delete(this.refused.keys().next().value!)
        this.absent = false
        this.rests()
        log('warn', 'voice.failed', { id, tries: tries + 1, error: String(error) })
      }
    }
    this.goesOn()
  }

  private rests() { this.restsUntil = Date.now() + Math.min(60_000, 1000 * 2 ** this.failures++) }
  /** It had all the time it needs to wake, so it is not there. Whoever asks next has it tried again. */
  private isAbsent(error: unknown) {
    Object.assign(this, { absent: true, heardAt: 0, failures: 6 })
    this.rests()
    log('warn', 'voice.absent', { error: String(error), waiting: this.waiting.size })
  }
  private goesOn() {
    this.busy = false
    this.tell()
    void this.next()
  }
}

/** How long the voice has been awake today, as far as this server woke it. */
class Awake {
  private day = 0
  private before = 0
  private since = 0
  private sentences = 0
  private told = false
  private timer: NodeJS.Timeout | undefined

  asked() {
    this.since ||= Date.now()
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.slept(), SLEEPS_AFTER_MS).unref()
  }
  made() { this.sentences++ }
  enough() {
    const day = Math.floor(Date.now() / DAY_MS)
    if (day !== this.day) {
      if (this.since) this.since = Math.max(this.since, day * DAY_MS)
      Object.assign(this, { day, before: 0, told: false })
    }
    const all = this.before + (this.since && Date.now() - this.since)
    if (all < AWAKE_A_DAY_MS) return false
    if (!this.told) log('error', 'voice.enough_today', { minutes: Math.round(all / 60_000) })
    return this.told = true
  }
  private slept() {
    const ms = Date.now() - this.since
    this.before += ms
    log('info', 'voice.slept', { minutesAwake: Math.round(ms / 60_000), minutesToday: Math.round(this.before / 60_000), sentences: this.sentences })
    this.since = this.sentences = 0
  }
  stop() { clearTimeout(this.timer) }
}

/** What a published course says, for somebody who is not signed in. The newest few are remembered. */
const published = new Map<string, Set<string>>()
async function saidIn(db: Db, courseId: string): Promise<Set<string>> {
  const release = await readLatestReleaseWithOwner(db, courseId)
  const course: CourseDoc | null = release?.course ?? officialCourseById(courseId)
  if (!course) return new Set()
  const key = `${courseId}/${release?.number ?? ''}`
  const known = published.get(key)
  if (known) return known
  const ids = new Set(course.lessons.flatMap(({ pages }) => pages.flatMap(page => allAloud(page, lessonTypes))).map(idOf))
  published.set(key, ids)
  if (published.size > 30) published.delete(published.keys().next().value!)
  return ids
}

export function voiceRoutes(db: Db, auth: AuthConfig, voice: Voice | null) {
  const app = new Hono()
  let hour = 0
  const asked = new Map<string, number>()
  /** How many more this account may have made in this hour, `wanted` of them taken. */
  const allowed = (userId: string, wanted: number) => {
    const now = Math.floor(Date.now() / HOUR_MS)
    if (now !== hour) { hour = now; asked.clear() }
    const had = asked.get(userId) ?? 0, takes = Math.min(wanted, NEW_AN_HOUR - had)
    if (takes > 0) asked.set(userId, had + takes)
    return takes
  }

  const kept = async (ids: readonly string[]) => {
    if (!ids.length) return new Map<string, { id: string; words: [number, number][]; mouth: string }>()
    const found = await db.select({ id: sounds.id, words: sounds.words, mouth: sounds.mouth, askedAt: sounds.askedAt }).from(sounds).where(inArray(sounds.id, [...ids]))
    const old = found.filter(({ askedAt }) => Date.now() - askedAt.getTime() > DAY_MS).map(({ id }) => id)
    if (old.length) await db.update(sounds).set({ askedAt: sql`now()` }).where(inArray(sounds.id, old))
    return new Map(found.map(({ askedAt: _, ...one }) => [one.id, one]))
  }

  app.post('/', async c => {
    const { sentences, courseId, ahead } = await c.req.json().catch(() => ({})) as { sentences?: unknown; courseId?: unknown; ahead?: unknown }
    if (!Array.isArray(sentences) || sentences.length > MOST_ASKED || !sentences.every(one => typeof one === 'string' && one.trim() && one.length <= LONGEST))
      return c.json({ code: 'bad_request', error: `sentences: up to ${MOST_ASKED} texts of at most ${LONGEST} characters.` }, 400)
    const all = new Map((sentences as string[]).map(said => [idOf(said), said]))
    let found = await kept([...all.keys()])
    const missing = [...all].filter(([id]) => !found.has(id))
    if (voice && missing.length) {
      // Only what does not wait already is new.
      const fresh = missing.filter(([id]) => !voice.waits(id))
      let may: readonly (readonly [string, string])[] = []
      const checked = fresh.length ? await authenticate(db, auth, c.req.header('authorization')?.match(/^Bearer (.+)$/)?.[1]) : null
      const userId = checked?.ok && !isBanned(await arrive(db, checked.caller.userId)) ? checked.caller.userId : null
      if (userId) may = fresh.slice(0, allowed(userId, fresh.length))
      else if (fresh.length && typeof courseId === 'string') { const said = await saidIn(db, courseId); may = fresh.filter(([id]) => said.has(id)) }
      const comes = new Set([...may.map(([id]) => id), ...missing.flatMap(([id]) => (voice.waits(id) ? [id] : []))])
      voice.wants(missing.filter(([id]) => comes.has(id)), ahead === true ? SOON : NOW)
      // One the voice cannot say is not waited for, and keeps nobody from the others.
      const coming = missing.filter(([id]) => voice.waits(id))
      if (!found.size && coming.length && ahead !== true) {
        const ids = coming.map(([id]) => id), { signal } = c.req.raw
        await voice.one(ids, signal)
        if (signal.aborted) voice.leaves(ids)
        found = await kept([...all.keys()])
      }
    }
    const recordings = (sentences as string[]).map(said => found.get(idOf(said)) ?? null)
    return c.json({ recordings, more: !!voice && [...all.keys()].some(id => !found.has(id) && voice.comes(id)) })
  })

  app.get('/:id{[a-f0-9]{32}}', async c => {
    const [one] = await db.select({ audio: sounds.audio }).from(sounds).where(eq(sounds.id, c.req.param('id')))
    if (!one) return c.json({ code: 'not_found', error: 'There is no recording with this id.' }, 404)
    c.header('content-type', 'audio/mp4')
    c.header('cache-control', 'public, max-age=31536000, immutable')
    return c.body(new Uint8Array(one.audio))
  })
  return app
}
