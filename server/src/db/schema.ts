// Database v2 normalized per-user Postgres schema.
// Every user-scoped table references users(id) with explicit delete behavior, learner state is
// normalized into per-user tables ready for row-level sync, and all timestamps use timestamptz.
import { boolean, date, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core'
import type { CourseDoc, OpCall } from '@syntax-platform/course'

export type UserRole = 'learner' | 'admin'
export type LibrarySource = 'official' | 'community' | 'authored' | 'file'
export type LessonProgressStatus = 'completed' | 'in_progress'

export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey(),
    /** Public maker name, null until the user chooses one. */
    displayName: text('display_name'),
    /** Opaque public profile id so the Clerk user id is never exposed publicly. */
    publicId: text('public_id'),
    role: text('role').$type<UserRole>().notNull().default('learner'),
    /** Gives everything this account makes the official check. Only an admin writes it (setOfficial). */
    official: boolean('official').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  table => [uniqueIndex('users_public_id').on(table.publicId)],
)

export const courses = pgTable(
  'courses',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    requestId: text('request_id'),
    document: jsonb('document').$type<CourseDoc>().notNull(),
    version: integer('version').notNull(),
    /** Who else may open it with the link: none, viewer, commenter or editor. */
    linkAccess: text('link_access').notNull().default('none'),
    removedAt: timestamp('removed_at', { withTimezone: true, mode: 'date' }),
    listed: boolean('listed').notNull().default(false),
    publishedVersion: integer('published_version'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  table => [
    index('courses_owner').on(table.ownerId),
    index('courses_owner_listed').on(table.ownerId, table.listed, table.removedAt),
    uniqueIndex('courses_request').on(table.ownerId, table.requestId),
  ],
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
    publishedAt: timestamp('published_at', { withTimezone: true, mode: 'date' }).notNull(),
    publishedBy: text('published_by').references(() => users.id, { onDelete: 'set null' }),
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
    actorId: text('actor_id').references(() => users.id, { onDelete: 'set null' }),
    connectionId: text('connection_id'),
    runId: text('run_id'),
    requestId: text('request_id'),
    undoneVersions: integer('undone_versions').array(),
    /** One line saying what the change does, from its sender. */
    summary: text('summary'),
    ops: jsonb('ops').$type<OpCall[]>().notNull(),
    inverseOps: jsonb('inverse_ops').$type<OpCall[]>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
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
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    connectionId: text('connection_id'),
    aiName: text('ai_name'),
    job: text('job'),
    /** working, finished or stopped. */
    status: text('status').notNull(),
    line: text('line'),
    courseId: text('course_id'),
    lessonId: text('lesson_id'),
    pageId: text('page_id'),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'date' }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }),
    endedAt: timestamp('ended_at', { withTimezone: true, mode: 'date' }),
  },
  table => [
    index('runs_connection_status').on(table.connectionId, table.status),
    index('runs_user_started').on(table.userId, table.startedAt),
    index('runs_course_started').on(table.courseId, table.startedAt),
  ],
)

