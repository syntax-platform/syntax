# The map of Syntax's saved data (v2)

Refreshed from `origin/feat/mcp-core` at `bbed03012` on 2026-12-21, after 341 commits landed past the first data-layer pass (N101). It records where courses, progress, recency, Create/AI state, accounts, settings and server data live today, and where duplicates, legacy generations and coupling still cause friction. The plan that follows is [PLAN.md](PLAN.md).

## In one picture

Information still lives in four places:

1. **Syntax's own course files** in `courses/*.syntax` and `courses/starters/unit-circle.syntax`, loaded and checked once through `src/site/courses/realCourses.ts`.
2. **Browser storage (`localStorage`)**: 59 entries registered in `src/site/core/storage/saved.ts` (19 learning, 4 settings, 2 screen, 34 device, including 5 key families). 39 non-test source files under `src/site/` touch `localStorage` directly.
3. **Clerk `unsafeMetadata`** (`src/site/core/sync/clerkSync.ts`): syncs `progress`, `activity`, `prefs`, `theme`, `soundOn` and `library` inside one 8 KB field (6,800 byte soft limit that trims oldest diary entries, 7,200 byte hard limit that skips push). Lesson drafts (`syntax.lesson.loop.v1`) never sync.
4. **Syntax's course server** (`server/`, Postgres / PGlite via Drizzle, Hono, zod, Clerk, OAuth 2.1, MCP at `/mcp`). Holds `courses`, `makers`, `releases`, `course_changes`, `runs`, `course_members`, `oauth_clients`, `ai_connections`, `oauth_tokens`, `problem_reports` and `course_notes`. Does not yet hold learner progress or stateless `last_ai_call_at` presence.

## 1. Progress, recency, finished lessons and course metadata

Four browser keys plus one reconciler still split ownership of a learner's state:

| Key | Holds | Written by |
|---|---|---|
| `syntax.site.progress.v1` | per course: `completedLessonIds`, `lastOpenedLessonId`, `lastOpenedAt`, `finishedAt` | `src/site/courses/deviceStore.ts` |
| `syntax.home.recency.v1` | `firstLessonDay`, `lastFinished` (short-lived transition banner) | `src/site/courses/activityStore.ts` |
| `syntax.lesson-activity.v1` | finish diary (`{ courseId, lessonId, localDay }[]`) | `src/site/courses/activityStore.ts` |
| `syntax.lesson.loop.v1` | in-lesson answers, misses and place per `courseId/lessonId` | `src/site/courses/progress.ts` |

**Concrete problems found on `origin/feat/mcp-core`:**

- **Opening a course page is conflated with playing a lesson.** `SiteApp.tsx` calls `recordCourseProgressOpened(route.courseId)` when the person merely opens `/course/:id`. That sets `lastOpenedAt`, which makes both `libraryData.ts` and `homeData.ts` treat `hasOpenedLesson = lastOpenedAt !== null` as `true` and mark an unplayed course as `in-progress`. There is no separate `lastPlayedAt` field.
- **Course origin and creation time are missing from `SiteCourse`.** `SiteCourse` only has `addedAt` (from `installedAt`) and `isSample`. `Library` (`src/site/library/yours.ts`) has to join `courses` with raw `SiteExtensionRecord[]` to compute `originOf(site, record)`, and detects AI-made courses by matching `/\bAI\b/i` against `site.author` (`src/site/library/aiLessons.ts`). A newly AI-made course has no first-class `origin: 'ai'` or `createdAt` to surface it cleanly in Library.
- **Course status is re-derived in multiple places.** `getCourseState` (`libraryModel.ts`), `isCourseFinished` / `isCourseInProgress` (`homeData.ts`), `currentProgress` (`courses/index.ts`), and `finishedLessonCount` / `finishedLessonRecords` (`finishedLessons.ts`) each compute overlapping pieces of status and completion.

## 2. Course and extension storage boundary

