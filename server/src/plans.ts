// An AI's plan for a course, and the lessons written to it (packages/course/src/plan.ts). A plan is kept on the server
// and not in the course: it is the AI's working paper, and a learner never sees it.
import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { asPassage, onePerPlace, plainly, subjectKey, voiceMended, withPicturesLike, type CourseDoc, type LessonDoc, type Problem } from '@syntax-platform/course'
import { checkPlan, closedPlan, cluesMended, courseOf, explanationsIn, howToMend, lessonProblems, levelOf, mendPages, nextLesson, pagesNamed, tidyPages, withoutExtras, wordsMet, type Plan, PlanInput, type PlannedWord } from '@syntax-platform/course/plan'
import { SUBJECTS } from '@syntax-platform/mcp/guidance'
import { afterLesson, explainAgain, howToPlan, keyOf, planNextUnit, planGoesOn, planKept } from '@syntax-platform/mcp/teach'
import type { FirstQuestions } from '@syntax-platform/course/first-questions'
import { NOT_CHECKED } from '@syntax-platform/course/work/apart'
import { applyCourseOps, checkWholeCourse, createCourse, readCourse, requireRole } from './courses.ts'
import type { Db } from './db/index.ts'
import { coursePlans } from './db/schema.ts'
import { fail, type Actor, type Change, type Done } from './events.ts'
import { log } from './log.ts'
import { noteAsked } from './notes.ts'
import { keepTrail, problemsSaid, takeOnTrail, triedPages } from './trail.ts'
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

/** A plan names its subject as the MCP does now: a file there may have been given another name since it was made. */
const named = (plan: Plan): Plan => ({ ...plan, subject: subjectKey(plan.subject, SUBJECTS) })
const planOf = async (db: Db, courseId: string) => {
  const [row] = await db.select().from(coursePlans).where(eq(coursePlans.courseId, courseId))
  return row && { ...row, plan: named(row.plan) }
}

interface PlanStep {
  /** None until a plan is kept. */
  courseId?: string
  key?: string
  questions?: FirstQuestions
  nextUnit?: string
  nextLessonId?: string | null
  text: string
}

const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i

