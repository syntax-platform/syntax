// Server-side lesson progression and lock resolution built on @syntax-platform/course's shared rule.
import { and, desc, eq, isNull } from 'drizzle-orm'
import {
  getCourseLessonLocks,
  lessonPrerequisite,
  lessonOrder,
  lessonsOpen,
  type LessonOrder,
  type CourseDoc,
  type LessonLockRef,
  type LessonLockState,
} from '@syntax-platform/course'
import type { Db } from './db/index.ts'
import { courseMembers, courseProgress, courses, lessonProgress, releases } from './db/schema.ts'
import type { Fail } from './events.ts'
import { officialCourseById } from './officialCourses.ts'

export interface ResolvedProgressionCourse {
  courseId: string
  doc: CourseDoc
  isAuthor: boolean
}

export function lessonLockedFail(
  courseId: string,
  lessonId: string,
  prerequisite: LessonLockRef,
): Fail {
  return {
    ok: false,
    status: 403,
    code: 'lesson_locked',
    error: `Finish Lesson ${prerequisite.number} (${prerequisite.name}) before opening this lesson.`,
    courseId,
    lessonId,
    prerequisite,
  }
}

/**
 * Resolves the authoritative course document for lock checks:
 * 1. Postgres course (draft for owner/editor/collaborator, or latest release if published).
 * 2. Official built-in Syntax course from courses/*.syntax.
 * Returns null for unknown local-only file courses.
 */
export async function resolveProgressionCourse(
  db: Pick<Db, 'select'>,
  courseId: string,
  userId: string | null,
): Promise<ResolvedProgressionCourse | null> {
  const [row] = await db
    .select({
      id: courses.id,
      ownerId: courses.ownerId,
      document: courses.document,
      listed: courses.listed,
      linkAccess: courses.linkAccess,
      removedAt: courses.removedAt,
    })
    .from(courses)
    .where(and(eq(courses.id, courseId), isNull(courses.removedAt)))

  if (row) {
    if (userId && row.ownerId === userId) {
      return { courseId: row.id, doc: row.document, isAuthor: true }
    }
    if (userId) {
      const [member] = await db
        .select({ role: courseMembers.role })
        .from(courseMembers)
        .where(and(eq(courseMembers.courseId, row.id), eq(courseMembers.userId, userId)))
      if (member?.role === 'editor' || member?.role === 'commenter') {
        return { courseId: row.id, doc: row.document, isAuthor: true }
      }
      if (member?.role === 'viewer') {
        return { courseId: row.id, doc: row.document, isAuthor: false }
      }
    }
    if (row.listed) {
      const [latest] = await db
        .select({ document: releases.document })
        .from(releases)
        .where(and(eq(releases.docType, 'course'), eq(releases.docId, row.id)))
        .orderBy(desc(releases.number))
        .limit(1)
      return { courseId: row.id, doc: latest?.document ?? row.document, isAuthor: false }
    }
    if (row.linkAccess !== 'none') {
      const isAuthor = row.linkAccess === 'editor' || row.linkAccess === 'commenter'
      return { courseId: row.id, doc: row.document, isAuthor }
    }
  }

  const official = officialCourseById(courseId)
  if (official) {
    return { courseId: official.id, doc: official, isAuthor: false }
  }
  return null
}

export async function readCompletedLessonsForCourse(
  db: Pick<Db, 'select'>,
  userId: string,
  courseId: string,
): Promise<{ completedIds: string[]; alreadyUnlockedIds: string[] }> {
  const [lessonRows, [courseRow]] = await Promise.all([
    db
      .select({ lessonId: lessonProgress.lessonId, status: lessonProgress.status })
      .from(lessonProgress)
      .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.courseId, courseId))),
    db
      .select({ lastOpenedLessonId: courseProgress.lastOpenedLessonId })
      .from(courseProgress)
      .where(and(eq(courseProgress.userId, userId), eq(courseProgress.courseId, courseId))),
  ])

  const completedIds: string[] = []
  const alreadyUnlockedIds: string[] = []
  for (const row of lessonRows) {
    if (row.status === 'completed') completedIds.push(row.lessonId)
    else alreadyUnlockedIds.push(row.lessonId)
  }
  if (courseRow?.lastOpenedLessonId) alreadyUnlockedIds.push(courseRow.lastOpenedLessonId)
  return { completedIds, alreadyUnlockedIds }
}

/** Checks whether a learner may open `lessonId` in a course, returning a 403 Fail when locked. */
export async function checkLessonUnlocked(
  db: Pick<Db, 'select'>,
  courseId: string,
  lessonId: string,
  doc: CourseDoc,
  userId: string | null,
  isAuthor: boolean,
): Promise<Fail | null> {
  if (isAuthor || lessonsOpen(doc)) return null
  const { completedIds, alreadyUnlockedIds } = userId
    ? await readCompletedLessonsForCourse(db, userId, courseId)
    : { completedIds: [], alreadyUnlockedIds: [] }
  const prerequisite = lessonPrerequisite(doc, lessonId, completedIds, {
    isAuthor,
    alreadyUnlockedIds,
  })
  return prerequisite ? lessonLockedFail(courseId, lessonId, prerequisite) : null
}

/** Returns per-lesson lock states for a signed-in user on any accessible or official course. */
export async function readCourseLocks(
  db: Pick<Db, 'select'>,
  userId: string,
  courseId: string,
): Promise<{ courseId: string; freeOrder: boolean; order: LessonOrder; isAuthor: boolean; lessons: LessonLockState[] } | null> {
  const resolved = await resolveProgressionCourse(db, courseId, userId)
  if (!resolved) return null
  const { completedIds, alreadyUnlockedIds } = await readCompletedLessonsForCourse(db, userId, courseId)
  return {
    courseId: resolved.courseId,
    freeOrder: lessonsOpen(resolved.doc),
    order: lessonOrder(resolved.doc),
    isAuthor: resolved.isAuthor,
    lessons: getCourseLessonLocks(resolved.doc, completedIds, {
      isAuthor: resolved.isAuthor,
      alreadyUnlockedIds,
    }),
  }
}
