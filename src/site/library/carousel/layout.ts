// Ported from osu! (MIT, Copyright (c) 2025 ppy Pty Ltd; see ./LICENCE):
//   osu.Game/Graphics/Carousel/CarouselItem.cs (DEFAULT_HEIGHT)
//   osu.Game/Graphics/Carousel/Carousel.cs (updateYPositions, updateItemYPosition)
//   osu.Game/Screens/Select/BeatmapCarousel.cs (SPACING, GetSpacingBetweenPanels, grouped sets)
//   osu.Game/Screens/Select/PanelGroup.cs, PanelBeatmapSet.cs, PanelBeatmap.cs (HEIGHT, PanelXOffset)
// A section of the Library takes the place of a group, a course of a beatmap set, and a lesson of a difficulty.
// Heights are osu!'s units, scaled to the window by the carousel.

import type { YourLesson } from '../yours'

export const DEFAULT_HEIGHT = 45
export const SPACING = 3

export type CarouselKind = 'group' | 'course' | 'lesson'

export const HEIGHTS: Record<CarouselKind, number> = {
  group: DEFAULT_HEIGHT * 1.2,
  course: DEFAULT_HEIGHT * 1.6,
  lesson: DEFAULT_HEIGHT,
}

/** How far right each kind of panel rests (Panel.PanelXOffset). A group has none. */
export const PANEL_X_OFFSET: Record<CarouselKind, number> = { group: 0, course: 20, lesson: 60 }

export interface CarouselGroup {
  state: string
  title: string
  lessons: readonly YourLesson[]
}

export type CarouselItem =
  | { kind: 'group'; key: string; title: string; y: number; height: number }
  | { kind: 'course'; key: string; lesson: YourLesson; group: string; expanded: boolean; y: number; height: number }
  | { kind: 'lesson'; key: string; lesson: YourLesson; lessonId: string; lessonIndex: number; y: number; height: number }

type Unplaced = CarouselItem extends infer I ? (I extends CarouselItem ? Omit<I, 'y' | 'height'> : never) : never

/** The gap between two neighbours; negative where they overlap (BeatmapCarousel.GetSpacingBetweenPanels, grouped). */
function spacingBetween(top: Unplaced, bottom: Unplaced): number {
  if ((top.kind === 'group') !== (bottom.kind === 'group')) return SPACING * 2
  if (bottom.kind === 'course' && bottom.expanded) return SPACING * 2
  if (top.kind === 'lesson' && bottom.kind === 'course') return SPACING * 2
  if (top.kind === 'lesson' || bottom.kind === 'lesson') return SPACING
  return -SPACING
}

/**
 * Every panel in order with where it sits: each section's name, its courses, and under the chosen course its lessons
 * (Carousel.updateYPositions). Positions are in osu!'s units from the top of the list.
 */
export function layOut(groups: readonly CarouselGroup[], expandedId: string | null): { items: CarouselItem[]; height: number } {
  const unplaced: Unplaced[] = []
  for (const group of groups) {
    unplaced.push({ kind: 'group', key: `group:${group.state}`, title: group.title })
    for (const lesson of group.lessons) {
      const expanded = lesson.course.id === expandedId
      unplaced.push({ kind: 'course', key: `course:${lesson.course.id}`, lesson, group: group.state, expanded })
      if (!expanded) continue
      lesson.site.lessons.forEach((step, lessonIndex) =>
        unplaced.push({ kind: 'lesson', key: `lesson:${lesson.course.id}:${step.id}`, lesson, lessonId: step.id, lessonIndex }),
      )
    }
  }
  let offset = 0
  const items = unplaced.map((item, index) => {
    if (index > 0) offset += spacingBetween(unplaced[index - 1]!, item)
    const placed = { ...item, y: offset, height: HEIGHTS[item.kind] } as CarouselItem
    offset += placed.height
    return placed
  })
  return { items, height: offset }
}

/** The panels a person can choose, in order: courses, and the lessons of the open course. */
export function choosable(items: readonly CarouselItem[]): Exclude<CarouselItem, { kind: 'group' }>[] {
  return items.filter((item): item is Exclude<CarouselItem, { kind: 'group' }> => item.kind !== 'group')
}
