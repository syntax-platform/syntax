// Courses: one checked document per course and an ordered change log. Every writer (the website,
// the CLI, an AI over MCP) comes through these functions, so every change is checked by the course
// core, saved with its inverse, and announced to open editors after it commits.
//
// Ported from Syntax's own data layer in the old fork (113ec4a5): canvas/server/courses.ts
// (applyCourseOps, serialize, fix-style errors) and canvas/server/db/courseDocs.ts (the versioned
// save in one transaction). Frames, canvases and drawCourse are gone: the document is the course.
import { createHash, randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { EventEmitter } from 'node:events'
import { and, asc, desc, eq, gt, gte, inArray, isNull, or, sql, TransactionRollbackError } from 'drizzle-orm'
import { applyOps, checkCourse, listKinds, listOps, publicCheck, readKind, taskOf, upgradeCourse, type CourseDoc, type OpCall, type Problem } from '@syntax-platform/course'
import { JOB_STATES, LINK_ACCESS, ROLES, type CourseStatus, type ErrorCode, type JobState, type Maker, type Role } from '@syntax-platform/course/actions'
import { courseKinds } from '@syntax-platform/course/parts'
import { workCourse, workPage } from '@syntax-platform/course/work'
import { workEdits } from './workEdits.ts'
import type { Db } from './db/index.ts'
import { aiConnections, courseChanges, courseMembers, courses, makers, oauthClients, releases, runs } from './db/schema.ts'
import { log } from './log.ts'

export const kinds = courseKinds()

export { LINK_ACCESS, ROLES, type Role } from '@syntax-platform/course/actions'
export type LinkAccess = (typeof LINK_ACCESS)[number]
export const atLeast = (role: Role | null, need: Role) => role !== null && ROLES.indexOf(role) >= ROLES.indexOf(need)

export interface Actor {
  kind: 'person' | 'ai' | 'cli'
  id: string
  connectionId?: string
  aiName?: string
  runId?: string
}

export interface Change {
  version: number
  kind: 'create' | 'edit' | 'undo' | 'redo' | 'remove'
  /** For undo and redo: the version this change reversed. */
  undoes: number | null
  actor: Actor
  summary: string | null
  ops: OpCall[]
  createdAt: number
}

export type Fail = {
  ok: false
  status: 400 | 401 | 403 | 404 | 409 | 422 | 429
  /** Left out, it follows from the status (codeOf). */
  code?: ErrorCode
  error: string
  problems?: Problem[]
  resetAt?: number
  next?: string
}
export type Done<T> = ({ ok: true } & T) | Fail
const fail = (status: Fail['status'], error: string, code?: ErrorCode): Fail => ({ ok: false, status, error, ...(code ? { code } : {}) })

export type RunStatus = JobState

export interface RunSummary {
  id: string
  actorId: string
  actorKind: 'person' | 'ai' | 'cli'
  connectionId: string | null
  aiName: string | null
  job: string | null
  status: RunStatus
  summary: string | null
  courseId: string | null
  lessonId: string | null
  pageId: string | null
  startedAt: number
  updatedAt: number
  endedAt: number | null
}

export interface CourseEvent {
  userId: string
  courseId: string
  version: number
  kind: string
  status: CourseStatus
  lastAi: string | null
}

/** Changes and access updates, sent after they commit. The live rooms listen here. */
export const events = new EventEmitter<{
  change: [courseId: string, change: Change]
  access: [courseId: string]
  published: [courseId: string, version: number, number: number]
  unpublished: [courseId: string]
  run: [run: RunSummary]
  course: [update: CourseEvent]
  connection_revoked: [connectionId: string, userId: string]
}>()

/** One change at a time per course, in the order they arrived. The SQL version check below still
 *  keeps two server processes from losing each other's work: the loser gets a 409. */
const queues = new Map<string, Promise<unknown>>()
function serialize<T>(courseId: string, work: () => Promise<T>): Promise<T> {
  const next = (queues.get(courseId) ?? Promise.resolve()).then(work, work)
  const settled = next.catch(() => undefined)
  queues.set(courseId, settled)
  void settled.then(() => queues.get(courseId) === settled && queues.delete(courseId))
  return next
}

// History and undo need the operations, never a copy of every resulting course.
type Row = typeof courseChanges.$inferSelect
const changeOf = (row: Row, aiName?: string | null): Change => ({
  version: row.version,
  kind: row.kind as Change['kind'],
  undoes: row.undoes,
  actor: {
    kind: row.actorKind as Actor['kind'],
    id: row.actorId,
    ...(row.connectionId ? { connectionId: row.connectionId } : {}),
    ...(aiName ? { aiName } : {}),
    ...(row.runId ? { runId: row.runId } : {}),
  },
  summary: row.summary,
  ops: row.ops,
  createdAt: row.createdAt,
})

/** The caller's role on a course: owner, a member's role, or what the link gives. Null: no access. */
export async function roleOf(db: Db, courseId: string, userId: string): Promise<Role | null> {
  const [course] = await db.select({ ownerId: courses.ownerId, link: courses.linkAccess }).from(courses).where(and(eq(courses.id, courseId), isNull(courses.removedAt)))
  if (!course) return null
  if (course.ownerId === userId) return 'owner'
  const [member] = await db
    .select({ role: courseMembers.role })
    .from(courseMembers)
    .where(and(eq(courseMembers.courseId, courseId), eq(courseMembers.userId, userId)))
  if (member) return member.role as Role
  return course.link === 'none' ? null : (course.link as Role)
}

/** Checks access the same way for every door. A course you may not see reads as missing. */
export async function requireRole(db: Db, courseId: string, userId: string, need: Role): Promise<Done<{ role: Role }>> {
  const role = await roleOf(db, courseId, userId)
  if (!role) return fail(404, 'There is no course with that id, or it is not shared with you.')
  if (!atLeast(role, need)) {
    log('warn', 'course.access_refused', { courseId, userId, role, need })
    return fail(403, `This needs the ${need} role on the course; you are ${role === 'owner' ? 'the owner' : `a ${role}`}.`)
  }
  return { ok: true, role }
}

const restoreAfter = () => Date.now() - 30 * 24 * 60 * 60 * 1000

async function lastAiByCourse(db: Db, courseIds: string[]): Promise<Map<string, string>> {
  if (!courseIds.length) return new Map()
  const rows = await db
    .selectDistinctOn([courseChanges.courseId], {
      courseId: courseChanges.courseId,
      aiName: sql<string | null>`coalesce(${oauthClients.name}, ${runs.aiName})`,
    })
    .from(courseChanges)
    .leftJoin(aiConnections, eq(aiConnections.id, courseChanges.connectionId))
    .leftJoin(oauthClients, eq(oauthClients.id, aiConnections.clientId))
    .leftJoin(runs, eq(runs.id, courseChanges.runId))
    .where(and(inArray(courseChanges.courseId, courseIds), eq(courseChanges.actorKind, 'ai')))
    .orderBy(courseChanges.courseId, desc(courseChanges.version))
  const map = new Map<string, string>()
  for (const row of rows) if (row.aiName) map.set(row.courseId, row.aiName)
  return map
}

export async function listCourses(db: Db, userId: string, removed = false) {
  const memberOf = db.select({ id: courseMembers.courseId }).from(courseMembers).where(eq(courseMembers.userId, userId))
  const rows = await db
    .select({
      id: courses.id,
      ownerId: courses.ownerId,
      removedAt: courses.removedAt,
      name: sql<string>`${courses.document} ->> 'name'`,
      description: sql<string | null>`${courses.document} ->> 'description'`,
      colour: sql<string | null>`${courses.document} ->> 'colour'`,
      picture: sql<string | null>`${courses.document} ->> 'picture'`,
      lessons: sql<number>`coalesce(jsonb_array_length(${courses.document} -> 'lessons'), 0)::int`,
      version: courses.version,
      listed: courses.listed,
      publishedVersion: courses.publishedVersion,
      updatedAt: courses.updatedAt,
    })
    .from(courses)
    .where(removed
      ? and(eq(courses.ownerId, userId), gt(courses.removedAt, restoreAfter()))
      : and(isNull(courses.removedAt), or(eq(courses.ownerId, userId), inArray(courses.id, memberOf))))
    .orderBy(desc(courses.updatedAt))
  const courseIds = rows.map(row => row.id)
  const [memberRows, makerByOwner, lastAi] = await Promise.all([
    db.select().from(courseMembers).where(eq(courseMembers.userId, userId)),
    makersOf(db, [...new Set(rows.map(row => row.ownerId))]),
    lastAiByCourse(db, courseIds),
  ])
  const roles = new Map(memberRows.map(m => [m.courseId, m.role]))
  return rows.map(row => ({
    id: row.id,
    maker: makerByOwner.get(row.ownerId) ?? null,
    ...(removed ? { removedAt: row.removedAt } : {}),
    name: row.name,
    description: row.description ?? null,
    colour: row.colour ?? null,
    picture: row.picture ?? null,
    lessons: Number(row.lessons),
    role: row.ownerId === userId ? 'owner' : roles.get(row.id),
    version: row.version,
    status: (row.listed ? 'published' : 'draft') as 'draft' | 'published',
    listed: row.listed,
    publishedVersion: row.publishedVersion,
    lastAi: lastAi.get(row.id) ?? null,
    updatedAt: row.updatedAt,
  }))
}

export async function readCourse(db: Db, courseId: string) {
  const [row] = await db.select().from(courses).where(eq(courses.id, courseId))
  return row ?? null
}

const validRequest = (id: unknown): id is string | undefined =>
  id === undefined || (typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id))
