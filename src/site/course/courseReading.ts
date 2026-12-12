// What the course page reads from a course: its facts, each lesson's standing and the one next step.
// The shape follows plan/design/in-course.md section 6 (CourseReading), worked out from today's
// course document and progress, so any design of the page can sit on it.
import type { SiteCourse } from '../courses'
import { LESSON_DRAFTS } from '../courses/deviceStore'

/** `locked`: the lesson before it is not finished yet (DECISIONS N76). */
export type LessonStanding = 'finished' | 'current' | 'opened' | 'new' | 'locked'

/** The six standings of the course page (plan 3.1). */
export type CourseStanding = 'not-added' | 'not-started' | 'part-way' | 'finished' | 'turned-off' | 'no-lessons'

export interface LessonReading {
  id: string
  name: string
  /** 1-based, across the whole course. */
  number: number
  pages: number
  /** Pages behind the learner: all of them when finished, the saved page's place when opened, else 0. */
  pagesDone: number
  /** The page the learner is on, 1-based, when the lesson has a saved place. */
  page: number | null
  standing: LessonStanding
  /** Set once, on the way back from a lesson just finished: that lesson, and the one it opened. */
  arrival: 'finished' | 'opening' | null
}

export interface CourseReading {
  facts: { lessons: number; pages: number; subject: string | null; author: string | null }
  finished: number
  /** Courses have no named sections yet, so this is one unnamed section holding every lesson. */
  sections: { name: string | null; lessonIds: string[] }[]
  lessons: LessonReading[]
  standing: CourseStanding
  /** The lesson the button opens, and its word. Null when the button does something else or nothing. */
  next: { lessonId: string; word: 'Add and Start' | 'Start' | 'Continue' } | null
}

/**
 * Where a learner is inside a lesson, 1-based, from the lesson's saved place on this device.
 * The lesson engine's save (version 2) is read the way the engine finds its current page: the first
 * page not yet passed, the earliest visit first. Older saves name their page by its place in an
 * order. Null when nothing usable is saved; the page then shows the lesson's size instead.
 */
export function savedPage(courseId: string, lessonId: string, pageIds: readonly string[]): number | null {
  let raw: unknown
  try {
    const map = JSON.parse(localStorage.getItem(LESSON_DRAFTS) ?? '{}') as Record<string, unknown> | null
    raw = map && typeof map === 'object' ? map[`${courseId}/${lessonId}`] : undefined
  } catch {
    return null
  }
  if (!raw || typeof raw !== 'object') return null
  const save = raw as { version?: unknown; visits?: unknown; state?: { order?: unknown; index?: unknown } }
  if (save.version === 2 && save.visits && typeof save.visits === 'object') {
    const visits = save.visits as Record<string, { phase?: unknown; repeat?: unknown } | undefined>
    let at = -1
    let repeat = Infinity
    pageIds.forEach((id, index) => {
      const visit = visits[id]
      if (!visit || visit.phase === 'passed') return
      const r = typeof visit.repeat === 'number' ? visit.repeat : 0
      if (r < repeat) {
        repeat = r
        at = index
      }
    })
    return at < 0 ? null : at + 1
  }
  const state = save.state
  if (!state || !Array.isArray(state.order) || typeof state.index !== 'number') return null
  const id = state.order[state.index]
  const at = typeof id === 'string' ? pageIds.indexOf(id) : -1
  return at < 0 ? null : at + 1
}

/**
 * The lesson to finish before this one opens, or null when this one is open. The one place the lock
 * is worked out. A lesson already finished, saved part way or opened last is never shut again, and
 * a lesson with no pages cannot be finished, so it holds nothing back.
 */
export function lessonToFinishFirst(course: SiteCourse, lessonId: string): { number: number; name: string } | null {
  const { completedLessonIds, lastOpenedLessonId } = course.progress
  const at = course.lessons.findIndex(item => item.id === lessonId)
  if (at < 1 || completedLessonIds.includes(lessonId) || lessonId === lastOpenedLessonId) return null
  let before = at - 1
  while (before >= 0 && !course.lessons[before].pages?.length) before--
  if (before < 0 || completedLessonIds.includes(course.lessons[before].id)) return null
  const pageIds = (course.lessons[at].pages ?? []).map(page => page.id)
  if (savedPage(course.id, lessonId, pageIds) !== null) return null
  return { number: before + 1, name: course.lessons[before].name }
}

