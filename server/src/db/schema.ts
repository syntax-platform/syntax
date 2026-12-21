// A course is one checked document with a version; every change to it is a row in
// course_changes with the ops that made it and the ops that undo it, so history, catch-up and undo
// all read the same log.
import { bigint, boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core'
import type { CourseDoc, OpCall } from '@syntax-platform/course'

export const courses = pgTable(
  'courses',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id').notNull(),
    requestId: text('request_id'),
    document: jsonb('document').$type<CourseDoc>().notNull(),
    version: integer('version').notNull(),
    /** Who else may open it with the link: none, viewer, commenter or editor. */
    linkAccess: text('link_access').notNull().default('none'),
    removedAt: bigint('removed_at', { mode: 'number' }),
    listed: boolean('listed').notNull().default(false),
    publishedVersion: integer('published_version'),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
    updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
  },
  table => [
    index('courses_owner').on(table.ownerId),
    index('courses_owner_listed').on(table.ownerId, table.listed, table.removedAt),
    uniqueIndex('courses_request').on(table.ownerId, table.requestId),
  ],
)

export const makers = pgTable(
  'makers',
  {
    userId: text('user_id').primaryKey(),
    publicId: text('public_id'),
    displayName: text('display_name').notNull(),
    /** Gives everything this account makes the official check. Only an admin writes it (setOfficial). */
    official: boolean('official').notNull().default(false),
  },
  table => [uniqueIndex('makers_public_id').on(table.publicId)],
)

export const releases = pgTable(
  'releases',
  {
    docType: text('doc_type').notNull(),
    docId: text('doc_id').notNull(),
    number: integer('number').notNull(),
    version: integer('version').notNull(),
    document: jsonb('document').$type<CourseDoc>().notNull(),
    note: text('note'),
    publishedAt: bigint('published_at', { mode: 'number' }).notNull(),
    publishedBy: text('published_by').notNull(),
  },
  table => [
    primaryKey({ columns: [table.docType, table.docId, table.number] }),
    index('releases_by_maker').on(table.publishedBy, table.publishedAt),
  ],
)