- **Courses and tools share `syntax.site.extensions.v1`.** Every caller outside `courses/` that wants to inspect installed courses calls `readInstalledExtensions()` directly and filters or searches raw `SiteExtensionRecord` arrays (`CreateApp.tsx`, `create/flow/CourseFlow.tsx`, `create/space/createClient.ts`, `ai/openPlace.ts`, `ai/serverSource.ts`, `library/yours.ts`).
- **Hidden official-course override.** `extensionToSiteCourse` in `src/site/courses/index.ts` silently substitutes the bundled `.syntax` file whenever `syntaxCourse(record.id)` matches, overriding stored `doc`, `maker`, `author` and `quietLine`. The rule is right, but it is buried inside a private mapping function instead of an explicit course resolution boundary.
- **Records keep duplicated metadata beside `doc`** for backwards compatibility with older cached tabs (COUNCIL.md seat 7). Readers must always prefer `doc` via `fromDoc.ts`, and callers outside `courses/` should never read raw extension records.

## 3. Create, AI, Connect and `SiteApp.tsx` sprawl

- **`src/site/create/` has 66 files across five generations:**
  - `create/aiWindow/` (21 files): live MCP App / chat card (`SyntaxCourseAppCore`), also embedded by `create/space/CourseCanvas.tsx` and `/dev/ai-window`.
  - `create/space/` (10 files): live connected Create space (`CreateSpace`, `YourCoursesTab`, `YourAiTab`, `CourseDetailView`, `CourseCanvas`, `createClient.ts`).
  - `create/connect/` (2 files) + `src/site/connect/ConnectPage.tsx`: live OAuth / MCP connect flow and popup.
  - `create/flow/` (11 files): older local-draft course editor, still reachable only via `/create/course/:id` (from `YourCoursesScreen`) and `/dev/flow`.
  - `create/drafts/` (2 files): local copy-and-paste drafts store (`syntax.create.drafts.v1`), still read by `CreateApp.tsx`, `createClient.ts` and `devStates.ts`.
  - Root `src/site/create/` (20 files): mix of live (`CreatePopup`, `CreateSheet`, `CreateSheetHost`, `CreateOpenButton`, `CreateMoreButton`, `CreateApp`, `createSheetState`, `tease`, `openSweep`, `pagePreview`, `PageWordsEditor`, `ChatPicture`, `YourCoursesScreen`, `contract`, `draftText`) and potentially dead files (`ai.ts` - check callers).
- **`src/site/ai/` has 16 files:** `aiStore.ts`, `serverSource.ts`, `liveRoom.ts`, `jobs.ts`, `presence.ts`, `wire.ts`, `openPlace.ts`, `names.ts`, `stepWords.ts`, `types.ts`, `AiMark.tsx`, `AiActivityButton.tsx`, `ActivityPanel.tsx`, `JobView.tsx`, plus CSS. Both `ai/serverSource.ts` and `create/space/createClient.ts` talk to the server and subscribe to `openAccountLiveRoom` independently.
- **`src/site/SiteApp.tsx` is 1,172 lines (44 KB):** mixes lazy page declarations, route-to-preload tables, route progress recording, preferences state, backup/restore wiring, search index integration, profile menu construction and the main router tree.

## 4. Server data layer and MCP readiness

- `server/src/door.ts` and `packages/course/src/actions.ts` already unify the 12 core course actions behind one schema-validated door.
- `server/src/mcp.ts` (26.8 KB) is currently an inline server module using `@modelcontextprotocol/sdk` v1, still tied to `server/` internals and `lastUsedAt` instead of BASE's `plan/blueprints/mcp-extension.md` boundary (`packages/mcp` + stateless `last_ai_call_at` on `ai_connections`).
- `server/src/db/schema.ts` has no table for learner progress or lesson activity yet, leaving cross-device progress trapped inside Clerk's 8 KB `unsafeMetadata` ceiling.

## Summary counts (2026-12-21)

- 59 registered browser storage entries in `saved.ts` (39 non-test files touching `localStorage`).
- 66 files in `src/site/create/`, 16 in `src/site/ai/`, 1,172 lines in `src/site/SiteApp.tsx`.
- 2 separate account live-room consumers (`ai/serverSource.ts` and `create/space/createClient.ts`).
- 0 server tables for learner progress; 6.8 KB / 7.2 KB Clerk sync ceiling still active.