/** Syntax wrote it, so its name is left off the facts line. */
function authorOf(course: SiteCourse): string | null {
  const author = course.author.trim()
  return author && author.toLowerCase() !== 'syntax' ? author : null
}

export function readCourse(course: SiteCourse, options: { owned: boolean; justFinished?: string | null }): CourseReading {
  const completed = new Set(course.progress.completedLessonIds)
  const lastOpened = course.progress.lastOpenedLessonId
  const base = course.lessons.map((lesson, index) => {
    const ids = (lesson.pages ?? []).map(page => page.id)
    const finished = completed.has(lesson.id)
    const page = options.owned && !finished ? savedPage(course.id, lesson.id, ids) : null
    return { lesson, index, ids, finished, page }
  })

  // The lesson you were in, else the first unfinished one.
  const wasIn = base.find(item => item.lesson.id === lastOpened && !item.finished)
  const currentId = (wasIn ?? base.find(item => !item.finished))?.lesson.id ?? null

  const lessons: LessonReading[] = base.map(({ lesson, index, ids, finished, page }) => {
    const pages = ids.length
    const standing: LessonStanding = finished
      ? 'finished'
      : lesson.id === currentId
        ? 'current'
        : page !== null || lesson.id === lastOpened
          ? 'opened'
          : lessonToFinishFirst(course, lesson.id)
            ? 'locked'
            : 'new'
    const pagesDone = finished ? pages : page !== null ? Math.min(pages, page - 1) : 0
    const arrival = !options.justFinished
      ? null
      : lesson.id === options.justFinished
        ? 'finished'
        : standing === 'current'
          ? 'opening'
          : null
    return { id: lesson.id, name: lesson.name, number: index + 1, pages, pagesDone, page, standing, arrival }
  })

  const finishedCount = lessons.filter(item => item.standing === 'finished').length
  const started = finishedCount > 0 || lessons.some(item => item.page !== null) || lastOpened !== null
  const standing: CourseStanding = !options.owned
    ? lessons.length === 0 ? 'no-lessons' : 'not-added'
    : !course.enabled
      ? 'turned-off'
      : lessons.length === 0
        ? 'no-lessons'
        : finishedCount === lessons.length
          ? 'finished'
          : started
            ? 'part-way'
            : 'not-started'

  const nextWord =
    standing === 'not-added' ? 'Add and Start' : standing === 'not-started' ? 'Start' : standing === 'part-way' ? 'Continue' : null
  const nextId = standing === 'not-added' ? lessons[0]?.id ?? null : currentId

  return {
    facts: {
      lessons: lessons.length,
      pages: lessons.reduce((sum, item) => sum + item.pages, 0),
      subject: course.subject?.trim() || null,
      author: authorOf(course),
    },
    finished: finishedCount,
    sections: [{ name: null, lessonIds: lessons.map(item => item.id) }],
    lessons,
    standing,
    next: nextWord && nextId ? { lessonId: nextId, word: nextWord } : null,
  }
}

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** "Science · 4 lessons · 36 pages", with "by Ms Rivera" when someone other than Syntax wrote it. */
export function factsLine(reading: CourseReading): string {
  const { subject, lessons, pages, author } = reading.facts
  return [subject, count(lessons, 'lesson'), pages > 0 ? count(pages, 'page') : null, author ? `by ${author}` : null]
    .filter(Boolean)
    .join(' · ')
}

/** The progress line under the facts, one per standing (plan 3.1). */
export function progressLine(reading: CourseReading): string {
  const n = reading.facts.lessons
  switch (reading.standing) {
    case 'not-added':
    case 'not-started':
      return count(n, 'lesson')
    case 'part-way':
      return `${reading.finished} of ${count(n, 'lesson')} finished`
    case 'finished':
      return n === 1 ? 'The lesson is finished' : `All ${n} lessons finished`
    case 'turned-off':
      return 'This course is turned off. Your progress is safe.'
    case 'no-lessons':
      return 'No lessons here yet'
  }
}

/** The second line of a lesson in the journey (plan 3.2). */
export function lessonLine(lesson: LessonReading): string {
  if (lesson.standing === 'finished') return 'Finished'
  if (lesson.standing === 'locked') return 'Locked'
  if (lesson.page !== null && lesson.pages > 0) return `Page ${Math.min(lesson.page, lesson.pages)} of ${lesson.pages}`
  if (lesson.standing === 'current') return 'Start Here'
  if (lesson.standing === 'opened') return 'Started'
  return lesson.pages > 0 ? count(lesson.pages, 'page') : 'Not started'
}