export const courseMembers = pgTable(
  'course_members',
  {
    courseId: text('course_id').notNull().references(() => courses.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').notNull(),
    addedAt: timestamp('added_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  table => [primaryKey({ columns: [table.courseId, table.userId] }), index('course_members_user').on(table.userId)],
)

/** AI apps (MCP clients, the CLI) that registered themselves (OAuth dynamic client registration). */
export const oauthClients = pgTable('oauth_clients', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  redirectUris: jsonb('redirect_uris').$type<string[]>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
})

/** A person's approval of one AI app: shown to them as a connection, revocable. */
export const aiConnections = pgTable(
  'ai_connections',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    clientId: text('client_id').notNull().references(() => oauthClients.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true, mode: 'date' }),
    /** The last call the AI itself made: survives server restarts for presence. */
    lastAiCallAt: timestamp('last_ai_call_at', { withTimezone: true, mode: 'date' }),
    revokedAt: timestamp('revoked_at', { withTimezone: true, mode: 'date' }),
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
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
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

/** Every learner row as it was before migration 0013, kept until Stable has run on v2 for a while. Nothing reads it. */
export const learnerProgressV1 = pgTable('learner_progress_v1', {
  userId: text('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
})

/** Per-user UI preferences, Home board layout, first lesson day, and sync timestamps. */
export const userPreferences = pgTable('user_preferences', {
  userId: text('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  theme: text('theme').$type<'system' | 'light' | 'dark'>(),
  soundOn: boolean('sound_on'),
  homeLayout: jsonb('home_layout').$type<Record<string, unknown> | null>(),
  logoClickTarget: text('logo_click_target').$type<'home' | 'library'>(),
  showSema: boolean('show_sema'),
  semaShape: text('sema_shape'),
  semaTail: text('sema_tail'),
  semaExpression: text('sema_expression'),
  firstLessonDay: date('first_lesson_day', { mode: 'string' }),
  prefsUpdatedAt: timestamp('prefs_updated_at', { withTimezone: true, mode: 'date' }),
  progressUpdatedAt: timestamp('progress_updated_at', { withTimezone: true, mode: 'date' }),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
})

/** Per-user Library entries with stable order and soft-delete tombstones for row-level sync. */
export const userLibrary = pgTable(
  'user_library',
  {
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    courseId: text('course_id').notNull(),
    source: text('source').$type<LibrarySource>().notNull().default('official'),
    position: integer('position').notNull().default(0),
    addedAt: timestamp('added_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    removedAt: timestamp('removed_at', { withTimezone: true, mode: 'date' }),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  table => [primaryKey({ columns: [table.userId, table.courseId] })],
)

/** Per-user course-level recency and finish timestamps (kept even before opening a lesson). */
export const courseProgress = pgTable(
  'course_progress',
  {
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    courseId: text('course_id').notNull(),
    lastOpenedLessonId: text('last_opened_lesson_id'),
    lastOpenedAt: timestamp('last_opened_at', { withTimezone: true, mode: 'date' }),
    lastPlayedAt: timestamp('last_played_at', { withTimezone: true, mode: 'date' }),
    finishedAt: timestamp('finished_at', { withTimezone: true, mode: 'date' }),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  table => [primaryKey({ columns: [table.userId, table.courseId] })],
)

/** Per-user, per-lesson completion and in-progress state, ready for row-level sync. */
export const lessonProgress = pgTable(
  'lesson_progress',
  {
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    courseId: text('course_id').notNull(),
    lessonId: text('lesson_id').notNull(),
    status: text('status').$type<LessonProgressStatus>().notNull().default('in_progress'),
    completedAt: timestamp('completed_at', { withTimezone: true, mode: 'date' }),
    lastOpenedAt: timestamp('last_opened_at', { withTimezone: true, mode: 'date' }),
    lastPlayedAt: timestamp('last_played_at', { withTimezone: true, mode: 'date' }),
    draft: jsonb('draft'),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  table => [primaryKey({ columns: [table.userId, table.courseId, table.lessonId] })],
)

/** Per-user daily lesson finish diary for streaks and activity history. */
export const lessonActivity = pgTable(
  'lesson_activity',
  {
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    courseId: text('course_id').notNull(),
    lessonId: text('lesson_id').notNull(),
    localDay: date('local_day', { mode: 'string' }).notNull(),
    finishedAt: timestamp('finished_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  table => [primaryKey({ columns: [table.userId, table.courseId, table.lessonId, table.localDay] })],
)

export const problemReports = pgTable('problem_reports', {
  id: text('id').primaryKey(),
  received: timestamp('received', { withTimezone: true, mode: 'date' }).notNull(),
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
    /** asked, publish_asked, publish_closed, publish_allowed or unpublished. */
    kind: text('kind').notNull(),
    actorKind: text('actor_kind').notNull(),
    actorId: text('actor_id').references(() => users.id, { onDelete: 'set null' }),
    connectionId: text('connection_id'),
    runId: text('run_id'),
    /** The course version the note is about. */
    version: integer('version').notNull(),
    text: text('text'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  table => [index('course_notes_course').on(table.courseId, table.createdAt), index('course_notes_run').on(table.runId)],
)
