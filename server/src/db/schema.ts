// The four tables. A course is one checked document with a version; every change to it is a row in
// course_changes with the ops that made it and the ops that undo it, so history, catch-up and undo
// all read the same log.
import { bigint, index, integer, jsonb, pgTable, primaryKey, text } from 'drizzle-orm/pg-core'
import type { CourseDoc, OpCall } from '@syntax-platform/course'

export const courses = pgTable(
  'courses',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id').notNull(),
    document: jsonb('document').$type<CourseDoc>().notNull(),
    version: integer('version').notNull(),
    /** Who else may open it with the link: none, viewer, commenter or editor. */
    linkAccess: text('link_access').notNull().default('none'),
    publishedVersion: integer('published_version'),
    publishedDocument: jsonb('published_document').$type<CourseDoc>(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
    updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
  },
  table => [index('courses_owner').on(table.ownerId)],
)

export const courseChanges = pgTable(
  'course_changes',
  {
    courseId: text('course_id').notNull().references(() => courses.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    /** create, edit, undo or redo. */
    kind: text('kind').notNull(),
    /** For undo and redo: the version this change reverses. */
    target: integer('target'),
    actorKind: text('actor_kind').notNull(),
    actorId: text('actor_id').notNull(),
    runId: text('run_id'),
    ops: jsonb('ops').$type<OpCall[]>().notNull(),
    inverseOps: jsonb('inverse_ops').$type<OpCall[]>().notNull(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  table => [primaryKey({ columns: [table.courseId, table.version] })],
)

export const courseMembers = pgTable(
  'course_members',
  {
    courseId: text('course_id').notNull().references(() => courses.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull(),
    role: text('role').notNull(),
    addedAt: bigint('added_at', { mode: 'number' }).notNull(),
  },
  table => [primaryKey({ columns: [table.courseId, table.userId] }), index('course_members_user').on(table.userId)],
)

export const apiKeys = pgTable(
  'api_keys',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    /** SHA-256 of the key, hex. The key itself is shown once and never stored. */
    hash: text('hash').notNull().unique(),
    name: text('name').notNull(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
    lastUsedAt: bigint('last_used_at', { mode: 'number' }),
  },
  table => [index('api_keys_user').on(table.userId)],
)
