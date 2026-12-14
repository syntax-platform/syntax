export type CourseProgressState = 'in-progress' | 'not-started' | 'finished'

export type LibraryStripState = 'all' | CourseProgressState

export type CourseCoverHue =
  | 'blue'
  | 'violet'
  | 'amber'
  | 'rose'
  | 'green'
  | 'teal'
  | 'indigo'
  | 'emerald'
  | 'sky'
  | 'orange'
  | 'coral'
  | 'plum'
  | 'neutral'

export type CourseArtKind =
  | 'slope'
  | 'path'
  | 'wave'
  | 'dice'
  | 'dots'
  | 'gate'
  | 'bars'
  | 'tree'
  | 'orbit'
  | 'angle'
  | 'arc'
  | 'sort'
  | 'pen'
  | 'formula'
  | 'letter'

export interface LibraryCourse {
  id: string
  name: string
  subject: string | null
  author: string
  completedLessons: number
  totalLessons: number
  hasOpenedLesson: boolean
  lastOpenedAt: number | null
  addedAt: number
  finishedAt: number | null
  hue: CourseCoverHue
  art: CourseArtKind
  disabled?: boolean
  needsConnection?: boolean
  loadFailed?: boolean
}

export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function formatLessonProgressLine(completed: number, total: number): string {
  const unit = total === 1 ? 'lesson' : 'lessons'
  return `${completed} of ${total} ${unit}`
}

export function truncateSearchQuote(rawQuery: string, maxChars = 20): string {
  const trimmed = rawQuery.trim()
  if (trimmed.length <= maxChars) return trimmed
  return `${trimmed.slice(0, maxChars)}...`
}

