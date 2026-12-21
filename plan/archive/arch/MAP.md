# The map of Syntax's saved data and architecture

Refreshed 2026-12-21 against `origin/feat/mcp-core` (`bbed0301`). It answers one question: where does Syntax keep courses, progress, the Library, Community, Create, accounts and settings today, and where do those places disagree, repeat each other, or carry dead code. The plan that follows from it is [PLAN.md](PLAN.md).

## In one picture

Information lives in four places:

1. **The official course files** in `courses/*.syntax` (plus `courses/starters/unit-circle.syntax`), built into the website and checked once by the course core (`src/site/courses/realCourses.ts`).
2. **This browser's storage** (`localStorage` and `sessionStorage`), catalogued in one list in `src/site/core/storage/saved.ts` (63 entries across `learning`, `settings`, `screen`, and `device` groups, with Dev builds isolated under `syntax-dev/` per N155).
3. **The person's account at Clerk** (`user.unsafeMetadata.syntaxCloudV1`, in `src/site/core/sync/clerkSync.ts`). Holds theme, sound, prefs, course progress, finish diary, and official Library course ids, squeezed under Clerk's 8 KB `unsafeMetadata` ceiling (6,800-byte soft trim, 7,200-byte hard skip).
4. **Syntax's course server** (`server/src/`, Postgres with Drizzle migrations, PGlite locally and in tests; planned to host on Railway per [HOSTING.md](HOSTING.md)). Holds courses a signed-in person made, numbered releases, runs, notes, work edits, OAuth tokens for AI connections, and live rooms.

## Browser storage inventory (`src/site/core/storage/saved.ts`)

Every key is registered in `SAVED` so Delete Everything, backups, and account switches work from one list:

- **Learning (19 entries, 3 families):** `syntax.site.extensions.v1`, `syntax.site.progress.v1`, `syntax.lesson.loop.v1`, `syntax.lesson-activity.v1`, `syntax.home.recency.v1`, `syntax.site.library-left.v1`, `syntax.installed.order.v1`, `syntax.create.drafts.v1`, `syntax.library.order.v1`, `syntax.library.community-order.v1`, `syntax.library.last-count.v1`, `syntax.search.recent.v1`, `syntax.profile.v1`, `syntax.site.had-course.v1`, `syntax.v3.aiPreviewed.v1`, `syntax.v3.aiFeedback.v1`, `syntax-flow-added:` (family), `syntax.aiWindow.edits.v1:` (family), `syntax.extensions` (legacy family).
- **Settings (4 entries):** `syntax.site.prefs.v1`, `syntax.site.sound.v1`, `syntax.color-mode.v1`, `syntax.home.layout.v1`.
- **Screen (2 entries):** `syntax.welcome.entry.v1`, `syntax.welcome.return.v1`.
- **Device (38 entries, 1 family):** account cache (`syntax.account.v3`, `syntax.account.age.v1`, `syntax.device.owner.v1`, `syntax.auth.signed-out.v1`), legacy demo recovery (`syntax.demo.active.v1`, `syntax.demo.device-backup.v1`), welcome/legacy School tombstones (`syntax.v3.student.v1`, `syntax.home.school-invite-hidden.v1`, `syntax.school.last-class.v1`, `syntax.v3.friend-after-lesson.v1`), UI/version flags (`syntax.whats-new.seen.v1`, `syntax.reload-for-new-version.v1`, `syntax.create.handoff`, `syntax.create.teased.v1`, `syntax.library.visit.v1`, `syntax.v3.accolades.seenCount.v1`, `syntax.welcome.tab.v1`), Dev home and preview keys (`syntax.dev.*`, `syntax.search.preview-mode`, `syntax.settings.preview-mode`), and extension safety keys (`syntax.mods.*`, `syntax.problem.v1.`).

## Courses (`src/site/courses/`)

