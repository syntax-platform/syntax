# Syntax Create and MCP data layer

Layer 2 of [../design/create-and-mcp.md](../design/create-and-mcp.md). Builds on N64, N81, N101, N116, N122, N130 and N149. Everything the MCP (`server/src/mcp.ts`) and Create (`src/site/create/`, `src/site/ai/`, Profile) need from the course server, in the simplest shape with one home per fact and zero polling.

## One home for each fact

| Fact | Home | Notes |
|---|---|---|
| Account | Clerk (`sub`) | Public identity is `makers.public_id` (16-char base64url SHA-256 of `userId`); Clerk `sub` is never public. |
| Maker name and official check | `makers` (`user_id`, `public_id`, `display_name`, `official`) | Always read from `courses.owner_id`, never `document.author`. Only an admin (`SYNTAX_ADMIN_USER_IDS`) sets `official`. `"Syntax"` is reserved for official accounts. |
| Course draft | `courses` (`id`, `owner_id`, `document`, `version`, `link_access`, `removed_at`, `listed`, `published_version`, `request_id`, `created_at`, `updated_at`) | One checked document per course; short id unique per owner. |
| Published release | `releases` (`doc_type`, `doc_id`, `number`, `version`, `document`, `note`, `published_at`, `published_by`) | Numbered snapshots. `courses.listed` controls public visibility; unpublishing sets `listed = false` without deleting release history. |
| Change | `course_changes` (`course_id`, `version`, `kind`, `undoes`, `actor_kind`, `actor_id`, `connection_id`, `run_id`, `request_id`, `undone_versions`, `summary`, `ops`, `inverse_ops`, `created_at`) | Every change knows its account, connection (null for a person) and run. |
| Connection | `oauth_clients`, `ai_connections`, `oauth_tokens` | OAuth 2.1 with PKCE. Revoking deletes all tokens, stops active runs and emits `connection_revoked`. |
| Run | `runs` (`id`, `user_id`, `connection_id`, `ai_name`, `job`, `status`, `line`, `course_id`, `lesson_id`, `page_id`, `started_at`, `updated_at`, `ended_at`) | `status` is `working`, `finished` or `stopped`. Tracks which course, lesson and page the AI is touching. |
| Library | Clerk `syntaxCloudV1.library` (official ids) + `courses` (made) + `syntax.site.extensions.v1` (device cache) | Learner progress stays in its existing browser keys (`saved.ts`). |

## What is deleted first

1. **`courses.published_document` column** (migration `0007_drop_published_document.sql`): dead duplicate of `releases.document`, written on publish and never read. Removing it eliminates drift between draft and release copies and trims `courses` rows.
2. **Whole-document reads in `listCourses`**: `listCourses` previously fetched every `courses.document` JSONB row just to read `name`, `description` and `lessons.length`. It now projects only those fields in SQL so 200-course accounts list quickly.

Status of items from the older `mcp-data-layer.md`: items 1 to 8 are already done; item 9 (website 409 conflict recovery in `src/site/courses/serverCourses.ts`) is finished here; item 10 (deployment) and item 11 (`/mcp`) belong to later layers.

## Actions (`packages/course/src/actions.ts`, `server/src/door.ts`)

The 12 AI-visible actions stay the same and the tool list stays under 6.6 KB (`server/test/door.test.ts`):

