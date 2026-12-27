// An AI's plan for a course, and the lessons written to it (packages/course/src/plan.ts). A plan is kept on the server
// and not in the course: it is the AI's working paper, and a learner never sees it.
import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { asPassage, withPicturesLike, type CourseDoc, type LessonDoc, type Problem } from '@syntax-platform/course'
import { checkPlan, closedPlan, cluesMended, courseOf, howToMend, lessonProblems, levelOf, mendPages, nextLesson, pagesNamed, tidyPages, withoutExtras, wordsMet, type Plan, type PlanInput, type PlannedWord } from '@syntax-platform/course/plan'
import { afterLesson, howToPlan, keyOf, planGoesOn, planKept } from '@syntax-platform/mcp/teach'
import { NOT_CHECKED } from '@syntax-platform/course/work/apart'
import { applyCourseOps, checkWholeCourse, createCourse, readCourse, requireRole } from './courses.ts'
import type { Db } from './db/index.ts'
import { coursePlans } from './db/schema.ts'
import { fail, type Actor, type Change, type Done } from './events.ts'
import { log } from './log.ts'
import { noteAsked } from './notes.ts'
import { lessonTypes, lessonTypesFor, OFFERED } from './tools.ts'
import { ensureUser } from './users.ts'

/** The course as it stands, or null when only its plan exists. */
async function courseNow(db: Db, courseId: string, userId: string): Promise<Done<{ course: CourseDoc | null; version: number }>> {
  const row = await readCourse(db, courseId)
  if (!row) return { ok: true, course: null, version: 0 }
  const allowed = await requireRole(db, courseId, userId, 'editor')
  return allowed.ok ? { ok: true, course: row.document, version: row.version } : allowed
}

/** Changes a plan as it is now, not as it was read: some AIs write several lessons at once. */
const changePlan = (db: Db, courseId: string, change: (plan: Plan) => Plan) => db.transaction(async tx => {
  const [row] = await tx.select().from(coursePlans).where(eq(coursePlans.courseId, courseId)).for('update')
  if (row) await tx.update(coursePlans).set({ plan: change(row.plan), updatedAt: new Date() }).where(eq(coursePlans.courseId, courseId))
})

/** The name an AI app signed in with, which says which app it is and so how it is taught. */
const appOf = (actor: Actor) => (actor.kind === 'ai' ? actor.aiName : undefined)
const planOf = async (db: Db, courseId: string) => (await db.select().from(coursePlans).where(eq(coursePlans.courseId, courseId)))[0]

