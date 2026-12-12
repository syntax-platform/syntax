// Courses: one checked document per course and an ordered change log. Every writer (the website,
// the CLI, an AI over MCP) comes through these functions, so every change is checked by the course
// core, saved with its inverse, and announced to open editors after it commits.
//
// Ported from Syntax's own data layer in the old fork (113ec4a5): canvas/server/courses.ts
// (applyCourseOps, serialize, fix-style errors) and canvas/server/db/courseDocs.ts (the versioned
// save in one transaction). Frames, canvases and drawCourse are gone: the document is the course.
import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { and, asc, desc, eq, gt, inArray, or } from 'drizzle-orm'
import { applyOps, checkCourse, listOps, type CourseDoc, type OpCall } from '@syntax-platform/course'
import { courseKinds } from '@syntax-platform/course/parts'
import { z } from 'zod'
import type { Db } from './db/index.ts'
import { courseChanges, courseMembers, courseRuns, courses } from './db/schema.ts'
import { log } from './log.ts'

export const kinds = courseKinds()

export const ROLES = ['viewer', 'commenter', 'editor', 'owner'] as const
export type Role = (typeof ROLES)[number]
export const LINK_ACCESS = ['none', 'viewer', 'commenter', 'editor'] as const
export type LinkAccess = (typeof LINK_ACCESS)[number]
export const atLeast = (role: Role | null, need: Role) => role !== null && ROLES.indexOf(role) >= ROLES.indexOf(need)

export interface Actor {
  kind: 'person' | 'ai' | 'cli'
  id: string
  runId?: string
}

export interface Change {
  version: number
  kind: 'create' | 'edit' | 'undo' | 'redo'
  /** For undo and redo: the version this change reversed. */
  undoes: number | null
  actor: Actor
  summary: string | null
  ops: OpCall[]
  createdAt: number
}

export type Fail = { ok: false; status: 400 | 403 | 404 | 409 | 422; error: string }
export type Done<T> = ({ ok: true } & T) | Fail
const fail = (status: Fail['status'], error: string): Fail => ({ ok: false, status, error })

