/* The course documents and their change log (plan/design/monorepo.md, "The data layer"). Unlike
   persist.ts this is not write-through: the database row IS the course, so every write here is
   awaited, and a change and its log row are saved in one database transaction. */
import { and, asc, eq, gt } from 'drizzle-orm'
import type { CourseDoc } from '@syntax-platform/course'
import { db } from './index.ts'
import { courseChanges, courses } from './schema.ts'

export interface StoredCourse {
  document: CourseDoc
  version: number
}

export interface CourseChange {
  version: number
  actor: { name: string; kind: string }
  ops: unknown[]
  createdAt: number
}

/** Thrown when the course moved on between reading it and saving a change to it. */
export class CourseVersionConflict extends Error {}

export async function loadCourseDoc(canvasId: string): Promise<StoredCourse | null> {
  const [row] = await db
    .select({ document: courses.document, version: courses.version })
    .from(courses)
    .where(eq(courses.canvasId, canvasId))
  return row ?? null
}

/** Save a new course at version 1, with its first log row. */
export async function insertCourseDoc(
  canvasId: string,
  document: CourseDoc,
  actor: CourseChange['actor'],
  ops: unknown[],
): Promise<void> {
  const now = Date.now()
  await db.transaction(async (tx) => {
    await tx.insert(courses).values({ canvasId, document, version: 1, updatedAt: now })
    await tx.insert(courseChanges).values({ canvasId, version: 1, actor, ops, createdAt: now })
  })
}

/** Save `document` as the version after `baseVersion`, with the ops that made it. Throws
 *  CourseVersionConflict, saving nothing, when the course is no longer at `baseVersion`. */
export async function saveCourseChange(
  canvasId: string,
  baseVersion: number,
  document: CourseDoc,
  actor: CourseChange['actor'],
  ops: unknown[],
): Promise<number> {
  const version = baseVersion + 1
  const now = Date.now()
  await db.transaction(async (tx) => {
    const updated = await tx
      .update(courses)
      .set({ document, version, updatedAt: now })
      .where(and(eq(courses.canvasId, canvasId), eq(courses.version, baseVersion)))
      .returning({ version: courses.version })
    if (updated.length !== 1) throw new CourseVersionConflict(`course ${canvasId} is no longer at ${baseVersion}`)
    await tx.insert(courseChanges).values({ canvasId, version, actor, ops, createdAt: now })
  })
  return version
}

/** The changes after `after`, oldest first. */
export async function listCourseChanges(canvasId: string, after: number): Promise<CourseChange[]> {
  return db
    .select({
      version: courseChanges.version,
      actor: courseChanges.actor,
      ops: courseChanges.ops,
      createdAt: courseChanges.createdAt,
    })
    .from(courseChanges)
    .where(and(eq(courseChanges.canvasId, canvasId), gt(courseChanges.version, after)))
    .orderBy(asc(courseChanges.version))
}