function badRequest() {
  log('warn', 'course.invalid_request_id', {})
  return fail(400, 'Use 1 to 64 letters, digits, - or _ for requestId.')
}

function taken() {
  log('warn', 'course.request_id_taken', {})
  return fail(409, 'Another writer used this requestId. Choose a new one.')
}

// Losing a race must also roll back any run claimed in the same transaction.
function lostRace(error: unknown) {
  if (error instanceof TransactionRollbackError) return null
  throw error
}

async function firstCreation(db: Db, actor: Actor, requestId: string) {
  const [first] = await db.select({ id: courses.id, connectionId: courseChanges.connectionId })
    .from(courses)
    .innerJoin(courseChanges, and(eq(courseChanges.courseId, courses.id), eq(courseChanges.version, 1)))
    .where(and(eq(courses.ownerId, actor.id), eq(courses.requestId, requestId)))
  if (!first) return
  if (first.connectionId !== (actor.connectionId ?? null)) return taken()
  return { ok: true as const, id: first.id, version: 1 }
}

// A short id names a course in links and to an AI, so one owner never holds two with the same one.
// Removed courses keep theirs: putting one back must not make a pair. Older duplicates stay as they are.
async function shortIdTaken(tx: Pick<Db, 'select' | 'execute'>, ownerId: string, shortId: string) {
  // Two creates for one owner at once take turns here, across servers too.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'course-short-id:' + ownerId}))`)
  const rows = await tx.select({ shortId: sql<string>`${courses.document} ->> 'id'` }).from(courses)
    .where(and(eq(courses.ownerId, ownerId), or(
      sql`${courses.document} ->> 'id' = ${shortId}`,
      sql`${courses.document} ->> 'id' like ${shortId + '-%'}`,
    )))
  const taken = new Set(rows.map(r => r.shortId))
  if (!taken.has(shortId)) return null
  let n = 2
  let free = `${shortId}-${n}`
  while (taken.has(free)) free = `${shortId}-${++n}`
  if (free.length > 64) free = `${shortId.slice(0, 64 - String(n).length - 1)}-${n}`
  log('warn', 'course.short_id_taken', { ownerId, shortId, free })
  return fail(409, `You already have a course with the id "${shortId}". Use "${free}" instead.`, 'id_taken')
}

const connectionRevoked = () => fail(401, 'This connection was removed; connect the AI again.', 'not_signed_in')

async function connectionActive(db: Pick<Db, 'select'>, connectionId: string): Promise<boolean> {
  const [conn] = await db
    .select({ revokedAt: aiConnections.revokedAt })
    .from(aiConnections)
    .where(eq(aiConnections.id, connectionId))
  return !!conn && conn.revokedAt === null
}

