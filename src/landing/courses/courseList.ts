// Syntax's own courses, as the Courses page and the landing page show them. Read at build time from
// courses/*.syntax (vite.config.ts, courseListPlugin), so the pages carry a few words, not whole files.
import list from 'virtual:syntax-course-list'
import { planetForSubject } from '../../site/courses/subjectPlanet'

export type CourseSummary = (typeof list)[number]

/** The planet a course is drawn as (src/site/courses/subjectPlanet.ts). */
export function planetFor(subject: string): string {
  return planetForSubject(subject)
}

export function questionCount(course: CourseSummary): number {
  return course.lessons.reduce((sum, lesson) => sum + lesson.pages, 0)
}

export function courseSize(course: CourseSummary): string {
  const lessons = course.lessons.length
  return `${lessons} ${lessons === 1 ? 'lesson' : 'lessons'}, ${questionCount(course)} questions`
}

export const COURSES: readonly CourseSummary[] = list
