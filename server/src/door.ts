// The one door for the course server's actions (packages/course/src/actions.ts). HTTP comes in here,
// and the MCP does too: the input is checked against the action's schema, the caller's channel and
// role on the course are checked, then the action's work runs. Nothing else decides who may do what.
import { besideCourse, onePerPlace, plainly, withLevel } from '@syntax-platform/course'
import { ACTIONS, ROLES, type ActionName, type Role } from '@syntax-platform/course/actions'
import * as courses from './courses.ts'
import type { Actor, Done, Fail } from './courses.ts'
import type { Caller } from './auth.ts'
import type { Db } from './db/index.ts'
import { checkLessonUnlocked } from './locks.ts'
import { log } from './log.ts'
import { planNewCourse, withPartSize } from './firstQuestions.ts'
import { leftToWrite, unfinishedPlans, writeLesson } from './plans.ts'
import { noteAsked, readSession } from './notes.ts'
import { clearLearnerProgress, readLearnerProgress, syncLearnerProgress } from './progress.ts'
import { allowPublish, publishAllowed, publishCourse, unpublishCourse } from './releases.ts'
import { keepTrail, makes, problemsSaid, takeOnTrail } from './trail.ts'
import { deleteAccount } from './users.ts'
import { laidOutOps } from '@syntax-platform/course/plan'

