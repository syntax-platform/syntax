# Database v2: Normalized Per-User Schema and Server Hardening

## Why this change exists

Syntax's first Postgres schema grew one feature at a time:

- User identity lived in loose `text` columns (`owner_id`, `user_id`, `published_by`, `actor_id`) across eight tables with no parent `users` table and no foreign keys. The `makers` table only existed for users who chose a public maker name.
- All learner state (course progress, lesson completions, activity diary, official library list, and UI preferences) was stuffed into one row per user in `learner_progress` across four JSONB columns. Every sync rewrote the whole blob, individual lessons or courses could not be queried or indexed in SQL, and row-level conflict resolution was impossible.
- Every timestamp across all tables was stored as an unreadable `bigint` millisecond integer instead of native Postgres `timestamptz`.
- Account deletion had no database-level cascade path to guarantee that a deleted user's private rows were removed cleanly.

Database v2 fixes the relational foundation while keeping 100% of existing HTTP/JSON API shapes and 100% of stored production data intact.

## Schema design

### 1. Parent `users` table (replaces `makers`)

`users` is the single parent row for every authenticated Clerk account that interacts with Syntax:

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `text` PK | Clerk user ID (`sub`). |
| `display_name` | `text` | Public maker name, nullable until the user chooses one. |
| `public_id` | `text` UNIQUE | Opaque public profile ID (SHA-256 base64url prefix of `id`). |
| `role` | `text` NOT NULL DEFAULT `'learner'` | `'learner'` or `'admin'`. |
| `official` | `boolean` NOT NULL DEFAULT `false` | Official check mark, set only by admins. |
| `created_at` | `timestamptz` NOT NULL DEFAULT `now()` | Account creation time on this server. |
| `updated_at` | `timestamptz` NOT NULL DEFAULT `now()` | Last update time. |

Keeping `display_name` nullable preserves existing maker semantics: a user can sign in, learn, and draft courses without a public maker profile, and only appears as a maker once they set `display_name`.

An `ensureUser(db, userId)` helper runs transparently on every authenticated HTTP and MCP interaction (and before member additions or direct server writes), inserting the `users` row with `ON CONFLICT DO NOTHING` so foreign keys never fail for newly signed-in accounts.

### 2. Normalized learner tables (replaces `learner_progress`)

Every field from `learner_progress` (`progress`, `activity`, `library`, `preferences`, `first_lesson_day`, `updated_at`) is decomposed into five normalized per-user tables with zero dropped fields:

- **`user_preferences`** (PK `user_id` -> `users(id) ON DELETE CASCADE`)
  - Typed columns for every preference field: `theme`, `sound_on`, `logo_click_target`, `show_sema`, `sema_shape`, `sema_tail`, `sema_expression`, `home_layout` (`jsonb`), `first_lesson_day` (`date`), `prefs_updated_at` (`timestamptz`), `progress_updated_at` (`timestamptz`), and `updated_at` (`timestamptz`).
  - Keeping `prefs_updated_at` separate from `progress_updated_at` preserves last-write-wins preference conflict resolution independently from lesson progress syncs.
- **`user_library`** (PK `(user_id, course_id)`, FK `user_id` -> `users(id) ON DELETE CASCADE`)
  - Columns: `source` (`'official' | 'community' | 'authored' | 'file'`, default `'official'`), `position` (`integer`, preserves list order), `added_at` (`timestamptz`), `removed_at` (`timestamptz`, nullable tombstone), `updated_at` (`timestamptz`).
  - `course_id` is intentionally not a foreign key to `courses(id)` because official built-in courses (such as `sample-orbits-and-gravity`) ship in the catalog rather than the user-authored `courses` table.
- **`course_progress`** (PK `(user_id, course_id)`, FK `user_id` -> `users(id) ON DELETE CASCADE`)
  - Preserves course-level progress state even when a learner has viewed a course overview before opening any lesson: `last_opened_lesson_id`, `last_opened_at` (`timestamptz`), `last_played_at` (`timestamptz`), `finished_at` (`timestamptz`), `updated_at` (`timestamptz`).