export async function planCourse(db: Db, actor: Actor, { courseId, asked, ...input }: PlanInput & { courseId?: string; asked?: string }): Promise<Done<{ courseId: string | null; text: string }>> {
  // A course begun in another chat goes on from its plan: nothing has to be read or planned again.
  if (courseId && !input.lessons?.length) {
    const now = await courseNow(db, courseId, actor.id)
    if (!now.ok) return now
    const old = await planOf(db, courseId)
    input.level ??= now.course?.level ?? old?.plan.level
    if (old && (now.course || old.ownerId === actor.id) && nextLesson(old.plan, now.course)) return { ok: true, courseId, text: planGoesOn(old.plan, courseId, now.course, lessonTypesFor(actor), appOf(actor)) }
  }
  // A course that exists can be finished and added to, whatever its type.
  const closed = !(courseId && await readCourse(db, courseId)) && closedPlan(input)
  if (closed) {
    log('info', 'plan.type_closed', { subject: input.subject, topic: input.topic })
    return { ...fail(422, closed.error), next: closed.next }
  }
  // The teaching is in the first answer, and the key shows it was seen.
  if (!input.lessons?.length || input.key !== keyOf(input.subject, levelOf(input))) {
    log('info', 'plan.asked', { subject: input.subject, topic: input.topic, level: input.level, early: !!input.lessons?.length })
    // Whoever sends lessons, or adds to a course that exists, is past the asking.
    const request = input.lessons?.length || courseId ? 'ready' : input.request
    return { ok: true, courseId: null, text: howToPlan({ ...input, request }, appOf(actor), lessonTypesFor(actor)) }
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
  const checked = checkPlan(input, course?.lessons, [...old?.plan.knows ?? [], ...written.flatMap(lesson => lesson.words.map(({ word }) => word))], OFFERED)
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
  return { ok: true, courseId: id, text: planKept(plan, id, course, lessonTypesFor(actor), appOf(actor)) }
}

/** What the outline of a course says when its plan is not finished, so any chat can go on with it. A warning, because
 *  every released MCP passes those on. */
export async function leftToWrite(db: Db, courseId: string, userId: string, course: CourseDoc) {
  const kept = await planOf(db, courseId)
  if (!kept || kept.ownerId !== userId) return []
  const left = kept.plan.lessons.filter(lesson => !course.lessons.some(made => made.id === lesson.id))
  if (!left.length) return []
  const { subject, topic } = kept.plan
  return [{
    code: 'plan-not-finished',
    message: `${left.length} planned ${left.length === 1 ? 'lesson is' : 'lessons are'} not written yet: ${left.map(lesson => lesson.name).join(', ')}.`,
    fix: `To write them, call plan_course with this courseId, subject "${subject}", topic "${topic}", request "ready", and no lessons.`,
  }]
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

/** Said once: the same fault of the same place found by two checks, and how to fix a fault that is on several pages. */
function onceEach(problems: Problem[]): Problem[] {
  const seen = new Set<string>()
  const told = new Set<string>()
  // Two older checks say the same of a lesson that only picks.
  const picks = problems.some(problem => problem.code === 'mostly-picks')
  return problems.filter(({ at, code }) => !(picks && (code === 'only-choosing' || code === 'one-kind-only')) && !seen.has(`${at} ${code}`) && seen.add(`${at} ${code}`))
    .map(problem => (told.has(problem.fix) ? { ...problem, fix: 'Mend it as above.' } : (told.add(problem.fix), problem)))
}

interface Written { courseId: string; lessonId: string; pages?: unknown; words?: PlannedWord[] }

export async function writeLesson(db: Db, actor: Actor, { courseId, lessonId, pages, words: sent = [] }: Written): Promise<Done<{ courseId: string; version: number; text: string; change?: Change }>> {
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
  const draft = plan.drafts?.[lessonId]
  if (!Array.isArray(pages) || !pages.length) return fail(422, 'Send "pages": every page of this lesson, in order.')
  const whole = mendPages(draft, pages)
  if ('fix' in whole) return fail(422, `Nothing was saved. ${whole.fix}`)
  const drawn = withPicturesLike(whole.pages)
  if ('fix' in drawn) return fail(422, `Nothing was saved. ${drawn.fix}`)
  whole.pages = drawn.pages
  const words = whole.mended ? [...draft!.words.filter(old => !sent.some(({ word }) => word === old.word)), ...sent] : sent

  const lesson = { id: lessonId, name: planned.name, pages: withoutExtras(tidyPages(whole.pages, `${plan.topic} ${plan.name}`), lessonTypes) as LessonDoc['pages'] }
  const mended = cluesMended(whole.pages, lesson.pages)
  const long = lesson.pages.flatMap((page, n) => {
    const passage = asPassage(page)
    if (!passage) return []
    lesson.pages[n] = passage.page
    return [`Page ${n + 1}: ${passage.note}`]
  })
  // Everything at once: what is wrong inside a page, and what is wrong with it as a lesson, so one more try is enough.
  const readable = lesson.pages.every(page => page?.input && typeof page.input === 'object')
  // Check this lesson as it will sit in the course, so a later lesson is not treated as the opening.
  const earlier = course?.lessons ?? []
  const grown = course ? { ...course, lessons: [...earlier, lesson] } : courseOf(plan, [lesson])
  const checked = await checkWholeCourse(grown, actor)
  const atNew = earlier.length
  const ofThis = (checked.problems ?? []).filter(problem => {
    const found = /^lessons\[(\d+)\]/.exec(String((problem as { at?: string }).at ?? ''))
    return !found || Number(found[1]) === atNew
  })
  const poor = [...(readable ? lessonProblems(plan, course, lesson, words, OFFERED) : []), ...ofThis]
  const here = (at: string) => at.replace(/^lessons\[\d+\]\.?/, '').replace(/^(pages\[\d+\])\.input\b/, '$1') || 'pages'
  const saved = poor.length
    ? { ...fail(422, 'This lesson is not ready for its learner.'), problems: onceEach(poor.map(problem => ({ ...problem, at: here(problem.at) }))) }
    : course
      ? await applyCourseOps(db, courseId, actor, [{ op: 'lesson.add', args: { ...lesson, at: placeOf(plan, course, lessonId) } }], undefined, `Wrote "${planned.name}"`)
      : await createCourse(db, actor, courseOf(plan, [lesson]), undefined, courseId)
  if (!saved.ok) {
    log('warn', 'plan.lesson_refused', { courseId, lessonId, codes: [...new Set((saved.problems ?? []).map(problem => (problem as { code?: string }).code))] })
    if (!saved.problems?.length) return saved
    // Where a problem is, as the one who wrote the lesson knows it.
    const problems = saved.problems.map(problem => ({ ...problem, at: here(problem.at) }))
    if (problems.every(problem => (problem as { code?: string }).code === NOT_CHECKED)) return { ...saved, error: 'This lesson could not be checked just now. Try again in a minute.', problems, next: 'Nothing was saved. In a minute, send the whole lesson again, as it is.' }
    if (readable) await changePlan(db, courseId, now => ({ ...now, drafts: { ...now.drafts, [lessonId]: { pages: lesson.pages as unknown as Record<string, unknown>[], words, refused: pagesNamed(problems) } } }))
    return { ...saved, problems, next: readable ? howToMend(problems) : 'Nothing was saved. Every page needs its lesson type in "kind", and the fields of that type. Send the whole lesson again.' }
  }
  await changePlan(db, courseId, ({ drafts, ...now }) => {
    const { [lessonId]: _, ...others } = drafts ?? {}
    return { ...now, drafts: others, lessons: now.lessons.map(one => (one.id === lessonId ? { ...one, words: [...plan.subject === 'language' ? one.words : wordsMet(lesson, one.words), ...words] } : one)) }
  })
  await noteAsked(db, courseId, actor, saved.version, kept.asked)
  const after = (await readCourse(db, courseId))!.document
  return { ok: true, courseId, version: saved.version, text: [...(mended ? [mended] : []), ...long, afterLesson(plan, courseId, after, lessonTypesFor(actor), appOf(actor))].join('\n\n'), ...('change' in saved ? { change: saved.change } : {}) }
}
