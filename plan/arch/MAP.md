# The map of Syntax's saved data

Read from `feat/core-app` at 086280f5 on 2026-12-19. It answers one question: where does Syntax keep courses, progress, the Library, Community, accounts and settings today, and where do those places disagree or repeat each other. The plan that follows from it is [PLAN.md](PLAN.md).

## In one picture

Information lives in four places:

1. **The course files** in `courses/*.syntax`, built into the website. These are Syntax's own courses.
2. **This browser's storage** (the browser's own small key and value store). About 60 keys, written by about 50 files. This is where a learner's courses, progress, Library and settings live.
3. **The person's account at Clerk** (the sign-in service). A copy of progress, the finish diary and settings is squeezed into one 8 KB field of the account.
4. **Syntax's course server** (`server/`, not yet hosted anywhere). Courses a signed-in person made, with every change kept in order. It is the only place an AI can reach.

## Courses

| Where a course comes from | Where it is kept | Read by |
|---|---|---|
| Syntax's own courses | `courses/*.syntax`, read and checked once (`src/site/courses/realCourses.ts`) | `officialCourses()` in `courses/index.ts` |
| The unit circle starter course | Written out by hand as code (`src/site/courses/installCourse.ts`, 120 lines of course inside a TypeScript file) | onboarding, Community |
| The demo's sample courses | Built in code (`src/site/courses/samples.ts`) | only the Dev demo |
| A course added, made in Create, or sent from Canvas | Browser storage `syntax.site.extensions.v1`, a list of "extension records" | `getSiteCourses()` |
| A course made by a signed-in person | The course server, copied into the browser record above (`src/site/courses/serverCourses.ts`) | the same list |

**Where they disagree or repeat:**

- **One course is stored twice inside its own record.** A record keeps the course document (`doc`) and beside it copies of the name, subject, author, description, picture and lessons. The code says the document wins (`deviceStore.ts`, "A course is stored as its document and nothing else"), but the copies are still written and still read for older records. Two answers to "what is this course called" in one record.
- **Courses and tools share one list.** A record has `kind: 'course' | 'tool'`. Tools are a different thing (an extension that adds to Syntax), so every reader of courses first filters tools out.
- **Syntax's own course is read from the file, not from the record,** when the record says `isSample` (`extensionToSiteCourse`). That is right (a fix to a course reaches everyone) but it is a hidden rule inside one function.
- **The starter course is code, not a course file.** It cannot be checked by the CLI, opened by an AI or listed with the others.
- **Two clients talk to the course server**, each with its own way of calling it and its own error words: `serverCourses.ts` (`call`) and `ai/wire.ts` (`callServer`). The shapes the server answers with are written out by hand in `ai/wire.ts` (`WireChange`, `WireRun`, `WireOutline`) and again on the server. Nothing checks that they agree.

## Progress

Four keys say how a learner is doing, and three of them overlap:

| Key | Holds | Written by |
|---|---|---|
| `syntax.site.progress.v1` | per course: finished lesson ids, last lesson opened, when, when the course was finished | `deviceStore.ts` |
| `syntax.home.recency.v1` | per course: when it was last opened and which lesson; the first lesson day; the last finish | `activityStore.ts` |
| `syntax.lesson-activity.v1` | a diary: which lesson was finished on which day | `activityStore.ts` |
| `syntax.lesson.loop.v1` | your place inside each lesson (answers, tries) | `progress.ts` |

**Where they disagree or repeat:**

- **"Last opened" is kept twice**, in progress and in recency, and every reader takes the larger of the two (`courses/index.ts`, `mergeSampleCourseWithDeviceState`, `extensionToSiteCourse`).
- **"Finished" is kept twice**, as finished lesson ids and as diary entries. `finishedLessons.ts` exists only to reconcile the two (155 lines), and says so.
- **The course core already has a progress shape** (`ProgressStore`, `LessonProgress` in `packages/course/src/store.ts`) and the website keeps its own (`SiteCourseProgress`). `progress.ts` adapts between them.

## The Library and Community

