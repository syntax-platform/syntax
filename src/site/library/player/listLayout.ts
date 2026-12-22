// The layout of the Library's list: a section, its courses, and under the open course its lessons. The way it is worked
// out (a flat list with a Y for each row, spaced by which two rows meet) is converted from osu!'s carousel (MIT,
// Copyright (c) ppy Pty Ltd; see ./LICENCE): BeatmapCarousel.cs and Carousel.cs. The sizes are Syntax's own.

import { getNextLessonForCourse } from '../../courses'
import { getCourseState } from '../libraryModel'
import type { YourLesson } from '../yours'

export type CourseStatus = 'just-made' | 'last-played' | 'not-started' | 'in-progress' | 'finished'
export type RowKind = 'group' | 'course' | 'lesson' | 'more'

/** How tall each kind of row is. The list multiplies every size by its scale. */
export const HEIGHTS: Record<RowKind, number> = { group: 48, course: 104, lesson: 48, more: 44 }
/** The lesson to go on with stands taller than the ones done and the ones still locked. */
export const NEXT_LESSON_HEIGHT = 74
/** The open course is the largest thing in the list. */
export const OPEN_COURSE_HEIGHT = 156
/** How many of its courses a folded section shows. */
const PEEK = 4

/** At most this many lessons show at first so a long course never fills the whole screen. */
export const INITIAL_LESSONS = 3
/** Each press of Show More reveals this many more lessons. */
export const LESSON_CHUNK = 3
/** After this many chunk presses, the next press reveals every remaining lesson at once. */
export const CHUNKS_BEFORE_ALL = 2

export interface LessonReveal {
  afterSteps: number
  beforeSteps: number
}

export const INITIAL_REVEAL: LessonReveal = { afterSteps: 0, beforeSteps: 0 }

export type MoreAction = 'after' | 'all' | 'before' | 'before-all' | 'fewer'

export interface CourseGroup {
  state: string
  title: string
  lessons: readonly YourLesson[]
}

export type ListItem =
  | { kind: 'group'; key: string; state: string; title: string; count: number; peek: readonly YourLesson[]; expanded: boolean; y: number; height: number }
  | { kind: 'course'; key: string; lesson: YourLesson; group: string; expanded: boolean; selected?: boolean; y: number; height: number }
  | { kind: 'lesson'; key: string; lesson: YourLesson; lessonId: string; lessonIndex: number; next: boolean; y: number; height: number }
  | {
      kind: 'more'
      key: string
      courseId: string
      hue: YourLesson['course']['hue']
      action: MoreAction
      label: string
      meta?: string
      y: number
      height: number
    }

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
  const isChild = (item: Unplaced) => item.kind === 'lesson' || item.kind === 'more'
  if (isChild(below)) return above.kind === 'course' ? 6 : 5
  // The open course and its lessons stand a little apart from the courses around them.
  if (isChild(above) || below.expanded) return 16
  return 8
}

/** Computes the visible [start, end) slice of lessons for an expanded course, anchored around focusIndex. */
export function lessonWindow(
  total: number,
  focusIndex: number,
  reveal: LessonReveal = INITIAL_REVEAL,
): { start: number; end: number } {
  // Never hide a single lesson behind a "Show 1 More" button that costs the same height as the lesson itself.
  if (total <= INITIAL_LESSONS + 1) return { start: 0, end: total }
  const focus = Math.max(0, Math.min(total - 1, focusIndex))
  const baseStart = focus <= 1 ? 0 : Math.min(focus - 1, total - INITIAL_LESSONS)
  const baseEnd = Math.min(total, baseStart + INITIAL_LESSONS)

  let start = reveal.beforeSteps === Infinity ? 0 : Math.max(0, baseStart - reveal.beforeSteps * LESSON_CHUNK)
  let end = reveal.afterSteps === Infinity ? total : Math.min(total, baseEnd + reveal.afterSteps * LESSON_CHUNK)
  if (focus < start) start = focus
  if (focus >= end) end = focus + 1
  // Absorb a 1-lesson orphan at either edge so we never render "Show 1 Earlier" or "Show 1 More".
  if (start === 1) start = 0
  if (total - end === 1) end = total
  return { start, end }
}

