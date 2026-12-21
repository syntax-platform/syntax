// The one door for the course server's actions (packages/course/src/actions.ts). HTTP comes in here,
// and the MCP will too: the input is checked against the action's schema, the caller's role on the
// course is checked, then the action's work in courses.ts runs. Nothing else decides who may do what.
import { ACTIONS, ROLES, type ActionName, type Role } from '@syntax-platform/course/actions'
import * as courses from './courses.ts'
import type { Actor, Done, Fail } from './courses.ts'
import type { Caller } from './auth.ts'
import type { Db } from './db/index.ts'
import { log } from './log.ts'
import { noteAsked, readSession } from './notes.ts'
import { clearLearnerProgress, readLearnerProgress, syncLearnerProgress } from './progress.ts'
import { allowPublish, publishAllowed, unpublishCourse } from './releases.ts'
import { GUIDE_TOPICS } from '@syntax-platform/course/directions'


type Answer = Record<string, unknown>
/** An action's answer is kept apart from `ok`, because a course check's own answer has an `ok` of its own. */
export type Result = { ok: true; answer: Answer } | Fail
type Work = (db: Db, actor: Actor, input: Record<string, any>, role: Role | null, site?: string) => Promise<Result> | Result

const answer = (value: object): Result => ({ ok: true, answer: value as Answer })
const settle = (done: Done<object>): Result => {
  if (!done.ok) return done
  const { ok: _ok, ...value } = done as { ok: true } & Answer
  return answer(value)
}
const removed = (): Fail => ({ ok: false, status: 404, error: 'Ask the owner to put this course back from Removed.' })

async function live(db: Db, courseId: string) {
  const row = await courses.readCourse(db, courseId)
  return row && row.removedAt === null ? row : null
}