/** Make a course from `input`, read as check_course reads it. Version 1 of its log is one `course.create`. */
export async function createCourse(db: Db, actor: Actor, input: unknown, requestId?: unknown): Promise<Done<{ id: string; version: number }>> {
  if (!validRequest(requestId)) return badRequest()
  if (requestId) {
    const previous = await firstCreation(db, actor, requestId)
    if (previous) return previous
  }
  const checked = prepareCourse(input)
  if (!checked.ok) {
    const first = checked.problems[0]!
    log('warn', 'course.create_refused', { at: first.at, problem: first.message })
    return { ...fail(422, `The course has a problem at ${first.at}: ${first.message}`), problems: checked.problems }
  }
  const id = randomUUID()
  const now = Date.now()
  const course = checked.course
  let runAfter: RunSummary | null = null
  const refused = await db.transaction(async tx => {
    if (actor.connectionId && !await connectionActive(tx, actor.connectionId)) return connectionRevoked()
    if (actor.runId) {
      const firstLesson = course.lessons[0]
      const claimed = await claimRun(tx, actor, actor.runId, {
        courseId: id,
        lessonId: firstLesson?.id ?? null,
        pageId: firstLesson?.pages[0]?.id ?? null,
      })
      if (!claimed) return wrongRun()
      runAfter = claimed
    }
    const clash = await shortIdTaken(tx, actor.id, course.id)
    if (clash) return clash
    const [created] = await tx.insert(courses)
      .values({ id, ownerId: actor.id, requestId, document: course, version: 1, createdAt: now, updatedAt: now })
      .onConflictDoNothing({ target: [courses.ownerId, courses.requestId] }).returning({ id: courses.id })
    if (!created) return tx.rollback()
    await tx.insert(courseChanges).values({
      courseId: id, version: 1, kind: 'create', actorKind: actor.kind, actorId: actor.id, connectionId: actor.connectionId, runId: actor.runId ?? null,
      ops: [{ op: 'course.create', args: { course } }], inverseOps: [], createdAt: now,
    })
  }).catch(lostRace)
  if (refused === null && requestId) return (await firstCreation(db, actor, requestId)) ?? taken()
  if (refused) return refused
  log('info', 'course.created', { courseId: id, slug: course.id, lessons: course.lessons.length, actor })
  if (runAfter) events.emit('run', runAfter)
  events.emit('course', { userId: actor.id, courseId: id, version: 1, kind: 'create', status: 'draft', lastAi: actor.kind === 'ai' ? (actor.aiName ?? null) : null })
  return { ok: true, id, version: 1 }
}

interface Plan {
  ops: OpCall[]
  kind: Change['kind']
  undoes?: number
  undoneVersions?: number[]
  reversing?: Row[]
  summary?: string
  /** Said before the core's fix when the ops are refused. */
  refusal?: string
}

// A valid inverse can overwrite a newer title or page. Check each step separately:
// another writer may have edited the same part between two steps of this job.
function reverse(course: CourseDoc, steps: Row[]) {
  const calls: OpCall[] = []
  for (const step of steps) {
    const back = applyOps(course, step.inverseOps, kinds)
    if (!back.ok) return back
    const replay = applyOps(back.course, step.ops, kinds)
    if (!replay.ok || !isDeepStrictEqual(replay.course, course))
      return { ok: false as const, fix: 'A later edit changed the same part. Review the course first.' }
    calls.unshift(back.undo)
    course = back.course
  }
  return { ok: true as const, course, undo: { op: 'batch', args: { calls } } }
}

/** Apply a planned change to the latest document and save it as the next version, in one
 *  transaction that only lands on the version it was read at. */
async function commit(
  db: Db,
  courseId: string,
  actor: Actor,
  requestId: unknown,
  plan: (current: { version: number; course: CourseDoc }) => Promise<Plan | Fail>,
): Promise<Done<{ version: number; change: Change }>> {
  if (!validRequest(requestId)) return badRequest()
  const previous = async () => {
    if (!requestId) return
    const [row] = await db.select().from(courseChanges)
      .where(and(eq(courseChanges.courseId, courseId), eq(courseChanges.requestId, requestId)))
    if (!row) return
    if (!mine(row, actor)) return taken()
    return { ok: true as const, version: row.version, change: changeOf(row, actor.aiName) }
  }
  return serialize(courseId, async () => {
    const row = await readCourse(db, courseId)
    if (!row || row.removedAt !== null) return fail(404, 'This course is unavailable. Ask its owner to check Removed.')
    const repeated = await previous()
    if (repeated) return repeated
    const planned = await plan({ version: row.version, course: row.document })
    if ('ok' in planned) return planned
    const result = planned.reversing ? reverse(row.document, planned.reversing) : applyOps(row.document, planned.ops, kinds)
    if (!result.ok) {
      log('warn', 'course.ops_refused', { courseId, kind: planned.kind, fix: result.fix, actor })
      return fail(422, planned.refusal ? `${planned.refusal} ${result.fix}` : result.fix)
    }
    const version = row.version + 1
    const now = Date.now()
    let runAfter: RunSummary | null = null
    const saved = await db.transaction(async tx => {
      if (actor.connectionId && !await connectionActive(tx, actor.connectionId)) return connectionRevoked()
      if (actor.runId) {
        const place = placeFromOps(planned.ops)
        const claimed = await claimRun(tx, actor, actor.runId, { courseId, ...place })
        if (!claimed) return wrongRun()
        runAfter = claimed
      }
      const updated = await tx
        .update(courses)
        .set({ document: result.course, version, updatedAt: now, removedAt: planned.kind === 'remove' ? now : null })
        .where(and(eq(courses.id, courseId), eq(courses.version, row.version)))
        .returning({ version: courses.version })
      if (updated.length !== 1) return tx.rollback()
      const [inserted] = await tx
        .insert(courseChanges)
        .values({
          requestId,
          courseId, version, kind: planned.kind, undoes: planned.undoes ?? null, actorKind: actor.kind, actorId: actor.id, connectionId: actor.connectionId,
          undoneVersions: planned.undoneVersions, runId: actor.runId ?? null, summary: planned.summary ?? null, ops: planned.ops, inverseOps: [result.undo], createdAt: now,
        })
        .returning()
      return inserted!
    }).catch(lostRace)
    if (!saved) {
      const winner = await previous()
      if (winner) return winner
      log('warn', 'course.save_lost_race', { courseId, baseVersion: row.version })
      return fail(409, 'The course changed while this change was saved. Read it again and resend.')
    }
    if ('ok' in saved) return saved
    const change = changeOf(saved, actor.aiName)
    log('info', 'course.changed', { courseId, version, kind: planned.kind, ops: planned.ops.length, actor })
    if (runAfter) events.emit('run', runAfter)
    if (planned.kind === 'remove') events.emit('access', courseId)
    else events.emit('change', courseId, change)
    events.emit('course', {
      userId: row.ownerId, courseId, version, kind: planned.kind,
      status: row.listed ? 'published' : 'draft',
      lastAi: actor.kind === 'ai' ? (actor.aiName ?? null) : null,
    })
    return { ok: true, version, change }
  })
}

const isOp = (op: unknown): op is OpCall =>
  !!op && typeof op === 'object' && !Array.isArray(op) && typeof (op as { op?: unknown }).op === 'string'

