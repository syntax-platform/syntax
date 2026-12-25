// The level a course is taught at: what it may take as known, how it speaks and what it asks at the end. A grade for what
// people study at school, a plain word for what nobody studies in a grade.
import type { CourseDoc } from './doc.js'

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
export function besideCourse<T extends object>(course: T): { course: Omit<T, 'level'>; level?: Level } {
  const { level, ...rest } = course as T & { level?: unknown }
  return { course: rest as Omit<T, 'level'>, ...(isLevel(level) ? { level } : {}) }
}

/** The course with the level that travelled beside it. One this Syntax does not know is left out, and the course opens. */
export function withLevel<T>(course: T, level: unknown): T {
  return isLevel(level) && course && typeof course === 'object' ? { ...course, level } : course
}

export const levelName = ({ level }: Pick<CourseDoc, 'level'>): string | null => (level ? LEVEL_NAMES[level] : null)
