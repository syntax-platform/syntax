// The layout of the Library's list: a section, its courses, and under the open course its lessons. The way it is worked
// out (a flat list with a Y for each row, spaced by which two rows meet) is converted from osu!'s carousel (MIT,
// Copyright (c) ppy Pty Ltd; see ./LICENCE): BeatmapCarousel.cs and Carousel.cs. The sizes are Syntax's own.

import { getCourseState } from '../libraryModel'
import type { YourLesson } from '../yours'

export type CourseStatus = 'just-made' | 'last-played' | 'not-started' | 'in-progress' | 'finished'
export type RowKind = 'group' | 'course' | 'lesson'

/** How tall each kind of row is. The list multiplies every size by its scale. */
export const HEIGHTS: Record<RowKind, number> = { group: 40, course: 104, lesson: 58 }

/** A folded section is a panel of its own, with its courses' pictures. */
export const FOLDED_HEIGHT = 74

export interface CourseGroup {
  state: string
  title: string
  lessons: readonly YourLesson[]
}

export type ListItem =
  | { kind: 'group'; key: string; state: string; title: string; count: number; lessons: readonly YourLesson[]; expanded: boolean; y: number; height: number }
  | { kind: 'course'; key: string; lesson: YourLesson; group: string; expanded: boolean; selected?: boolean; y: number; height: number }
  | { kind: 'lesson'; key: string; lesson: YourLesson; lessonId: string; lessonIndex: number; y: number; height: number }

type Unplaced = ListItem extends infer I ? (I extends ListItem ? Omit<I, 'y' | 'height'> : never) : never

/** The room between two rows. */
function gapBetween(above: Unplaced, below: Unplaced): number {
  if (below.kind === 'group') return 20
  if (above.kind === 'group') return 6
  if (below.kind === 'lesson') return above.kind === 'course' ? 12 : 5
  // The open course and its lessons stand a little apart from the courses around them.
  if (above.kind === 'lesson' || below.expanded) return 18
  return 13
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
      lessons: group.lessons,
      expanded: groupExpanded,
    })
    if (!groupExpanded) continue
    for (const lesson of group.lessons) {
      const expanded = lesson.course.id === expandedId
      const selected = lesson.course.id === selectedCourseId
      unplaced.push({ kind: 'course', key: `course:${lesson.course.id}`, lesson, group: group.state, expanded, selected })
      if (!expanded) continue
      lesson.site.lessons.forEach((step, lessonIndex) =>
        unplaced.push({ kind: 'lesson', key: `lesson:${lesson.course.id}:${step.id}`, lesson, lessonId: step.id, lessonIndex }),
      )
    }
  }
  let yPos = 0
  const items = unplaced.map((item, index) => {
    if (index > 0) yPos += gapBetween(unplaced[index - 1]!, item)
    const placed = { ...item, y: yPos, height: item.kind === 'group' && !item.expanded ? FOLDED_HEIGHT : HEIGHTS[item.kind] } as ListItem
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
