// Database v2 normalized per-user Postgres schema.
// Every user-scoped table references users(id) with explicit delete behavior, learner state is
// normalized into per-user tables ready for row-level sync, and all timestamps use timestamptz.
import { sql } from 'drizzle-orm'
import { bigserial, boolean, check, customType, date, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core'
import { upgradeCourse, type CourseDoc, type OpCall } from '@syntax-platform/course'
import type { Plan } from '@syntax-platform/course/plan'
import type { TrailEvent } from '@syntax-platform/course/trail'

export type UserRole = 'learner' | 'admin'
export type LibrarySource = 'official' | 'community' | 'authored' | 'file'
export type LessonProgressStatus = 'completed' | 'in_progress'
export type ConnectionScope = 'courses' | 'admin'
export type McpChannel = 'stable' | 'beta'

/** A column that may only hold these words. Rows from before migration 0015 are left as they are. */
const oneOf = (name: string, column: AnyPgColumn, words: readonly string[]) =>
  check(name, sql`${column} in (${sql.raw(words.map(word => `'${word}'`).join(', '))})`)
/** A word out of a stored course, kept by Postgres in a column of its own so that no list has to open the whole course. */
const fromCourse = (field: string) => sql.raw(`"document" ->> '${field}'`)

const bytes = customType<{ data: Buffer }>({ dataType: () => 'bytea', fromDriver: value => Buffer.from(value as Uint8Array) })

/** A whole course. However long ago it was saved, all that reads it here gets it as it is written now. */
const course = customType<{ data: CourseDoc; driverData: unknown }>({
  dataType: () => 'jsonb',
  toDriver: value => JSON.stringify(value),
  fromDriver: value => upgradeCourse(typeof value === 'string' ? JSON.parse(value) : value).input as CourseDoc,
})

export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey(),
    /** Public maker name, null until the user chooses one. */
    displayName: text('display_name'),
    /** Opaque public profile id so the Clerk user id is never exposed publicly. */
    publicId: text('public_id'),
    /** An admin, made by an owner in the portal. Owners are named in SYNTAX_ADMIN_USER_IDS and nowhere here (admin/power.ts). */
    role: text('role').$type<UserRole>().notNull().default('learner'),
    /** Gives everything this account makes the official check. Only an admin writes it (admin/changes.ts). */
    official: boolean('official').notNull().default(false),
    /** While this is in the future the account is banned. A ban with no end is FOREVER (users.ts). */
    bannedUntil: timestamp('banned_until', { withTimezone: true, mode: 'date' }),
    banReason: text('ban_reason'),
    /** Written at most every few minutes (users.ts). */
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true, mode: 'date' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  table => [
    uniqueIndex('users_public_id').on(table.publicId),
    index('users_created').on(table.createdAt),
    index('users_last_seen').on(table.lastSeenAt),
    oneOf('users_role_known', table.role, ['learner', 'admin']),
  ],
)

/** The days, in UTC, each account was here. How many people use Syntax is counted from this. */
export const userDays = pgTable(
  'user_days',
  {
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    day: date('day', { mode: 'string' }).notNull(),
  },
  table => [primaryKey({ columns: [table.userId, table.day] }), index('user_days_day').on(table.day)],
)