type Answer = Record<string, unknown>
/** An action's answer is kept apart from `ok`, because a course check's own answer has an `ok` of its own. */
export type Result = { ok: true; answer: Answer } | Fail
type Work = (
  db: Db,
  caller: Caller | null,
  actor: Actor,
  input: Record<string, any>,
  role: Role | null,
  site?: string,
) => Promise<Result> | Result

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
  list_courses: async (db, _caller, actor) => {
    const unfinished = await unfinishedPlans(db, actor.id)
    return answer({ courses: await courses.listCourses(db, actor.id), ...(unfinished.length ? { unfinished } : {}) })
  },
  read_course: async (db, _caller, actor, { courseId, knows }, role) => {
    const row = await live(db, courseId)
    if (!row) return removed()
    const maker = await courses.makerForOwner(db, row.ownerId)
    const { course, level, chapters, order } = besideCourse(row.document)
    // Each caller gets only what it said it knows: a Syntax from before one of these refuses an answer that has it.
    const told = new Set(knows?.split(',') ?? [])
    return answer({
      id: row.id, version: row.version, course, ...(told.has('level') && level ? { level } : {}), ...(told.has('chapters') && chapters ? { chapters } : {}), ...(told.has('order') && order ? { order } : {}), role, linkAccess: row.linkAccess,
      status: row.listed ? 'published' : 'draft', listed: row.listed, publishedVersion: row.publishedVersion, maker,
    })
  },
  read_outline: async (db, _caller, actor, { courseId }) => {
    const row = await live(db, courseId)
    if (!row) return removed()
    const outline = courses.outlineOf(row.document, row.version)
    return answer({ ...outline, warnings: [...await leftToWrite(db, courseId, actor.id, row.document), ...outline.warnings] })
  },
  read_lesson: async (db, _caller, actor, { courseId, lessonId }, role) => {
    const row = await live(db, courseId)
    if (!row) return removed()
    // Enforce server-side lesson locks for viewers across browser and connection callers; owners/editors/commenters can inspect freely.
    if (role === 'viewer') {
      const locked = await checkLessonUnlocked(db, row.id, lessonId, row.document, actor.id, false)
      if (locked) return locked
    }
    return settle(courses.lessonOf(row.document, row.version, lessonId))
  },
  list_lesson_types: (_db, _caller, actor) => answer(courses.lessonTypeList(actor)),
  read_lesson_types: (_db, _caller, actor, { types }) => settle(courses.lessonTypesCalled(types, actor)),
  check_course: async (_db, _caller, actor, { course }) => answer(await courses.checkWholeCourse(course, actor)),
  plan_course: async (db, _caller, actor, input) => settle(await planNewCourse(db, actor, input as Parameters<typeof planNewCourse>[2])),
  write_lesson: async (db, _caller, actor, input) => settle(await withPartSize(db, await writeLesson(db, actor, input as Parameters<typeof writeLesson>[2]))),
  create_course: async (db, _caller, actor, { course, level, chapters, order, asked, requestId }) => {
    const done = await courses.createCourse(db, actor, withLevel(course, level, chapters, order), requestId)
    const { subject } = (course ?? {}) as { subject?: unknown }
    const about = typeof subject === 'string' ? subject : ''
    if (done.ok) {
      await takeOnTrail(db, actor, done.id, about)
      await noteAsked(db, done.id, actor, done.version, asked)
    } else await keepTrail(db, actor, null, { kind: 'course-refused', subject: about, why: done.error, problems: problemsSaid(done.problems), course })
    return settle(done)
  },
  edit_course: async (db, _caller, actor, { courseId, ops, baseVersion, summary, asked, requestId }) => {
    // An edit whose arguments are not an object is left as sent, so its refusal names what was sent.
    const laid = Array.isArray(ops) ? ops.map(call => (call?.args && typeof call.args === 'object' && !Array.isArray(call.args) ? (laidOutOps([call], actor.kind !== 'person') as unknown[])[0] : call)) : ops
    const done = await courses.applyCourseOps(db, courseId, actor, laid, baseVersion, summary, requestId)
    if (done.ok) await noteAsked(db, courseId, actor, done.version, asked)
    else await keepTrail(db, actor, courseId, { kind: 'edit-refused', why: done.error, problems: problemsSaid(done.problems), ops })
    return settle(done)
  },
  person_edit: async (db, _caller, actor, { courseId, ops, baseVersion, summary, requestId }) => {
    // Only what the card can change: a page's words (never its kind) and a lesson's or the course's name.
    if (actor.kind !== 'person') return { ok: false, status: 403, error: 'Only the person can save an edit from the card.' }
    const words = (call: any) =>
      (call?.op === 'page.set' && call.args?.kind === undefined) || call?.op === 'lesson.rename' || call?.op === 'course.rename'
    if (!Array.isArray(ops) || !ops.every(words)) {
      log('warn', 'door.person_edit_refused', { courseId })
      return { ok: false, status: 422, error: 'ops: the card saves only page.set (without kind), lesson.rename and course.rename.' }
    }
    return settle(await courses.applyCourseOps(db, courseId, actor, ops, baseVersion, summary, requestId))
  },
  undo: async (db, _caller, actor, { courseId, version, requestId }) => settle(await courses.undoChange(db, courseId, actor, version, requestId)),
  redo: async (db, _caller, actor, { courseId, requestId }) => settle(await courses.redoChange(db, courseId, actor, requestId)),
  undo_run: async (db, _caller, actor, { runId }) => settle(await courses.undoRun(db, actor, runId)),
  allow_publish: async (db, _caller, actor, { courseId }) => settle(await allowPublish(db, courseId, actor)),
  publish_course: async (db, _caller, actor, { courseId, shownName }, _role, site) => settle(await publishAllowed(db, courseId, actor, shownName, site ?? '')),
  take_back: async (db, _caller, actor, { courseId }) => {
    if (actor.kind !== 'person') return { ok: false, status: 403, error: 'Only the person can take a course back.' }
    const done = await unpublishCourse(db, courseId, actor.id)
    return done.ok ? answer({ courseId }) : done
  },
  read_session: async (db, _caller, _actor, { courseId, before }) => {
    const session = await readSession(db, courseId, before)
    return session ? answer(session) : removed()
  },
  read_progress: async (db, _caller, actor) => answer(await readLearnerProgress(db, actor.id)),
  sync_progress: async (db, _caller, actor, input) => settle(await syncLearnerProgress(db, actor.id, input)),
  clear_progress: async (db, _caller, actor) => {
    await clearLearnerProgress(db, actor.id)
    return answer({ ok: true as const })
  },
  delete_account: async (db, _caller, actor) => answer(await deleteAccount(db, actor.id)),
  publish_course_direct: async (db, _caller, actor, { courseId, note }) => settle(await publishCourse(db, courseId, actor.id, note)),
  unpublish_course: async (db, _caller, actor, { courseId }) => settle(await unpublishCourse(db, courseId, actor.id)),
  remove_course: async (db, _caller, actor, { courseId }) => settle(await courses.removeCourse(db, courseId, actor.id)),
  restore_course: async (db, _caller, actor, { courseId }) => settle(await courses.restoreCourse(db, courseId, actor.id)),
}

