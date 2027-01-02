// An AI's plan for a course, and the lessons written to it (packages/course/src/plan.ts). A plan is kept on the server
// and not in the course: it is the AI's working paper, and a learner never sees it.
import { randomUUID } from 'node:crypto'
import { and, desc, eq, notExists } from 'drizzle-orm'
import { asPassage, asWritten, LEVELS, onePerPlace, plainly, subjectKey, helpMended, wentOn, withPicturesLike, type CourseDoc, type LessonDoc, type PageDoc, type Problem } from '@syntax-platform/course'
import { checkPlan, closedPlan, cluesMended, courseOf, explanationsIn, howToMend, isOnlyTeaching, LEARN_TITLE, NOT_IN_CHAT, lessonProblems, levelOf, mendPages, withPractice, withProgramAbove, withoutFalseReplies, withWorked, nextLesson, withLearned, pagesNamed, tidyPages, withoutExtras, wordsMet, type Plan, PlanInput, type PlannedWord } from '@syntax-platform/course/plan'
import { SUBJECTS } from '@syntax-platform/mcp/guidance'
import { afterLesson, explainAgain, howToPlan, keyOf, planNextUnit, planGoesOn, planKept } from '@syntax-platform/mcp/teach'
import type { FirstQuestions } from '@syntax-platform/course/first-questions'
import { NOT_CHECKED } from '@syntax-platform/course/work/apart'
import { reasonsBeside, runCode } from '@syntax-platform/course/work'
import { bestLooked, joinedPages, LOOK_TRIES, lookedNotes, plainReplies, splitPages, withExplained, withReplies } from '@syntax-platform/course/second-look'
import { applyCourseOps, checkWholeCourse, createCourse, readCourse, requireRole } from './courses.ts'
import type { Db } from './db/index.ts'
import { coursePlans, courses } from './db/schema.ts'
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
  // The key of any level of this subject will do: the first questions send it before the person says what they know,
  // so their answers and the plan come in one call.
  if (!input.lessons?.length || !LEVELS.some(level => keyOf(input.subject, level) === input.key)) {
    log('info', 'plan.asked', { subject: input.subject, topic: input.topic, level: input.level, early: !!input.lessons?.length })
    await keepTrail(db, actor, courseId ?? null, { kind: 'asked', asked, subject: input.subject, topic: input.topic, level: input.level, learner: input.learner, length: input.length, experience: input.experience })
    const request = input.lessons?.length || courseId ? 'ready' : input.request
    return { ok: true, key: request === 'open' || request === 'school' ? undefined : key, text: howToPlan({ ...input, request }, lessonTypesFor(actor)) }
  }
  const written = old?.plan.lessons.filter(lesson => course?.lessons.some(made => made.id === lesson.id)) ?? []
  const checked = checkPlan(input, course?.lessons, [...old?.plan.knows ?? [], ...written.flatMap(lesson => lesson.words.map(({ word }) => word))], OFFERED, (old?.plan.lessons ?? []).flatMap(lesson => lesson.steps ?? []).flatMap(step => (typeof step === 'string' ? [] : [step.teaches])))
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
  return { ok: true, courseId: id, nextLessonId: nextLesson(plan, course)?.id ?? null, text: [...(checked.rename ? [checked.rename] : []), planKept(plan, id, course, lessonTypesFor(actor))].join('\n\n') }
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
const EXPLAINS_BADLY = ['telling-long', 'reading-long', 'maths-in-words', 'says-nothing', 'to-the-writer', 'says-several', 'judges-learner']
/** What keeps one page from being finished, and nothing else: that page is set aside and the rest is saved. */
const ONE_PAGE = ['code-solution-fails', 'program-does-not-run', 'mistake-does-the-same', 'code-answer-shown', 'workspace-nothing-to-write', 'workspace-test-empty', 'shape-custom', 'shape-invalid-type', 'shape-invalid-value']
const pageOf = (at: string) => { const found = /pages\[(\d+)\]/.exec(at); return found ? Number(found[1]) : null }