/** The one write: the core's ops, refused with a fix when stale (409) or when the core says no (422). */
export function applyCourseOps(db: Db, courseId: string, actor: Actor, ops: unknown, baseVersion?: number, summary?: string, requestId?: unknown) {
  return commit(db, courseId, actor, requestId, async current => {
    if (!Array.isArray(ops) || ops.length === 0)
      return fail(422, 'Send "ops": a list of operations, like [{ "op": "course.rename", "args": { "name": "Slopes" } }].')
    // A null or a bare string used to throw inside the course core and come back as a server error.
    if (!ops.every(isOp)) {
      log('warn', 'course.ops_refused', { courseId, fix: 'An operation was not an object with a name.' })
      return fail(422, 'Each operation needs "op", its name, and "args".')
    }
    if (baseVersion !== undefined && baseVersion !== current.version) {
      log('warn', 'course.stale_base', { courseId, baseVersion, version: current.version })
      return fail(409, `The course changed since you read it: it is at version ${current.version}, not ${baseVersion}. Read it again with read_outline, then send your edits with baseVersion ${current.version}.`, 'stale_version')
    }
    // Work only new edits. The inverse and replay operations in the log already have answers.
    const prepared = workEdits(current.course, ops)
    if (!prepared.ok) {
      log('warn', 'course.ops_refused', { courseId, fix: prepared.error, actor })
      return { ...fail(422, prepared.error), problems: prepared.problems }
    }
    return { ops: prepared.ops, kind: 'edit', ...(summary ? { summary: summary.slice(0, 200) } : {}) }
  })
}

async function allChanges(db: Db, courseId: string): Promise<Row[]> {
  return db.select().from(courseChanges).where(eq(courseChanges.courseId, courseId)).orderBy(asc(courseChanges.version))
}

/** Which versions are undone now: an undo row whose own undo has not been redone. */
function undoneVersions(rows: Row[]): { undone: Map<number, Row>; redone: Set<number> } {
  const redone = new Set(rows.filter(r => r.kind === 'redo').map(r => r.undoes!))
  const undone = new Map<number, Row>()
  for (const r of rows) {
    if (r.kind !== 'undo' || redone.has(r.version)) continue
    for (const v of r.undoneVersions ?? [r.undoes!]) undone.set(v, r)
  }
  return { undone, redone }
}

// Older connection edits have no stored connection id. They are never personal edits.
const mine = (r: Row, actor: Actor) => r.actorId === actor.id &&
  (actor.connectionId ? r.connectionId === actor.connectionId : r.connectionId === null && r.actorKind === 'person')

/** Undo a change by applying its stored inverse as a new change. Without `version`, the caller's
 *  latest change that is not undone. Undoing an undo is a redo. Refused with a plain reason when
 *  it no longer applies. */
export function undoChange(db: Db, courseId: string, actor: Actor, version?: number, requestId?: unknown) {
  return commit(db, courseId, actor, requestId, async () => {
    const rows = await allChanges(db, courseId)
    const { undone, redone } = undoneVersions(rows)
    const canUndo = (r: Row) => r.kind === 'edit' && !undone.has(r.version)
    const target =
      version === undefined
        ? rows.filter(r => mine(r, actor) && canUndo(r)).at(-1)
        : rows.find(r => r.version === version)
    if (!target) return fail(409, version === undefined ? 'You have no change left to undo on this course.' : `There is no version ${version}.`)
    if (actor.connectionId && !mine(target, actor)) return fail(403, 'Choose a change made by this connection.')
    // Redo makes the original edits active again. Selecting that redo explicitly
    // must mark the same originals undone, just like selecting them directly.
    const prior = target.kind === 'redo' ? rows.find(r => r.version === target.undoes) : undefined
    const originals = prior && (prior.undoneVersions ?? [prior.undoes!])
    if (originals?.some(v => undone.has(v))) return fail(409, 'Some edits are already undone. Check the course history.')
    if (target.kind === 'remove') return fail(422, 'Ask the owner to put the course back from Removed.')
    if (target.kind === 'create') return fail(422, 'Version 1 made the course; it cannot be undone.')
    if (target.kind === 'undo') {
      if (redone.has(target.version)) return fail(409, `The undo at version ${target.version} is already redone.`)
      return redoOf(target)
    }
    if (undone.has(target.version)) return fail(409, `Version ${target.version} is already undone.`)
    return {
      ops: target.inverseOps,
      reversing: [target],
      kind: 'undo',
      undoes: target.version,
      undoneVersions: originals,
      refusal: `Version ${target.version} can no longer be undone, because later changes touched the same part:`,
    }
  })
}

/** Redo the caller's latest undo that is not redone, if they made no edit since. */
export function redoChange(db: Db, courseId: string, actor: Actor, requestId?: unknown) {
  return commit(db, courseId, actor, requestId, async () => {
    const rows = await allChanges(db, courseId)
    const { redone } = undoneVersions(rows)
    let target: Row | undefined
    for (const r of rows.filter(r => mine(r, actor)).reverse()) {
      if (r.kind === 'edit' || r.kind === 'create') break
      if (r.kind === 'undo' && !redone.has(r.version)) {
        target = r
        break
      }
    }
    if (!target) return fail(409, 'You have nothing to redo on this course.')
    return redoOf(target)
  })
}

const redoOf = (undo: Row): Plan => ({
  ops: undo.inverseOps,
  reversing: [undo],
  kind: 'redo',
  undoes: undo.version,
  refusal: `The undo at version ${undo.version} can no longer be redone, because later changes touched the same part:`,
})

export async function changesAfter(db: Db, courseId: string, after: number): Promise<Change[]> {
  const rows = await db
    .select({
      row: courseChanges,
      aiName: sql<string | null>`coalesce(${oauthClients.name}, ${runs.aiName})`,
    })
    .from(courseChanges)
    .leftJoin(aiConnections, eq(aiConnections.id, courseChanges.connectionId))
    .leftJoin(oauthClients, eq(oauthClients.id, aiConnections.clientId))
    .leftJoin(runs, eq(runs.id, courseChanges.runId))
    .where(and(eq(courseChanges.courseId, courseId), gt(courseChanges.version, after)))
    .orderBy(asc(courseChanges.version))
  return rows.map(({ row, aiName }) => changeOf(row, aiName))
}

/** An account's id as others see it, so the sign-in id itself is never public. */
export const publicMakerId = (userId: string) => createHash('sha256').update(userId).digest('base64url').slice(0, 16)
const makerOf = (row: typeof makers.$inferSelect): Maker => ({ id: row.publicId ?? publicMakerId(row.userId), name: row.displayName, official: row.official })

export async function makerForOwner(db: Db, userId: string): Promise<Maker | null> {
  const [row] = await db.select().from(makers).where(eq(makers.userId, userId))
  return row ? makerOf(row) : null
}

async function makersOf(db: Db, userIds: string[]): Promise<Map<string, Maker>> {
  const rows = userIds.length ? await db.select().from(makers).where(inArray(makers.userId, userIds)) : []
  return new Map(rows.map(row => [row.userId, makerOf(row)]))
}

