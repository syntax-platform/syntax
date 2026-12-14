import type { DemoClass } from '../v3/demoData'
import { isCourseFinished, isCourseInProgress, type HomeCourseItem } from './homeData'

/*
 * Home's school half (AGREED.md section 2, designer-o.md 3.3 and 3.4): the work your classes set,
 * when it is due, and how far along each class is.
 */

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const

/** Monday is 0, Sunday is 6: a school week. */
function mondayIndex(day: number): number {
  return (day + 6) % 7
}

/**
 * Days from `today` until a class's due label, or null when nothing is due.
 * Understands "Due Today", "Due Tomorrow", "Due Friday", "Due Next Tuesday" and "Due Next Week".
 * A weekday that is today counts as today.
 */
export function daysUntilDue(label: string | undefined | null, today: Date = new Date()): number | null {
  if (!label) return null
  const words = label.trim().toLowerCase().replace(/^due\s+/, '')
  if (!words || words.startsWith('no due')) return null
  if (words === 'today') return 0
  if (words === 'tomorrow') return 1
  if (words === 'next week') return 7
  const next = words.startsWith('next ')
  const name = next ? words.slice(5) : words
  const target = WEEKDAYS.indexOf(name as (typeof WEEKDAYS)[number])
  if (target < 0) return null
  const now = today.getDay()
  if (!next) return (target - now + 7) % 7
  // "Next Tuesday" is the Tuesday of next week.
  const ahead = mondayIndex(target) - mondayIndex(now)
  return ahead > 0 ? ahead + 7 : 7 + ahead
}

/** How long is left, in words that fit the right edge of a row. */
export function daysLeftWords(days: number): string {
  if (days <= 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return `${days} Days`
}

export interface HomeAssignment {
  /** One per class and lesson. */
  key: string
  cls: DemoClass
  course: HomeCourseItem
  /** The class's own words, such as "Due Friday". */
  dueLabel: string | null
  /** Days left, or null when there is no due date. */
  dueDays: number | null
  /** Order the class set the work in, used to break ties. */
  order: number
}

/** Every lesson your classes set, in class order then the teacher's order, archived work left out. */
export function collectAssignments(
  classes: readonly DemoClass[],
  courseById: ReadonlyMap<string, HomeCourseItem>,
  today: Date = new Date(),
): HomeAssignment[] {
  const out: HomeAssignment[] = []
  let order = 0
  for (const cls of classes) {
    for (const topic of cls.topics) {
      if (topic.archived) continue
      const items = topic.items ?? topic.courseIds.map(courseId => ({ id: courseId, courseId, posted: '', due: undefined }))
      for (const item of items) {
        if ('archived' in item && item.archived) continue
        const course = courseById.get(item.courseId)
        if (!course) continue
        const days = daysUntilDue(item.due, today)
        out.push({
          key: `${cls.id}:${item.courseId}`,
          cls,
          course,
          dueLabel: days === null ? null : (item.due ?? null),
          dueDays: days,
          order: order++,
        })
      }
    }
  }
  return out
}

function byDue(a: HomeAssignment, b: HomeAssignment): number {
  return (a.dueDays ?? 99) - (b.dueDays ?? 99) || a.order - b.order
}

export type NextUpReason = 'due' | 'opened' | 'assigned' | 'installed' | 'any'

export interface NextUpPick {
  course: HomeCourseItem
  assignment: HomeAssignment | null
  reason: NextUpReason
}

/** Work due in this many days goes before everything else. */
export const DUE_FIRST_DAYS = 3

/**
 * The one thing to do now (designer-o.md 3.4):
 * 1. work due in the next three days, soonest first;
 * 2. the lesson you last opened and did not finish;
 * 3. the newest work your classes set that you have not started;
 * 4. a lesson you installed and have not started;
 * 5. anything else unfinished.
 */
export function pickNextUp(input: {
  assignments: readonly HomeAssignment[]
  installed: readonly HomeCourseItem[]
  usable?: (course: HomeCourseItem) => boolean
}): NextUpPick | null {
  const usable = input.usable ?? (() => true)
  const open = input.assignments.filter(a => !isCourseFinished(a.course) && usable(a.course))
  const assignmentOf = (courseId: string) => open.filter(a => a.course.id === courseId).sort(byDue)[0] ?? null

  const dueNow = open.filter(a => a.dueDays !== null && a.dueDays <= DUE_FIRST_DAYS).sort(byDue)[0]
  if (dueNow) return { course: dueNow.course, assignment: dueNow, reason: 'due' }

  const everything = new Map<string, HomeCourseItem>()
  for (const a of open) everything.set(a.course.id, a.course)
  for (const c of input.installed) if (!everything.has(c.id) && !isCourseFinished(c) && usable(c)) everything.set(c.id, c)
  const opened = [...everything.values()]
    .filter(isCourseInProgress)
    .sort((a, b) => b.lastOpenedAt - a.lastOpenedAt || b.installedAt - a.installedAt)[0]
  if (opened) return { course: opened, assignment: assignmentOf(opened.id), reason: 'opened' }

  const assigned = open.filter(a => !isCourseInProgress(a.course)).sort(byDue)[0]
  if (assigned) return { course: assigned.course, assignment: assigned, reason: 'assigned' }

  const installed = input.installed
    .filter(c => !isCourseFinished(c) && !isCourseInProgress(c) && usable(c))
    .sort((a, b) => b.installedAt - a.installedAt)[0]
  if (installed) return { course: installed, assignment: null, reason: 'installed' }

  const rest = [...everything.values()][0]
  return rest ? { course: rest, assignment: assignmentOf(rest.id), reason: 'any' } : null
}

/** Unfinished work with a due date, soonest first, one row per lesson, the Next Up lesson left out. */
export function dueSoonList(assignments: readonly HomeAssignment[], leadCourseId: string | null): HomeAssignment[] {
  const seen = new Set<string>(leadCourseId ? [leadCourseId] : [])
  const out: HomeAssignment[] = []
  for (const a of [...assignments].filter(a => a.dueDays !== null && !isCourseFinished(a.course)).sort(byDue)) {
    if (seen.has(a.course.id)) continue
    seen.add(a.course.id)
    out.push(a)
  }
  return out
}

export interface ClassProgress {
  cls: DemoClass
  done: number
  total: number
  /** Whole percent, 0 to 100. */
  percent: number
  courses: HomeCourseItem[]
}

/** How far along each class is, counted in finished lessons. */
export function classProgress(classes: readonly DemoClass[], assignments: readonly HomeAssignment[]): ClassProgress[] {
  return classes.map(cls => {
    const courses: HomeCourseItem[] = []
    for (const a of assignments) if (a.cls.id === cls.id && !courses.some(c => c.id === a.course.id)) courses.push(a.course)
    const total = courses.reduce((n, c) => n + c.totalLessons, 0)
    const done = courses.reduce((n, c) => n + Math.min(c.completedLessons, c.totalLessons), 0)
    return { cls, done, total, percent: total > 0 ? Math.round((done / total) * 100) : 0, courses }
  })
}

/** Day one: nothing finished and nothing opened yet in any class or installed lesson. */
export function isDayOne(assignments: readonly HomeAssignment[], installed: readonly HomeCourseItem[]): boolean {
  const any = (c: HomeCourseItem) => c.completedLessons > 0 || c.hasOpenedLesson
  return !assignments.some(a => any(a.course)) && !installed.some(any)
}
