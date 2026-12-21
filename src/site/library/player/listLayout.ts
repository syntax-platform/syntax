// The layout of the Library's list: a section, its courses, and under the open course its lessons. The way it is worked
// out (a flat list with a Y for each row, spaced by which two rows meet) is converted from osu!'s carousel (MIT,
// Copyright (c) ppy Pty Ltd; see ./LICENCE): BeatmapCarousel.cs and Carousel.cs. The sizes are Syntax's own.

import { getNextLessonForCourse } from '../../courses'
import { getCourseState } from '../libraryModel'
import type { YourLesson } from '../yours'

export type CourseStatus = 'just-made' | 'last-played' | 'not-started' | 'in-progress' | 'finished'
export type RowKind = 'group' | 'course' | 'lesson'

/** How tall each kind of row is. The list multiplies every size by its scale. */
export const HEIGHTS: Record<RowKind, number> = { group: 48, course: 104, lesson: 48 }
/** The lesson to go on with stands taller than the ones done and the ones still locked. */
export const NEXT_LESSON_HEIGHT = 74
/** The open course is the largest thing in the list. */
export const OPEN_COURSE_HEIGHT = 156

export interface CourseGroup {
  state: string
  title: string
  lessons: readonly YourLesson[]
}

export type ListItem =
  | { kind: 'group'; key: string; state: string; title: string; count: number; expanded: boolean; y: number; height: number }
  | { kind: 'course'; key: string; lesson: YourLesson; group: string; expanded: boolean; selected?: boolean; y: number; height: number }
  | { kind: 'lesson'; key: string; lesson: YourLesson; lessonId: string; lessonIndex: number; next: boolean; y: number; height: number }

type Unplaced = ListItem extends infer I ? (I extends ListItem ? Omit<I, 'y' | 'height'> : never) : never

function heightOf(item: Unplaced): number {
  if (item.kind === 'course' && item.expanded) return OPEN_COURSE_HEIGHT
  if (item.kind === 'lesson' && item.next) return NEXT_LESSON_HEIGHT
  return HEIGHTS[item.kind]
}

/** The room between two rows. */
function gapBetween(above: Unplaced, below: Unplaced): number {
  if (below.kind === 'group') return above.kind === 'group' ? 6 : 22
  if (above.kind === 'group') return 6
  if (below.kind === 'lesson') return above.kind === 'course' ? 6 : 5
  // The open course and its lessons stand a little apart from the courses around them.
  if (above.kind === 'lesson' || below.expanded) return 16
  return 8
}

/** Every row in order with its Y: each section, its courses unless it is folded, and under the open course its lessons. */
export function layOut(
  groups: readonly CourseGroup[],
  expandedId: string | null,
  collapsedGroups?: ReadonlySet<string>,
  selectedCourseId?: string | null,
): { items: ListItem[]; height: number } {
  const unplaced: Unplaced[] = []
  for (const group of groups) {
    const groupExpanded = !collapsedGroups?.has(group.state)
    unplaced.push({
      kind: 'group',
      key: `group:${group.state}`,
      state: group.state,
      title: group.title,
      count: group.lessons.length,
      expanded: groupExpanded,
    })
    if (!groupExpanded) continue
    for (const lesson of group.lessons) {
      const expanded = lesson.course.id === expandedId
      const selected = lesson.course.id === selectedCourseId
      unplaced.push({ kind: 'course', key: `course:${lesson.course.id}`, lesson, group: group.state, expanded, selected })
      if (!expanded) continue
      const nextId = getCourseState(lesson.course) === 'finished' ? null : getNextLessonForCourse(lesson.site).lessonId
      lesson.site.lessons.forEach((step, lessonIndex) =>
        unplaced.push({ kind: 'lesson', key: `lesson:${lesson.course.id}:${step.id}`, lesson, lessonId: step.id, lessonIndex, next: step.id === nextId }),
      )
    }
  }
  let yPos = 0
  const items = unplaced.map((item, index) => {
    if (index > 0) yPos += gapBetween(unplaced[index - 1]!, item)
    const placed = { ...item, y: yPos, height: heightOf(item) } as ListItem
    yPos += placed.height
    return placed
  })
  return { items, height: yPos }
}

/** The rows that can be chosen, in order: the courses, and the lessons of the open one. */
export function choosable(items: readonly ListItem[]): Exclude<ListItem, { kind: 'group' }>[] {
  return items.filter((item): item is Exclude<ListItem, { kind: 'group' }> => item.kind !== 'group')
}

/** Where a course stands. */
export function courseStatus(lesson: YourLesson, lastPlayedId: string | null): CourseStatus {
  if (lesson.madeWithAi && !lesson.course.hasOpenedLesson) return 'just-made'
  if (lesson.course.id === lastPlayedId) return 'last-played'
  return getCourseState(lesson.course)
}
