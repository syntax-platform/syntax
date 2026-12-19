import { finishedLessonCount, getNextLessonForCourse, type SiteCourse } from '../../courses'
import { duePriorityRank, isDueSoon, type DemoClass } from '../../student/demoData'

/*
 * What a class has set and how far along it is, worked out once for the stream, Classwork, Due Soon and the
 * class covers.
 */

export type CoursesById = ReadonlyMap<string, SiteCourse>
export type WorkState = 'start' | 'continue' | 'done'

export interface WorkItem {
  id: string
  cls: DemoClass
  course: SiteCourse
  /** The lesson the teacher picked. Without one, the course's next lesson. */
  lessonId?: string
  due: string | null
  posted: string
  state: WorkState
}

export interface WorkTopic {
  id: string
  title: string
  items: WorkItem[]
}

export interface Classwork {
  /** Topics with work still to do, in the teacher's order. */
  topics: WorkTopic[]
  finished: WorkItem[]
  archived: WorkItem[]
}

export function workState(course: SiteCourse | undefined): WorkState {
  if (!course) return 'start'
  const done = finishedLessonCount(course)
  if (course.lessons.length > 0 && done >= course.lessons.length) return 'done'
  return done > 0 || course.progress.lastOpenedLessonId !== null ? 'continue' : 'start'
}

/** Where a piece of work opens: the teacher's lesson, or the next one to do when that is finished. */
export function workPath(courseId: string, lessonId: string | undefined, course: SiteCourse | undefined): string {
  const base = `/course/${encodeURIComponent(courseId)}`
  const lesson = (id: string) => `${base}/lesson/${encodeURIComponent(id)}`
  if (!course || workState(course) === 'done') return lessonId ? lesson(lessonId) : base
  const picked = lessonId && !course.progress.completedLessonIds.includes(lessonId) ? lessonId : null
  return lesson(picked ?? getNextLessonForCourse(course).lessonId)
}

export function classworkOf(cls: DemoClass, coursesById: CoursesById): Classwork {
  const work: Classwork = { topics: [], finished: [], archived: [] }
  for (const topic of cls.topics) {
    const items = topic.items?.length
      ? topic.items
      : topic.courseIds.map(courseId => ({ id: `${topic.id}-${courseId}`, courseId, posted: 'Assigned' }))
    const open: WorkItem[] = []
    for (const item of items) {
      const course = coursesById.get(item.courseId)
      if (!course) continue
      const row: WorkItem = {
        id: item.id,
        cls,
        course,
        lessonId: 'lessonId' in item ? item.lessonId : undefined,
        due: 'due' in item && item.due && item.due !== 'No Due Date' ? item.due : null,
        posted: item.posted,
        state: workState(course),
      }
      if (topic.archived || ('archived' in item && item.archived)) work.archived.push(row)
      else if (row.state === 'done') work.finished.push(row)
      else open.push(row)
    }
    if (open.length > 0) work.topics.push({ id: topic.id, title: topic.title, items: open })
  }
  return work
}

/** Unfinished work due this week across these classes, soonest first. */
export function dueSoon(classes: readonly DemoClass[], coursesById: CoursesById): WorkItem[] {
  return classes
    .flatMap(cls => classworkOf(cls, coursesById).topics.flatMap(topic => topic.items))
    .filter(item => item.due !== null && isDueSoon(item.due))
    .sort((a, b) => duePriorityRank(a.due ?? undefined) - duePriorityRank(b.due ?? undefined))
}

export type WorkOrder = 'topic' | 'due' | 'newest'

const POSTED_RANK: Readonly<Record<string, number>> = { 'Posted Today': 0, 'Posted Yesterday': 1, 'Posted Last Week': 3 }

/** A weekday ("Posted Monday") is older than yesterday and newer than last week. */
const postedRank = (posted: string) => POSTED_RANK[posted] ?? (posted.startsWith('Posted ') ? 2 : 4)

export function sortWork(items: readonly WorkItem[], order: Exclude<WorkOrder, 'topic'>): WorkItem[] {
  const rank = order === 'due'
    ? (item: WorkItem) => duePriorityRank(item.due ?? undefined)
    : (item: WorkItem) => postedRank(item.posted)
  return [...items].sort((a, b) => rank(a) - rank(b))
}
