import type { IconName } from '@syntax-platform/course/icons'
import { typeOf } from '@syntax-platform/course'

export type CourseProgressState = 'in-progress' | 'not-started' | 'finished'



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
  art: IconName
  disabled?: boolean
}

export function getCourseState(course: LibraryCourse): CourseProgressState {
  if (course.totalLessons > 0 && course.completedLessons >= course.totalLessons) {
    return 'finished'
  }
  if (course.completedLessons > 0 || course.hasOpenedLesson) {
    return 'in-progress'
  }
  return 'not-started'
}

export function getAvailableSubjects(courses: readonly LibraryCourse[]): string[] {
  const unique = new Set<string>()
  for (const course of courses) {
    const type = typeOf(course.subject)
    if (type) {
      unique.add(type)
    }
  }
  if (unique.size < 2) {
    return []
  }
  return [...unique].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
}

export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}