export const courses = pgTable(
  'courses',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    requestId: text('request_id'),
    document: course('document').notNull(),
    name: text('name').generatedAlwaysAs(fromCourse('name')),
    version: integer('version').notNull(),
    /** Who else may open it with the link: none, viewer, commenter or editor. */
    linkAccess: text('link_access').notNull().default('none'),
    removedAt: timestamp('removed_at', { withTimezone: true, mode: 'date' }),
    listed: boolean('listed').notNull().default(false),
    publishedVersion: integer('published_version'),
    /** An admin unpublished it. Its owner still has it, and cannot publish it until an admin puts it back. */
    takenDownAt: timestamp('taken_down_at', { withTimezone: true, mode: 'date' }),
    takenDownReason: text('taken_down_reason'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  table => [
    index('courses_owner').on(table.ownerId),
    index('courses_owner_listed').on(table.ownerId, table.listed, table.removedAt),
    uniqueIndex('courses_request').on(table.ownerId, table.requestId),
    index('courses_created').on(table.createdAt),
    index('courses_updated').on(table.updatedAt),
    oneOf('courses_link_access_known', table.linkAccess, ['none', 'viewer', 'commenter', 'editor']),
  ],
)

/** The sound of a sentence (voice.ts), shared by all that say it. `id` is made from its words and the voice. Nobody's name
 *  is on it, and one that nobody asks for any more is removed. */
export const sounds = pgTable(
  'sounds',
  {
    id: text('id').primaryKey(),
    audio: bytes('audio').notNull(),
    /** When each word begins and ends, in seconds. */
    words: jsonb('words').$type<[number, number][]>().notNull(),
    /** For 30 moments a second, how loud it is and how wide the mouth is, each from 0 to 9. */
    mouth: text('mouth').notNull(),
    /** To the day. */
    askedAt: timestamp('asked_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  table => [index('sounds_asked_at').on(table.askedAt)],
)

/** What an AI planned to teach before it wrote it. It has the id of the course, which is made with the first lesson. */
export const coursePlans = pgTable(
  'course_plans',
  {
    courseId: text('course_id').primaryKey(),
    ownerId: text('owner_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    plan: jsonb('plan').$type<Plan>().notNull(),
    asked: text('asked'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  table => [index('course_plans_owner').on(table.ownerId)],
)

/** How an AI made a course (trail.ts), a row for each thing that happened. Append-only, for its owner and admins alone. */
export const courseTrail = pgTable(
  'course_trail',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    /** The plan's id, which the course takes on. Null until a plan is kept. */
    courseId: text('course_id'),
    ownerId: text('owner_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    /** Only while there is no courseId: whose plan it was. */
    connectionId: text('connection_id'),
    ai: text('ai'),
    guidance: text('guidance'),
    entry: jsonb('entry').$type<TrailEvent>().notNull(),
    /** Characters of `entry`. */
    size: integer('size').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  table => [index('course_trail_course').on(table.courseId, table.id), index('course_trail_connection').on(table.connectionId), index('course_trail_owner').on(table.ownerId)],
)

export const releases = pgTable(
  'releases',
  {
    docType: text('doc_type').notNull(),
    docId: text('doc_id').notNull().references(() => courses.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    version: integer('version').notNull(),
    document: course('document').notNull(),
    name: text('name').generatedAlwaysAs(fromCourse('name')),
    description: text('description').generatedAlwaysAs(fromCourse('description')),
    subject: text('subject').generatedAlwaysAs(sql.raw(`nullif(btrim("document" ->> 'subject'), '')`)),
    colour: text('colour').generatedAlwaysAs(fromCourse('colour')),
    picture: text('picture').generatedAlwaysAs(fromCourse('picture')),
    level: text('level').generatedAlwaysAs(fromCourse('level')),
    lessons: integer('lessons').generatedAlwaysAs(sql.raw(`jsonb_array_length(jsonb_path_query_array("document", '$.lessons[*]'))`)),
    pages: integer('pages').generatedAlwaysAs(sql.raw(`jsonb_array_length(jsonb_path_query_array("document", '$.lessons[*].pages[*]'))`)),
    note: text('note'),
    publishedAt: timestamp('published_at', { withTimezone: true, mode: 'date' }).notNull(),
    publishedBy: text('published_by').references(() => users.id, { onDelete: 'set null' }),
    /** An admin looked at this release and left it up. */
    reviewedAt: timestamp('reviewed_at', { withTimezone: true, mode: 'date' }),
  },
  table => [
    primaryKey({ columns: [table.docType, table.docId, table.number] }),
    index('releases_by_maker').on(table.publishedBy, table.publishedAt),
    index('releases_course').on(table.docId, table.number),
    index('releases_published').on(table.publishedAt),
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
    oneOf('changes_kind_known', table.kind, ['create', 'edit', 'undo', 'redo', 'remove']),
    oneOf('changes_actor_known', table.actorKind, ['person', 'ai', 'cli']),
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
    index('runs_started').on(table.startedAt),
    oneOf('runs_status_known', table.status, ['working', 'finished', 'stopped']),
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
  table => [primaryKey({ columns: [table.courseId, table.userId] }), index('course_members_user').on(table.userId), oneOf('course_members_role_known', table.role, ['viewer', 'commenter', 'editor'])],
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
    /** What the person agreed to: their own courses, or running Syntax as an admin. */
    scope: text('scope').$type<ConnectionScope>().notNull().default('courses'),
    /** Unused since v1.0.0-beta.9: there is one MCP. The column goes in a later release, as docs/running/releases.md says. */
    channel: text('channel').$type<McpChannel>().notNull().default('stable'),
  },
  table => [
    index('ai_connections_user').on(table.userId),
    index('ai_connections_client').on(table.clientId),
    oneOf('ai_connections_scope_known', table.scope, ['courses', 'admin']),
    oneOf('ai_connections_channel_known', table.channel, ['stable', 'beta']),
  ],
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
  table => [
    index('oauth_tokens_connection').on(table.connectionId),
    index('oauth_tokens_expires').on(table.expiresAt),
    oneOf('oauth_tokens_kind_known', table.kind, ['code', 'access', 'refresh']),
  ],
)

export interface StoredCourseProgress {
  completedLessonIds: string[]
  lastOpenedLessonId?: string | null
  lastOpenedAt?: number | null
  lastPlayedAt?: number | null
  finishedAt?: number | null
  clearedAt?: number | null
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
    questionSide?: 'left' | 'top' | 'right'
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
  questionSide: text('question_side').$type<'left' | 'top' | 'right'>(),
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
  table => [
    primaryKey({ columns: [table.userId, table.courseId] }),
    index('user_library_course').on(table.courseId),
    oneOf('user_library_source_known', table.source, ['official', 'community', 'authored', 'file']),
  ],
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
    clearedAt: timestamp('cleared_at', { withTimezone: true, mode: 'date' }),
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
  table => [
    primaryKey({ columns: [table.userId, table.courseId, table.lessonId] }),
    oneOf('lesson_progress_status_known', table.status, ['completed', 'in_progress']),
  ],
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
  table => [
    primaryKey({ columns: [table.userId, table.courseId, table.lessonId, table.localDay] }),
    index('lesson_activity_finished').on(table.finishedAt),
    index('lesson_activity_course').on(table.courseId, table.finishedAt),
  ],
)

export const problemReports = pgTable('problem_reports', {
  id: text('id').primaryKey(),
  received: timestamp('received', { withTimezone: true, mode: 'date' }).notNull(),
  kind: text('kind').notNull(),
  body: jsonb('body').notNull(),
  /** An admin dealt with it. */
  doneAt: timestamp('done_at', { withTimezone: true, mode: 'date' }),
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