/** The first line of a refusal: what is kept, then how much is left to change. */
function notReady(total: number, problems: readonly { at: string }[]) {
  const fine = total - new Set(problems.flatMap(({ at }) => pageOf(at) ?? [])).size
  return `${fine} of ${total} pages ${fine === 1 ? 'is fine, and it is' : 'are fine, and they are'} kept. Here is everything left to change, all at once.`
}

/** What Syntax mended when it ran the code, said so the author knows: a test's value written another way, and a mistake
 *  that showed just what the right answer shows. */
function mendsSaid(sent: readonly PageDoc[], saved: readonly PageDoc[]): string[] {
  const said = sent.flatMap((page, n) => {
    type Mendable = { tests?: { gives?: unknown; prints?: string }[]; holes?: { others?: { put: string }[] }[] }
    const [was, now] = [page?.input as Mendable | undefined, saved[n]?.input as Mendable | undefined]
    if (!was || !now || saved[n]?.kind !== page.kind) return []
    const gives = (was.tests ?? []).flatMap((test, t) => [
      ...(JSON.stringify(test.gives) !== JSON.stringify(now.tests?.[t]?.gives) ? [`tests[${t}] gives ${JSON.stringify(now.tests?.[t]?.gives)}, the solution's own value, where it said ${typeof test.gives === 'string' ? `\`${test.gives}\`` : JSON.stringify(test.gives)}`] : []),
      ...(test.prints !== now.tests?.[t]?.prints ? [`tests[${t}] prints its lines on lines of their own, where it had a typed \\n`] : []),
    ])
    const gone = (was.holes ?? []).flatMap((hole, h) => (hole.others ?? []).filter(one => !(now.holes?.[h]?.others ?? []).some(kept => kept.put === one.put)).map(one => `the mistake \`${one.put}\` is left out, because it shows just what the right answer shows`))
    return [...gives, ...gone].map(one => `page ${n}: ${one}`)
  })
  return said.length ? [`Syntax mended what could mean only one thing: ${said.join('; ')}.`] : []
}

/** The changes that make a saved lesson into its new pages: a page of the same id is set, a new one added, one that is gone
 *  removed, and then each is moved into its place. A lesson cannot be taken out and put back, since a course keeps one. */
function lessonEdits(lessonId: string, old: readonly PageDoc[], next: readonly PageDoc[]) {
  const had = new Set(old.map(page => page.id))
  const wanted = new Set(next.map(page => page.id))
  const ops: { op: string; args: Record<string, unknown> }[] = [
    ...next.filter(page => !had.has(page.id)).map(page => ({ op: 'page.add', args: { lessonId, page } })),
    ...next.filter(page => had.has(page.id)).map(({ id, kind, input, before, mark, help }) => ({ op: 'page.set', args: { lessonId, pageId: id, kind, input, before: before ?? null, mark: mark ?? null, help: help ?? null } })),
    ...old.filter(page => !wanted.has(page.id)).map(page => ({ op: 'page.remove', args: { lessonId, pageId: page.id } })),
  ]
  const order = [...old.map(page => page.id).filter(id => wanted.has(id)), ...next.map(page => page.id).filter(id => !had.has(id))]
  next.forEach(({ id }, to) => {
    if (order[to] === id) return
    order.splice(order.indexOf(id), 1)
    order.splice(to, 0, id)
    ops.push({ op: 'page.move', args: { lessonId, pageId: id, to } })
  })
  return ops
}

/** What a saved lesson left out, and how to put it back. */
const setAside = (lessonId: string, aside: readonly { at: number; page: Record<string, unknown>; problems: string[] }[]) => aside.length
  ? [[`The lesson is saved without ${aside.length === 1 ? 'one page' : `${aside.length} pages`} a learner could not finish yet. When every lesson is made, mend ${aside.length === 1 ? 'it' : 'each'} and send this lesson again whole with write_lesson, lessonId "${lessonId}", with ${aside.length === 1 ? 'it' : 'each'} in its place.`,
    ...aside.map(({ at, page, problems }) => `Page ${at} (${String(page.kind)}): ${problems.join(' ')}\n${JSON.stringify(page)}`)].join('\n\n')]
  : []

interface Written { courseId: string; lessonId: string; pages?: unknown; explained?: unknown; words?: PlannedWord[] }

const MAKERS = {
  'alone-too-soon': (plan: Plan, course: CourseDoc | null, lesson: LessonDoc) => withPractice(plan, course, lesson, (task, code) => runCode(task as Parameters<typeof runCode>[0], code)),
  'move-not-shown': withWorked,
}

export async function writeLesson(db: Db, actor: Actor, { courseId, lessonId, pages: given, explained, words: sent = [] }: Written): Promise<Done<{ courseId: string; version: number; nextUnit?: string; nextLessonId: string | null; text: string; change?: Change }>> {
  const kept = await planOf(db, courseId)
  const now = await courseNow(db, courseId, actor.id)
  if (!now.ok) return now
  if (!kept || (!now.course && kept.ownerId !== actor.id)) return fail(404, now.course ? 'This course has no plan yet. Call plan_course with this courseId and the lessons you want to add.' : 'There is no plan with that courseId. Call plan_course first.')
  const { course } = now
  const { plan } = kept
  const next = nextLesson(plan, course)
  const planned = plan.lessons.find(lesson => lesson.id === lessonId)
  if (!planned) return fail(422, `The plan has no lesson "${lessonId}". ${next ? `The next one is "${next.id}".` : 'To add lessons, call plan_course with this courseId.'}`)
  // A lesson that is saved is mended the same way as one that is not, so the AI needs no other tool while it makes a course.
  const place = course?.lessons.findIndex(lesson => lesson.id === lessonId) ?? -1
  const savedLesson = place >= 0 ? course!.lessons[place]! : undefined
  const draft = plan.drafts?.[lessonId] ?? (savedLesson ? { pages: savedLesson.pages.filter(page => (page.input as { title?: unknown } | undefined)?.title !== LEARN_TITLE) as unknown as Record<string, unknown>[], words: [] } : undefined)
  /** The lessons before this one, as the checks see them. */
  const earlier = savedLesson ? course!.lessons.slice(0, place) : course?.lessons ?? []
  const { look } = draft ?? {}
  const drafted = draft && wentOn(draft.pages)
  /** The draft with every page whole, also one that goes on with another. */
  const stood = drafted && 'pages' in drafted ? drafted.pages as Record<string, unknown>[] : draft?.pages
  const tried = (end: 'refused' | 'second-look' | 'saved', now: LessonDoc['pages'], from: readonly unknown[], { problems, notes, ...more }: { why?: string; problems?: readonly { at?: string; message?: string; fix?: string; code?: string }[]; notes?: string[]; version?: number; lost?: true } = {}) => keepTrail(db, actor, courseId, {
    kind: 'lesson', lessonId, end, ...triedPages(stood, now, from), ...(notes?.length ? { notes } : {}), ...more, ...(problems ? { problems: problemsSaid(problems) } : {}),
  })
  let pages = given
  let unsplit: PageDoc[] | undefined
  // The second look: Syntax makes each fix in place, sends back once what is left, and then keeps the best version.
  if (look && explained !== undefined && (!Array.isArray(given) || !given.length)) {
    const current = stood as unknown as PageDoc[]
    const waiting = look.left ? Object.keys(look.left).map(Number) : explanationsIn(current).map(({ at }) => at)
    const done = explanationsIn(current).filter(({ at }) => !waiting.includes(at)).map(({ at, said }) => ({ at, page: said }))
    const { texts, notes } = lookedNotes(current, [...(Array.isArray(explained) ? explained : []), ...done])
    const fixed = withReplies(withExplained(current, new Map([...texts].filter(([at]) => !notes.has(at)))), explained)
    const tries = look.tries + 1
    // "Nothing to change" is an answer. Asked again, an AI said the same and had spent another call.
    const answered = Array.isArray(explained) && explained.length > 0
    if (notes.size && answered && tries < LOOK_TRIES) {
      const left = Object.fromEntries(notes)
      await changePlan(db, courseId, now => ({ ...now, drafts: { ...now.drafts, [lessonId]: { ...draft!, pages: fixed as unknown as Record<string, unknown>[], look: { ...look, tries, left } } } }))
      const lesson = { id: lessonId, name: planned.name, pages: fixed } as LessonDoc
      await tried('second-look', fixed, fixed, { why: 'Some fixes are not done yet.', problems: [...notes].map(([at, found]) => ({ at: `pages[${at}]`, message: found.join(' ') })) })
      return { ...fail(422, 'Some fixes are not done yet. The rest are made and kept.'), courseId, lessonId, next: explainAgain(plan, lesson, [], notes)! }
    }
    const looked = plainReplies(withExplained(fixed, bestLooked(fixed, new Map([...texts].filter(([at]) => notes.has(at))))))
    pages = splitPages(looked)
    if ((pages as unknown[]).length > looked.length) unsplit = joinedPages(looked)
    log('info', 'plan.lesson_looked', { courseId, lessonId, tries, left: notes.size })
  }
  if (!Array.isArray(pages) || !pages.length) return fail(422, look ? 'Send "explained": the changes to each explanation, as the last answer asked.' : 'Send "pages": every page of this lesson, in order.')
  const whole = mendPages(draft, pages)
  const resend = `Now call write_lesson for lessonId "${lessonId}" again. ${NOT_IN_CHAT}`
  const unread = async (why: string) => {
    await keepTrail(db, actor, courseId, { kind: 'lesson', lessonId, end: 'refused', count: 0, pages: [], lost: true, why })
    return fail(422, `Nothing was saved. ${why}\n${resend}`)
  }
  if ('fix' in whole) return unread(whole.fix)
  const written = whole.pages
  const drawn = withPicturesLike(whole.pages)
  if ('fix' in drawn) return unread(drawn.fix)
  const went = wentOn(drawn.pages)
  if ('fix' in went) return unread(went.fix)
  whole.pages = went.pages
  const words = whole.mended ? [...draft!.words.filter(old => !sent.some(({ word }) => word === old.word)), ...sent] : sent

  // Check a lesson as it will sit in the course, so a later lesson is not treated as the opening.
  const judge = async (sentPages: unknown[]) => {
    const tidied = withoutExtras(tidyPages(sentPages, `${plan.topic} ${plan.name}`), lessonTypes) as LessonDoc['pages']
    // A worked example gets the reason beside each line where Syntax can prove the move.
    const lesson = { id: lessonId, name: planned.name, pages: plan.subject === 'maths' ? tidied.map(reasonsBeside) : tidied }
    const unfit = lesson.pages.flatMap((page, n) => {
      const fitted = helpMended(page)
      lesson.pages[n] = fitted.page
      return fitted.notes.map(note => `Page ${n + 1}: ${note}`)
    })
    const above = plan.subject === 'coding' ? withProgramAbove(lesson.pages) : plan.subject === 'maths' ? withoutFalseReplies(lesson.pages) : { pages: lesson.pages, notes: [] }
    lesson.pages = above.pages
    const mended = cluesMended(sentPages, lesson.pages)
    // Where reading is not the lesson, a long text is an explanation that is too long, and it goes back to be cut.
    const noReading = ['maths', 'coding', 'science'].includes(plan.subject)
    const long = lesson.pages.flatMap((page, n) => {
      const passage = noReading ? null : asPassage(page)
      if (!passage) return []
      lesson.pages[n] = passage.page
      return [`Page ${n + 1}: ${passage.note}`]
    })
    // Everything at once: what is wrong inside a page, and what is wrong with it as a lesson, so one more try is enough.
    const readable = lesson.pages.every(page => page?.input && typeof page.input === 'object')
    const grown = course ? { ...course, lessons: [...earlier, lesson] } : courseOf(plan, [lesson])
    const checked = await checkWholeCourse(grown, actor)
    const ofThis = (checked.problems ?? []).filter(problem => {
      const found = /^lessons\[(\d+)\]/.exec(String((problem as { at?: string }).at ?? ''))
      return !found || Number(found[1]) === earlier.length
    })
    // The teaching checks read a page's fields, so a page whose values are of the wrong kind is left out of them. Every
    // other problem comes in this one answer.
    const misshaped = new Set(ofThis.filter(problem => (problem as Problem).code === 'shape-invalid-type').map(problem => pageOf(String(problem.at))))
    let teaching: Problem[] = []
    try { teaching = readable ? lessonProblems(plan, course && { ...course, lessons: earlier }, lesson, words, OFFERED).filter(problem => !misshaped.has(pageOf(problem.at))) : [] } catch { teaching = [] }
    const poor = [...teaching, ...ofThis]
    return { lesson, notes: [...(mended ? [mended] : []), ...long, ...unfit, ...above.notes], readable, poor }
  }
  let { lesson, notes, readable, poor } = await judge(whole.pages)
  // A page a learner could not finish, when nothing else is wrong, is set aside with what is wrong with it, and the rest
  // of the lesson goes on. Never more than a third of it.
  let aside = look ? draft?.aside ?? [] : []
  /** They no longer have the numbers they were sent with. */
  let moved = false
  if (!look && poor.length && readable) {
    const named = poor.filter(({ code }) => !EXPLAINS_BADLY.includes(code))
    const broken = [...new Set(named.map(({ at }) => pageOf(String(at))))]
    if (named.every(({ code, at }) => ONE_PAGE.includes(code) && pageOf(String(at)) !== null) && broken.length <= Math.max(1, Math.floor(lesson.pages.length / 3))) {
      const left = lesson.pages.filter((_, n) => !broken.includes(n))
      const without = await judge(left)
      if (without.poor.every(({ code }) => EXPLAINS_BADLY.includes(code))) {
        aside = (broken as number[]).sort((a, b) => a - b).map(at => ({ at, page: lesson.pages[at] as unknown as Record<string, unknown>, problems: named.filter(problem => pageOf(String(problem.at)) === at).map(({ message, fix }) => `${message} ${fix}`.trim()) }))
        moved = true
        ;({ lesson, notes, readable, poor } = without)
      }
    }
  }
  // After the second look, what it found wrong with the words stays as it is, and whatever else broke takes the lesson
  // back to how it was when it was right. Nothing is lost, and nothing is stuck.
  if (look && explained !== undefined) {
    // A page the fixes split in two goes back together first, if the lesson has no room for it.
    for (const backup of [unsplit, look.right]) {
      if (backup && poor.some(({ code }) => !EXPLAINS_BADLY.includes(code))) [{ lesson, notes, readable, poor }, moved] = [await judge(backup), true]
    }
    poor = poor.filter(({ code }) => !EXPLAINS_BADLY.includes(code))
  }
  // Every answer of refusals costs the AI a call, and the first one says everything. What it did not say is no reason for
  // another when the page is right and can be finished: the lesson is saved, and its trail keeps what was found.
  const waitsForLook = !look && !course?.lessons.length
  const passes = ({ code }: Problem) => !!draft && !draft.raised?.includes(code) && isOnlyTeaching(code) && !(waitsForLook && EXPLAINS_BADLY.includes(code))
  // A page Syntax can make itself from what the lesson already has, it makes, and the AI is told: a practice page for
  // code, a worked example for maths. A refusal costs a call, and the fix was the one weak AIs got wrong. With other
  // faults still to mend, the AI is not asked for it, and it is kept as raised, so that Syntax makes it once they are.
  const makes = poor.find(({ code }) => code in MAKERS)?.code as keyof typeof MAKERS | undefined
  const practice = readable && makes ? MAKERS[makes](plan, course && { ...course, lessons: earlier }, lesson) : null
  const held: string[] = []
  if (practice) {
    const others = poor.filter(({ code }) => code !== makes)
    if (others.some(problem => !passes(problem))) {
      poor = others
      held.push(makes!)
    }
    else {
      const practised = await judge(practice.pages)
      if (practised.readable && practised.poor.every(passes)) {
        ;({ lesson, readable, poor } = practised)
        notes = [...practised.notes, ...practice.notes]
        moved = true
      }
    }
  }
  const letThrough = poor.filter(passes)
  poor = poor.filter(problem => !passes(problem))
  const here = (at: string) => at.replace(/^lessons\[\d+\]\.?/, '').replace(/^(pages\[\d+\])\.input(?=\.)/, '$1') || 'pages'
  const keepDraft = (refused: number[], problems: Problem[], kept = look) => changePlan(db, courseId, now => ({ ...now, drafts: { ...now.drafts, [lessonId]: {
    // A page that goes on with another is kept as it was sent, so it follows when that one is mended.
    pages: lesson.pages.map((page, n) => (moved ? page : asWritten(page, drawn.pages[n]))) as Record<string, unknown>[], words, refused, problems, raised: [...new Set([...draft?.raised ?? [], ...held, ...[...problems, ...poor].map(({ code }) => code)])], ...(aside.length ? { aside } : {}), ...(kept ? { look: kept } : {}),
    sent: [...(draft?.sent ?? []), ...(Array.isArray(given) && given.length ? [given] : [])].slice(-3),
  } } }))
  // The first lesson sets how the rest of the course goes, so once it is right it has a second look before it is saved.
  // After it, the checker does that work.
  const onlyWords = poor.every(({ code }) => EXPLAINS_BADLY.includes(code))
  const again = !onlyWords || look || course?.lessons.length ? null : explainAgain(plan, lesson, poor.map(problem => ({ ...problem, at: here(problem.at) })))
  if (again) {
    await keepDraft(explanationsIn(lesson.pages).map(({ at }) => at), [], { right: lesson.pages as unknown as Record<string, unknown>[], tries: 0 })
    await tried('second-look', lesson.pages, written, { notes, problems: poor.map(problem => ({ ...problem, at: here(problem.at) })) })
    return { ...fail(422, 'The questions are right, and they are kept. Before the lesson is saved, have a second look at its explanations.'), courseId, lessonId, next: [...notes, again].join('\n\n') }
  }
  const lets = [...new Set([...look ? EXPLAINS_BADLY : [], ...letThrough.map(({ code }) => code)])]
  const saved = poor.length
    ? { ...fail(422, notReady(lesson.pages.length, poor.map(problem => ({ ...problem, at: here(problem.at) })))), problems: onceEach(poor.map(problem => ({ ...problem, at: here(problem.at) }))) }
    : course
      ? await applyCourseOps(db, courseId, actor, savedLesson
        ? lessonEdits(lessonId, savedLesson.pages, (place === 0 ? withLearned(plan, lesson) : lesson).pages)
        : [{ op: 'lesson.add', args: { ...lesson, at: placeOf(plan, course, lessonId) } }], undefined, `Wrote "${planned.name}"`, undefined, lets)
      : await createCourse(db, actor, await opening(plan, lesson, actor), undefined, courseId, plan.topic, lets)
  if (!saved.ok) {
    log('warn', 'plan.lesson_refused', { courseId, lessonId, codes: [...new Set((saved.problems ?? []).map(problem => (problem as { code?: string }).code))] })
    if (!saved.problems?.length) {
      await tried('refused', lesson.pages, written, { notes, why: saved.error, lost: true })
      return saved
    }
    // Where a problem is, as the one who wrote the lesson knows it.
    const problems = saved.problems.map(problem => ({ ...problem, at: here(problem.at) }))
    const unchecked = problems.every(problem => (problem as { code?: string }).code === NOT_CHECKED)
    await tried('refused', lesson.pages, written, { notes, why: saved.error, problems, ...(unchecked || !readable ? { lost: true } : {}) })
    if (unchecked) return { ...saved, error: 'This lesson could not be checked just now. Try again in a minute.', problems, next: 'Nothing was saved. In a minute, send the whole lesson again, as it is.' }
    if (readable) await keepDraft(pagesNamed(problems), problems)
    return { ...saved, problems, next: readable ? howToMend(problems, { id: lessonId, pages: lesson.pages.length }) : `Nothing was saved. Every page needs its lesson type in "kind", and the fields of that type.\nNow call write_lesson for lessonId "${lessonId}" with the whole lesson again. ${NOT_IN_CHAT}` }
  }
  await changePlan(db, courseId, ({ drafts, ...now }) => {
    const { [lessonId]: _, ...others } = drafts ?? {}
    return { ...now, drafts: others, lessons: now.lessons.map(one => (one.id === lessonId ? { ...one, words: [...plan.subject === 'language' ? one.words : wordsMet(lesson, one.words), ...words] } : one)) }
  })
  await noteAsked(db, courseId, actor, saved.version, kept.asked)
  const after = (await readCourse(db, courseId))!.document
  const told = [...mendsSaid(lesson.pages, after.lessons.find(one => one.id === lesson.id)?.pages ?? []), ...setAside(lessonId, aside)]
  await tried('saved', lesson.pages, written, { notes: [...notes, ...told], version: saved.version, ...(letThrough.length ? { problems: letThrough.map(problem => ({ ...problem, at: here(problem.at) })) } : {}) })
  const nextLessonId = nextLesson(plan, after)?.id ?? null
  return { ok: true, courseId, version: saved.version, nextLessonId, ...(!nextLessonId && plan.units?.length ? { nextUnit: plan.units[0] } : {}), text: [...notes, ...told, afterLesson(plan, courseId, after, lessonTypesFor(actor))].join('\n\n'), ...('change' in saved ? { change: saved.change } : {}) }
}

/** A new course, with the page of what it teaches that Syntax makes. If that page is what would hold it back, the course
 *  is saved without it: what the AI wrote is what was checked. */
async function opening(plan: Plan, lesson: LessonDoc, actor: Actor) {
  const learned = courseOf(plan, [withLearned(plan, lesson)])
  if (learned.lessons[0] === lesson) return learned
  const checked = await checkWholeCourse(learned, actor)
  if (checked.ok) return learned
  log('warn', 'plan.learn_page_left_out', { problems: checked.problems.slice(0, 3).map(problem => `${(problem as Problem).at} ${(problem as Problem).code}: ${(problem as Problem).message}`) })
  return courseOf(plan, [lesson])
}

/** Plans of this person with no lesson saved yet, newest first: a chat that stopped halfway can go on from here. */
export async function unfinishedPlans(db: Db, userId: string) {
  const rows = await db.select({ courseId: coursePlans.courseId, plan: coursePlans.plan }).from(coursePlans)
    .where(and(eq(coursePlans.ownerId, userId), notExists(db.select({ id: courses.id }).from(courses).where(eq(courses.id, coursePlans.courseId)))))
    .orderBy(desc(coursePlans.updatedAt)).limit(5)
  return rows.flatMap(({ courseId, plan }) => {
    const next = nextLesson(plan, null)
    return next ? [{ courseId, name: plan.name, lessonId: next.id, next: `Nothing of it is saved yet, and its draft is kept. To go on, call plan_course with courseId "${courseId}" alone.` }] : []
  })
}