/** Gives an account the official check, or takes it away. The route lets only an admin this far. */
export async function setOfficial(db: Db, adminId: string, userId: string, official: unknown): Promise<Done<{ maker: Maker }>> {
  if (typeof official !== 'boolean') return fail(400, 'Send { official: true } or { official: false }.')
  const [row] = await db.update(makers).set({ official, publicId: publicMakerId(userId) }).where(eq(makers.userId, userId)).returning()
  if (!row) return fail(404, 'This account has no maker name yet. Choose one first, then try again.')
  log('info', 'maker.official_changed', { adminId, userId, official })
  return { ok: true, maker: makerOf(row) }
}

export async function makerInfo(db: Db, userId: string) {
  const [maker] = await db.select().from(makers).where(eq(makers.userId, userId))
  return { id: maker?.publicId ?? publicMakerId(userId), displayName: maker?.displayName ?? null, official: maker?.official ?? false }
}

function publicRefusal(problems: Problem[]): Fail {
  const first = problems[0]!
  return { ok: false, status: 422, error: first.message + ' ' + first.fix, problems }
}

export async function setMakerName(db: Db, userId: string, name: unknown): Promise<Done<{ id: string; displayName: string; official: boolean }>> {
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 80 || /[\r\n]/.test(name))
    return fail(422, 'Enter a maker name on one line, up to 80 characters.')
  const displayName = name.trim()
  const problems = publicCheck({ displayName })
  if (problems.length) return publicRefusal(problems)
  if (/^syntax$/i.test(displayName.normalize('NFKC'))) {
    const [maker] = await db.select({ official: makers.official }).from(makers).where(eq(makers.userId, userId))
    if (!maker?.official) return fail(422, 'Syntax is the name of the people who make Syntax. Choose another name.')
  }
  const publicId = publicMakerId(userId)
  const [saved] = await db
    .insert(makers)
    .values({ userId, publicId, displayName })
    .onConflictDoUpdate({ target: makers.userId, set: { displayName, publicId } })
    .returning()
  return { ok: true, id: publicId, displayName, official: saved?.official ?? false }
}

export async function readPublicProfile(db: Db, makerId: string) {
  const [maker] = await db.select().from(makers).where(eq(makers.publicId, makerId))
  if (!maker) return null
  const latest = await db
    .selectDistinctOn([releases.docId], {
      id: releases.docId,
      name: sql<string>`${releases.document} ->> 'name'`,
      description: sql<string | null>`${releases.document} ->> 'description'`,
      lessons: sql<number>`coalesce(jsonb_array_length(${releases.document} -> 'lessons'), 0)::int`,
      picture: sql<string | null>`${releases.document} ->> 'picture'`,
      colour: sql<string | null>`${releases.document} ->> 'colour'`,
      subject: sql<string | null>`${releases.document} ->> 'subject'`,
      number: releases.number,
      publishedAt: releases.publishedAt,
    })
    .from(releases)
    .innerJoin(courses, eq(courses.id, releases.docId))
    .where(and(eq(releases.docType, 'course'), eq(courses.ownerId, maker.userId), eq(courses.listed, true), isNull(courses.removedAt)))
    .orderBy(releases.docId, desc(releases.number))
  latest.sort((a, b) => b.publishedAt - a.publishedAt)
  return {
    maker: makerOf(maker),
    courses: latest.map(row => ({
      id: row.id,
      name: row.name,
      description: row.description ?? null,
      lessons: Number(row.lessons),
      picture: row.picture ?? null,
      colour: row.colour ?? null,
      subject: row.subject ?? null,
      number: row.number,
      publishedAt: row.publishedAt,
    })),
  }
}

const courseReleases = (id: string) => and(eq(releases.docType, 'course'), eq(releases.docId, id))

export async function readRelease(db: Db, id: string, number?: number) {
  const [release] = await db.select({
    number: releases.number, version: releases.version, course: releases.document, note: releases.note,
    publishedAt: releases.publishedAt, maker: makers,
  }).from(releases)
    .innerJoin(courses, eq(courses.id, releases.docId))
    .leftJoin(makers, eq(makers.userId, releases.publishedBy))
    .where(and(courseReleases(id), eq(courses.listed, true), number === undefined ? undefined : eq(releases.number, number)))
    .orderBy(desc(releases.number)).limit(1)
  return release && { ...release, maker: release.maker && makerOf(release.maker) }
}

/** Checks a saved course for publishing without writing anything, so an AI can open the human-only Publish window. */
export async function preparePublish(db: Db, courseId: string, userId: string, site = ''): Promise<Done<{
  ready: boolean
  courseId: string
  version: number
  maker: Maker | null
  problems: Problem[]
  publishUrl: string
}>> {
  const row = await readCourse(db, courseId)
  if (!row || row.removedAt !== null) return fail(404, 'This course is unavailable. Check your courses in Removed.')
  const maker = await makerForOwner(db, userId)
  const checked = checkCourse(row.document, kinds)
  const problems: Problem[] = checked.ok ? [...publicCheck(checked.course, site)] : [...checked.problems]
  if (maker) problems.push(...publicCheck({ displayName: maker.name }, site))
  else problems.push({ code: 'missing-maker', at: 'maker', message: 'Choose a maker name before publishing.', fix: 'The person will choose a maker name in the Publish window.' })
  return {
    ok: true,
    ready: Boolean(maker && problems.length === 0),
    courseId,
    version: row.version,
    maker,
    problems,
    publishUrl: `${site}/#/create?publish=${encodeURIComponent(courseId)}`,
  }
}

type Publication = { number: number; publishedVersion: number }