/** What an AI or a connection is told when it tries something only the person may do, so it knows what to ask for. */
const PERSON_ONLY: Partial<Record<ActionName, string>> = {
  publish_course_direct: 'Only the person can publish. Ask them to press Publish in Syntax.',
  unpublish_course: 'Only the person can unpublish. Ask them to do it in Syntax.',
  remove_course: 'Only the person can remove a course. Ask them to do it in Syntax.',
  restore_course: 'Ask the owner to put the course back from Removed.',
  read_progress: 'Only the person signed in on Syntax can read their learning progress.',
  sync_progress: 'Only the person signed in on Syntax can sync their learning progress.',
  clear_progress: 'Only the person signed in on Syntax can clear their learning progress.',
  delete_account: 'Only the person signed in on Syntax can delete their account.',
}

/** What an AI calls to make a course, so a call that cannot be read is part of how it was made. */
const MAKING: ReadonlySet<ActionName> = new Set(['plan_course', 'write_lesson', 'edit_course'])

/**
 * Runs one action for a signed-in caller, or for nobody when the action is open to anyone.
 * A wrong input is refused before anything is read, naming the field and what it must be.
 */
export async function runAction(db: Db, caller: Caller | null, actor: Actor | null, name: ActionName, input: unknown, site = ''): Promise<Result> {
  const action = ACTIONS[name]
  const parsed = action.input.safeParse(input ?? {}, { error: plainly })
  if (!parsed.success) {
    // Every problem at once, so a small AI fixes them in one try; three is enough to act on.
    const issues = onePerPlace(parsed.error.issues)
    const problems = issues.slice(0, 3).map(issue => {
      // What the field is for, where the schema says: "From list_courses."
      const about = issue.path.length === 1 ? (action.input.shape as Record<string, { description?: string }>)[String(issue.path[0])]?.description : undefined
      return `${issue.path.join('.') || 'input'}: ${issue.message}${about ? ` ${about}` : ''}`
    })
    const more = issues.length - problems.length
    log('warn', 'door.bad_input', { action: name, fields: parsed.error.issues.map(issue => issue.path.join('.') || 'input') })
    const error = problems.join(' ') + (more > 0 ? ` And ${more} more.` : '')
    const { courseId } = (input ?? {}) as { courseId?: unknown }
    if (actor && MAKING.has(name) && typeof courseId === 'string' && await makes(db, courseId, actor.id)) await keepTrail(db, actor, courseId, { kind: 'call-refused', action: name, why: error })
    return { ok: false, status: 400, error }
  }
  const fields = parsed.data as Record<string, unknown>
  if (action.gate !== 'anyone' && (!caller || !actor)) return { ok: false, status: 401, error: 'Sign in to do this.' }
  const personOnly = PERSON_ONLY[name]
  if ('httpOnly' in action && (caller?.via !== 'clerk' || (personOnly && actor?.kind !== 'person'))) {
    log('warn', 'door.http_only_refused', { action: name, via: caller?.via ?? 'none', kind: actor?.kind ?? 'none' })
    return { ok: false, status: 403, error: personOnly ?? 'Only the person signed in on Syntax can do this.' }
  }
  let role: Role | null = null
  if ((ROLES as readonly string[]).includes(action.gate)) {
    const allowed = await courses.requireRole(db, String(fields.courseId), caller!.userId, action.gate as Role)
    if (!allowed.ok) return allowed
    role = allowed.role
  }
  return WORK[name](db, caller, actor!, fields, role, site)
}
