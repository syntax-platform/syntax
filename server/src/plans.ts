// An AI's plan for a course, and the lessons written to it (packages/course/src/plan.ts). A plan is kept on the server
// and not in the course: it is the AI's working paper, and a learner never sees it.
import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import type { CourseDoc, LessonDoc } from '@syntax-platform/course'
import { afterLesson, checkPlan, courseOf, howToPlan, keyOf, lessonProblems, nextLesson, planGoesOn, planKept, tidyPages, type Plan, type PlanInput, type PlannedWord } from '@syntax-platform/course/plan'
import { applyCourseOps, checkWholeCourse, createCourse, kinds, readCourse, requireRole } from './courses.ts'
import type { Db } from './db/index.ts'
import { coursePlans } from './db/schema.ts'
import { fail, type Actor, type Change, type Done } from './events.ts'
import { log } from './log.ts'
import { noteAsked } from './notes.ts'
import { ensureUser } from './users.ts'

/** The course as it stands, or null when only its plan exists. */
async function courseNow(db: Db, courseId: string, userId: string): Promise<Done<{ course: CourseDoc | null; version: number }>> {
  const row = await readCourse(db, courseId)
  if (!row) return { ok: true, course: null, version: 0 }
  const allowed = await requireRole(db, courseId, userId, 'editor')
  return allowed.ok ? { ok: true, course: row.document, version: row.version } : allowed
}

const planOf = async (db: Db, courseId: string) => (await db.select().from(coursePlans).where(eq(coursePlans.courseId, courseId)))[0]