/** The queue keeps edits ordered. Row locks also serialize submissions from other servers. */
export function publishCourse(db: Db, courseId: string, userId: string, note?: unknown, site?: string): Promise<Done<Publication>> {
  return serialize(courseId, async () => {
    if (note !== undefined && typeof note !== 'string') return fail(400, 'Write an update note or leave it out.')
    const result = await db.transaction(async (tx): Promise<Done<Publication>> => {
      // Lock by person before counting, even when two courses publish at once.
      const [maker] = await tx.select().from(makers).where(eq(makers.userId, userId)).for('update')
      if (!maker) return fail(409, 'Choose a maker name first, then press Publish again.')
      const [row] = await tx.select().from(courses)
        .where(and(eq(courses.id, courseId), eq(courses.ownerId, userId), isNull(courses.removedAt))).for('update')
      if (!row) return fail(404, 'This course is unavailable. Check your courses in Removed.')
      const now = Date.now()
      const day = new Date(now).setUTCHours(0, 0, 0, 0)
      const total = await tx.$count(releases, and(eq(releases.publishedBy, userId), gte(releases.publishedAt, day)))
      if (total >= 20) {
        const resetAt = day + 86_400_000
        return {
          ok: false, status: 429, resetAt,
          error: 'You reached the daily limit of 20 publications or updates. Try again at midnight UTC.',
          next: 'Stop publishing and tell the person when the daily limit resets.',
        }
      }
      const checked = checkCourse(row.document, kinds)
      if (!checked.ok) return publicRefusal(checked.problems)
      const problems = [...publicCheck(checked.course, site), ...publicCheck({ displayName: maker.displayName, note }, site)]
      if (problems.length) return publicRefusal(problems)

      const [last] = await tx.select({ number: releases.number }).from(releases)
        .where(courseReleases(courseId)).orderBy(desc(releases.number)).limit(1)
      const number = (last?.number ?? 0) + 1
      await tx.insert(releases).values({
        docType: 'course', docId: courseId, number, version: row.version, document: checked.course,
        note, publishedAt: now, publishedBy: userId,
      })
      await tx.update(courses).set({ listed: true, publishedVersion: row.version })
        .where(eq(courses.id, courseId))
      return { ok: true, number, publishedVersion: row.version }
    })
    if (result.ok) {
      log('info', 'course.published', { courseId, number: result.number, version: result.publishedVersion })
      events.emit('published', courseId, result.publishedVersion, result.number)
      events.emit('course', { userId, courseId, version: result.publishedVersion, kind: 'publish', status: 'published', lastAi: null })
    } else {
      log('warn', 'course.publish_refused', { courseId, status: result.status, code: result.problems?.[0]?.code })
    }
    return result
  })
}

export function unpublishCourse(db: Db, courseId: string, userId: string): Promise<Done<object>> {
  return serialize(courseId, async () => {
    const [updated] = await db
      .update(courses)
      .set({ listed: false, updatedAt: Date.now() })
      .where(and(eq(courses.id, courseId), eq(courses.ownerId, userId), isNull(courses.removedAt)))
      .returning({ id: courses.id, version: courses.version })
    if (!updated) return fail(404, 'This course is unavailable. Check your courses in Removed.')
    log('info', 'course.unpublished', { courseId, userId })
    events.emit('unpublished', courseId)
    events.emit('course', { userId, courseId, version: updated.version, kind: 'unpublish', status: 'draft', lastAi: null })
    return { ok: true }
  })
}

export function removeCourse(db: Db, courseId: string, userId: string): Promise<Done<object>> {
  return serialize(courseId, async () => {
    const now = Date.now()
    const [updated] = await db
      .update(courses)
      .set({ removedAt: now, updatedAt: now })
      .where(and(eq(courses.id, courseId), eq(courses.ownerId, userId), isNull(courses.removedAt)))
      .returning({ id: courses.id, version: courses.version, listed: courses.listed })
    if (!updated) return fail(404, 'This course is unavailable. Check your courses in Removed.')
    log('info', 'course.removed', { courseId, userId })
    events.emit('access', courseId)
    events.emit('course', { userId, courseId, version: updated.version, kind: 'remove', status: updated.listed ? 'published' : 'draft', lastAi: null })
    return { ok: true }
  })
}

export async function stopRunsForConnection(db: Db, connectionId: string) {
  const now = Date.now()
  const stopped = await db
    .update(runs)
    .set({ status: 'stopped', endedAt: now, updatedAt: now })
    .where(and(eq(runs.connectionId, connectionId), inArray(runs.status, ['working', 'running'])))
    .returning()
  for (const row of stopped) events.emit('run', runOf(row, 'ai'))
  return stopped
}

/** Marks any run left working before a server restart as stopped partway. */
export async function recoverRuns(db: Db): Promise<number> {
  const now = Date.now()
  const stopped = await db
    .update(runs)
    .set({ status: 'stopped', endedAt: now, updatedAt: now })
    .where(inArray(runs.status, ['working', 'running']))
    .returning({ id: runs.id })
  if (stopped.length) log('info', 'runs.recovered', { stopped: stopped.length })
  return stopped.length
}

export async function setMember(db: Db, courseId: string, userId: string, role: unknown): Promise<Done<object>> {
  const row = await readCourse(db, courseId)
  if (!row || row.removedAt !== null) return fail(404, 'This course is unavailable. Ask its owner to check Removed.')
  if (userId === row.ownerId) return fail(422, 'The owner stays the owner; change other people only.')
  if (role === null) {
    await db.delete(courseMembers).where(and(eq(courseMembers.courseId, courseId), eq(courseMembers.userId, userId)))
  } else {
    if (role === 'owner' || !ROLES.includes(role as Role)) return fail(400, 'role must be editor, commenter, viewer, or null to remove.')
    await db
      .insert(courseMembers)
      .values({ courseId, userId, role: role as string, addedAt: Date.now() })
      .onConflictDoUpdate({ target: [courseMembers.courseId, courseMembers.userId], set: { role: role as string } })
  }
  log('info', 'course.member_set', { courseId, userId, role })
  events.emit('access', courseId)
  return { ok: true }
}

export async function listMembers(db: Db, courseId: string) {
  return db.select({ userId: courseMembers.userId, role: courseMembers.role }).from(courseMembers).where(eq(courseMembers.courseId, courseId))
}

export async function setLinkAccess(db: Db, courseId: string, access: unknown): Promise<Done<object>> {
  if (!LINK_ACCESS.includes(access as LinkAccess)) return fail(400, 'access must be none, viewer, commenter or editor.')
  await db.update(courses).set({ linkAccess: access as string }).where(eq(courses.id, courseId))
  log('info', 'course.link_set', { courseId, access })
  events.emit('access', courseId)
  return { ok: true }
}

/** A course to read in pieces: its fields, each lesson and page by id, kind and task, and the
 *  checker's warnings by lesson and page id. No page inputs, so a long course stays short. */
export function outlineOf(course: CourseDoc, version: number) {
  const { lessons, ...fields } = course
  const checked = checkCourse(course, kinds)
  const warnings = checked.warnings.map(w => {
    const [, li, pi, rest] = /^lessons\[(\d+)\](?:\.pages\[(\d+)\])?\.?(.*)$/.exec(w.at) ?? []
    const lesson = li === undefined ? undefined : lessons[Number(li)]
    const page = pi === undefined ? undefined : lesson?.pages[Number(pi)]
    return {
      ...(lesson ? { lessonId: lesson.id } : {}),
      ...(page ? { pageId: page.id } : {}),
      ...(rest ? { field: rest } : {}),
      code: w.code, message: w.message, fix: w.fix,
    }
  })
  return {
    version, ...fields,
    lessons: lessons.map(lesson => ({
      id: lesson.id, name: lesson.name,
      pages: lesson.pages.map(page => ({ id: page.id, kind: page.kind, task: taskOf(page, kinds) })),
    })),
    warnings,
  }
}

