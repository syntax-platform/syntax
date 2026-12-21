# Server learner progress and stateless AI call tracking

Blueprint for Slice 4 of `arch/data-layer-v2`.

## What this part is for, and not for

- **For:** Moving learner progress, finish activity, first-lesson day, and official Library list off Clerk's 8 KB `unsafeMetadata` ceiling onto the Postgres course server (`learner_progress` table), exposed through the same typed action catalogue (`packages/course/src/actions.ts`), server door (`server/src/door.ts`), and website client (`src/site/core/server.ts`).
- **For:** Persisting `last_ai_call_at` on `ai_connections` (`0010_ai_calls.sql`) so AI presence survives server restarts cleanly without breaking existing session-presence tests.
- **Not for:** Exposing learner progress to AI connections over MCP (both actions are `appOnly: true` and strictly person-only inside `server/src/door.ts`, adding zero bytes to the AI MCP tool list).
- **Not for:** Removing Clerk fallback sync when no course server is configured in a build (`clerkSync.ts` keeps working for offline/serverless deployments, and `serverProgressSync.ts` syncs directly with the course server whenever `serverUrl()` is configured).

## Database schema and migrations

1. `server/drizzle/0010_ai_calls.sql` (brought forward from carried MCP work)
   - `ALTER TABLE "ai_connections" ADD COLUMN "last_ai_call_at" bigint;`
2. `server/drizzle/0011_learner_progress.sql` and `0012_learner_preferences.sql`
   - Creates `learner_progress`:
     - `user_id text PRIMARY KEY`
     - `progress jsonb NOT NULL DEFAULT '{}'::jsonb`
     - `activity jsonb NOT NULL DEFAULT '[]'::jsonb`
     - `library jsonb NOT NULL DEFAULT '[]'::jsonb`
     - `preferences jsonb NOT NULL DEFAULT '{}'::jsonb` (theme, soundOn, Home board layout, site prefs, updatedAt)
     - `first_lesson_day text`
     - `updated_at bigint NOT NULL`
   - `syncLearnerProgress` runs inside a Postgres transaction guarded by `pg_advisory_xact_lock` per user so simultaneous syncs across devices never lose finishes or overwrite newer preferences.
   - `ClerkAccountBridge` (`src/site/core/auth/clerkAuth.tsx`) syncs directly to Postgres via `syncProgressWithServer()` whenever `serverUrl()` is configured (migrating any legacy Clerk `syntaxCloudV1` once losslessly on first sign-in), keeping Clerk metadata only as an offline fallback when no server exists.
3. `server/src/db/schema.ts`
   - Add `lastAiCallAt` column to `aiConnections`.
   - Add `learnerProgress` table definition.

## Files and exports

1. `packages/course/src/actions.ts` and `packages/course/directions/tools.md` (regenerated via `npm run directions`)
   - Three `appOnly: true` actions (`gate: 'signed-in'`):
     - `read_progress`: `GET /api/progress` -> `{ progress, activity, library, preferences, firstLessonDay, updatedAt }`
     - `sync_progress`: `POST /api/progress` -> merges incoming `{ progress, activity, library, preferences, firstLessonDay }` and returns the merged snapshot.
     - `clear_progress`: `DELETE /api/progress` -> clears all stored progress and preferences for the signed-in learner and returns `{ ok: true }`.
   - Fix stale regex `/ask_to_publish/` -> `/publish_course/` in `packages/course/test/directions.test.ts`.
2. `server/src/progress.ts`
   - `readLearnerProgress(db, userId)`
   - `syncLearnerProgress(db, userId, incoming)` (idempotent lossless merge: union of `completedLessonIds`, latest `lastOpenedAt`/`lastPlayedAt`, earliest `finishedAt`, deduplicated `activity` records by `(courseId, lessonId, localDay)`, union of `library` ids, earliest `firstLessonDay`, newer-timestamp-wins `preferences`).
   - `clearLearnerProgress(db, userId)`
3. `server/src/door.ts` and `server/src/app.ts`
   - Wire `read_progress`, `sync_progress`, and `clear_progress` in `WORK` (refusing non-person actors with 403 `not_allowed`) and mount all three through `act(...)` in `app.ts`.
4. `server/src/presence.ts` and `server/src/oauth.ts`
   - Persist `lastAiCallAt` to `ai_connections` on AI tool calls (throttled to every 30s) and fall back to the stored `lastAiCallAt` in `lastCallAt(id, stored)` across restarts while keeping `sessionOpened`, `sessionClosed`, and `connectedSince` intact.
5. `src/site/core/sync/serverProgressSync.ts`, `src/site/core/storage/saved.ts`, `src/site/core/query/queryClient.tsx`, and `src/site/core/auth/clerkAuth.tsx`
   - Register `syntax.prefs.updated-at.v1` (`settings` group) so a fresh device starts at `updatedAt: 0` and never clobbers saved Postgres preferences on first sign-in.
   - `syncProgressWithServer()`: pushes local unified progress, activity, library, `firstLessonDay`, and timestamped preferences to `sync_progress` via `callAction` when `serverUrl()` is configured, merges the returned authoritative progress, activity, library, `firstLessonDay`, and preferences back locally, and emits `CLOUD_SYNC_APPLIED_EVENT` (which `SyntaxQueryProvider` mirrors into `queryKeys.serverProgress()`).
   - `clearProgressOnServer()`: calls `callAction('clear_progress', {})`.
   - `useClearProgressMutation()` in `queryClient.tsx` and `invalidateServerQueries()` on sign-out in `clerkAuth.tsx`.
6. `server/test/progress.test.ts` and `src/site/core/sync/serverProgressSync.test.ts`
   - Verify `GET /api/progress`, `POST /api/progress` lossless multi-device merge (including payloads far larger than Clerk's 8 KB ceiling), person-only enforcement (AI connection refused with 403 on read, write, and delete), `DELETE /api/progress`, `firstLessonDay` application, fresh-device preference preservation, and TanStack Query cache updates.

## Two alternatives considered

1. **Normalize progress into three separate Postgres tables (`course_progress`, `lesson_activity`, `library_items`):** Requires three queries per sync and complex multi-table transactions for a tiny per-user document. One JSONB row per user in `learner_progress` is atomic, handles hundreds of courses and years of activity cleanly, and keeps the server code small.
2. **Keep progress in Clerk `unsafeMetadata` and compress it:** Still hits Clerk's hard 8 KB limit as learners take more courses and log more days, and creates a second backend sync path separate from the course server.
