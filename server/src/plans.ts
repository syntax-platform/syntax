// An AI's blueprint for a course, and the lessons written in its chapters (packages/course/src/blueprint.ts). A blueprint
// is kept on the server and not in the course: it is the AI's working paper, and a learner never sees it. The course
// holds only its chapters, for the course page.
import { createHash, randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { asPassage, refuses, SAID_NOW, withPicturesLike, type CourseDoc, type LessonDoc, type Problem } from '@syntax-platform/course'
import { askedBeforeTaught, BlueprintInput, chaptersIn, checkBlueprint, coveredOutcomes, currentChapter, docChapters, LessonSent, lessonsIn, ORDER_LINES, orderOf, placeIn, resumePlan, stableJson, taughtSoFar } from '@syntax-platform/course/blueprint'
import { closedPlan, cluesMended, courseOf, lessonProblems, levelOf, mendPages, pagesNamed, slug, tidyPages, wayOf, withoutExtras, wordsMet, type Plan, type PlanChapter } from '@syntax-platform/course/plan'
import { goesOn, howToBlueprint, keyOf, repairNext, writeNext } from '@syntax-platform/mcp/teach'
import { NOT_CHECKED } from '@syntax-platform/course/work/apart'
import { applyCourseOps, checkWholeCourse, createCourse, readCourse, requireRole } from './courses.ts'
import type { Db } from './db/index.ts'
import { coursePlans } from './db/schema.ts'
import { fail, serialize, type Actor, type Change, type Done } from './events.ts'
import { log } from './log.ts'
import { noteAsked } from './notes.ts'
import { lessonTypes, lessonTypesFor, OFFERED } from './tools.ts'
import { ensureUser } from './users.ts'

/** The course as it stands, or null when only its blueprint exists. */
async function courseNow(db: Db, courseId: string, userId: string): Promise<Done<{ course: CourseDoc | null; version: number }>> {
  const row = await readCourse(db, courseId)
  if (!row) return { ok: true, course: null, version: 0 }
  const allowed = await requireRole(db, courseId, userId, 'editor')
  return allowed.ok ? { ok: true, course: row.document, version: row.version } : allowed
}

/** Changes a blueprint as it is now, not as it was read: some AIs write several lessons at once. */
async function changePlan(db: Db, courseId: string, change: (plan: Plan) => Plan): Promise<Plan | undefined> {
  return db.transaction(async tx => {
    const [row] = await tx.select().from(coursePlans).where(eq(coursePlans.courseId, courseId)).for('update')
    if (!row) return undefined
    const plan = change(row.plan)
    await tx.update(coursePlans).set({ plan, updatedAt: new Date() }).where(eq(coursePlans.courseId, courseId))
    return plan
  })
}

/** The name an AI app signed in with, which says which app it is and so how it is taught. */
const appOf = (actor: Actor) => (actor.kind === 'ai' ? actor.aiName : undefined)
const planOf = async (db: Db, courseId: string) => (await db.select().from(coursePlans).where(eq(coursePlans.courseId, courseId)))[0]

/** The chapter to write in next, counted from 1, or null when every chapter is done. */
const chapterNow = (plan: Plan) => (currentChapter(plan) < 0 ? null : currentChapter(plan) + 1)
/** Every note Syntax kept on the course's lessons, where they are. */
const notesOf = (plan: Plan, course: Pick<CourseDoc, 'lessons'> | null) =>
  (course?.lessons ?? []).flatMap(lesson => (plan.notes?.[lesson.id] ?? []).map(note => ({ ...note, at: `"${lesson.name}" ${note.at}` })))

interface BlueprintStep {
  courseId: string | null
  key?: string
  chapter?: number | null
  text: string
}

type BlueprintRequest = Partial<BlueprintInput> & { courseId?: string; asked?: string }

export function blueprintCourse(db: Db, actor: Actor, input: BlueprintRequest): Promise<Done<BlueprintStep>> {
  return input.courseId ? serialize(`blueprint:${input.courseId}`, () => saveBlueprint(db, actor, input)) : saveBlueprint(db, actor, input)
}

async function saveBlueprint(db: Db, actor: Actor, { courseId, asked, ...sent }: BlueprintRequest): Promise<Done<BlueprintStep>> {
  const current = courseId ? await courseNow(db, courseId, actor.id) : null
  if (current && !current.ok) return current
  const course = current?.course ?? null
  const old = courseId ? await planOf(db, courseId) : undefined
  // A course made another way gets a blueprint of its own when an AI goes on with it.
  if (courseId && !old && !course) return fail(404, 'There is no course with that id. Leave courseId out for a new course.')
  if (courseId && !course && old?.ownerId !== actor.id) return fail(404, 'There is no course with that id. Leave courseId out for a new course.')

  if (courseId && old && !sent.chapters?.length) {
    const plan = resumePlan(old.plan, course)
    return { ok: true, courseId, chapter: chapterNow(plan), text: goesOn(plan, courseId, course, lessonTypesFor(actor)) }
  }
  // A change to a blueprint keeps what it does not say again.
  const given = old ? { subject: old.plan.subject, topic: old.plan.topic, learner: old.plan.learner, goal: old.plan.goal, name: old.plan.name, outcomes: old.plan.outcomes, constraints: old.plan.constraints, ...sent } : sent
  const parsed = BlueprintInput.safeParse(given)
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map(issue => issue.path.join('.') || 'the call'))].slice(0, 6)
    return { ...fail(422, `Nothing was saved. Check these: ${fields.join(', ')}. To start a course, send subject, topic, learner and request.`), next: 'Send blueprint_course again with those fields as the first answer showed.' }
  }
  const input = parsed.data
  input.level ??= course?.level ?? old?.plan.level
  const closed = !course && !old && closedPlan(input)
  if (closed) {
    log('info', 'plan.type_closed', { subject: input.subject, topic: input.topic })
    return { ...fail(422, closed.error), next: closed.next }
  }
  const key = keyOf(input.subject, levelOf(input))
  // A course with a blueprint has had the teaching already, so it needs no key to change it.
  if (!old && (!input.chapters?.length || input.key !== key)) {
    log('info', 'plan.asked', { subject: input.subject, topic: input.topic, level: input.level, early: !!input.chapters?.length })
    const request = input.chapters?.length ? 'ready' : input.request
    return { ok: true, courseId: courseId ?? null, key: request === 'open' || request === 'school' ? undefined : key, text: howToBlueprint({ ...input, request: courseId ? 'ready' : request }, appOf(actor), lessonTypesFor(actor)) }
  }
  const checked = checkBlueprint(input, course, old && resumePlan(old.plan, course))
  if (!checked.ok) {
    log('warn', 'plan.refused', { subject: input.subject, topic: input.topic, codes: [...new Set(checked.problems.map(problem => problem.code))] })
    return { ...fail(422, 'This blueprint is not ready yet.'), problems: checked.problems, next: `Nothing was saved. Change every line above and send the whole blueprint again${old ? '' : ', with the same key'}.` }
  }
  const plan = checked.plan
  const id = courseId ?? randomUUID()
  const now = new Date()
  await ensureUser(db, actor.id)
  await db.insert(coursePlans).values({ courseId: id, ownerId: actor.id, plan, asked: asked ?? old?.asked ?? null, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({ target: coursePlans.courseId, set: { plan, asked: asked ?? old?.asked ?? null, updatedAt: now } })
  log('info', 'plan.kept', { courseId: id, subject: plan.subject, topic: plan.topic, chapters: chaptersIn(plan).length, actor })
  // The person chose how the lessons open; on a course that exists already, that changes the course itself.
  let made = course
  if (course && input.order && input.order !== orderOf(plan, course)) {
    const changed = await applyCourseOps(db, id, actor, [{ op: 'course.set', args: { order: input.order } }], undefined, 'Changed how lessons open')
    if (changed.ok) made = (await readCourse(db, id))?.document ?? course
  }
  const saved = `The blueprint is ${old ? 'changed' : 'saved'}: "${plan.name}"${plan.level ? `, level ${plan.level}` : ''}, ${chaptersIn(plan).length} chapters, courseId "${id}". ${ORDER_LINES[orderOf(plan, made)]} Write one lesson at a time, in order, with write_lesson.`
  return { ok: true, courseId: id, chapter: chapterNow(plan), text: writeNext(plan, id, made, lessonTypesFor(actor), saved, true, notesOf(plan, made)) }
}

/** What the outline of a course says when its blueprint is not finished, so any chat can go on with it. A warning, because
 *  every released MCP passes those on. */
export async function leftToWrite(db: Db, courseId: string, userId: string, course: CourseDoc) {
  const kept = await planOf(db, courseId)
  if (!kept || kept.ownerId !== userId) return []
  const plan = resumePlan(kept.plan, course)
  const at = currentChapter(plan)
  if (at < 0) return []
  const chapters = chaptersIn(plan)
  return [{
    code: 'plan-not-finished',
    message: `Chapter ${at + 1} of ${chapters.length}, "${chapters[at]!.name}", is not done.`,
    fix: 'To go on writing, call blueprint_course with this courseId alone.',
  }]
}

/** Said once: the same fault of the same place found by two checks, and how to fix a fault that is on several pages. */
function onceEach(problems: Problem[]): Problem[] {
  const seen = new Set<string>()
  const told = new Set<string>()
  return problems.filter(({ at, code }) => !seen.has(`${at} ${code}`) && seen.add(`${at} ${code}`))
    .map(problem => (told.has(problem.fix) ? { ...problem, fix: 'Mend it as above.' } : (told.add(problem.fix), problem)))
}

const submissionOf = (about: LessonSent, pages: unknown): string => createHash('sha256')
  .update(stableJson([about, pages]))
  .digest('hex')

/** A blueprint with a lesson in it: where it is, what it taught, and the chapters it finished. */
function withLesson(plan: Plan, lesson: { id: string; name: string; words: Plan['lessons'][number]['words'] }, target: PlanChapter, record: NonNullable<Plan['taught']>[string], done: readonly string[]): Plan {
  return {
    ...plan,
    lessons: [...plan.lessons.filter(one => one.id !== lesson.id), { ...lesson, can: target.can, teach: record.ideas.join('; '), chapter: target.id }],
    taught: { ...plan.taught, [lesson.id]: record },
    chapters: chaptersIn(plan).map(chapter => (done.includes(chapter.id) ? { ...chapter, done: true } : chapter)),
  }
}

type Written = { courseId: string; pages?: unknown } & Partial<LessonSent>

export function writeLesson(db: Db, actor: Actor, input: Written) {
  return serialize(`blueprint:${input.courseId}`, () => saveLesson(db, actor, input))
}

async function saveLesson(db: Db, actor: Actor, { courseId, pages, ...about }: Written): Promise<Done<{ courseId: string; version: number; lessonId: string; chapter: number | null; text: string; change?: Change }>> {
  const kept = await planOf(db, courseId)
  const now = await courseNow(db, courseId, actor.id)
  if (!now.ok) return now
  if (!kept || (!now.course && kept.ownerId !== actor.id)) return fail(404, now.course ? 'This course has no blueprint yet. Call blueprint_course with this courseId and its chapters.' : 'There is no blueprint with that courseId. Call blueprint_course first.')
  const { course } = now
  const plan = resumePlan(kept.plan, course)
  const told = LessonSent.safeParse(about)
  if (!told.success) {
    const fields = [...new Set(told.error.issues.map(issue => String(issue.path[0] ?? 'the call')))]
    return fail(422, `Nothing was saved. Send ${fields.map(field => `"${field}"`).join(' and ')} with the pages: "chapter" (its number from 1), "name", and "taught" (what the lesson explained, a short line each).`)
  }
  const { chapter: number, name, type, taught, later = [], uses = [], words: sent = [] } = told.data
  const chapters = chaptersIn(plan)
  const target = chapters[number - 1]
  if (!target) return fail(422, `Nothing was saved. This course has ${chapters.length} chapter${chapters.length === 1 ? '' : 's'}: send "chapter" from 1 to ${chapters.length}.`)
  const open = currentChapter(plan)
  const lessonId = slug(name) || 'lesson'
  const submission = submissionOf(told.data, pages)
  const same = course?.lessons.find(lesson => lesson.id === lessonId)
  if (same && Array.isArray(pages)) {
    // A lesson sent again, as an AI does when it lost the answer: it is saved already, and the answer is the next step.
    if (plan.taught?.[lessonId]?.chapter === target.id && plan.taught[lessonId]?.submission === submission) {
      return { ok: true, courseId, version: now.version, lessonId, chapter: chapterNow(plan), text: writeNext(plan, courseId, course, lessonTypesFor(actor), `"${name}" was saved already.`, false, notesOf(plan, course)) }
    }
    return fail(409, `Nothing was saved. There is a lesson called "${name}" already. Give this one a name of its own, or change that one with edit_course.`)
  }
  if (open < 0 || number - 1 > open) {
    return fail(422, open < 0
      ? 'Every planned chapter is ready for review. To add another chapter, update the blueprint.'
      : `Chapter ${open + 1}, "${chapters[open]!.name}", comes first. Finish its outcomes before starting this chapter.`)
  }
  const draft = plan.drafts?.[lessonId]
  if (!Array.isArray(pages) || !pages.length) return fail(422, 'Nothing was saved. Send "pages": every page of this lesson, in order.')
  const whole = mendPages(draft, pages)
  if ('fix' in whole) return fail(422, `Nothing was saved. ${whole.fix}`)
  const keptDraft = whole.mended ? draft?.sent : undefined
  const assesses = told.data.assesses ?? (pages.some(page => page?.drop === true) ? [] : keptDraft?.assesses) ?? []
  const endsChapter = told.data.endsChapter ?? keptDraft?.endsChapter
  const drawn = withPicturesLike(whole.pages)
  if ('fix' in drawn) return fail(422, `Nothing was saved. ${drawn.fix}`)
  whole.pages = drawn.pages
  const words = whole.mended ? [...draft!.words.filter(old => !sent.some(({ word }) => word === old.word)), ...sent] : sent

  const lesson = { id: lessonId, name, pages: withoutExtras(tidyPages(whole.pages, `${plan.topic} ${plan.name}`), lessonTypes) as LessonDoc['pages'] }
  const mended = cluesMended(whole.pages, lesson.pages)
  const long = lesson.pages.flatMap((page, n) => {
    const passage = asPassage(page)
    if (!passage) return []
    lesson.pages[n] = passage.page
    return [`pages[${n}]: ${passage.note}`]
  })
  const practice = assesses.flatMap(({ outcome, page }) => {
    const activity = lesson.pages[page]
    const question = activity && lessonTypes.get(activity.kind)?.question
    return activity?.id && question && target.outcomes?.includes(outcome)
      ? [{ outcome, pageId: activity.id }]
      : []
  })
  const record = { chapter: target.id, submission, ...(type ? { type } : {}), ideas: taught, later, ...(uses.length ? { uses } : {}) }
  const after = withLesson(plan, { id: lessonId, name, words }, target, record, [])
  const at = course ? placeIn(after, course, target.id) : 0
  // A workspace in the course's first lesson shows the question alone first, and the code once the learner opens it, so a
  // beginner reads before facing an editor. An author who said "questionFirst" either way keeps what it said.
  const questionFirst = at === 0 ? lesson.pages.flatMap((page, n) => {
    const input = page?.input as Record<string, unknown> | undefined
    if (page?.kind !== 'workspace' || !input || typeof input !== 'object' || input.questionFirst !== undefined) return []
    lesson.pages[n] = { ...page, input: { ...input, questionFirst: true } } as typeof page
    return [`pages[${n}] opens on its question alone: Syntax set "questionFirst": true, as it does for a workspace in a course's first lesson, so the learner reads the explaining and the task first and then presses Open the Code. To open straight on the code instead, call edit_course with page.set on lesson "${lessonId}", page "${page.id}", and its input with "questionFirst": false.`]
  }) : []
  const earlier = course?.lessons.slice(0, at) ?? []
  const lessons = [...earlier, lesson, ...course?.lessons.slice(at) ?? []]
  const grown = course ? { ...course, lessons } : { ...courseOf(plan, lessons), chapters: docChapters(after, { lessons }) }
  // Everything at once: what is wrong inside a page, and what is wrong with it as a lesson, so one more try is enough.
  const readable = lesson.pages.every(page => page?.input && typeof page.input === 'object')
  const checked = await checkWholeCourse(grown, actor)
  const ofThis = (checked.problems ?? []).filter(problem => {
    const found = /^lessons\[(\d+)\]/.exec(String((problem as { at?: string }).at ?? ''))
    return !found || Number(found[1]) === at
  })
  const here = (where: string) => where.replace(/^lessons\[\d+\]\.?/, '').replace(/^(pages\[\d+\])\.input\b/, '$1') || 'pages'
  const found = onceEach([
    ...(readable ? [...lessonProblems(after, { lessons: earlier }, lesson, words, OFFERED), ...askedBeforeTaught({ way: wayOf(plan.subject, plan.topic), topic: plan.topic, level: levelOf(plan), order: orderOf(plan, course), knows: plan.knows, taught: taughtSoFar(plan, { lessons: earlier }).chapters.flatMap(({ lessons }) => lessons.flatMap(one => one.ideas)) }, earlier, lesson)] : []),
    ...ofThis,
  ].map(problem => ({ ...problem, at: here(problem.at) })))
  const poor = found.filter(refuses)
  const notes = found.filter(problem => !refuses(problem))
  const saved = poor.length
    ? { ...fail(422, 'This lesson is not ready for its learner.'), problems: poor }
    : course
      ? await applyCourseOps(db, courseId, actor, [{ op: 'lesson.add', args: { ...lesson, at } }, { op: 'course.set', args: { chapters: docChapters(after, grown) } }], now.version, `Wrote "${name}"`)
      : await createCourse(db, actor, grown, undefined, courseId, plan.topic, true)
  if (!saved.ok) {
    log('warn', 'plan.lesson_refused', { courseId, lessonId, codes: [...new Set((saved.problems ?? []).map(problem => (problem as { code?: string }).code))] })
    if (!saved.problems?.length) return saved
    const problems = saved.problems.map(problem => ({ ...problem, at: here(problem.at) }))
    if (problems.every(problem => (problem as { code?: string }).code === NOT_CHECKED)) return { ...saved, error: 'This lesson could not be checked just now. Try again in a minute.', problems, next: 'Nothing was saved. In a minute, send the whole lesson again, as it is.' }
    if (readable) await changePlan(db, courseId, now => ({ ...now, drafts: { ...now.drafts, [lessonId]: { pages: lesson.pages as unknown as Record<string, unknown>[], words, refused: pagesNamed(problems), problems, sent: { chapter: number, name, assesses, endsChapter } } } }))
    return { ...saved, problems, next: readable ? repairNext(problems, courseId, { chapter: number, name }) : 'Nothing was saved. Every page needs its lesson type in "kind", and the fields of that type. Send the whole lesson again.' }
  }
  const lessonWords = plan.subject === 'language' ? words : wordsMet(lesson, words)
  const row = (await readCourse(db, courseId))!
  const made = row.document
  const savedLesson = row.version === saved.version ? made.lessons.find(item => item.id === lessonId) : undefined
  const evidence = practice.flatMap(({ outcome, pageId }) => {
    const page = savedLesson?.pages.find(item => item.id === pageId)
    return page ? [{ outcome, pageId, content: stableJson(page) }] : []
  })
  const covered = coveredOutcomes(plan, lessonsIn(plan, made, target.id))
  for (const { outcome } of evidence) covered.add(outcome)
  const pending = (target.outcomes ?? []).filter(outcome => !covered.has(outcome))
  const done = endsChapter && !pending.length ? [target.id] : []
  const stored = await changePlan(db, courseId, ({ drafts, ...current }) => {
    const { [lessonId]: _, ...others } = drafts ?? {}
    return { ...withLesson(resumePlan(current, course), { id: lessonId, name, words: lessonWords }, target, { ...record, evidence }, done), drafts: others, notes: { ...current.notes, ...(notes.length ? { [lessonId]: notes } : {}) } }
  }) ?? after
  await noteAsked(db, courseId, actor, saved.version, kept.asked)
  // A question about something not explained yet is said now, while the lesson is fresh; the rest waits for the review.
  const check = notes.filter(note => SAID_NOW.has(note.code))
  const waits = notes.length - check.length
  const said = [
    `Saved "${name}" in chapter ${number}.${done.length ? ` Chapter ${number} is ready for review.` : ''}`,
    ...(endsChapter && pending.length ? [`Chapter ${number} still needs practice for ${pending.map(n => `outcome ${n}, "${plan.outcomes?.[n - 1]}"`).join(', ')}. Tie each outcome to a practice page with "assesses".`] : []),
    ...(waits ? [`Syntax noticed ${waits} thing${waits === 1 ? '' : 's'} to look at when the course is finished.`] : []),
    ...(mended ? [mended] : []), ...long, ...questionFirst,
  ].join(' ') + (check.length ? `\n${check.length === 1 ? 'One thing' : `${check.length} things`} to check before you go on:\n${check.map(({ at, message, fix }) => `- ${at}: ${message} ${fix}`).join('\n')}` : '')
  return { ok: true, courseId, version: saved.version, lessonId, chapter: chapterNow(stored), text: writeNext(stored, courseId, made, lessonTypesFor(actor), said, false, notesOf(stored, made)), ...('change' in saved ? { change: saved.change } : {}) }
}
