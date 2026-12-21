// Single source of truth for lesson progression and locking across packages/course, server, and site.
// Lesson 1 is always unlocked. Every later lesson opens once the nearest preceding non-empty lesson
// is completed, unless the course is freeOrder, the caller is the course author, or the lesson was
// already completed or historically unlocked.

export interface ProgressionLesson {
  id: string
  name: string
  /** Optional page list; an explicitly empty list ([]) holds nothing back because it cannot be finished. */
  pages?: readonly unknown[]
}

export interface ProgressionCourse {
  lessons: readonly ProgressionLesson[]
  /** When true, learners can open lessons in any order. */
  freeOrder?: boolean
}

export interface LessonLockRef {
  id: string
  name: string
  /** 1-based position in the course. */
  number: number
}

export interface LessonLockState {
  lessonId: string
  number: number
  unlocked: boolean
  completed: boolean
  /** The nearest preceding non-empty lesson that must be finished first, or null when unlocked. */
  prerequisite: LessonLockRef | null
}

export interface LessonUnlockOptions {
  /** Author/owner previewing or testing their own course bypasses learner locks. */
  isAuthor?: boolean
  /** Lessons already unlocked historically (for example, an in-progress draft saved earlier). */
  alreadyUnlockedIds?: Iterable<string>
}

export interface LockedLessonViolation {
  lessonId: string
  prerequisite: LessonLockRef
}

function toSet(values?: Iterable<string>): Set<string> {
  if (!values) return new Set()
  return values instanceof Set ? values : new Set(values)
}

function hasPlayablePages(lesson: ProgressionLesson): boolean {
  return Boolean(lesson.pages && lesson.pages.length > 0)
}

/**
 * Returns the nearest preceding non-empty lesson that must be finished before `lessonId` opens,
 * or null when `lessonId` is unlocked (or not found in `course`).
 */
export function lessonPrerequisite(
  course: ProgressionCourse,
  lessonId: string,
  completedLessonIds: Iterable<string>,
  options: LessonUnlockOptions = {},
): LessonLockRef | null {
  const at = course.lessons.findIndex(item => item.id === lessonId)
  if (at < 1) return null
  if (options.isAuthor || course.freeOrder === true) return null
  const completed = toSet(completedLessonIds)
  if (completed.has(lessonId)) return null
  const alreadyUnlocked = toSet(options.alreadyUnlockedIds)
  if (alreadyUnlocked.has(lessonId)) return null

  let before = at - 1
  while (before >= 0 && !hasPlayablePages(course.lessons[before]!)) before--
  if (before < 0) return null
  const prev = course.lessons[before]!
  if (completed.has(prev.id)) return null
  return { id: prev.id, name: prev.name, number: before + 1 }
}

/** True when `lessonId` exists in `course` and its prerequisites are satisfied. */
export function isLessonUnlocked(
  course: ProgressionCourse,
  lessonId: string,
  completedLessonIds: Iterable<string>,
  options: LessonUnlockOptions = {},
): boolean {
  if (!course.lessons.some(item => item.id === lessonId)) return false
  return lessonPrerequisite(course, lessonId, completedLessonIds, options) === null
}

/** Full per-lesson lock status for a course, in lesson order. */
export function getCourseLessonLocks(
  course: ProgressionCourse,
  completedLessonIds: Iterable<string>,
  options: LessonUnlockOptions = {},
): LessonLockState[] {
  const completed = toSet(completedLessonIds)
  const alreadyUnlocked = toSet(options.alreadyUnlockedIds)
  const resolvedOptions: LessonUnlockOptions = {
    isAuthor: options.isAuthor,
    alreadyUnlockedIds: alreadyUnlocked,
  }
  return course.lessons.map((lesson, index) => {
    const prerequisite = lessonPrerequisite(course, lesson.id, completed, resolvedOptions)
    return {
      lessonId: lesson.id,
      number: index + 1,
      unlocked: prerequisite === null,
      completed: completed.has(lesson.id),
      prerequisite,
    }
  })
}

/**
 * Validates a learner progress update (completions and touched/opened lessons) against course order.
 * Walks lessons sequentially so finishing Lesson 1 and Lesson 2 offline in one sync batch succeeds,
 * while jumping ahead to a locked lesson returns the first locked violation.
 */
export function findLockedLessonViolation(
  course: ProgressionCourse,
  existingCompletedIds: Iterable<string>,
  incomingCompletedIds: Iterable<string>,
  incomingTouchedIds: Iterable<string> = [],
  options: LessonUnlockOptions = {},
): LockedLessonViolation | null {
  if (options.isAuthor || course.freeOrder === true) return null
  const effectiveCompleted = new Set(existingCompletedIds)
  const incomingCompleted = toSet(incomingCompletedIds)
  const alreadyUnlocked = toSet(options.alreadyUnlockedIds)
  const checkOptions: LessonUnlockOptions = { alreadyUnlockedIds: alreadyUnlocked }

  for (const lesson of course.lessons) {
    if (!incomingCompleted.has(lesson.id)) continue
    if (effectiveCompleted.has(lesson.id)) continue
    const prerequisite = lessonPrerequisite(course, lesson.id, effectiveCompleted, checkOptions)
    if (prerequisite) return { lessonId: lesson.id, prerequisite }
    effectiveCompleted.add(lesson.id)
  }

  const lessonIds = new Set(course.lessons.map(lesson => lesson.id))
  for (const lessonId of incomingTouchedIds) {
    if (!lessonIds.has(lessonId)) continue
    const prerequisite = lessonPrerequisite(course, lessonId, effectiveCompleted, checkOptions)
    if (prerequisite) return { lessonId, prerequisite }
  }

  return null
}