| Key | Holds |
|---|---|
| `syntax.site.library-left.v1` | ids of courses taken out of the Library (their progress stays) |
| `syntax.installed.order.v1` | the order the person dragged their courses into |
| `syntax.library.order.v1` | the sort the person chose |
| `syntax.library.last-count.v1`, `syntax.library.visit.v1` (session only) | small screen memories |
| `syntax.library.community-order.v1` | Community's sort |
| `syntax.v3.aiPreviewed.v1`, `syntax.v3.aiFeedback.v1` | AI made lessons seen, and the feedback given |

Community has no data of its own: it lists Syntax's own courses plus the starter (`community/community.ts`), with bundles and shelves written in code. "In the Library" is worked out from three keys: the records, the left list and, in the demo, the samples.

## Account and settings

- **Sign-in state** comes from Clerk, with a cached copy (`syntax.account.v3`, `syntax.device.owner.v1`, `syntax.auth.signed-out.v1`).
- **The demo** copies a hand-written list of keys aside and back (`DEMO_DEVICE_KEYS` in `account/accountState.ts`). That list names `syntax.lesson.loop.v1` twice and leaves out `syntax.installed.order.v1`, Community's order and the AI lesson keys, so a demo can leave its order and its AI marks behind on the person's own device.
- **Settings** are three keys (`syntax.site.prefs.v1`, `syntax.site.sound.v1`, `syntax.color-mode.v1`).
- **Account sync** (`core/sync/clerkSync.ts`) pushes progress, the diary and settings into Clerk's 8 KB field, dropping the oldest diary entries to fit. Lesson places never sync. Courses sync through the course server instead. So one account has two sync paths that know nothing of each other.
- **"Delete everything on this device"** (`clearAllLocalAccountData`) uses a third hand-written list: some keys by function, the rest by name prefix.
- **Backup** takes every key that starts with `syntax.`, which is right, but nothing says which keys are the person's and which are screen memories.

## How screens hear a change

Each store sends its own browser event: `syntax:site-courses-changed`, `syntax:lesson-activity-changed`, `syntax:home-recency-changed`, `syntax:demo-changed`, `syntax:cloud-sync-applied`, `syntax:cloud-dirty`, `syntax:search-recent-changed` and more. `useSiteCourses` listens to five of them and re-reads everything on any of them.

## The course server (where the MCP will stand)

`server/` is sound and already on proven libraries: Hono for HTTP, Drizzle with Postgres (PGlite locally) for the database, zod, Clerk, OAuth 2.1 for AI apps. Its 54 tests pass. Each action is one function in `server/src/courses.ts` (727 lines): list, read, outline, read a lesson, check a page, check a course, make, change with checked edits, undo, redo, undo a whole AI run, publish, members, link access, runs, restore.

**What is in the way of a thin MCP:**

- **Checking the input is done in the HTTP routes,** not in the action. `app.ts` checks `baseVersion`, `summary` and `version` itself before calling `applyCourseOps` or `undoChange`. An MCP tool calling the action directly would skip those checks, or repeat them.
- **Who may do what is also in the routes** (`gate`, `readable`, `personOnly`). The same: an MCP tool would repeat it.
- **Errors are a status and a sentence** (`Fail = { status, error }`). The course core's problems have a code and a fix, but the server's own refusals do not, so an AI cannot tell "stale version" from "not allowed" except by reading the words.
- **No list of actions exists.** An MCP needs each tool's name, description and input schema. Today those would have to be written by hand, a second time.

## What is already good and stays

- The course core (`packages/course`): one course document, one checker whose problems say where and what to write, checked edits that return their exact undo, the kind registry. Everything about a course already goes through it.
- `setAside`: a key that cannot be read is moved aside, never thrown away.
- The server's change log: every change in order, with who made it.

## Counting

- 4 places, about 60 browser keys, about 50 files that touch browser storage directly.
- 3 hand-written lists of keys that must agree (demo, delete everything, tests' reset) and do not.
- 2 copies of "last opened", 2 of "finished", 2 of a course's name inside one record.
- 2 clients for one server, and its answers typed by hand on both sides.
