// One store interface. Syntax backs it with the device and cloud sync, Canvas with its server, the CLI
// with files, tests with memory. Progress is a second store keyed by the course's ids, never inside it.
import type { LessonSave } from './lesson.js'
import type { CourseDoc } from './doc.js'

export type StoreChange = { type: 'saved'; course: CourseDoc } | { type: 'removed'; id: string }

export interface CourseStore {
  list(): Promise<CourseDoc[]>
  get(id: string): Promise<CourseDoc | null>
  /** Saves the whole course. Callers check it first (checkCourse) or change it only through applyOp. */
  save(course: CourseDoc): Promise<void>
  remove(id: string): Promise<void>
  /** Called after every save and remove. Returns the function that stops listening. */
  subscribe(listener: (change: StoreChange) => void): () => void
}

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

export class MemoryCourseStore implements CourseStore {
  private readonly courses = new Map<string, CourseDoc>()
  private readonly listeners = new Set<(change: StoreChange) => void>()

  constructor(initial: readonly CourseDoc[] = []) {
    for (const course of initial) this.courses.set(course.id, structuredClone(course))
  }

  async list() {
    return [...this.courses.values()].map(course => structuredClone(course))
  }

  async get(id: string) {
    const course = this.courses.get(id)
    return course ? structuredClone(course) : null
  }

  async save(course: CourseDoc) {
    this.courses.set(course.id, structuredClone(course))
    this.emit({ type: 'saved', course: structuredClone(course) })
  }

  async remove(id: string) {
    if (this.courses.delete(id)) this.emit({ type: 'removed', id })
  }

  subscribe(listener: (change: StoreChange) => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private emit(change: StoreChange) {
    for (const listener of this.listeners) listener(change)
  }
}

export class MemoryProgressStore implements ProgressStore {
  private readonly byCourse = new Map<string, Record<string, LessonProgress>>()

  get(courseId: string) {
    return structuredClone(this.byCourse.get(courseId) ?? {})
  }

  set(courseId: string, lessonId: string, progress: LessonProgress) {
    const course = this.get(courseId)
    course[lessonId] = mergeProgress(course[lessonId], progress)
    this.byCourse.set(courseId, structuredClone(course))
  }
}

/** A replay updates the draft. The first finish survives both replay and sync. */
export function mergeProgress(previous: LessonProgress | undefined, next: LessonProgress): LessonProgress {
  return {
    ...previous, ...next,
    finished: previous?.finished || next.finished,
    finishedAt: previous?.finishedAt ?? next.finishedAt,
  }
}
