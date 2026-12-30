// A course made by an AI starts from a blueprint: what it is for, the outcomes it covers and its chapters, the bigger
// ideas in the order they are learned. Lessons are not planned ahead. Each is written when it is reached, in a chapter,
// and says what it taught, so the next one is written knowing what the learner has been shown (plan/authoring/DESIGN.md).
// The blueprint is kept as the course's plan (plan.ts), the AI's working paper that a learner never sees.
import { z } from 'zod'
import type { CourseDoc, LessonDoc } from './doc.js'
import { courseNameProblem } from './names.js'
import { pictureFor } from './pictures.js'
import { LESSON_TYPES, levelOf, PlanInput, PlannedWord, slug, type Plan, type PlanChapter, type Taught } from './plan.js'
import type { Problem } from './problems.js'

export const BlueprintChapter = z.object({
  name: z.string().trim().min(1).max(80).describe('The bigger idea, in a few words: "Making Decisions".'),
  can: z.string().trim().min(1).max(240).describe('What the learner can do at its end that they could not before.'),
  about: z.string().trim().max(600).optional().describe('One or two sentences for the course page.'),
  outcomes: z.array(z.int().min(1).max(20)).max(20).optional().describe('The outcomes it covers, by their number from 1.'),
})
export type BlueprintChapter = z.infer<typeof BlueprintChapter>

export const BlueprintInput = PlanInput.omit({ lessons: true, unit: true, units: true }).extend({
  outcomes: z.array(z.string().trim().min(1).max(160)).max(20).optional().describe('Everything the person asked the course to cover, in their words, one each.'),
  chapters: z.array(BlueprintChapter).max(40).optional().describe('The chapters, in the order they are learned.'),
})
export type BlueprintInput = z.infer<typeof BlueprintInput>

/** What write_lesson takes beside the pages. */
export const LessonSent = z.object({
  chapter: z.int().min(1).max(40).describe('The number of its chapter, from 1.'),
  name: z.string().trim().min(1).max(80).describe('The lesson, by what it teaches: "Repeating With for".'),
  type: z.enum(LESSON_TYPES).optional().describe('understand, explore, practise, apply or master.'),
  taught: z.array(z.string().trim().min(1).max(160)).min(1).max(8).describe('What this lesson taught, a short line each, as the lesson says it.'),
  later: z.array(z.string().trim().min(1).max(160)).max(8).optional().describe('What it showed without teaching yet, so a later lesson teaches it.'),
  uses: z.array(z.string().trim().min(1).max(160)).max(8).optional().describe('Ideas from earlier lessons it used again, as the brief named them.'),
  words: z.array(PlannedWord).max(12).optional().describe('New words it explains, with what they mean.'),
  endsChapter: z.boolean().optional().describe('true when this lesson finishes its chapter.'),
})
export type LessonSent = z.infer<typeof LessonSent>

export const blueprintFixes = {
  'blueprint-empty': 'Send "name", "goal" and "chapters", as the first answer showed.',
  'plan-name': '2 to 5 words, at most 32 letters, no colon: the subject by its own word, and what they will do or make with it, "Discounts and Percentages".',
  'plan-picture': 'Send five others that people link with this subject and that a shop would sell or a book would print: a whole object or a sign, in one or two plain words, "gold anchor", "red kettle".',
  'chapter-same-name': 'Give each chapter a name of its own.',
  'outcome-unplaced': 'Put its number in "outcomes" of the chapter that covers it. Every outcome needs a chapter.',
  'outcome-unknown': 'Use the number of an outcome in "outcomes", counted from 1.',
  'chapter-has-lessons': 'Keep it in "chapters" with the same name: it has lessons already. Change the chapters after it.',
} as const
type BlueprintCode = keyof typeof blueprintFixes

/** The chapters of a plan. A plan from before chapters is one chapter, the whole course. */
export const chaptersIn = (plan: Plan): PlanChapter[] => (plan.chapters?.length ? plan.chapters : [{ id: 'course', name: plan.name, can: plan.goal }])