export async function planCourse(db: Db, actor: Actor, { courseId, asked, ...input }: PlanInput & { courseId?: string; asked?: string }): Promise<Done<{ courseId: string | null; text: string }>> {
  // The teaching is in the first answer, and the key shows it was seen.
  if (!input.lessons?.length || input.key !== keyOf(input.subject)) {
    log('info', 'plan.asked', { subject: input.subject, topic: input.topic, early: !!input.lessons?.length })
    // In a new chat the AI knows only the course. A plan that is not finished says what is left.
    if (courseId && !input.lessons?.length) {
      const [now, kept] = [await courseNow(db, courseId, actor.id), await planOf(db, courseId)]
      if (!now.ok) return now
      if (kept && (now.course || kept.ownerId === actor.id) && nextLesson(kept.plan, now.course)) return { ok: true, courseId, text: planGoesOn(kept.plan, courseId, now.course, kinds) }
    }
    // Whoever sends lessons, or adds to a course that exists, is past the asking.
    const request = input.lessons?.length || courseId ? 'ready' : input.request
    return { ok: true, courseId: null, text: howToPlan({ ...input, request }) }
  }
  let course: CourseDoc | null = null
  if (courseId) {
    const now = await courseNow(db, courseId, actor.id)
    if (!now.ok) return now
    course = now.course
  }
  const old = courseId ? await planOf(db, courseId) : undefined
  if (courseId && !course && old?.ownerId !== actor.id) return fail(404, 'There is no course with that id. Leave courseId out for a new course.')
  // What is written stays in the plan, with the words it explained. What is not makes way for the new lessons.
  const written = old?.plan.lessons.filter(lesson => course?.lessons.some(made => made.id === lesson.id)) ?? []
  const checked = checkPlan(input, course?.lessons, [...old?.plan.knows ?? [], ...written.flatMap(lesson => lesson.words.map(({ word }) => word))])
  if (!checked.ok) {
    log('warn', 'plan.refused', { subject: input.subject, topic: input.topic, codes: [...new Set(checked.problems.map(problem => problem.code))] })
    return { ...fail(422, 'This plan would make a weak course.'), problems: checked.problems, next: 'Nothing was saved. Change every line above and send the whole plan again, with the same key.' }
  }
  const plan: Plan = { ...checked.plan, ...(course ? { name: course.name } : {}), lessons: [...written, ...checked.plan.lessons] }
  const id = courseId ?? randomUUID()
  const now = new Date()
  await ensureUser(db, actor.id)
  await db.insert(coursePlans).values({ courseId: id, ownerId: actor.id, plan, asked: asked ?? null, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({ target: coursePlans.courseId, set: { plan, asked: asked ?? null, updatedAt: now } })
  log('info', 'plan.kept', { courseId: id, subject: plan.subject, topic: plan.topic, lessons: plan.lessons.length, actor })
  return { ok: true, courseId: id, text: planKept(plan, id, course, kinds) }
}

/** Where a lesson goes: after the last one the plan has before it. Some AIs send several lessons at once, and one of them
 *  may need another try, so they can arrive out of order. */
function placeOf(plan: Plan, course: CourseDoc, lessonId: string): number {
  const earlier = new Set(plan.lessons.slice(0, plan.lessons.findIndex(lesson => lesson.id === lessonId)).map(lesson => lesson.id))
  const last = course.lessons.findLastIndex(lesson => earlier.has(lesson.id))
  if (last >= 0) return last + 1
  const planned = course.lessons.findIndex(lesson => plan.lessons.some(one => one.id === lesson.id))
  return planned < 0 ? course.lessons.length : planned
}

/** The whole lesson, when only the pages that changed since a refusal were sent, each with its number "at". */
function wholeOf(pages: unknown[], tried: unknown[] | undefined): { pages: unknown[] } | { fix: string } {
  const numbers = pages.map(page => (page as { at?: unknown } | null)?.at)
  const bare = pages.map(page => {
    if (!page || typeof page !== 'object') return page
    const { at: _, ...rest } = page as { at?: unknown }
    return rest
  })
  if (!tried) return { pages: bare }
  if (numbers.every(at => at === undefined)) return pages.length * 2 > tried.length ? { pages: bare } : { fix: 'Say which page each of these is, with "at": its number in the refusal. Or send the whole lesson.' }
  if (pages.length >= tried.length) return { pages: bare }
  if (!numbers.every(at => Number.isInteger(at) && (at as number) >= 0 && (at as number) < tried.length)) return { fix: `Every page needs "at", a number from 0 to ${tried.length - 1}. Or send the whole lesson without it.` }
  return { pages: tried.map((page, n) => { const sent = numbers.lastIndexOf(n); return sent < 0 ? page : bare[sent] }) }
}

/** What to send after a refusal. A weak AI counts pages from 1, so the number is given as it must be sent. */
function sendAgain(problems: readonly { at: string }[]): string {
  const numbers = [...new Set(problems.flatMap(({ at }) => /pages\[(\d+)\]/.exec(at)?.[1] ?? []))]
  const which = numbers.length ? `, each with its number: ${numbers.map(n => `"at": ${n}`).join(', ')}` : ', each with "at": its number, counted from 0'
  return `The course is as it was. Change every line above. Call write_lesson again with only the pages that change${which}. The others are kept for you. To add, remove or move pages, send the whole lesson.`
}

interface Written { courseId: string; lessonId: string; pages?: unknown; words?: PlannedWord[] }

export async function writeLesson(db: Db, actor: Actor, { courseId, lessonId, pages, words: sentWords = [] }: Written): Promise<Done<{ courseId: string; version: number; text: string; change?: Change }>> {
  const kept = await planOf(db, courseId)
  const now = await courseNow(db, courseId, actor.id)
  if (!now.ok) return now
  if (!kept || (!now.course && kept.ownerId !== actor.id)) return fail(404, now.course ? 'This course has no plan yet. Call plan_course with this courseId and the lessons you want to add.' : 'There is no plan with that courseId. Call plan_course first.')
  const { course } = now
  const { plan } = kept
  const next = nextLesson(plan, course)
  const planned = plan.lessons.find(lesson => lesson.id === lessonId)
  if (!planned) return fail(422, `The plan has no lesson "${lessonId}". ${next ? `The next one is "${next.id}".` : 'To add lessons, call plan_course with this courseId.'}`)
  if (course?.lessons.some(lesson => lesson.id === lessonId)) return fail(422, `"${planned.name}" is written. Change its pages with edit_course.${next ? ` The next lesson is "${next.id}".` : ''}`)
  if (!Array.isArray(pages) || !pages.length) return fail(422, 'Send "pages": every page of this lesson, in order.')

  const tried = plan.tried?.lessonId === lessonId ? plan.tried : undefined
  const whole = wholeOf(pages, tried?.pages)
  if ('fix' in whole) return fail(422, `Nothing was saved. ${whole.fix}`)
  const words = [...(tried?.words ?? []).filter(old => !sentWords.some(({ word }) => word === old.word)), ...sentWords]

  const lesson = { id: lessonId, name: planned.name, pages: tidyPages(whole.pages) as LessonDoc['pages'] }
  // Everything at once: what is wrong inside a page, and what is wrong with it as a lesson, so one more try is enough.
  const readable = lesson.pages.every(page => page?.input && typeof page.input === 'object')
  const poor = [...(readable ? lessonProblems(plan, course, lesson, words) : []), ...checkWholeCourse(courseOf(plan, [lesson]), actor).problems]
  const saved = poor.length
    ? { ...fail(422, 'This lesson is not ready for its learner.'), problems: poor, next: sendAgain(poor) }
    : course
      ? await applyCourseOps(db, courseId, actor, [{ op: 'lesson.add', args: { ...lesson, at: placeOf(plan, course, lessonId) } }], undefined, `Wrote "${planned.name}"`)
      : await createCourse(db, actor, courseOf(plan, [lesson]), undefined, courseId)
  if (!saved.ok) {
    log('warn', 'plan.lesson_refused', { courseId, lessonId, codes: [...new Set((saved.problems ?? []).map(problem => (problem as { code?: string }).code))] })
    await db.update(coursePlans).set({ plan: { ...plan, tried: { lessonId, pages: whole.pages, words } }, updatedAt: new Date() }).where(eq(coursePlans.courseId, courseId))
    // Where a problem is, as the one who wrote the lesson knows it.
    return { ...saved, ...(saved.problems ? { problems: saved.problems.map(problem => ({ ...problem, at: problem.at.replace(/^lessons\[\d+\]\.?/, '') || 'pages' })) } : {}) }
  }
  if (words.length || plan.tried) await db.update(coursePlans).set({ plan: { ...plan, tried: undefined, lessons: plan.lessons.map(one => (one.id === lessonId ? { ...one, words: [...one.words, ...words] } : one)) }, updatedAt: new Date() }).where(eq(coursePlans.courseId, courseId))
  await noteAsked(db, courseId, actor, saved.version, kept.asked)
  const after = (await readCourse(db, courseId))!.document
  return { ok: true, courseId, version: saved.version, text: afterLesson(plan, courseId, after), ...('change' in saved ? { change: saved.change } : {}) }
}