- **`lesson_progress`** (PK `(user_id, course_id, lesson_id)`, FK `user_id` -> `users(id) ON DELETE CASCADE`)
  - Columns: `status` (`'completed' | 'in_progress'`), `completed_at` (`timestamptz`), `last_opened_at` (`timestamptz`), `last_played_at` (`timestamptz`), `draft` (`jsonb`, nullable, ready for per-lesson in-progress drafts), `updated_at` (`timestamptz`).
- **`lesson_activity`** (PK `(user_id, course_id, lesson_id, local_day)`, FK `user_id` -> `users(id) ON DELETE CASCADE`)
  - Columns: `local_day` (`date`), `finished_at` (`timestamptz`).

Each of these tables is read by `user_id`, which its primary key already starts with, so none has another index.

### 3. Preparing for future offline-first sync

This schema is designed so Syntax can later adopt a row-level sync engine (such as ElectricSQL, Zero, PowerSync, or IndexedDB row sync) without another breaking database migration or any UI rewrite today:

- Every learner-owned table is scoped by `user_id`, has a deterministic composite primary key, and carries `updated_at timestamptz` for incremental replication and row-level conflict resolution.
- `user_library` uses `removed_at timestamptz` soft-delete tombstones so removals propagate cleanly across offline devices without resurrecting deleted entries.
- `lesson_progress` models each lesson independently (with an optional `draft` column) so finishing lesson 1 on a phone and lesson 2 on a desktop merge at the row level instead of racing on a single course or account JSONB blob.
- Today's `GET /api/progress`, `POST /api/progress`, and `DELETE /api/progress` endpoints read and write these normalized tables inside a transaction and return the exact same JSON shape existing web clients expect.

### 4. Foreign keys and account deletion

Every user-scoped table references `users(id)` with explicit delete behavior:

| Table | Column | Foreign key rule | Reason |
| --- | --- | --- | --- |
| `courses` | `owner_id` | `ON DELETE CASCADE` | Deleting an account removes its authored courses (which cascades `course_changes`, `course_members`, and `course_notes` for those courses). |
| `course_members` | `user_id` | `ON DELETE CASCADE` | Removes memberships in other people's courses. |
| `runs` | `user_id` | `ON DELETE CASCADE` | Removes the user's AI run records. |
| `ai_connections` | `user_id` | `ON DELETE CASCADE` | Removes AI connections (which cascades `oauth_tokens`). |
| `user_preferences` | `user_id` | `ON DELETE CASCADE` | Removes preferences and recency metadata. |
| `user_library` | `user_id` | `ON DELETE CASCADE` | Removes saved library rows. |
| `course_progress` | `user_id` | `ON DELETE CASCADE` | Removes course-level progress rows. |
| `lesson_progress` | `user_id` | `ON DELETE CASCADE` | Removes per-lesson progress rows. |
| `lesson_activity` | `user_id` | `ON DELETE CASCADE` | Removes finish diary rows. |
| `releases` | `published_by` | `ON DELETE SET NULL` | Account deletion first deletes the releases of the person's own courses. |
| `course_changes` | `actor_id` | `ON DELETE SET NULL` | Preserves another owner's shared course change history if a collaborator deletes their account. |
| `course_notes` | `actor_id` | `ON DELETE SET NULL` | Preserves another owner's shared course session history if a collaborator deletes their account. |

Account deletion (`DELETE /api/account`, action `delete_account`) revokes active AI connections (emitting `connection_revoked` and `access` events for live rooms) and deletes the single `users` row, letting Postgres foreign key cascades clean up every owned child row atomically.

### 5. Native `timestamptz` across all tables

All 18 existing `bigint` millisecond columns across `courses`, `releases`, `course_changes`, `runs`, `course_members`, `oauth_clients`, `ai_connections`, `oauth_tokens`, `problem_reports`, `course_notes`, and `learner_progress` convert to Postgres `timestamptz`. Existing rows convert losslessly via exact millisecond arithmetic:

```sql
to_timestamp((col / 1000)::double precision) + ((col % 1000) * interval '1 millisecond')
```