/** The chapter a written lesson is in, by id. */
const chapterOfLesson = (plan: Plan, lessonId: string) => plan.taught?.[lessonId]?.chapter ?? plan.lessons.find(lesson => lesson.id === lessonId)?.chapter ?? chaptersIn(plan)[0]!.id

/** The course's lessons in a chapter, in course order. */
export const lessonsIn = (plan: Plan, course: Pick<CourseDoc, 'lessons'> | null, chapterId: string): LessonDoc[] =>
  (course?.lessons ?? []).filter(lesson => chapterOfLesson(plan, lesson.id) === chapterId)

/** The number, from 0, of the first chapter not done, or -1 when every one is. */
export const currentChapter = (plan: Plan) => chaptersIn(plan).findIndex(chapter => !chapter.done)

/** The blueprint ready to keep, or everything wrong with it. `old`: the course's plan, when the blueprint changes. */
export function checkBlueprint(input: BlueprintInput, course: Pick<CourseDoc, 'name' | 'lessons'> | null, old?: Plan): { ok: true; plan: Plan } | { ok: false; problems: Problem[] } {
  const problems: Problem[] = []
  const add = (at: string, code: BlueprintCode, message: string) => void problems.push({ at, code, message, fix: blueprintFixes[code] })
  const chapters = input.chapters ?? []
  if (!input.name || !input.goal || !chapters.length) add('chapters', 'blueprint-empty', 'This blueprint has no name, goal or chapters.')
  const poorName = input.name && !course?.lessons.length && courseNameProblem(input.name, input.topic)
  if (poorName) add('name', 'plan-name', poorName)
  if (input.picture?.length && !pictureFor(input.picture, input.topic)) add('picture', 'plan-picture', `Syntax has none of these: ${input.picture.join(', ')}.`)

  const ids = new Set<string>()
  const kept = new Map((old?.chapters ?? []).map(chapter => [chapter.id, chapter]))
  const made = chapters.map((chapter, n) => {
    let id = slug(chapter.name) || `chapter-${n + 1}`
    if (ids.has(id)) add(`chapters[${n}].name`, 'chapter-same-name', `There is another chapter called "${chapter.name}".`)
    while (ids.has(id)) id = `${id}-${n + 1}`
    ids.add(id)
    const done = kept.get(id)?.done
    return { id, name: chapter.name, can: chapter.can, ...(chapter.about ? { about: chapter.about } : {}), ...(chapter.outcomes?.length ? { outcomes: chapter.outcomes } : {}), ...(done ? { done } : {}) }
  })
  if (old?.chapters && course) {
    for (const chapter of old.chapters) {
      if (!ids.has(chapter.id) && lessonsIn(old, course, chapter.id).length) add('chapters', 'chapter-has-lessons', `"${chapter.name}" is missing.`)
    }
  }
  const outcomes = input.outcomes ?? []
  const placed = new Set(chapters.flatMap(chapter => chapter.outcomes ?? []))
  for (const [n, chapter] of chapters.entries()) {
    const unknown = (chapter.outcomes ?? []).filter(number => number > outcomes.length)
    if (unknown.length) add(`chapters[${n}].outcomes`, 'outcome-unknown', `There is no outcome ${unknown.join(' or ')}: there ${outcomes.length === 1 ? 'is 1' : `are ${outcomes.length}`}.`)
  }
  outcomes.forEach((outcome, n) => { if (chapters.length && !placed.has(n + 1)) add('outcomes', 'outcome-unplaced', `No chapter covers outcome ${n + 1}, "${outcome}".`) })
  if (problems.length) return { ok: false, problems }

  const level = levelOf(input)
  return {
    ok: true,
    plan: {
      ...(old ?? { lessons: [], later: [], knows: [] }),
      subject: input.subject, topic: input.topic, ...(input.subtype ? { subtype: input.subtype } : {}), level, learner: input.learner,
      name: course?.name ?? input.name!, ...(input.picture ? { picture: input.picture } : old?.picture ? { picture: old.picture } : {}), goal: input.goal!,
      knows: [...new Set([...old?.knows ?? [], ...input.knows ?? []])], later: input.later ?? old?.later ?? [],
      ...(outcomes.length ? { outcomes } : {}), chapters: made,
    },
  }
}

