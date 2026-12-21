// The one door for the course server's actions (packages/course/src/actions.ts). HTTP comes in here,
// and the MCP will too: the input is checked against the action's schema, the caller's role on the
// course is checked, then the action's work in courses.ts runs. Nothing else decides who may do what.
import { ACTIONS, ROLES, type ActionName, type Role } from '@syntax-platform/course/actions'
import * as courses from './courses.ts'
import type { Actor, Done, Fail } from './courses.ts'
import type { Caller } from './auth.ts'
import type { Db } from './db/index.ts'
import { log } from './log.ts'
import { IDLE_AFTER_MS } from './presence.ts'
import { listConnections } from './oauth.ts'
import { setWorking } from './presence.ts'
import { allowPublish, publishAllowed, takeBackFromCard } from './releases.ts'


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
/** The lesson an AI says it writes next (D10). A write fills it; null clears it. */
function claimWork(actor: Actor, courseId: string, working: unknown) {
  if (actor.kind !== 'ai' || !actor.connectionId || working === undefined) return
  setWorking(courseId, actor.connectionId, typeof working === 'string' ? working : null)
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
    list_kinds: () => answer(courses.kindList()),
  read_kind: (_db, _actor, { kind }) => settle(courses.kindOf(kind)),
  check_course: (_db, _actor, { course }) => answer(courses.checkWholeCourse(course)),
  create_course: async (db, actor, { course, working, requestId }) => {
    const done = await courses.createCourse(db, actor, course, requestId)
    if (done.ok) claimWork(actor, done.id, working)
    return settle(done)
  },
  edit_course: async (db, actor, { courseId, ops, baseVersion, summary, working, requestId }) => {
    const done = await courses.applyCourseOps(db, courseId, actor, ops, baseVersion, summary, requestId)
    if (done.ok) claimWork(actor, courseId, working)
    return settle(done)
  },
  undo_change: async (db, actor, { courseId, toVersion, requestId }) =>
    settle(toVersion === undefined
      ? await courses.undoChange(db, courseId, actor, undefined, requestId)
      : await courses.undoSince(db, courseId, actor, toVersion, requestId)),
  undo_run: async (db, actor, { runId }) => settle(await courses.undoRun(db, actor, runId)),
  card_save_words: async (db, actor, { courseId, ops, baseVersion, summary, requestId }) => {
    // Only what the card can change: a page's words (never its kind) and a lesson's or the course's name.
    const words = (call: any) =>
      (call?.op === 'page.set' && call.args?.kind === undefined) || call?.op === 'lesson.rename' || call?.op === 'course.rename'
    if (!Array.isArray(ops) || !ops.every(words)) {
      log('warn', 'door.card_words_refused', { courseId })
      return { ok: false, status: 422, error: 'The card saves only page.set (without kind), lesson.rename and course.rename.' }
    }
    return settle(await courses.applyCourseOps(db, courseId, actor, ops, baseVersion, summary, requestId))
  },
  card_allow_publish: async (db, actor, { courseId }) => {
    const done = await allowPublish(db, courseId, actor)
    return done.ok ? answer({ courseId: done.courseId, until: done.until }) : done
  },
  card_take_back: async (db, actor, { courseId }) => {
    const done = await takeBackFromCard(db, courseId, actor)
    return done.ok ? answer({ courseId }) : done
  },
  publish_course: async (db, actor, { courseId, shownName }, _role, site) => settle(await publishAllowed(db, courseId, actor, shownName, site ?? '')),
  read_account: async (db, actor) => {
    const [info, list, ais] = await Promise.all([courses.makerInfo(db, actor.id), courses.listCourses(db, actor.id), listConnections(db, actor.id)])
    const own = list.filter(course => course.role === 'owner' || course.role === undefined)
    const published = own.filter(course => course.status === 'published').length
    return answer({
      shownName: info.displayName,
      courses: { drafts: own.length - published, published },
      ais: ais.map(ai => ({ name: ai.name, active: ai.lastCallAt !== null && Date.now() - ai.lastCallAt < IDLE_AFTER_MS })),
    })
  },
  set_shown_name: async (db, actor, { shownName }) => {
    const done = await courses.setMakerName(db, actor.id, shownName)
    return done.ok ? answer({ shownName: done.displayName }) : done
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
  // The card's actions are the person's hand in the card, and nothing else may call them (D9).
  if (('card' in action) !== (actor?.kind === 'card')) {
    log('warn', 'door.wrong_hand', { action: name, actor: actor?.kind })
    return { ok: false, status: 403, error: 'card' in action ? 'Only the person, pressing in the card, can do this.' : 'The card can only save words, allow publishing and take back.' }
  }
  let role: Role | null = null
  if ((ROLES as readonly string[]).includes(action.gate)) {
    const allowed = await courses.requireRole(db, String(fields.courseId), caller!.userId, action.gate as Role)
    if (!allowed.ok) return allowed
    role = allowed.role
  }
  return WORK[name](db, actor!, fields, role, site)
}