/** Every row in order with its Y: each section, its courses unless it is folded, and under the open course its lessons. */
export function layOut(
  groups: readonly CourseGroup[],
  expandedId: string | null,
  collapsedGroups?: ReadonlySet<string>,
  selectedCourseId?: string | null,
  options?: {
    selectedLessonId?: string | null
    lessonReveal?: LessonReveal
  },
): { items: ListItem[]; height: number } {
  const reveal = options?.lessonReveal ?? INITIAL_REVEAL
  const selectedLessonId = options?.selectedLessonId ?? null
  const unplaced: Unplaced[] = []
  for (const group of groups) {
    const groupExpanded = !collapsedGroups?.has(group.state)
    unplaced.push({
      kind: 'group',
      key: `group:${group.state}`,
      state: group.state,
      title: group.title,
      count: group.lessons.length,
      peek: group.lessons.slice(0, PEEK),
      expanded: groupExpanded,
    })
    if (!groupExpanded) continue
    for (const lesson of group.lessons) {
      const expanded = lesson.course.id === expandedId
      const selected = lesson.course.id === selectedCourseId
      unplaced.push({ kind: 'course', key: `course:${lesson.course.id}`, lesson, group: group.state, expanded, selected })
      if (!expanded) continue

      const steps = lesson.site.lessons
      const total = steps.length
      const nextId = getCourseState(lesson.course) === 'finished' ? null : getNextLessonForCourse(lesson.site).lessonId
      const selectedIdx =
        selected && selectedLessonId ? steps.findIndex(step => step.id === selectedLessonId) : -1
      const nextIdx = nextId ? steps.findIndex(step => step.id === nextId) : 0
      const focusIdx = selectedIdx >= 0 ? selectedIdx : Math.max(0, nextIdx)
      const { start, end } = lessonWindow(total, focusIdx, reveal)

      const hiddenBefore = start
      if (hiddenBefore > 0) {
        const showAllBefore = reveal.beforeSteps >= CHUNKS_BEFORE_ALL
        const chunkBefore = Math.min(LESSON_CHUNK, hiddenBefore)
        unplaced.push({
          kind: 'more',
          key: `more:${lesson.course.id}:before`,
          courseId: lesson.course.id,
          hue: lesson.course.hue,
          action: showAllBefore ? 'before-all' : 'before',
          label: showAllBefore ? 'Show All Earlier' : `Show ${chunkBefore} Earlier`,
          meta: showAllBefore || chunkBefore < hiddenBefore ? `${hiddenBefore} earlier` : undefined,
        })
      }

      for (let lessonIndex = start; lessonIndex < end; lessonIndex++) {
        const step = steps[lessonIndex]!
        unplaced.push({
          kind: 'lesson',
          key: `lesson:${lesson.course.id}:${step.id}`,
          lesson,
          lessonId: step.id,
          lessonIndex,
          next: step.id === nextId,
        })
      }

      const hiddenAfter = total - end
      const userExpanded = reveal.afterSteps > 0 || reveal.beforeSteps > 0
      if (hiddenAfter > 0) {
        const showAllAfter = reveal.afterSteps >= CHUNKS_BEFORE_ALL
        const chunkAfter = Math.min(LESSON_CHUNK, hiddenAfter)
        unplaced.push({
          kind: 'more',
          key: `more:${lesson.course.id}:after`,
          courseId: lesson.course.id,
          hue: lesson.course.hue,
          action: showAllAfter ? 'all' : 'after',
          label: showAllAfter ? `Show All ${total} Lessons` : `Show ${chunkAfter} More`,
          meta: showAllAfter || chunkAfter < hiddenAfter ? `${hiddenAfter} left` : `${total} total`,
        })
      } else if (userExpanded && total > INITIAL_LESSONS + 1) {
        unplaced.push({
          kind: 'more',
          key: `more:${lesson.course.id}:fewer`,
          courseId: lesson.course.id,
          hue: lesson.course.hue,
          action: 'fewer',
          label: 'Show Fewer',
        })
      }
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

/** The rows that can be chosen, in order: the courses, and the visible lessons of the open one. */
export function choosable(items: readonly ListItem[]): Exclude<ListItem, { kind: 'group' | 'more' }>[] {
  return items.filter(
    (item): item is Exclude<ListItem, { kind: 'group' | 'more' }> => item.kind !== 'group' && item.kind !== 'more',
  )
}

/** Where a course stands. */
export function courseStatus(lesson: YourLesson, lastPlayedId: string | null): CourseStatus {
  if (lesson.madeWithAi && !lesson.course.hasOpenedLesson) return 'just-made'
  if (lesson.course.id === lastPlayedId) return 'last-played'
  return getCourseState(lesson.course)
}
