import { useEffect, useState, useSyncExternalStore } from 'react'
import { finishedLessonCount, useSiteCourses } from '../courses'
import { logInfo } from '../core/log'
import type { CourseCoverHue } from '../library/libraryModel'
import { getAllJoinedActiveClasses, getJoinedSchools, useStudentState, type StudentState } from '../v3/studentStore'
import { allCourseIdsOfClass } from '../v3/demoData'
import type { CourseOrigin, RouteState } from './routeState'

/*
 * The lesson bubble (AGREED.md R10): the lesson you opened stays in the tab bar, growing out of the
 * tab it belongs to, until you press its × or finish it. Leaving it for Home or another tab keeps it.
 */

/** Where the bubble grows from: the Installed pill, a school tab, or the Library tab (On My Own). */
export type OpenLessonParent = 'installed' | 'library' | `school:${string}`

export interface OpenLesson {
  courseId: string
  name: string
  hue?: CourseCoverHue
  parent: OpenLessonParent
  /** Where × goes when pressed on the lesson itself. */
  closePath: string
}

export const OPEN_LESSON_STORAGE_KEY = 'syntax.frame.open-lesson.v1'

function read(): OpenLesson | null {
  try {
    const raw = localStorage.getItem(OPEN_LESSON_STORAGE_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<OpenLesson>
    if (typeof v.courseId !== 'string' || typeof v.name !== 'string' || typeof v.parent !== 'string') return null
    return { courseId: v.courseId, name: v.name, hue: v.hue, parent: v.parent as OpenLessonParent, closePath: typeof v.closePath === 'string' ? v.closePath : '/' }
  } catch {
    return null
  }
}

let current: OpenLesson | null = typeof window !== 'undefined' ? read() : null
/** A lesson closed with × while still on it: not reopened until the page leaves it. */
let dismissedId: string | null = null
const listeners = new Set<() => void>()

function write(next: OpenLesson | null) {
  current = next
  try {
    if (next) localStorage.setItem(OPEN_LESSON_STORAGE_KEY, JSON.stringify(next))
    else localStorage.removeItem(OPEN_LESSON_STORAGE_KEY)
  } catch {
    // Storage unavailable: the bubble still lives for this visit.
  }
  for (const l of listeners) l()
}

function same(a: OpenLesson | null, b: OpenLesson | null): boolean {
  return a === b || (!!a && !!b && a.courseId === b.courseId && a.name === b.name && a.hue === b.hue && a.parent === b.parent && a.closePath === b.closePath)
}

export function getOpenLesson(): OpenLesson | null {
  return current
}

export function useOpenLesson(): OpenLesson | null {
  return useSyncExternalStore(
    l => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
    () => null,
  )
}

export function setOpenLesson(next: OpenLesson): void {
  if (same(current, next)) return
  if (!current || current.courseId !== next.courseId) {
    logInfo('frame', 'frame.lesson_bubble_opened', `The ${next.name} bubble opened.`, { courseId: next.courseId, parent: next.parent })
  }
  write(next)
}

/** × on the bubble, or the lesson finished. */
export function closeOpenLesson(reason: 'closed' | 'finished', stillOnIt = false): void {
  if (!current) return
  logInfo('frame', 'frame.lesson_bubble_closed', `The ${current.name} bubble closed.`, { courseId: current.courseId, reason })
  if (stillOnIt) dismissedId = current.courseId
  write(null)
}

export function resetOpenLessonForTest(): void {
  dismissedId = null
  write(null)
}

function schoolOfCourse(student: StudentState, courseId: string): string | null {
  for (const cls of getAllJoinedActiveClasses(student)) {
    if (allCourseIdsOfClass(cls).includes(courseId)) return cls.schoolId
  }
  return null
}

/** The tab a lesson belongs to (designer-o.md 7.2): where it was opened, or its class, or Installed. */
export function parentOfLesson(student: StudentState, courseId: string, origin: CourseOrigin | undefined): { parent: OpenLessonParent; closePath: string } {
  const schools = getJoinedSchools(student)
  if (student.mode !== 'school' || schools.length === 0) {
    const from = origin?.path ?? '/library'
    return { parent: 'library', closePath: from.startsWith('/course/') ? '/library' : from }
  }
  const from = origin?.path ?? '/'
  if (from.startsWith('/installed') || from.startsWith('/others')) return { parent: 'installed', closePath: from }
  const schoolMatch = /^\/school\/([^/?]+)/.exec(from)
  if (schoolMatch) {
    const id = decodeURIComponent(schoolMatch[1]!)
    if (schools.some(s => s.id === id)) return { parent: `school:${id}`, closePath: from }
  }
  const school = schoolOfCourse(student, courseId)
  if (school) return { parent: `school:${school}`, closePath: from.startsWith('/course/') ? '/' : from }
  return { parent: 'installed', closePath: from.startsWith('/course/') ? '/installed' : from }
}

/**
 * Keeps the bubble in step with the page: opening a lesson sets it, finishing a lesson clears it once
 * you have left it, and a lesson that is no longer on this device is let go.
 */
export function useOpenLessonSync(route: RouteState, origin: CourseOrigin | undefined): void {
  // The frame starts from what this device saved, as on a fresh load.
  useState(() => {
    dismissedId = null
    current = read()
    return null
  })
  const student = useStudentState()
  const { allKnown } = useSiteCourses()
  const onLesson = (route.area === 'course' || route.area === 'lesson') && route.courseId ? route.courseId : null

  useEffect(() => {
    if (dismissedId && onLesson !== dismissedId) dismissedId = null
    if (!onLesson || onLesson === dismissedId) return
    const course = allKnown.find(c => c.id === onLesson)
    const { parent, closePath } = parentOfLesson(student, onLesson, origin)
    const keepParent = current?.courseId === onLesson ? { parent: current.parent, closePath: current.closePath } : { parent, closePath }
    setOpenLesson({
      courseId: onLesson,
      name: course?.name ?? route.courseName ?? onLesson,
      hue: course?.cover.hue,
      ...keepParent,
    })
  }, [onLesson, route.courseName, allKnown, student, origin])

  useEffect(() => {
    const open = current
    if (!open || onLesson === open.courseId) return
    const course = allKnown.find(c => c.id === open.courseId)
    if (course && course.lessons.length > 0 && finishedLessonCount(course) >= course.lessons.length) {
      closeOpenLesson('finished')
      return
    }
    // A bubble whose tab is gone moves to the tab that now holds the lesson.
    if (student.mode !== 'school' && open.parent !== 'library') {
      setOpenLesson({ ...open, parent: 'library', closePath: '/library' })
    } else if (student.mode === 'school' && open.parent === 'library') {
      setOpenLesson({ ...open, ...parentOfLesson(student, open.courseId, undefined) })
    } else if (open.parent.startsWith('school:') && student.mode === 'school') {
      const id = open.parent.slice('school:'.length)
      if (!getJoinedSchools(student).some(s => s.id === id)) setOpenLesson({ ...open, parent: 'installed' })
    }
  }, [onLesson, allKnown, student])
}
