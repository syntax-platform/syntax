// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   vendor/osu/osu/osu.Game/Screens/Select/BeatmapCarousel.cs (SPACING, GetSpacingBetweenPanels when grouped)
//   vendor/osu/osu/osu.Game/Screens/Select/BeatmapCarouselFilterGrouping.cs (a group's sets, an expanded set's beatmaps)
//   vendor/osu/osu/osu.Game/Graphics/Carousel/CarouselItem.cs (DEFAULT_HEIGHT, DepthLayer)
//   vendor/osu/osu/osu.Game/Graphics/Carousel/Carousel.cs (refreshAfterSelection, updateItemYPosition)
//   vendor/osu/osu/osu.Game/Screens/Select/PanelGroup.cs, PanelBeatmapSet.cs, PanelBeatmap.cs (HEIGHT, PanelXOffset)
// A Library section stands in for a group, a course for a beatmap set, and a lesson for a beatmap. Positions are in
// osu!'s units; the carousel multiplies them by its scale. Carousel.cs starts the first item half a screen down so
// it can reach the middle; Carousel.tsx adds that half when it draws.

import { getCourseState } from '../libraryModel'
import type { YourLesson } from '../yours'
import type { CourseStatus } from './OsuColour'

/** CarouselItem.DEFAULT_HEIGHT */
export const DEFAULT_HEIGHT = 45
/** BeatmapCarousel.SPACING */
export const SPACING = 3

export type CarouselKind = 'group' | 'course' | 'lesson'

/** PanelGroup.HEIGHT, PanelBeatmapSet.HEIGHT, PanelBeatmap.HEIGHT */
export const HEIGHTS: Record<CarouselKind, number> = {
  group: DEFAULT_HEIGHT * 1.2,
  course: DEFAULT_HEIGHT * 1.6,
  lesson: DEFAULT_HEIGHT,
}

/** Panel.PanelXOffset of each panel kind. */
export const PANEL_X_OFFSET: Record<CarouselKind, number> = { group: 0, course: 20, lesson: 60 }

/** CarouselItem.DepthLayer: groups above sets above beatmaps. */
export const DEPTH_LAYER: Record<CarouselKind, number> = { group: -2, course: -1, lesson: 0 }

export interface CarouselGroup {
  state: string
  title: string
  lessons: readonly YourLesson[]
}

export type CarouselItem =
  | { kind: 'group'; key: string; state: string; title: string; count: number; expanded: boolean; y: number; height: number }
  | { kind: 'course'; key: string; lesson: YourLesson; group: string; expanded: boolean; selected?: boolean; y: number; height: number }
  | { kind: 'lesson'; key: string; lesson: YourLesson; lessonId: string; lessonIndex: number; y: number; height: number }

type Unplaced = CarouselItem extends infer I ? (I extends CarouselItem ? Omit<I, 'y' | 'height'> : never) : never

/** BeatmapCarousel.GetSpacingBetweenPanels, with sets grouped together. Negative where neighbours overlap. */
function getSpacingBetweenPanels(top: Unplaced, bottom: Unplaced): number {
  // Group panels do not overlap with any other panel but should overlap with themselves.
  if ((top.kind === 'group') !== (bottom.kind === 'group')) return SPACING * 2
  // Give some space around the expanded or selected beatmap set, at the top..
  if (bottom.kind === 'course' && (bottom.expanded || bottom.selected)) return SPACING * 2
  // ..and the bottom (both when expanded with lessons and when selected while compacted, matching BeatmapCarousel.cs:77,83).
  if (top.kind === 'lesson' && bottom.kind === 'course') return SPACING * 2
  if (top.kind === 'course' && top.selected && !top.expanded) return SPACING * 2
  // Beatmap difficulty panels do not overlap with themselves or any other panel.
  if (top.kind === 'lesson' || bottom.kind === 'lesson') return SPACING
  return -SPACING
}

/** Every panel in order with its Y position: each group, its sets (when expanded), and under the expanded set its beatmaps. */
export function layOut(
  groups: readonly CarouselGroup[],
  expandedId: string | null,
  collapsedGroups?: ReadonlySet<string>,
  selectedCourseId?: string | null,
): { items: CarouselItem[]; height: number } {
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
      lesson.site.lessons.forEach((step, lessonIndex) =>
        unplaced.push({ kind: 'lesson', key: `lesson:${lesson.course.id}:${step.id}`, lesson, lessonId: step.id, lessonIndex }),
      )
    }
  }
  // Carousel.updateItemYPosition
  let yPos = 0
  const items = unplaced.map((item, index) => {
    if (index > 0) yPos += getSpacingBetweenPanels(unplaced[index - 1]!, item)
    const placed = { ...item, y: yPos, height: HEIGHTS[item.kind] } as CarouselItem
    yPos += placed.height
    return placed
  })
  return { items, height: yPos }
}

/** The panels that can be selected, in order: sets, and the beatmaps of the expanded set. */
export function choosable(items: readonly CarouselItem[]): Exclude<CarouselItem, { kind: 'group' }>[] {
  return items.filter((item): item is Exclude<CarouselItem, { kind: 'group' }> => item.kind !== 'group')
}

/** Where a course stands, in its status pill's place. */
export function courseStatus(lesson: YourLesson, lastPlayedId: string | null): CourseStatus {
  if (lesson.madeWithAi && !lesson.course.hasOpenedLesson) return 'just-made'
  if (lesson.course.id === lastPlayedId) return 'last-played'
  return getCourseState(lesson.course)
}

/** How long ago, in words, for the wedges' dates. */
export function formatWhen(at: number | null, now = Date.now()): string | null {
  if (!at) return null
  const days = Math.floor((now - at) / 86_400_000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 30) return `${days} Days Ago`
  const months = Math.floor(days / 30)
  return months === 1 ? 'A Month Ago' : `${months} Months Ago`
}