const WORK: Record<ActionName, Work> = {
  list_courses: async (db, actor) => answer({ courses: await courses.listCourses(db, actor.id) }),
  read_course: async (db, _actor, { courseId }, role) => {
    const row = await live(db, courseId)
    if (!row) return removed()
    const maker = await courses.makerForOwner(db, row.ownerId)
    return answer({
      id: row.id, version: row.version, course: row.document, role, linkAccess: row.linkAccess,
      status: row.listed ? 'published' : 'draft', listed: row.listed, publishedVersion: row.publishedVersion, maker,
    })
  },
  read_outline: async (db, _actor, { courseId }) => {
    const row = await live(db, courseId)
    return row ? answer(courses.outlineOf(row.document, row.version)) : removed()
  },
  read_lesson: async (db, _actor, { courseId, lessonId }) => {
    const row = await live(db, courseId)
    return row ? settle(courses.lessonOf(row.document, row.version, lessonId)) : removed()
  },
  // The guide rides on the tool the instructions say to call first, for hosts without skills.
  list_kinds: () => answer(courses.kindList()),
  guide: (_db, _actor, { topic }) => {
    const topics = GUIDE_TOPICS.map(({ topic, title }) => ({ topic, title }))
    if (topic === undefined) return answer({ topics })
    const found = GUIDE_TOPICS.find(entry => entry.topic === topic)
    return found ? answer({ topics, text: found.text })
      : { ok: false, status: 404, error: `No guide topic "${topic}". The topics are: ${topics.map(t => t.topic).join(', ')}.` }
  },
  read_kind: (_db, _actor, { kind }) => settle(courses.kindOf(kind)),
  check_course: (_db, _actor, { course }) => answer(courses.checkWholeCourse(course)),
  create_course: async (db, actor, { course, asked, requestId }) => {
    const done = await courses.createCourse(db, actor, course, requestId)
    if (done.ok) await noteAsked(db, done.id, actor, done.version, asked)
    return settle(done)
  },
  edit_course: async (db, actor, { courseId, ops, baseVersion, summary, asked, requestId }) => {
    const done = await courses.applyCourseOps(db, courseId, actor, ops, baseVersion, summary, requestId)
    if (done.ok) await noteAsked(db, courseId, actor, done.version, asked)
    return settle(done)
  },
  person_edit: async (db, actor, { courseId, ops, baseVersion, summary, requestId }) => {
    // Only what the card can change: a page's words (never its kind) and a lesson's or the course's name.
    if (actor.kind !== 'person') return { ok: false, status: 403, error: 'Only the person can save an edit from the card.' }
    const words = (call: any) =>
      (call?.op === 'page.set' && call.args?.kind === undefined) || call?.op === 'lesson.rename' || call?.op === 'course.rename'
    if (!Array.isArray(ops) || !ops.every(words)) {
      log('warn', 'door.person_edit_refused', { courseId })
      return { ok: false, status: 422, error: 'The card saves only page.set (without kind), lesson.rename and course.rename.' }
    }
    return settle(await courses.applyCourseOps(db, courseId, actor, ops, baseVersion, summary, requestId))
  },
  undo: async (db, actor, { courseId, version, requestId }) => settle(await courses.undoChange(db, courseId, actor, version, requestId)),
  redo: async (db, actor, { courseId, requestId }) => settle(await courses.redoChange(db, courseId, actor, requestId)),
  undo_run: async (db, actor, { runId }) => settle(await courses.undoRun(db, actor, runId)),
  allow_publish: async (db, actor, { courseId }) => settle(await allowPublish(db, courseId, actor)),
  publish_course: async (db, actor, { courseId, shownName }, _role, site) => settle(await publishAllowed(db, courseId, actor, shownName, site ?? '')),
  take_back: async (db, actor, { courseId }) => {
    if (actor.kind !== 'person') return { ok: false, status: 403, error: 'Only the person can take a course back.' }
    const done = await unpublishCourse(db, courseId, actor.id)
    return done.ok ? answer({ courseId }) : done
  },
  read_session: async (db, _actor, { courseId, before }) => {
    const session = await readSession(db, courseId, before)
    return session ? answer(session) : removed()
  },
  read_progress: async (db, actor) => {
    if (actor.kind !== 'person') return { ok: false, status: 403, error: 'Only the person signed in on Syntax can read their learning progress.' }
    return answer(await readLearnerProgress(db, actor.id))
  },
  sync_progress: async (db, actor, { progress, activity, library, preferences, firstLessonDay }) => {
    if (actor.kind !== 'person') return { ok: false, status: 403, error: 'Only the person signed in on Syntax can sync their learning progress.' }
    return answer(await syncLearnerProgress(db, actor.id, { progress, activity, library, preferences, firstLessonDay }))
  },
  clear_progress: async (db, actor) => {
    if (actor.kind !== 'person') return { ok: false, status: 403, error: 'Only the person signed in on Syntax can clear their learning progress.' }
    await clearLearnerProgress(db, actor.id)
    return answer({ ok: true as const })
  },
}

/**
 * Runs one action for a signed-in caller, or for nobody when the action is open to anyone.
 * A wrong input is refused before anything is read, naming the field and what it must be.
 */
export async function runAction(db: Db, caller: Caller | null, actor: Actor | null, name: ActionName, input: unknown, site = ''): Promise<Result> {
  const action = ACTIONS[name]
  const parsed = action.input.safeParse(input ?? {})
  if (!parsed.success) {
    // Every problem at once, so a small AI fixes them in one try; three is enough to act on.
    const problems = parsed.error.issues.slice(0, 3).map(issue => `${issue.path.join('.') || 'input'}: ${issue.message}`)
    const more = parsed.error.issues.length - problems.length
    log('warn', 'door.bad_input', { action: name, fields: parsed.error.issues.map(issue => issue.path.join('.') || 'input') })
    return { ok: false, status: 400, error: problems.join('; ') + (more > 0 ? `; and ${more} more.` : '') }
  }
  const fields = parsed.data as Record<string, unknown>
  if (action.gate !== 'anyone' && (!caller || !actor)) return { ok: false, status: 401, error: 'Sign in to do this.' }
  let role: Role | null = null
  if ((ROLES as readonly string[]).includes(action.gate)) {
    const allowed = await courses.requireRole(db, String(fields.courseId), caller!.userId, action.gate as Role)
    if (!allowed.ok) return allowed
    role = allowed.role
  }
  return WORK[name](db, actor!, fields, role, site)
}