| Where a course comes from | Where it is kept | Read by |
|---|---|---|
| Syntax's own courses | `courses/*.syntax`, checked once in `realCourses.ts` | `officialCourses()` in `courses/index.ts` |
| Unit Circle starter course | `courses/starters/unit-circle.syntax` | `installCourse.ts`, onboarding |
| Installed courses and tools | `syntax.site.extensions.v1` (`deviceStore.ts`) | `getSiteCourses()` in `courses/index.ts` |
| Account-owned courses | Course server, cached into `syntax.site.extensions.v1` by `serverCourses.ts` | `getSiteCourses()` |

**Where they still disagree or leak:**

- **Hidden override rules in `extensionToSiteCourse`.** Official course documents override stored records inside `courses/index.ts`, while `SiteExtensionRecord` mixes courses and tools in one raw array. UI screens and helpers reach into `readInstalledExtensions()` directly instead of using typed course and tool selectors.
- **No explicit course origin or creation timestamp.** Library and Home cannot distinguish a course just created with an AI from an official course, a community course, or an imported file, nor distinguish `lastPlayedAt` (actually opening/working on a lesson) from merely viewing or adding a course.

## Progress, recency and finished lessons

Four browser keys and five modules currently split learner progress:

| Key | Holds | Written by |
|---|---|---|
| `syntax.site.progress.v1` | per course: `completedLessonIds`, `lastOpenedLessonId`, `lastOpenedAt`, `finishedAt` | `deviceStore.ts` |
| `syntax.home.recency.v1` | `firstLessonDay`, `lastFinished` transition | `activityStore.ts` |
| `syntax.lesson-activity.v1` | finish diary (`courseId`, `lessonId`, `localDay`) | `activityStore.ts` |
| `syntax.lesson.loop.v1` | per-lesson in-progress answers and tries (`LessonSave`) | `progress.ts` |

**Where they disagree or repeat:**

- **"Last opened" vs "last played" is conflated.** Opening a course page and actually playing a lesson both write `lastOpenedAt`, and there is no unified authoritative reader/writer across progress, recency, and activity.
- **"Finished" is kept in two places.** `completedLessonIds` in `syntax.site.progress.v1` and finish records in `syntax.lesson-activity.v1` have to be reconciled at read time by `finishedLessons.ts` so counts and streaks agree.
- **Clerk's 8 KB ceiling.** `clerkSync.ts` packs prefs, progress, activity, and library into `user.unsafeMetadata.syntaxCloudV1`, silently trimming older activity entries above 6,800 bytes and skipping sync entirely above 7,200 bytes.

## Legacy Create / AI sprawl and `SiteApp.tsx`

- **`src/site/SiteApp.tsx` (1,172 lines / ~44 KB)** mixes route rendering with theme management, cloud sync orchestration, server course sync, keyboard shortcuts, storage listeners, and dev/offline helpers.
- **`src/site/create/`** holds active Create surfaces (`space/`, `workspace/`, `CreatePopup.tsx`, `CreateSheetHost.tsx`, `YourCoursesScreen.tsx`, `PageWordsEditor.tsx`, `connect/`, `aiWindow/` for the MCP chat card per N162) alongside older legacy generations (`flow/`, `drafts/`) that need a strict reference audit so only genuinely dead code is removed.
- **`src/site/ai/`** (16 files) powers live AI job/activity UI and server room connections; dead files, if any, must be verified by import graph before removal.

## Course server (`server/src/`) and packages (`packages/`)

- **`packages/course/src/actions.ts`** defines the single typed action catalogue (`ACTIONS`) shared by the website client (`src/site/core/server.ts`), the server door (`server/src/door.ts`), and the MCP server (`server/src/mcp.ts`).
- **`server/src/`** contains 17 modules (`app.ts`, `auth.ts`, `courses.ts`, `door.ts`, `events.ts`, `live.ts`, `log.ts`, `main.ts`, `makers.ts`, `mcp.ts`, `notes.ts`, `oauth.ts`, `presence.ts`, `releases.ts`, `reports.ts`, `runs.ts`, `workEdits.ts`) plus `db/schema.ts` and `db/index.ts`.
- **Learner progress is not yet on the course server.** Moving progress off Clerk's 8 KB `unsafeMetadata` pocket onto Postgres through `server/src/door.ts` removes the 7.2 KB sync ceiling and gives the server one authoritative home for learner state.