/** Changes and access updates, sent after they commit. The live rooms listen here. */
export const events = new EventEmitter<{
  change: [courseId: string, change: Change]
  access: [courseId: string]
  published: [courseId: string, version: number]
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

type Row = typeof courseChanges.$inferSelect
const changeOf = (row: Row): Change => ({
  version: row.version,
  kind: row.kind as Change['kind'],
  undoes: row.undoes,
  actor: { kind: row.actorKind as Actor['kind'], id: row.actorId, ...(row.runId ? { runId: row.runId } : {}) },
  summary: row.summary,
  ops: row.ops,
  createdAt: row.createdAt,
})

/** The caller's role on a course: owner, a member's role, or what the link gives. Null: no access. */
export async function roleOf(db: Db, courseId: string, userId: string): Promise<Role | null> {
  const [course] = await db.select({ ownerId: courses.ownerId, link: courses.linkAccess }).from(courses).where(eq(courses.id, courseId))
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

export async function listCourses(db: Db, userId: string) {
  const memberOf = db.select({ id: courseMembers.courseId }).from(courseMembers).where(eq(courseMembers.userId, userId))
  const rows = await db
    .select()
    .from(courses)
    .where(or(eq(courses.ownerId, userId), inArray(courses.id, memberOf)))
    .orderBy(desc(courses.updatedAt))
  const roles = new Map(
    (await db.select().from(courseMembers).where(eq(courseMembers.userId, userId))).map(m => [m.courseId, m.role]),
  )
  return rows.map(row => ({
    id: row.id,
    name: row.document.name,
    description: row.document.description ?? null,
    lessons: row.document.lessons.length,
    role: row.ownerId === userId ? 'owner' : roles.get(row.id),
    version: row.version,
    publishedVersion: row.publishedVersion,
    updatedAt: row.updatedAt,
  }))
}

export async function readCourse(db: Db, courseId: string) {
  const [row] = await db.select().from(courses).where(eq(courses.id, courseId))
  return row ?? null
}

/** Make a course from `input`, checked by the core. Version 1 of its log is one `course.create`. */
export async function createCourse(db: Db, actor: Actor, input: unknown): Promise<Done<{ id: string; version: number; course: CourseDoc }>> {
  const checked = checkCourse(input, kinds)
  if (!checked.ok) {
    const first = checked.problems[0]!
    log('warn', 'course.create_refused', { at: first.at, problem: first.message })
    return fail(422, `The course has a problem at ${first.at}: ${first.message}`)
  }
  const id = randomUUID()
  const now = Date.now()
  const course = checked.course
  await db.transaction(async tx => {
    await tx.insert(courses).values({ id, ownerId: actor.id, document: course, version: 1, createdAt: now, updatedAt: now })
    await tx.insert(courseChanges).values({
      courseId: id, version: 1, kind: 'create', actorKind: actor.kind, actorId: actor.id, runId: actor.runId ?? null,
      ops: [{ op: 'course.create', args: { course } }], inverseOps: [], createdAt: now,
    })
  })
  log('info', 'course.created', { courseId: id, slug: course.id, lessons: course.lessons.length, actor })
  return { ok: true, id, version: 1, course }
}

interface Plan {
  ops: OpCall[]
  kind: Change['kind']
  undoes?: number
  summary?: string
  /** Said before the core's fix when the ops are refused. */
  refusal?: string
}

/** Apply a planned change to the latest document and save it as the next version, in one
 *  transaction that only lands on the version it was read at. */
async function commit(
  db: Db,
  courseId: string,
  actor: Actor,
  plan: (current: { version: number; course: CourseDoc }) => Promise<Plan | Fail>,
): Promise<Done<{ version: number; course: CourseDoc; change: Change }>> {
  return serialize(courseId, async () => {
    const row = await readCourse(db, courseId)
    if (!row) return fail(404, 'There is no course with that id.')
    const planned = await plan({ version: row.version, course: row.document })
    if ('ok' in planned) return planned
    const result = applyOps(row.document, planned.ops, kinds)
    if (!result.ok) {
      log('warn', 'course.ops_refused', { courseId, kind: planned.kind, fix: result.fix, actor })
      return fail(422, planned.refusal ? `${planned.refusal} ${result.fix}` : result.fix)
    }
    const version = row.version + 1
    const now = Date.now()
    const saved = await db.transaction(async tx => {
      const updated = await tx
        .update(courses)
        .set({ document: result.course, version, updatedAt: now })
        .where(and(eq(courses.id, courseId), eq(courses.version, row.version)))
        .returning({ version: courses.version })
      if (updated.length !== 1) return null
      const [inserted] = await tx
        .insert(courseChanges)
        .values({
          courseId, version, kind: planned.kind, undoes: planned.undoes ?? null, actorKind: actor.kind, actorId: actor.id,
          runId: actor.runId ?? null, summary: planned.summary ?? null, ops: planned.ops, inverseOps: [result.undo], createdAt: now,
        })
        .returning()
      if (actor.runId)
        await tx
          .insert(courseRuns)
          .values({ id: actor.runId, courseId, actorKind: actor.kind, actorId: actor.id, status: 'running', startedAt: now })
          .onConflictDoNothing()
      return inserted!
    })
    if (!saved) {
      log('warn', 'course.save_lost_race', { courseId, baseVersion: row.version })
      return fail(409, 'The course changed while this change was saved. Read it again and resend.')
    }
    const change = changeOf(saved)
    log('info', 'course.changed', { courseId, version, kind: planned.kind, ops: planned.ops.length, actor })
    events.emit('change', courseId, change)
    return { ok: true, version, course: result.course, change }
  })
}

const isOp = (op: unknown): op is OpCall =>
  !!op && typeof op === 'object' && !Array.isArray(op) && typeof (op as { op?: unknown }).op === 'string'

/** The one write: the core's ops, refused with a fix when stale (409) or when the core says no (422). */
export function applyCourseOps(db: Db, courseId: string, actor: Actor, ops: unknown, baseVersion?: number, summary?: string) {
  return commit(db, courseId, actor, async current => {
    if (!Array.isArray(ops) || ops.length === 0)
      return fail(422, 'Send "ops": a list of operations, like [{ "op": "course.rename", "args": { "name": "Slopes" } }].')
    // A null or a bare string used to throw inside the course core and come back as a server error.
    if (!ops.every(isOp)) {
      log('warn', 'course.ops_refused', { courseId, fix: 'An operation was not an object with a name.' })
      return fail(422, 'Each operation needs "op", its name, and "args".')
    }
    if (baseVersion !== undefined && baseVersion !== current.version) {
      log('warn', 'course.stale_base', { courseId, baseVersion, version: current.version })
      return fail(409, `The course is at version ${current.version}, not ${baseVersion}. Read GET /api/courses/${courseId}/changes?after=${baseVersion} and send the ops again.`)
    }
    return { ops: ops as OpCall[], kind: 'edit', ...(summary ? { summary: summary.slice(0, 200) } : {}) }
  })
}

async function allChanges(db: Db, courseId: string): Promise<Row[]> {
  return db.select().from(courseChanges).where(eq(courseChanges.courseId, courseId)).orderBy(asc(courseChanges.version))
}

/** Which versions are undone now: an undo row whose own undo has not been redone. */
function undoneVersions(rows: Row[]): { undone: Map<number, Row>; redone: Set<number> } {
  const redone = new Set(rows.filter(r => r.kind === 'redo').map(r => r.undoes!))
  const undone = new Map<number, Row>()
  for (const r of rows) if (r.kind === 'undo' && !redone.has(r.version)) undone.set(r.undoes!, r)
  return { undone, redone }
}

/** Undo a change by applying its stored inverse as a new change. Without `version`, the caller's
 *  latest change that is not undone. Undoing an undo is a redo. Refused with a plain reason when
 *  it no longer applies. */
export function undoChange(db: Db, courseId: string, actor: Actor, version?: number) {
  return commit(db, courseId, actor, async () => {
    const rows = await allChanges(db, courseId)
    const { undone, redone } = undoneVersions(rows)
    const canUndo = (r: Row) => (r.kind === 'edit' || r.kind === 'redo') && !undone.has(r.version)
    const target =
      version === undefined
        ? rows.filter(r => r.actorId === actor.id && canUndo(r)).at(-1)
        : rows.find(r => r.version === version)
    if (!target) return fail(409, version === undefined ? 'You have no change left to undo on this course.' : `There is no version ${version}.`)
    if (target.kind === 'create') return fail(422, 'Version 1 made the course; it cannot be undone.')
    if (target.kind === 'undo') {
      if (redone.has(target.version)) return fail(409, `The undo at version ${target.version} is already redone.`)
      return redoOf(target)
    }
    if (undone.has(target.version)) return fail(409, `Version ${target.version} is already undone.`)
    return {
      ops: target.inverseOps,
      kind: 'undo',
      undoes: target.version,
      refusal: `Version ${target.version} can no longer be undone, because later changes touched the same part:`,
    }
  })
}

/** Redo the caller's latest undo that is not redone, if they made no edit since. */
export function redoChange(db: Db, courseId: string, actor: Actor) {
  return commit(db, courseId, actor, async () => {
    const rows = await allChanges(db, courseId)
    const { redone } = undoneVersions(rows)
    let target: Row | undefined
    for (const r of rows.filter(r => r.actorId === actor.id).reverse()) {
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
  kind: 'redo',
  undoes: undo.version,
  refusal: `The undo at version ${undo.version} can no longer be redone, because later changes touched the same part:`,
})

export async function changesAfter(db: Db, courseId: string, after: number): Promise<Change[]> {
  const rows = await db
    .select()
    .from(courseChanges)
    .where(and(eq(courseChanges.courseId, courseId), gt(courseChanges.version, after)))
    .orderBy(asc(courseChanges.version))
  return rows.map(changeOf)
}

/**
 * Learners see the published version: a copy of the document as it was when published. Publishing waits
 * its turn behind edits on the same course, so an earlier publish can never land after a newer one.
 */
export function publishCourse(db: Db, courseId: string): Promise<Done<{ publishedVersion: number }>> {
  return serialize(courseId, async () => {
    const row = await readCourse(db, courseId)
    if (!row) return fail(404, 'There is no course with that id.')
    await db.update(courses).set({ publishedVersion: row.version, publishedDocument: row.document }).where(eq(courses.id, courseId))
    log('info', 'course.published', { courseId, version: row.version })
    events.emit('published', courseId, row.version)
    return { ok: true as const, publishedVersion: row.version }
  })
}

export async function setMember(db: Db, courseId: string, userId: string, role: unknown): Promise<Done<object>> {
  const row = await readCourse(db, courseId)
  if (!row) return fail(404, 'There is no course with that id.')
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

/** A dry run of one page through the core's checker, writing nothing. */
export function checkPage(kind: unknown, input: unknown) {
  const page = { id: 'page', kind, input }
  const checked = checkCourse(
    { schemaVersion: 1, kind: 'course', id: 'check', name: 'Check', lessons: [{ id: 'lesson', name: 'Lesson', pages: [page] }] },
    kinds,
  )
  if (checked.ok) return { ok: true as const, problems: [] }
  return { ok: false as const, problems: checked.problems.map(p => ({ at: p.at.replace('lessons[0].pages[0]', 'page'), message: p.message })) }
}

/** The ops and the page kinds, with input schemas and examples: what a course may be made of. */
export function reference() {
  return (referenceCache ??= {
    ops: listOps(),
    kinds: kinds.list().map(k => ({
      kind: k.kind,
      purpose: k.purpose,
      input: z.toJSONSchema(k.input as z.ZodType, { unrepresentable: 'any' }),
      example: k.example,
      advice: k.advice,
    })),
  })
}
let referenceCache: { ops: ReturnType<typeof listOps>; kinds: unknown[] } | undefined

const RUN_STATUS = ['running', 'ended'] as const

/** The AI runs on a course, newest first, for the AI Steps panel. Their steps are the changes
 *  with the same run id. */
export async function listRuns(db: Db, courseId: string) {
  return db.select().from(courseRuns).where(eq(courseRuns.courseId, courseId)).orderBy(desc(courseRuns.startedAt))
}

/** Open or update a run: its status sentence while running, its summary once ended. Only the one
 *  who started a run may change it. */
export async function setRun(db: Db, courseId: string, actor: Actor, runId: string, body: { status?: unknown; summary?: unknown }): Promise<Done<object>> {
  const status = body.status ?? 'running'
  if (!RUN_STATUS.includes(status as (typeof RUN_STATUS)[number])) return fail(400, 'status must be running or ended.')
  if (body.summary !== undefined && typeof body.summary !== 'string') return fail(400, 'summary must be one line of text.')
  const summary = (body.summary as string | undefined)?.slice(0, 200)
  const now = Date.now()
  const [existing] = await db.select().from(courseRuns).where(and(eq(courseRuns.courseId, courseId), eq(courseRuns.id, runId)))
  if (existing && existing.actorId !== actor.id) return fail(403, 'This run was started by someone else.')
  const fields = { status: status as string, ...(summary !== undefined ? { summary } : {}), endedAt: status === 'ended' ? now : null }
  if (existing) await db.update(courseRuns).set(fields).where(and(eq(courseRuns.courseId, courseId), eq(courseRuns.id, runId)))
  else await db.insert(courseRuns).values({ id: runId, courseId, actorKind: actor.kind, actorId: actor.id, startedAt: now, ...fields })
  log('info', 'course.run_set', { courseId, runId, status })
  return { ok: true }
}