- **`list_courses`** answer adds `status: 'draft' | 'published'` (from `listed`) and `lastAi: string | null` (the `aiName` of the latest AI change on the course, or null) to each course item.
- **`read_course`** answer adds `status: 'draft' | 'published'` and `maker: Maker | null` (always from the owner's account, never `document.author`).
- **`Change.actor`** adds optional `connectionId?: string` and `aiName?: string`.
- **Revocation guard**: inside `commit` and `createCourse`, if `actor.connectionId` is set, the transaction verifies the connection is still active (`revoked_at IS NULL`); a revoked connection is refused with `401 not_signed_in` even if its request was already queued.
- **Automatic run place**: `createCourse` and `applyCourseOps` with `actor.runId` record the run's `courseId`, inferred `lessonId` and `pageId` (from the ops when present), `updatedAt`, and emit a live `run` event.

## HTTP routes (`server/src/app.ts`)

All refusals use `{ code, error }` with codes from `ERROR_CODES`. Routes marked "person only" refuse any AI or CLI connection with `403 not_allowed`.

| Route | Gate | Request / Answer |
|---|---|---|
| `GET /api/maker` | person only | `{ id, displayName, official }` (`id` is the public maker id). |
| `PUT /api/maker` | person only | `{ displayName }` -> `{ id, displayName, official }`. |
| `PUT /api/makers/:userId/official` | admin person | `{ official: boolean }` -> `{ maker }`. |
| `GET /api/makers/:makerId` | public | `{ maker: { id, name, official }, courses: [{ id, name, description, lessons, picture, colour, subject, number, publishedAt }] }`. Lists only `listed = true` and `removed_at IS NULL`, read from the latest release document. |
| `POST /api/courses/:id/publish` | owner, person only | `{ note? }` -> `{ number, publishedVersion }`. Emits live `published`. |
| `POST /api/courses/:id/unpublish` | owner, person only | Sets `listed = false` (keeps releases). Returns `{ ok: true }`. Emits live `unpublished`. |
| `DELETE /api/courses/:id` | owner, person only | Soft-removes to Removed for 30 days (`removed_at = now`). Returns `{ ok: true }`. Emits live `access` (drops rooms). |
| `POST /api/courses/:id/restore` | owner, person only | Restores within 30 days -> `{ id }`. |
| `GET /api/removed` | signed in | Owner's removed courses from the last 30 days. |
| `GET /api/runs` | signed in | Account's recent runs across courses (`?status=working` optional) -> `{ runs: RunSummary[] }`. |
| `GET /api/courses/:id/runs` | viewer | Course's runs newest first -> `{ runs: RunSummary[] }`. |
| `PUT /api/courses/:id/runs/:runId` | editor (starter) | `{ status?: 'working' \| 'finished' \| 'stopped', summary?, job?, lessonId?, pageId? }` -> `{ ok: true }`. Emits live `run`. |
| `GET /api/connections` | person only | `{ connections: [{ id, name, allowedAt, lastUsedAt }] }`. |
| `DELETE /api/connections/:id` | person only | Revokes connection, deletes tokens, marks its `working` runs `stopped`, emits `run` and `connection_revoked`. Returns `{ ok: true }`. |

`RunSummary`: `{ id, actorId, actorKind, connectionId, aiName, job, status: 'working' | 'finished' | 'stopped', summary, courseId, lessonId, pageId, startedAt, updatedAt, endedAt }`.

Renaming a course uses the existing `edit_course` action (`course.rename`). On server boot, `recoverRuns(db)` marks any run still in `working` as `stopped` with `endedAt = now`.

## Live rooms (`/api/live`, `server/src/live.ts`)

Edits never travel over the socket; it announces committed facts only.

- **Course room** (`hello { token, courseId, since? }`):
  - `ready { clientId, version, role, people, runs }` (`runs` holds currently `working` runs on this course)
  - `change { version, kind, undoes, actor, summary, ops, createdAt }`
  - `run { run: RunSummary }`
  - `published { version, number }`
  - `unpublished {}`
  - `people { joined | moved | left }`
  - `role { role }` (null + close 4003 when access ends or course is removed)
- **Account room** (`hello { token, scope: 'account' }`):
  - `ready { clientId, runs }` (`runs` holds currently `working` runs for this account)
  - `run { run: RunSummary }`
  - `course { courseId, version, kind, status, lastAi }` (sent on create, edit, undo, redo, publish, unpublish, remove, restore)
  - `connection_revoked { connectionId }`

## Hook for `server/src/mcp.ts`

`events` in `server/src/courses.ts` emits `connection_revoked: [connectionId: string, userId: string]` immediately on `DELETE /api/connections/:id`. `mcp.ts` listens here to close active Streamable HTTP sessions for that connection, and calls `setRun(db, actor, runId, { status, courseId, lessonId, pageId, summary, job })` when a session starts, works, finishes or drops.

## App sync (`src/site/courses/serverCourses.ts`)

When saving a local edit receives `409` (`stale_version` or `conflict`), `serverCourses.ts` saves the person's local version as a new course named `"<name> (Your Copy)"` (with a free short id), replaces the original record with the newer server version, clears `pendingSave`, and logs the conflict so sync never stalls.
