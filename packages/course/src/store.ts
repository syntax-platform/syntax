// A learner's progress, keyed by the course's ids and never kept inside the course.
import type { LessonSave } from './lesson.js'

export interface LessonProgress {
  save?: LessonSave
  finished: boolean
  /** The page the learner was last on, by id. */
  pageId?: string
  finishedAt?: string
}

export interface ProgressStore {
  get(courseId: string): Record<string, LessonProgress>
  set(courseId: string, lessonId: string, progress: LessonProgress): void
}