/** One lesson whole, or a refusal that lists the lesson ids there are. */
export function lessonOf(course: CourseDoc, version: number, lessonId: string): Done<{ version: number; lesson: CourseDoc['lessons'][number] }> {
  const lesson = course.lessons.find(l => l.id === lessonId)
  if (!lesson) return fail(404, `There is no lesson "${lessonId}". The lessons are: ${course.lessons.map(l => l.id).join(', ')}.`)
  return { ok: true, version, lesson }
}

/** A course as a save reads it: upgraded, worked out, then checked by the core. */
function prepareCourse(input: unknown) {
  const upgraded = upgradeCourse(input)
  const worked = workCourse(upgraded.input)
  const checked = worked.problems.length ? { ok: false as const, problems: worked.problems, warnings: [] } : checkCourse(worked.course, kinds)
  return { ...checked, notes: upgraded.notes }
}

/** The whole course as a save would see it. Writes nothing. */
export function checkWholeCourse(input: unknown) {
  const checked = prepareCourse(input)
  if (!checked.ok) log('info', 'course.check_found_problems', { problems: checked.problems.length, first: checked.problems[0]?.at })
  return { ok: checked.ok, problems: checked.ok ? [] : checked.problems, warnings: checked.warnings, notes: checked.notes }
}

// What a course may be made of. A short list first, so a small AI reads it whole; each kind in full on asking.
// `version` changes whenever any kind or edit does.
const referenceVersion = createHash('sha256')
  .update(JSON.stringify([listOps(), kinds.names().map(name => readKind(kinds, name))]))
  .digest('hex')
  .slice(0, 12)

/** Every kind and every edit, a line each. */
export const kindList = () => ({ version: referenceVersion, ...listKinds(kinds) })

/** One kind whole, or a refusal that lists the kinds there are. */
export function kindOf(name: string): Done<{ version: string }> {
  const kind = readKind(kinds, name)
  if (!kind) return fail(404, `There is no page kind "${name}". The kinds are: ${kinds.names().join(', ')}.`)
  return { ok: true, version: referenceVersion, ...kind }
}

const wrongRun = () => fail(403, 'This job belongs to someone else. Start a new job.')

const RUN_STATUSES: readonly RunStatus[] = JOB_STATES
const normalizeRunStatus = (value: string): RunStatus =>
  value === 'running' ? 'working' : value === 'ended' ? 'finished' : RUN_STATUSES.includes(value as RunStatus) ? (value as RunStatus) : 'stopped'

type RunRow = typeof runs.$inferSelect
const runOf = (row: RunRow, actorKind: Actor['kind'] = row.connectionId ? 'ai' : 'person'): RunSummary => ({
  id: row.id,
  actorId: row.userId,
  actorKind,
  connectionId: row.connectionId,
  aiName: row.aiName,
  job: row.job,
  status: normalizeRunStatus(row.status),
  summary: row.line,
  courseId: row.courseId,
  lessonId: row.lessonId,
  pageId: row.pageId,
  startedAt: row.startedAt,
  updatedAt: row.updatedAt ?? row.endedAt ?? row.startedAt,
  endedAt: row.endedAt,
})

function placeFromOps(ops: OpCall[]): { lessonId?: string | null; pageId?: string | null } {
  for (let i = ops.length - 1; i >= 0; i--) {
    const call = ops[i]
    if (!call || typeof call.args !== 'object' || !call.args) continue
    const args = call.args as Record<string, any>
    if (call.op === 'batch' && Array.isArray(args.calls)) {
      const nested = placeFromOps(args.calls as OpCall[])
      if (nested.lessonId !== undefined || nested.pageId !== undefined) return nested
    } else if (call.op === 'page.add' && typeof args.lessonId === 'string') {
      return { lessonId: args.lessonId, pageId: typeof args.page?.id === 'string' ? args.page.id : null }
    } else if (call.op === 'page.set' || call.op === 'page.remove') {
      if (typeof args.lessonId === 'string') return { lessonId: args.lessonId, pageId: typeof args.pageId === 'string' ? args.pageId : null }
    } else if (call.op === 'page.move') {
      const lessonId = typeof args.toLessonId === 'string' ? args.toLessonId : typeof args.lessonId === 'string' ? args.lessonId : null
      if (lessonId) return { lessonId, pageId: typeof args.pageId === 'string' ? args.pageId : null }
    } else if (call.op === 'lesson.add' && typeof args.id === 'string') {
      return { lessonId: args.id, pageId: typeof args.firstPage?.id === 'string' ? args.firstPage.id : null }
    } else if ((call.op === 'lesson.rename' || call.op === 'lesson.remove' || call.op === 'lesson.move') && typeof args.lessonId === 'string') {
      return { lessonId: args.lessonId, pageId: null }
    }
  }
  return {}
}

// A run id is visible in shared history. Knowing it never grants access to it.
async function claimRun(
  db: Db,
  actor: Actor,
  id: string,
  place?: { courseId?: string; lessonId?: string | null; pageId?: string | null },
): Promise<RunSummary | null> {
  const now = Date.now()
  await db.insert(runs).values({
    id, userId: actor.id, connectionId: actor.connectionId, aiName: actor.aiName,
    status: 'working', courseId: place?.courseId ?? null, lessonId: place?.lessonId ?? null, pageId: place?.pageId ?? null,
    startedAt: now, updatedAt: now,
  }).onConflictDoNothing()
  const [run] = await db.select().from(runs).where(eq(runs.id, id))
  if (!run || run.userId !== actor.id || run.connectionId !== (actor.connectionId ?? null)) return null
  if (place && (place.courseId !== undefined || place.lessonId !== undefined || place.pageId !== undefined)) {
    const [updated] = await db.update(runs).set({
      ...(place.courseId !== undefined ? { courseId: place.courseId } : {}),
      ...(place.lessonId !== undefined ? { lessonId: place.lessonId } : {}),
      ...(place.pageId !== undefined ? { pageId: place.pageId } : {}),
      updatedAt: now,
    }).where(eq(runs.id, id)).returning()
    return runOf(updated ?? run, actor.kind)
  }
  return runOf(run, actor.kind)
}

