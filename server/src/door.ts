// The one door for the course server's actions (packages/course/src/actions.ts). HTTP comes in here,
// and the MCP does too: the input is checked against the action's schema, the caller's channel and
// role on the course are checked, then the action's work runs. Nothing else decides who may do what.
import { besideCourse, withLevel } from '@syntax-platform/course'
import { ACTIONS, ROLES, type ActionName, type Role } from '@syntax-platform/course/actions'
import * as courses from './courses.ts'
import type { Actor, Done, Fail } from './courses.ts'
import type { Caller } from './auth.ts'
import type { Db } from './db/index.ts'
import { checkLessonUnlocked } from './locks.ts'
import { log } from './log.ts'
import { leftToWrite, planCourse, writeLesson } from './plans.ts'
import { noteAsked, readSession } from './notes.ts'
import { clearLearnerProgress, readLearnerProgress, syncLearnerProgress } from './progress.ts'
import { allowPublish, publishAllowed, publishCourse, unpublishCourse } from './releases.ts'
import { deleteAccount } from './users.ts'
import { GUIDE_NOTES, GUIDE_TOPICS } from '@syntax-platform/mcp/directions'
import { laidOutOps } from '@syntax-platform/course/plan'

/** What the guide says when it is asked for nothing in particular. */
const STARTS_WITH = [
  '# Syntax courses\n\nFor a new course, or new lessons, call plan_course: its answers hold all the rest, each part when it is needed. There is nothing to read first. For more on how a subject is taught, call guide with topic teaching-code or teaching-maths, or with the language, such as java.',
  /^## Changing a course\n[\s\S]*?(?=\n## |$(?![\s\S]))/m.exec(GUIDE_TOPICS[0]!.text)![0].trim(),
].join('\n\n')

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
  list_courses: async (db, _caller, actor) => answer({ courses: await courses.listCourses(db, actor.id) }),
  read_course: async (db, _caller, actor, { courseId, knows }, role) => {
    const row = await live(db, courseId)
    if (!row) return removed()
    const maker = await courses.makerForOwner(db, row.ownerId)
    const { course, level } = besideCourse(row.document)
    return answer({
      id: row.id, version: row.version, course, ...(knows && level ? { level } : {}), role, linkAccess: row.linkAccess,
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
  // The skills, for the AI apps that do not read skills. With no topic: how to change a course, because plan_course hands
  // out the rest a step at a time, and an AI that reads all of it first pays for every word twice.
  guide: (_db, _caller, _actor, { topic }) => {
    const topics = GUIDE_TOPICS.map(({ topic, title }) => ({ topic, title }))
    const notes = GUIDE_NOTES
    const known = [...GUIDE_TOPICS, ...notes]
    if (topic === undefined) return answer({ topics, text: STARTS_WITH })
    const asked = [...new Set(String(topic).split(',').map(part => part.trim()).filter(Boolean))]
    const unknown = asked.filter(name => !known.some(t => t.topic === name))
    if (unknown.length || !asked.length) return { ok: false, status: 404, error: `No guide topic "${unknown.join(', ')}". The topics are: ${known.map(t => t.topic).join(', ')}.` }
    return answer({ topics, text: asked.map(name => known.find(entry => entry.topic === name)!.text).join('\n\n') })
  },
  read_lesson_types: (_db, _caller, actor, { types }) => settle(courses.lessonTypesCalled(types, actor)),
  check_course: async (_db, _caller, actor, { course }) => answer(await courses.checkWholeCourse(course, actor)),
  plan_course: async (db, _caller, actor, input) => settle(await planCourse(db, actor, input as Parameters<typeof planCourse>[2])),
  write_lesson: async (db, _caller, actor, input) => settle(await writeLesson(db, actor, input as Parameters<typeof writeLesson>[2])),
  create_course: async (db, _caller, actor, { course, level, asked, requestId }) => {
    const done = await courses.createCourse(db, actor, withLevel(course, level), requestId)
    if (done.ok) await noteAsked(db, done.id, actor, done.version, asked)
    return settle(done)
  },
  edit_course: async (db, _caller, actor, { courseId, ops, baseVersion, summary, asked, requestId }) => {
    const done = await courses.applyCourseOps(db, courseId, actor, laidOutOps(ops, actor.kind !== 'person'), baseVersion, summary, requestId)
    if (done.ok) await noteAsked(db, courseId, actor, done.version, asked)
    return settle(done)
  },
  person_edit: async (db, _caller, actor, { courseId, ops, baseVersion, summary, requestId }) => {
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
