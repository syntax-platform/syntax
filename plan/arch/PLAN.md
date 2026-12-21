# The plan (v2): clean data layer, course boundary, and server progress readiness

Written 2026-12-21 from [MAP.md](MAP.md) on `origin/feat/mcp-core` (`bbed03012`), continuing decision N101 and aligning with [HOSTING.md](HOSTING.md) and BASE's `plan/blueprints/mcp-extension.md`.

## What already landed from v1 (N101)

- `src/site/core/storage/saved.ts`: single registry of all 59 browser storage keys and families, enforced by `saved.test.ts`.
- `packages/course/src/actions.ts`: typed action definitions, input/answer schemas and error codes.
- `server/src/door.ts`: single schema-validated and role-checked door for course actions.
- `src/site/core/server.ts`: single typed client (`callAction` / `callServer`) on the website.
- `courses/starters/unit-circle.syntax`: starter course moved out of TypeScript into a real `.syntax` file.

## What v2 fixes, in four tested slices

Each slice gets its own blueprint in `plan/blueprints/` before or with its kept code, its own commit, `npx tsc -b`, affected unit tests, and a full `npm test` + `npm run build` at the end. Saved learner progress is never lost: every existing storage key stays readable with lossless migration. Profile and the Profile menu are never restyled or broken.

### Slice 1: Unify progress, recency, finished lessons and course metadata (`course-progress-model`)

- Add `lastPlayedAt: number | null` to `SiteCourseProgress`, distinct from `lastOpenedAt` (viewing a course page) and `addedAt` (adding to Library).
- Persist optional `createdAt` and `origin` (`'ai' | 'you' | 'community' | 'syntax'`) on course records and expose them directly on `SiteCourse` with lossless fallback for existing saved records.
- Centralize course progress status derivation (`deriveCourseStatus`: `'not-started' | 'in-progress' | 'finished'`) and activity/progress reads behind one authoritative module (`src/site/courses/progressModel.ts`) so `finishedLessons.ts`, `libraryModel.ts`, `homeData.ts`, and `SiteApp.tsx` never disagree.
- Separate viewing a course (`recordCourseViewed`) from playing a lesson (`recordCourseLessonPlayed`), while keeping `recordCourseProgressOpened` backwards compatible (with `lessonId` setting both `lastPlayedAt` and `lastOpenedAt`; without `lessonId` setting only `lastOpenedAt`).
- Surface newly AI-made courses first in Library using `origin` and `createdAt` / `addedAt` instead of regex-matching `author`.

### Slice 2: Clean course and extension storage boundary (`course-storage-boundary`)

- Add typed course and tool selectors (`readInstalledCourses`, `readInstalledTools`, `findInstalledCourseById`, `findInstalledCourseByServerId`, `hasInstalledCourse`, `resolveCourseDocument`) in `src/site/courses/courseStore.ts` (re-exported from `src/site/courses/index.ts`).
- Make the official-course document override explicit in `resolveCourseDocument` instead of hidden inside `extensionToSiteCourse`.
- Update `Home`, `Library`, `Create`, and `AI` (`library/yours.ts`, `library/lessonOrigin.ts`, `CreateApp.tsx`, `create/flow/CourseFlow.tsx`, `create/space/createClient.ts`, `ai/openPlace.ts`, `ai/serverSource.ts`) to use the typed selectors and `SiteCourse` fields rather than touching raw `SiteExtensionRecord` arrays.

### Slice 3: Untangle Create, AI and `SiteApp.tsx` sprawl (`create-and-shell-cleanup`)

- Audit all 66 files in `src/site/create/` and 16 in `src/site/ai/`, verify live vs dead modules with reference checks and tests, and remove genuinely dead files.
- Consolidate duplicate server/live-room plumbing where safe behind `core/server.ts` and `ai/liveRoom.ts`.
- Extract lazy page registry / preloading (`src/site/shell/lazyPages.ts`) and route-progress side effects (`src/site/shell/useRouteProgress.ts`) out of the 1,172-line `src/site/SiteApp.tsx`, keeping routing, Profile and ProfileMenu behavior identical.

### Slice 4: Server data layer and progress sync readiness (`server-progress-sync`)

- Add Postgres/PGlite schema and SQL migration for:
  - `learner_progress` (per `user_id` + `course_id`: `completed_lesson_ids`, `last_opened_lesson_id`, `last_opened_at`, `last_played_at`, `finished_at`, `updated_at`),
  - `learner_activity` (per `user_id` + `course_id` + `lesson_id` + `local_day` finish diary),
  - `last_ai_call_at` on `ai_connections` for stateless MCP presence aligned with BASE's `plan/blueprints/mcp-extension.md`.
- Implement `server/src/progress.ts` (read, lossless monotonic merge, delete) and HTTP routes (`/api/progress`) in `server/src/app.ts`, plus `touchAiCall` for `last_ai_call_at`.
- Prove every path with server tests on PGlite so the website can move off Clerk's 8 KB `unsafeMetadata` ceiling cleanly once the server is hosted on Railway ([HOSTING.md](HOSTING.md)).