export const courseChanges = pgTable(
  'course_changes',
  {
    courseId: text('course_id').notNull().references(() => courses.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    /** create, edit, undo, redo or remove. */
    kind: text('kind').notNull(),
    /** For undo and redo: the version this change reverses. */
    undoes: integer('undoes'),
    actorKind: text('actor_kind').notNull(),
    actorId: text('actor_id').notNull(),
    connectionId: text('connection_id'),
    runId: text('run_id'),
    requestId: text('request_id'),
    undoneVersions: integer('undone_versions').array(),
    /** One line saying what the change does, from its sender. */
    summary: text('summary'),
    ops: jsonb('ops').$type<OpCall[]>().notNull(),
    inverseOps: jsonb('inverse_ops').$type<OpCall[]>().notNull(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  table => [
    primaryKey({ columns: [table.courseId, table.version] }),
    index('changes_run').on(table.runId),
    uniqueIndex('changes_request').on(table.courseId, table.requestId),
  ],
)

export const runs = pgTable(
  'runs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    connectionId: text('connection_id'),
    aiName: text('ai_name'),
    job: text('job'),
    /** working, finished or stopped. */
    status: text('status').notNull(),
    line: text('line'),
    courseId: text('course_id'),
    lessonId: text('lesson_id'),
    pageId: text('page_id'),
    startedAt: bigint('started_at', { mode: 'number' }).notNull(),
    updatedAt: bigint('updated_at', { mode: 'number' }),
    endedAt: bigint('ended_at', { mode: 'number' }),
  },
  table => [
    index('runs_connection_status').on(table.connectionId, table.status),
    index('runs_user_started').on(table.userId, table.startedAt),
  ],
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

/** AI apps (MCP clients, the CLI) that registered themselves (OAuth dynamic client registration). */
export const oauthClients = pgTable('oauth_clients', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  redirectUris: jsonb('redirect_uris').$type<string[]>().notNull(),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
})

/** A person's approval of one AI app: shown to them as a connection, revocable. */
export const aiConnections = pgTable(
  'ai_connections',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    clientId: text('client_id').notNull().references(() => oauthClients.id, { onDelete: 'cascade' }),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
    lastUsedAt: bigint('last_used_at', { mode: 'number' }),
    /** The last call the AI itself made: survives server restarts for presence. */
    lastAiCallAt: bigint('last_ai_call_at', { mode: 'number' }),
    revokedAt: bigint('revoked_at', { mode: 'number' }),
    /** Set when Syntax removed a connection that stopped working: the person is told until then, or until they dismiss it. */
    removedNoteUntil: timestamp('removed_note_until', { withTimezone: true, mode: 'date' }),
  },
  table => [index('ai_connections_user').on(table.userId)],
)

/** Codes, access tokens and refresh tokens of a connection, stored only as a SHA-256 hash. */
export const oauthTokens = pgTable(
  'oauth_tokens',
  {
    hash: text('hash').primaryKey(),
    connectionId: text('connection_id').notNull().references(() => aiConnections.id, { onDelete: 'cascade' }),
    /** code, access or refresh. */
    kind: text('kind').notNull(),
    expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
    /** For a code: the PKCE challenge and the redirect it was issued for. */
    codeChallenge: text('code_challenge'),
    redirectUri: text('redirect_uri'),
  },
  table => [index('oauth_tokens_connection').on(table.connectionId)],
)

export interface StoredCourseProgress {
  completedLessonIds: string[]
  lastOpenedLessonId?: string | null
  lastOpenedAt?: number | null
  lastPlayedAt?: number | null
  finishedAt?: number | null
}

export interface StoredActivityEntry {
  courseId: string
  lessonId: string
  localDay: string
}

export interface StoredLearnerPreferences {
  theme?: 'system' | 'light' | 'dark'
  soundOn?: boolean
  homeLayout?: Record<string, unknown> | null
  prefs?: {
    logoClickTarget?: 'home' | 'library'
    showSema?: boolean
    semaShape?: string
    semaTail?: string
    semaExpression?: string
  }
  updatedAt?: number | null
}

/**
 * Authoritative learner progress, finish diary, official Library list, and preferences per account.
 * Replaces Clerk's 8 KB unsafeMetadata ceiling.
 */
export const learnerProgress = pgTable('learner_progress', {
  userId: text('user_id').primaryKey(),
  progress: jsonb('progress').$type<Record<string, StoredCourseProgress>>().notNull().default({}),
  activity: jsonb('activity').$type<StoredActivityEntry[]>().notNull().default([]),
  library: jsonb('library').$type<string[]>().notNull().default([]),
  preferences: jsonb('preferences').$type<StoredLearnerPreferences>().notNull().default({}),
  firstLessonDay: text('first_lesson_day'),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
})

export const problemReports = pgTable('problem_reports', {
  id: text('id').primaryKey(),
  received: bigint('received', { mode: 'number' }).notNull(),
  kind: text('kind').notNull(),
  body: jsonb('body').notNull(),
}, table => [index('problem_reports_received').on(table.received)])

/**
 * What happened around a course that is not a change to it: what the person asked an AI for (in
 * the AI's words), an AI asking the person to publish, the person closing that ask, and unpublishing.
 * Append-only. read_session merges it with course_changes, releases and runs (blueprint mcp.md 1a).
 */
export const courseNotes = pgTable(
  'course_notes',
  {
    id: text('id').primaryKey(),
    courseId: text('course_id').notNull().references(() => courses.id, { onDelete: 'cascade' }),
    /** asked, publish_asked, publish_closed or unpublished. */
    kind: text('kind').notNull(),
    actorKind: text('actor_kind').notNull(),
    actorId: text('actor_id').notNull(),
    connectionId: text('connection_id'),
    runId: text('run_id'),
    /** The course version the note is about. */
    version: integer('version').notNull(),
    text: text('text'),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  table => [index('course_notes_course').on(table.courseId, table.createdAt), index('course_notes_run').on(table.runId)],
)