export async function listRuns(db: Db, courseId: string): Promise<RunSummary[]> {
  const touched = db.selectDistinct({ runId: courseChanges.runId })
    .from(courseChanges)
    .where(and(eq(courseChanges.courseId, courseId), sql`${courseChanges.runId} IS NOT NULL`))
  const actorKinds = new Map(
    (await db.selectDistinctOn([courseChanges.runId], { runId: courseChanges.runId, actorKind: courseChanges.actorKind })
      .from(courseChanges)
      .where(and(eq(courseChanges.courseId, courseId), sql`${courseChanges.runId} IS NOT NULL`))
      .orderBy(courseChanges.runId, courseChanges.version))
      .map(r => [r.runId!, r.actorKind as Actor['kind']]),
  )
  const rows = await db
    .select()
    .from(runs)
    .where(or(eq(runs.courseId, courseId), inArray(runs.id, touched)))
    .orderBy(desc(runs.startedAt))
  return rows.map(row => runOf(row, actorKinds.get(row.id) ?? (row.connectionId ? 'ai' : 'person')))
}

export async function readRun(db: Db, id: string): Promise<RunSummary | null> {
  const [row] = await db.select().from(runs).where(eq(runs.id, id))
  return row ? runOf(row) : null
}

export async function listAccountRuns(db: Db, userId: string, status?: RunStatus): Promise<RunSummary[]> {
  const rows = await db
    .select()
    .from(runs)
    .where(status ? and(eq(runs.userId, userId), eq(runs.status, status)) : eq(runs.userId, userId))
    .orderBy(desc(runs.startedAt))
    .limit(50)
  return rows.map(row => runOf(row))
}

export async function setRun(
  db: Db,
  actor: Actor,
  id: string,
  body: { status?: unknown; summary?: unknown; job?: unknown; courseId?: unknown; lessonId?: unknown; pageId?: unknown },
): Promise<Done<{ run: RunSummary }>> {
  const rawStatus = body.status ?? 'working'
  if (typeof rawStatus !== 'string' || !RUN_STATUSES.includes(rawStatus as RunStatus))
    return fail(400, 'Choose working, finished or stopped.')
  const status = rawStatus as RunStatus
  if (body.summary !== undefined && typeof body.summary !== 'string') return fail(400, 'Write a short summary.')
  if (body.job !== undefined && typeof body.job !== 'string') return fail(400, 'Give the job a short name.')
  if (body.lessonId !== undefined && body.lessonId !== null && (typeof body.lessonId !== 'string' || body.lessonId.length > 64))
    return fail(400, 'lessonId must be a short string or null.')
  if (body.pageId !== undefined && body.pageId !== null && (typeof body.pageId !== 'string' || body.pageId.length > 64))
    return fail(400, 'pageId must be a short string or null.')
  if (actor.connectionId && !await connectionActive(db, actor.connectionId)) return connectionRevoked()
  const claimed = await claimRun(db, actor, id, typeof body.courseId === 'string' ? { courseId: body.courseId } : undefined)
  if (!claimed) return wrongRun()
  const now = Date.now()
  const [updated] = await db.update(runs).set({
    status,
    ...(body.summary !== undefined ? { line: body.summary.slice(0, 200) } : {}),
    ...(body.job !== undefined ? { job: body.job.slice(0, 100) } : {}),
    ...(typeof body.courseId === 'string' ? { courseId: body.courseId } : {}),
    ...(body.lessonId !== undefined ? { lessonId: body.lessonId } : {}),
    ...(body.pageId !== undefined ? { pageId: body.pageId } : {}),
    updatedAt: now,
    endedAt: status === 'working' ? null : now,
  }).where(eq(runs.id, id)).returning()
  const summary = runOf(updated!, actor.kind)
  log('info', 'course.run_set', { runId: id, status, courseId: summary.courseId, lessonId: summary.lessonId, pageId: summary.pageId })
  events.emit('run', summary)
  return { ok: true, run: summary }
}

export async function restoreCourse(db: Db, id: string, userId: string): Promise<Done<{ id: string }>> {
  const [restored] = await db.update(courses).set({ removedAt: null, updatedAt: Date.now() })
    .where(and(eq(courses.id, id), eq(courses.ownerId, userId), gt(courses.removedAt, restoreAfter())))
    .returning({ id: courses.id, version: courses.version, listed: courses.listed })
  if (!restored) return fail(404, 'This course is unavailable. Check your courses in Removed from the last 30 days.')
  log('info', 'course.restored', { courseId: id, userId })
  events.emit('course', { userId, courseId: id, version: restored.version, kind: 'restore', status: restored.listed ? 'published' : 'draft', lastAi: null })
  return { ok: true, id }
}

type Document = { id: string; name: string }
type RunResult = { undone: Document[]; kept: (Document & { reason: string })[] }

export async function undoRun(db: Db, actor: Actor, id: string): Promise<Done<RunResult>> {
  const [run] = await db.select().from(runs).where(eq(runs.id, id))
  if (!run || run.userId !== actor.id || (actor.connectionId && run.connectionId !== actor.connectionId)) return wrongRun()
  const docs = await db.selectDistinct({ id: courseChanges.courseId }).from(courseChanges).where(eq(courseChanges.runId, id))
  const result: RunResult = { undone: [], kept: [] }
  // The undo itself must never become another step of the job being reversed.
  const caller = { ...actor, runId: undefined }
  for (const doc of docs) {
    const access = await requireRole(db, doc.id, actor.id, 'editor')
    if (!access.ok) {
      result.kept.push({ id: doc.id, name: 'Unavailable Course', reason: access.error })
      continue
    }
    let name = 'Unavailable Course'
    const saved = await commit(db, doc.id, caller, undefined, async ({ course }) => {
      name = course.name
      const rows = await allChanges(db, doc.id)
      const { undone } = undoneVersions(rows)
      const steps = rows.filter(r => r.runId === id && r.actorId === run.userId && r.connectionId === run.connectionId)
      if (steps.some(r => r.kind === 'create')) {
        if (access.role !== 'owner' || rows.some(r => r.runId !== id))
          return fail(409, 'There was more work on this course. Review it before removing it.')
        return { kind: 'remove', ops: [] }
      }
      const edits = steps.filter(r => r.kind === 'edit' && !undone.has(r.version)).reverse()
      if (!edits.length) return fail(409, 'These edits are already undone. Check the course history.')
      return {
        kind: 'undo', undoneVersions: edits.map(r => r.version),
        reversing: edits,
        ops: edits.flatMap(r => r.inverseOps),
      }
    })
    if (saved.ok) result.undone.push({ id: doc.id, name })
    else {
      log('warn', 'course.run_kept', { courseId: doc.id, runId: id, reason: saved.error })
      result.kept.push({ id: doc.id, name, reason: saved.error })
    }
  }
  return { ok: true, ...result }
}
