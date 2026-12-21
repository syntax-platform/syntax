// How a course's lessons are laid out on its page: the learner's choice in Settings (DECISIONS N71).
// It changes only the layout, never the lessons, the standing or the one button.
import { logWarn } from '../core/log'

export type CourseLayout = 'map' | 'board' | 'shelf' | 'next'

export const DEFAULT_COURSE_LAYOUT: CourseLayout = 'map'

/**
 * The owner closed the choice on 2026-12-13 (DECISIONS N78): every course shows the Map, and Settings
 * does not offer the others. Their code and a saved choice are kept. Set this to true to open it again.
 */
export const COURSE_LAYOUT_CHOICE_OPEN = false

/** The layout a course page shows: the saved choice when the choice is open, otherwise the Map. */
export function shownCourseLayout(saved: CourseLayout): CourseLayout {
  return COURSE_LAYOUT_CHOICE_OPEN ? saved : DEFAULT_COURSE_LAYOUT
}

/** In the order Settings shows them, with the words it shows. */
export const COURSE_LAYOUTS: readonly { value: CourseLayout; label: string; hint: string }[] = [
  { value: 'map', label: 'Map', hint: 'Default' },
  { value: 'board', label: 'Board', hint: 'Every lesson at once' },
  { value: 'shelf', label: 'Shelf', hint: 'Slide through cards' },
  { value: 'next', label: 'Next Lesson', hint: 'One big card' },
]

const KNOWN = new Set<string>(COURSE_LAYOUTS.map(item => item.value))

/** A saved value read back: a layout this version does not know becomes the Map, with a log line. */
export function readCourseLayout(raw: unknown): CourseLayout {
  if (raw === undefined) return DEFAULT_COURSE_LAYOUT
  if (typeof raw === 'string' && KNOWN.has(raw)) return raw as CourseLayout
  logWarn('settings', 'settings.course_layout_unknown', 'A saved course page layout was not known, so the Map is shown.', {
    saved: typeof raw === 'string' ? raw : typeof raw,
  })
  return DEFAULT_COURSE_LAYOUT
}
