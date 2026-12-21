// Courses: one checked document per course and an ordered change log. Every writer (the website,
// the CLI, an AI over MCP) comes through these functions, so every change is checked by the course
// core, saved with its inverse, and announced to open editors after it commits.
//
// Ported from Syntax's own data layer in the old fork (113ec4a5): canvas/server/courses.ts
// (applyCourseOps, serialize, fix-style errors) and canvas/server/db/courseDocs.ts (the versioned
// save in one transaction). Frames, canvases and drawCourse are gone: the document is the course.
import { createHash, randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { and, asc, desc, eq, gt, inArray, isNull, or, sql, TransactionRollbackError } from 'drizzle-orm'
import { applyOps, checkCourse, listKinds, listOps, readKind, taskOf, upgradeCourse, type CourseDoc, type OpCall } from '@syntax-platform/course'
import { LINK_ACCESS, ROLES, type Role } from '@syntax-platform/course/actions'
import { courseKinds } from '@syntax-platform/course/parts'
import { workCourse } from '@syntax-platform/course/work'
import { workEdits } from './workEdits.ts'
import type { Db } from './db/index.ts'
import { aiConnections, courseChanges, courseMembers, courses, oauthClients, runs } from './db/schema.ts'
import { events, fail, serialize, type Actor, type Change, type Done, type Fail, type RunSummary } from './events.ts'
import { makersOf } from './makers.ts'
import { claimRun, connectionActive, connectionRevoked, placeFromOps, wrongRun } from './runs.ts'
import { log } from './log.ts'
import { lastRunByCourse } from './notes.ts'

export { events, type Actor, type Change, type CourseEvent, type Done, type Fail, type RunStatus, type RunSummary } from './events.ts'
export { makerForOwner, makerInfo, publicMakerId, readPublicProfile, setMakerName, setOfficial } from './makers.ts'
export { listAccountRuns, listRuns, readRun, recoverRuns, setRun, stopRunsForConnection } from './runs.ts'
export { allowPublish, mayPublish, publishAllowed, publishCourse, readRelease, unpublishCourse } from './releases.ts'

export const kinds = courseKinds()

export { LINK_ACCESS, ROLES, type Role } from '@syntax-platform/course/actions'
export type LinkAccess = (typeof LINK_ACCESS)[number]
export const atLeast = (role: Role | null, need: Role) => role !== null && ROLES.indexOf(role) >= ROLES.indexOf(need)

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
      pages: sql<number>`(select coalesce(sum(jsonb_array_length(l -> 'pages')), 0) from jsonb_array_elements(${courses.document} -> 'lessons') l)::int`,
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
  const [memberRows, makerByOwner, lastAi, lastRun] = await Promise.all([
    db.select().from(courseMembers).where(eq(courseMembers.userId, userId)),
    makersOf(db, [...new Set(rows.map(row => row.ownerId))]),
    lastAiByCourse(db, courseIds),
    lastRunByCourse(db, courseIds),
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
    pages: Number(row.pages),
    run: lastRun.get(row.id) ?? null,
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
      const stale = await staleSince(db, courseId, actor, baseVersion, current.version)
      if (stale) return stale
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

// Older connection edits have no stored connection id. They are never personal edits. The card shares its
// AI's connection but is the person's hand, so the AI's undo never takes back the person's words.
const mine = (r: Row, actor: Actor) => r.actorId === actor.id &&
  (actor.connectionId ? r.connectionId === actor.connectionId && r.actorKind === actor.kind : r.connectionId === null && r.actorKind === 'person')

/** Who made a change, in the words a model passes on to the person. */
function whoMade(r: Row, aiName: string | null, actor: Actor): string {
  if (r.actorKind === 'card') return 'the person, in the card'
  if (r.actorKind === 'person') return 'the person, in Syntax'
  if (r.actorKind === 'cli') return 'the syntax-course command'
  return r.connectionId && r.connectionId === actor.connectionId ? 'you' : (aiName ?? 'another AI')
}

/**
 * The stale rule (mcp-extension.md section 9): an edit sent from an older version is refused when anyone
 * else changed the course since, with what they changed and the version to resend from. The caller's own
 * later changes are no reason to refuse: edits name lessons and pages by id, not by position.
 */
async function staleSince(db: Db, courseId: string, actor: Actor, baseVersion: number, version: number): Promise<Fail | null> {
  if (baseVersion > version) return fail(409, `There is no version ${baseVersion} yet: the course is at version ${version}. Send baseVersion ${version}.`, 'stale_version')
  const rows = await db.select({ row: courseChanges, aiName: oauthClients.name }).from(courseChanges)
    .leftJoin(aiConnections, eq(aiConnections.id, courseChanges.connectionId))
    .leftJoin(oauthClients, eq(oauthClients.id, aiConnections.clientId))
    .where(and(eq(courseChanges.courseId, courseId), gt(courseChanges.version, baseVersion)))
    .orderBy(asc(courseChanges.version))
  const others = rows.filter(({ row }) => !mine(row, actor))
  if (!others.length) return null
  log('warn', 'course.stale_base', { courseId, baseVersion, version, others: others.length })
  const lines = others.slice(-5).map(({ row, aiName }) =>
    `- Version ${row.version}, ${whoMade(row, aiName, actor)}: ${row.summary ?? describeOps(row.ops)}`)
  return fail(409, [
    `Someone else changed the course since version ${baseVersion}; it is at version ${version} now.`,
    ...lines,
    `Read what you change again with read_course, keep their words, and resend with baseVersion ${version}.`,
  ].join('\n'), 'stale_version')
}

/** A change with no summary, said by its edits: "page.set on lesson while-loops". */
function describeOps(ops: OpCall[]): string {
  const named = ops.slice(0, 3).map(call => {
    const args = (call.args ?? {}) as { lessonId?: unknown }
    return typeof args.lessonId === 'string' ? `${call.op} on lesson ${args.lessonId}` : call.op
  })
  return named.join(', ') + (ops.length > 3 ? ` and ${ops.length - 3} more` : '')
}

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

/**
 * Takes back every change of the caller's own since `toVersion` that is not undone yet, newest first, as one
 * new version. Refused, with the reason, when someone else changed the same part since.
 */
export function undoSince(db: Db, courseId: string, actor: Actor, toVersion: number, requestId?: unknown) {
  return commit(db, courseId, actor, requestId, async current => {
    if (toVersion >= current.version) return fail(409, `The course is at version ${current.version}; choose an earlier version to go back to.`)
    const rows = await allChanges(db, courseId)
    const { undone } = undoneVersions(rows)
    const edits = rows.filter(r => r.version > toVersion && mine(r, actor) && r.kind === 'edit' && !undone.has(r.version)).reverse()
    if (!edits.length) return fail(409, `You made no change since version ${toVersion} that is not undone already.`)
    return {
      kind: 'undo', undoneVersions: edits.map(r => r.version), reversing: edits,
      ops: edits.flatMap(r => r.inverseOps),
      summary: `Undid ${edits.length} change${edits.length === 1 ? '' : 's'} back to version ${toVersion}`,
      refusal: 'These changes can no longer be undone, because someone else changed the same part since:',
    }
  })
}

/** Undoing an undo puts its changes back: a redo. */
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