export async function planCourse(db: Db, actor: Actor, { courseId, asked, ...sent }: Partial<PlanInput> & { courseId?: string; asked?: string }): Promise<Done<PlanStep>> {
  // Told of no course yet, an AI may send "null", or the key it was given. It means a new one.
  if (courseId && !UUID.test(courseId) && !(await planOf(db, courseId)) && !(await readCourse(db, courseId))) courseId = undefined
  if (!courseId) delete sent.unit
  const current = courseId ? await courseNow(db, courseId, actor.id) : null
  if (current && !current.ok) return current
  const course = current?.course ?? null
  const old = courseId ? await planOf(db, courseId) : undefined
  if (courseId && !course && old?.ownerId !== actor.id) return fail(404, 'There is no course with that id. Leave courseId out for a new course.')

  if (courseId && old && !sent.lessons?.length) {
    const plan = old.plan
    const next = nextLesson(plan, course)
    await keepTrail(db, actor, courseId, { kind: 'resumed', lessonId: next?.id ?? null })
    if (next) return { ok: true, courseId, nextLessonId: next.id, text: planGoesOn(plan, courseId, course, lessonTypesFor(actor)) }
    const nextUnit = plan.units?.[0]
    if (nextUnit) return { ok: true, courseId, key: keyOf(plan.subject, levelOf(plan)), nextUnit, text: planNextUnit(plan, courseId, nextUnit) }
    if (!sent.topic) return { ok: true, courseId, nextLessonId: null, text: afterLesson(plan, courseId, course ?? { lessons: [] }, lessonTypesFor(actor)) }
  }

  const pending = old?.plan.units
  if (sent.unit && (!course || !old || nextLesson(old.plan, course) || pending?.[0] !== sent.unit)) {
    return { ...fail(409, 'That unit is not next.'), next: 'Resume with plan_course and the courseId, without lessons.' }
  }
  if (old && pending?.length && sent.lessons?.length) {
    if (!sent.unit && !nextLesson(old.plan, course)) return { ...fail(422, 'The next unit needs its name.'), next: planNextUnit(old.plan, old.courseId, pending[0]!) }
    const plan = old.plan
    sent = {
      ...plan, knows: sent.knows, lessons: sent.lessons, unit: sent.unit ?? plan.unit,
      units: sent.unit ? pending.slice(1) : pending,
      key: keyOf(plan.subject, levelOf(plan)),
    }
  }
  const refusedPlan = (why: string, problems: Problem[] = []) => keepTrail(db, actor, courseId ?? null, {
    kind: 'plan-refused', subject: subjectKey(String(sent.subject ?? ''), SUBJECTS), topic: sent.topic, why, problems: problemsSaid(problems), lessons: Array.isArray(sent.lessons) ? sent.lessons : [],
  })
  const parsed = PlanInput.safeParse(sent, { error: plainly })
  if (!parsed.success) {
    const wrong = onePerPlace(parsed.error.issues).map(issue => `${issue.path.join('.')}: ${issue.message}`).join(' ')
    await refusedPlan(wrong)
    return fail(422, `${wrong} A new plan needs subject, topic and learner. To resume one, send its courseId alone.`)
  }
  const input = { ...parsed.data, subject: subjectKey(parsed.data.subject, SUBJECTS) }
  input.level ??= course?.level ?? old?.plan.level
  const closed = !course && closedPlan(input, SUBJECTS)
  if (closed) {
    log('info', 'plan.type_closed', { subject: input.subject, topic: input.topic })
    await refusedPlan(closed.error)
    return { ...fail(422, closed.error), next: closed.next }
  }
  const key = keyOf(input.subject, levelOf(input))
  if (!input.lessons?.length || input.key !== key) {
    log('info', 'plan.asked', { subject: input.subject, topic: input.topic, level: input.level, early: !!input.lessons?.length })
    await keepTrail(db, actor, courseId ?? null, { kind: 'asked', asked, subject: input.subject, topic: input.topic, level: input.level, learner: input.learner, length: input.length, experience: input.experience })
    const request = input.lessons?.length || courseId ? 'ready' : input.request
    return { ok: true, key: request === 'open' || request === 'school' ? undefined : key, text: howToPlan({ ...input, request }, lessonTypesFor(actor)) }
  }
  const written = old?.plan.lessons.filter(lesson => course?.lessons.some(made => made.id === lesson.id)) ?? []
  const checked = checkPlan(input, course?.lessons, [...old?.plan.knows ?? [], ...written.flatMap(lesson => lesson.words.map(({ word }) => word))], OFFERED)
  if (!checked.ok) {
    log('warn', 'plan.refused', { subject: input.subject, topic: input.topic, codes: [...new Set(checked.problems.map(problem => problem.code))] })
    await refusedPlan('The plan is not ready.', checked.problems)
    return { ...fail(422, 'The plan is not ready.'), problems: checked.problems, next: sent.unit ? 'The unit is still pending. Correct the lessons and resend courseId, unit and lessons.' : 'Nothing was saved. Send the whole plan again with these put right, and the same key.' }
  }
  const plan: Plan = { ...checked.plan, ...(course ? { name: course.name } : {}), lessons: [...written, ...checked.plan.lessons] }
  const id = courseId ?? randomUUID()
  const now = new Date()
  await ensureUser(db, actor.id)
  await db.insert(coursePlans).values({ courseId: id, ownerId: actor.id, plan, asked: asked ?? old?.asked ?? null, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({ target: coursePlans.courseId, set: { plan, asked: asked ?? old?.asked ?? null, updatedAt: now } })
  if (!courseId) await takeOnTrail(db, actor, id, plan.subject)
  const { drafts: _, ...planned } = plan
  await keepTrail(db, actor, id, { kind: 'plan', plan: planned })
  log('info', 'plan.kept', { courseId: id, subject: plan.subject, topic: plan.topic, lessons: plan.lessons.length, actor })
  return { ok: true, courseId: id, nextLessonId: nextLesson(plan, course)?.id ?? null, text: planKept(plan, id, course, lessonTypesFor(actor)) }
}

/** What the outline of a course says when its plan is not finished, so any chat can go on with it. A warning, because
 *  every released MCP passes those on. */
export async function leftToWrite(db: Db, courseId: string, userId: string, course: CourseDoc) {
  const kept = await planOf(db, courseId)
  if (!kept || kept.ownerId !== userId) return []
  const left = kept.plan.lessons.filter(lesson => !course.lessons.some(made => made.id === lesson.id))
  if (!left.length) {
    const unit = kept.plan.units?.[0]
    return unit ? [{ code: 'plan-not-finished', message: `Next required unit: ${unit}.`, fix: `Call plan_course with courseId "${courseId}" alone.` }] : []
  }
  return [{
    code: 'plan-not-finished',
    message: `${left.length} planned ${left.length === 1 ? 'lesson is' : 'lessons are'} not written yet: ${left.map(lesson => lesson.name).join(', ')}.`,
    fix: `To write them, call plan_course with this courseId alone.`,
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
    .map(problem => (told.has(problem.fix) ? { ...problem, fix: '' } : (told.add(problem.fix), problem)))
}

/** What is wrong with an explanation alone. It is mended in the second look, and not in an answer of its own before it. */
const EXPLAINS_BADLY = ['telling-long', 'reading-long', 'maths-in-words', 'says-nothing', 'to-the-writer']

interface Written { courseId: string; lessonId: string; pages?: unknown; words?: PlannedWord[] }

export async function writeLesson(db: Db, actor: Actor, { courseId, lessonId, pages, words: sent = [] }: Written): Promise<Done<{ courseId: string; version: number; nextUnit?: string; nextLessonId: string | null; text: string; change?: Change }>> {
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
  const sentAs = (why: string) => keepTrail(db, actor, courseId, { kind: 'lesson', lessonId, end: 'refused', count: 0, pages: [], lost: true, why })
  const whole = mendPages(draft, pages)
  if ('fix' in whole) {
    await sentAs(whole.fix)
    return fail(422, `Nothing was saved. ${whole.fix}`)
  }
  const written = whole.pages
  const drawn = withPicturesLike(whole.pages)
  if ('fix' in drawn) {
    await sentAs(drawn.fix)
    return fail(422, `Nothing was saved. ${drawn.fix}`)
  }
  whole.pages = drawn.pages
  const words = whole.mended ? [...draft!.words.filter(old => !sent.some(({ word }) => word === old.word)), ...sent] : sent

  const lesson = { id: lessonId, name: planned.name, pages: withoutExtras(tidyPages(whole.pages, `${plan.topic} ${plan.name}`), lessonTypes) as LessonDoc['pages'] }
  const unsaid = lesson.pages.flatMap((page, n) => {
    const fitted = voiceMended(page)
    lesson.pages[n] = fitted.page
    return fitted.notes.map(note => `Page ${n + 1}: ${note}`)
  })
  if (unsaid.length) unsaid.push('The lesson is whole without these. To put one back, send page.set with "point" or "help" to edit_course.')
  const mended = cluesMended(whole.pages, lesson.pages)
  // Where reading is not the lesson, a long text is an explanation that is too long, and it goes back to be cut.
  const noReading = ['maths', 'coding', 'science'].includes(plan.subject)
  const long = lesson.pages.flatMap((page, n) => {
    const passage = noReading ? null : asPassage(page)
    if (!passage) return []
    lesson.pages[n] = passage.page
    return [`Page ${n + 1}: ${passage.note}`]
  })
  const notes = [...(mended ? [mended] : []), ...long, ...(unsaid.length ? [unsaid.join('\n')] : [])]
  const tried = (end: 'refused' | 'second-look' | 'saved', { problems, ...more }: { why?: string; problems?: Problem[]; version?: number; lost?: true } = {}) => keepTrail(db, actor, courseId, {
    kind: 'lesson', lessonId, end, ...triedPages(draft?.pages, lesson.pages, written), ...(notes.length ? { notes } : {}), ...more, ...(problems ? { problems: problemsSaid(problems) } : {}),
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
  // The teaching checks read a page's fields, so they wait until every value is of the right kind.
  const misshaped = ofThis.some(problem => (problem as Problem).code === 'shape-invalid-type')
  const poor = [...(readable && !misshaped ? lessonProblems(plan, course, lesson, words, OFFERED) : []), ...ofThis]
  const here = (at: string) => at.replace(/^lessons\[\d+\]\.?/, '').replace(/^(pages\[\d+\])\.input(?=\.)/, '$1') || 'pages'
  const keepDraft = (refused: number[], problems: Problem[], explained = draft?.explained) => changePlan(db, courseId, now => ({ ...now, drafts: { ...now.drafts, [lessonId]: {
    pages: lesson.pages as unknown as Record<string, unknown>[], words, refused, problems, ...(explained ? { explained } : {}),
  } } }))
  // A first draft of an explanation is seldom clear. A lesson that is right has them written again once, before it is saved.
  const onlyWords = poor.every(({ code }) => EXPLAINS_BADLY.includes(code))
  const again = !onlyWords || draft?.explained ? null : explainAgain(plan, lesson, poor.map(problem => ({ ...problem, at: here(problem.at) })))
  if (again) {
    await keepDraft(explanationsIn(lesson.pages).map(({ at }) => at), [], true)
    await tried('second-look', { problems: poor.map(problem => ({ ...problem, at: here(problem.at) })) })
    return { ...fail(422, 'The questions are right, and they are kept. Before the lesson is saved, write its explanations again.'), courseId, lessonId, next: again }
  }
  const saved = poor.length
    ? { ...fail(422, 'The lesson is not ready.'), problems: onceEach(poor.map(problem => ({ ...problem, at: here(problem.at) }))) }
    : course
      ? await applyCourseOps(db, courseId, actor, [{ op: 'lesson.add', args: { ...lesson, at: placeOf(plan, course, lessonId) } }], undefined, `Wrote "${planned.name}"`)
      : await createCourse(db, actor, courseOf(plan, [lesson]), undefined, courseId, plan.topic)
  if (!saved.ok) {
    log('warn', 'plan.lesson_refused', { courseId, lessonId, codes: [...new Set((saved.problems ?? []).map(problem => (problem as { code?: string }).code))] })
    if (!saved.problems?.length) {
      await tried('refused', { why: saved.error, lost: true })
      return saved
    }
    // Where a problem is, as the one who wrote the lesson knows it.
    const problems = saved.problems.map(problem => ({ ...problem, at: here(problem.at) }))
    const unchecked = problems.every(problem => (problem as { code?: string }).code === NOT_CHECKED)
    await tried('refused', { why: saved.error, problems, ...(unchecked || !readable ? { lost: true } : {}) })
    if (unchecked) return { ...saved, error: 'This lesson could not be checked just now. Try again in a minute.', problems, next: 'Nothing was saved. In a minute, send the whole lesson again, as it is.' }
    if (readable) await keepDraft(pagesNamed(problems), problems)
    return { ...saved, problems, next: readable ? howToMend(problems) : 'Nothing was saved. Every page needs its lesson type in "kind", and the fields of that type. Send the whole lesson again.' }
  }
  await changePlan(db, courseId, ({ drafts, ...now }) => {
    const { [lessonId]: _, ...others } = drafts ?? {}
    return { ...now, drafts: others, lessons: now.lessons.map(one => (one.id === lessonId ? { ...one, words: [...plan.subject === 'language' ? one.words : wordsMet(lesson, one.words), ...words] } : one)) }
  })
  await tried('saved', { version: saved.version })
  await noteAsked(db, courseId, actor, saved.version, kept.asked)
  const after = (await readCourse(db, courseId))!.document
  const nextLessonId = nextLesson(plan, after)?.id ?? null
  return { ok: true, courseId, version: saved.version, nextLessonId, ...(!nextLessonId && plan.units?.length ? { nextUnit: plan.units[0] } : {}), text: [...notes, afterLesson(plan, courseId, after, lessonTypesFor(actor))].join('\n\n'), ...('change' in saved ? { change: saved.change } : {}) }
}
