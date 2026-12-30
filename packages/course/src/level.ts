// The level a course is taught at: what it may take as known, how it speaks and what it asks at the end. A grade for what
// people study at school, a plain word for what nobody studies in a grade.
import type { ChapterDoc, CourseDoc } from './doc.js'

export const LEVEL_NAMES = {
  elementary: 'Elementary',
  'middle-school': 'Middle School',
  'high-school': 'High School',
  university: 'University',
  professional: 'Professional',
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
} as const
export type Level = keyof typeof LEVEL_NAMES
export const LEVELS = Object.keys(LEVEL_NAMES) as [Level, ...Level[]]
export const isLevel = (value: unknown): value is Level => typeof value === 'string' && Object.hasOwn(LEVEL_NAMES, value)

/**
 * A course as it travels, with its level beside it and not inside. A Syntax from before levels refuses a course with a
 * field it does not know, and passes over one that stands beside the course.
 */
export function besideCourse<T extends object>(course: T): { course: Omit<T, 'level' | 'chapters'>; level?: Level; chapters?: ChapterDoc[] } {
  const { level, chapters, ...rest } = course as T & { level?: unknown; chapters?: unknown }
  return { course: rest as Omit<T, 'level' | 'chapters'>, ...(isLevel(level) ? { level } : {}), ...(Array.isArray(chapters) && chapters.length ? { chapters: chapters as ChapterDoc[] } : {}) }
}

/** The course with the level and chapters that travelled beside it. A level this Syntax does not know is left out, and
 *  the course opens. Chapters are checked with the course. */
export function withLevel<T>(course: T, level: unknown, chapters?: unknown): T {
  if (!course || typeof course !== 'object') return course
  return { ...course, ...(isLevel(level) ? { level } : {}), ...(Array.isArray(chapters) && chapters.length ? { chapters } : {}) }
}

export const levelName = ({ level }: Pick<CourseDoc, 'level'>): string | null => (level ? LEVEL_NAMES[level] : null)