/** Where a chapter's next lesson goes in the course: after its last lesson, or after every lesson of the chapters before it. */
export function placeIn(plan: Plan, course: Pick<CourseDoc, 'lessons'>, chapterId: string): number {
  const order = new Map(chaptersIn(plan).map((chapter, n) => [chapter.id, n]))
  const mine = order.get(chapterId) ?? 0
  let at = 0
  course.lessons.forEach((lesson, n) => { if ((order.get(chapterOfLesson(plan, lesson.id)) ?? 0) <= mine) at = n + 1 })
  return at
}

/** A lesson's id: its name, unless another lesson of the course has that already. */
export function lessonIdFor(name: string, course: Pick<CourseDoc, 'lessons'> | null, own?: string): string {
  const base = slug(name) || 'lesson'
  let id = base
  for (let twin = 2; course?.lessons.some(lesson => lesson.id === id && lesson.id !== own); twin++) id = `${base.slice(0, 52)}-${twin}`
  return id
}

/** The chapters as the course itself holds them, for the course page: the ones with lessons, in order. */
export const docChapters = (plan: Plan, course: Pick<CourseDoc, 'lessons'>) => chaptersIn(plan).flatMap(chapter => {
  const lessons = lessonsIn(plan, course, chapter.id).map(lesson => lesson.id)
  return lessons.length ? [{ id: chapter.id, name: chapter.name, about: chapter.about ?? chapter.can, lessons }] : []
})

/** What the learner has been taught so far, chapter by chapter, and what they were shown for later and not taught since.
 *  `waiting`: the ideas of chapters before `chapterId`, those met longest ago first, so the next lesson brings back what
 *  the learner has not used for longest, as a mastery challenge does (research/08). */
export function taughtSoFar(plan: Plan, course: Pick<CourseDoc, 'lessons'> | null, chapterId?: string) {
  const record = (lesson: LessonDoc): Taught => plan.taught?.[lesson.id] ?? { chapter: chapterOfLesson(plan, lesson.id), ideas: [plan.lessons.find(one => one.id === lesson.id)?.can ?? lesson.name], later: [] }
  const chapters = chaptersIn(plan).map(chapter => ({ chapter, lessons: lessonsIn(plan, course, chapter.id).map(lesson => ({ name: lesson.name, ...record(lesson) })) }))
  const ideas = chapters.flatMap(({ lessons }) => lessons.flatMap(lesson => lesson.ideas)).join('\n').toLowerCase()
  const later = [...new Set(chapters.flatMap(({ lessons }) => lessons.flatMap(lesson => lesson.later)))].filter(item => !ideas.includes(item.toLowerCase()))
  // When each idea was last met: taught, or used again, counted in lessons in course order.
  const met = new Map<string, number>()
  const order = (course?.lessons ?? []).map(lesson => record(lesson))
  order.forEach((one, at) => { for (const idea of [...one.ideas, ...one.uses ?? []]) met.set(idea, at) })
  const before = chapterId ? chaptersIn(plan).findIndex(chapter => chapter.id === chapterId) : -1
  const earlier = new Set(chaptersIn(plan).slice(0, Math.max(0, before)).map(chapter => chapter.id))
  const waiting = order.flatMap(one => (earlier.has(one.chapter) ? one.ideas : [])).filter((idea, n, all) => all.indexOf(idea) === n)
    .sort((a, b) => (met.get(a) ?? 0) - (met.get(b) ?? 0))
  return { chapters, later, waiting }
}

// "Nothing is asked before it is taught" is a light warning, judged by each subject's notation and the course's level:
// teaching/warnings.ts.
export { askedBeforeTaught } from './teaching/warnings.js'
