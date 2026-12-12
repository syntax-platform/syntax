// The id a course is saved under. Progress, saved places and activity are all kept by course id, so
// two different courses must never share one. Ids come from a course's name or its file, so they can.
import type { CourseDoc } from '@syntax-platform/course'
import { readAllCourseProgress, readInstalledExtensions } from './deviceStore'
import { realCourses } from './realCourses'

const MAX = 64

/** The id itself, or the same id with the first free number after it. */
function firstFree(id: string, taken: (id: string) => boolean): string {
  let next = id
  for (let n = 2; taken(next); n += 1) next = `${id.slice(0, MAX - `-${n}`.length).replace(/-+$/, '')}-${n}`
  return next
}

/** An id no course has had on this device, so nothing already done there can show up in a new course. */
export function newCourseId(id: string): string {
  const used = new Set([...readInstalledExtensions().map(item => item.id), ...Object.keys(readAllCourseProgress()), ...realCourses().keys()])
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
  const installed = readInstalledExtensions()
  const there = installed.find(item => item.id === doc.id)?.doc
  if (!there || there.name === doc.name || sharesLesson(there, doc)) return doc.id
  return newCourseId(doc.id)
}