Server query helpers convert `Date` values back to epoch-millisecond numbers when serializing HTTP, WebSocket, and MCP responses, preserving 100% API compatibility.

## Lossless SQL migration (`0013_database_v2.sql`)

The migration runs in one transaction: all of it or none.

1. **Lock** every table it moves. The old server is still running, and a save it commits halfway through would be lost.
2. Create `users`, copy `makers` into it, then add every user id found in any other table.
3. Create the five learner tables and fill them from `learner_progress`.
4. Allow empty authors on `releases`, `course_changes` and `course_notes`, convert the other 17 time columns, and add the foreign keys.
5. Drop `makers`. Rename `learner_progress` to `learner_progress_v1` and leave its rows as they were.

**One odd value never stops the server.** A fractional time is cut to the millisecond. An impossible day, a time no browser can hold or a value of the wrong type becomes empty. The original row is still in `learner_progress_v1`, which a later migration drops once Stable has run on v2 for a few weeks. Clearing progress or deleting the account removes that row too.

**The way back** is `server/drizzle/down/0013_database_v2.sql`; `docs/running/railway.md` says when and how. The tests go to v2, back and to v2 again, and compare every table, column, index and row.

## How a progress sync behaves

- A browser sends everything it has. The server writes only what changed, so a replay or a retry after a timeout changes no rows.
- One learner's syncs take turns, first inside the server and then in Postgres. A queue of them never holds the database connections other learners need.
- A lesson that course order still locks is left out and named in `locked`; everything else is saved. Refusing the whole sync, as v2 first did, stopped that device from ever syncing again.
- `since` is the `updatedAt` of the last answer the device applied. With it, Library courses another device added or removed after that stay so. Without it, the device's list replaces the account's.
- Times are capped at the server's clock, so a device with a fast clock cannot win every later merge.

## P0 server fixes included in this branch

1. **MCP progress security isolation**:
   - Introduce `httpOnly: true` on `Action` in `packages/course/src/actions.ts` for browser/account-only actions (`read_progress`, `sync_progress`, `clear_progress`, `delete_account`), distinct from `appOnly: true` (MCP App course-card tools: `person_edit`, `allow_publish`, `take_back`).
   - Exclude all `httpOnly` actions from `TOOLS` and `CallTool` in `server/src/mcp.ts` regardless of whether the host declares card capabilities.
   - Enforce `caller?.via === 'clerk'` for `httpOnly` actions in `server/src/door.ts` so no OAuth connection can bypass the check even if an actor object were forged.
2. **MCP Course Window UI in Railway Docker image**:
   - Build `dist/mcp-app/course-window-1.html` (`npm run build:mcp-app`) in the root `Dockerfile` builder stage and copy it to `/app/dist/mcp-app/course-window-1.html` in the runner stage, matching `DEFAULT_APP_HTML_PATH` in `server/src/mcp.ts`.
3. **Server-level lesson lock enforcement**:
   - Define one pure progression helper in `packages/course/src/progression.ts` (`lessonPrerequisite`, `isLessonUnlocked`, `getCourseLessonLocks`, `findLockedLessonViolation`), shared by `packages/course/`, `server/`, and `src/site/course/courseReading.ts`.
   - Lesson 1 is unlocked by default; each later lesson opens once the nearest preceding non-empty lesson is finished, unless the course declares `freeOrder: true`, the caller is the course owner/editor, or the lesson was already completed historically.
   - Enforce lesson locks on the server across `POST /api/progress` (`sync_progress`), `GET /api/courses/:id/lessons/:lessonId` (for non-author browser viewers), `GET /api/published/course/:id/lessons/:lessonId`, and expose `GET /api/courses/:id/locks`, refusing locked lessons with HTTP `403` and `{ code: 'lesson_locked', courseId, lessonId, prerequisite }` (a sync leaves them out instead).
4. **Railway Postgres backup and restore runbook**:
   - Document automated Railway backup configuration, restore verification steps, and optional off-site backup workflow in `docs/running/railway.md`.
