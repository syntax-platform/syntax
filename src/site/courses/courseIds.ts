// The id a course is saved under. Progress, saved places and activity are all kept by course id, so
// two different courses must never share one. Ids come from a course's name or its file, so they can.
import type { CourseDoc } from '@syntax-platform/course'
import { findSavedCourse, savedCourseIds } from './saved'
import { readAllCourseProgress } from './courseStateStore'
import { realCourses } from './realCourses'

const MAX = 64
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*/

/** The course id inside a link, even when a chat glued markdown or a second address onto it. */
export function courseIdFromLink(raw: string | null | undefined): string | null {
  if (!raw) return null
  let value = raw.trim()
  if (!value) return null
  try {
    const nested = new URL(value, 'https://syntax.invalid').searchParams
    value = nested.get('course')?.trim() || nested.get('publish')?.trim() || value
  } catch { /* The value is an id, not an address. */ }
  const found = UUID.exec(value)?.[0] ?? SLUG.exec(value)?.[0]
  return found ? found.slice(0, MAX) : null
}

/** The id itself, or the same id with the first free number after it. */
function firstFree(id: string, taken: (id: string) => boolean): string {
  let next = id
  for (let n = 2; taken(next); n += 1) next = `${id.slice(0, MAX - `-${n}`.length).replace(/-+$/, '')}-${n}`
  return next
}

/** An id no course has had on this device, so nothing already done there can show up in a new course. */
export function newCourseId(id: string): string {
  const used = new Set([...savedCourseIds(), ...Object.keys(readAllCourseProgress()), ...realCourses().keys()])
  return firstFree(id, item => used.has(item))
}

export function sharesLesson(a: CourseDoc, b: CourseDoc): boolean {
  return a.lessons.some(lesson => b.lessons.some(other => other.id === lesson.id && other.name === lesson.name))
}

/**
 * Where a course from a file goes. A newer copy of a course you have replaces it and keeps your
 * progress. A different course that happens to use the same id gets an id of its own.
 */
export function courseIdToAdd(doc: CourseDoc): string {
  const there = findSavedCourse(doc.id)?.doc
  if (!there || there.name === doc.name || sharesLesson(there, doc)) return doc.id
  return newCourseId(doc.id)
}
