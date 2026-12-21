# The data layer, second pass

Decision N116, after N101's first pass ([arch/PLAN.md](../arch/PLAN.md)). The owner: "massively improve, fix like a lot of dead code we shouldn't have supported, getting this ready because it's almost time for the MCP", and earlier "why do we need to have old code in the codebase at all", with T3 Code as the reference for a simple code base. A leaf part: nothing is built on it that is not changed with it, so the blueprint comes with its code.

## What was looked at

Every kind of saved information, traced from the screen to where it is kept, on `feat/core-app` at 7b9eea29.

| Fact | Home today | Ways in | What is wrong |
|---|---|---|---|
| A course | `syntax.site.extensions.v1`, one record per course or tool, its document in `doc` | `installSiteExtension` | The record also keeps the name, subject, author and line under the name beside the document. Only the name is needed (a tab on the previous build drops a record without one); the others are read only for records from before documents were stored |
| Which lessons are finished | `syntax.site.progress.v1` (`completedLessonIds`) | `markCourseLessonFinished` | Kept beside the diary below. These are two facts, not one: which lessons are done, and on which days lessons were finished. The diary is cut short to fit the account's 8 KB, so it cannot be the only home of "done". Kept, with this reason written down |
| The day each lesson was finished | `syntax.lesson-activity.v1` | `recordLessonFinish`, only from `markCourseLessonFinished` | Its reader also took a bare list, a shape no build ever wrote: it was `{ version: 1, records }` from the first commit. A second reader (`readLessonActivity` with `throwOnStorageError`) parsed the same key by hand |
| When a course was last opened, and its lesson | twice: `syntax.site.progress.v1` and `syntax.home.recency.v1`'s `lastOpenedByCourse` | `recordCourseProgressOpened` wrote both | Every reader took the larger of the two. Both were written in the same call, so they never said different things on this device except in browsers that last ran an older build |
| The day of the first lesson | `syntax.home.recency.v1`'s `firstLessonDay` | the same call | One home; stays |
| The lesson just finished, for Home's roll | `syntax.home.recency.v1`'s `lastFinished` | `recordRecentFinishTransition`, which nothing has called since 2026-12-07 | Home's roll from a finished lesson to the next never plays. Left for the owner: wiring it is a change a person sees |
| Your place inside a lesson | `syntax.lesson.loop.v1` | `deviceProgress` | One home. Its reader of the save shape before 2026-12-12 stays (builds on the live site wrote it) |
| Profile, settings, Create drafts, accolades seen | one key each, in `saved.ts` | one module each | One home each, already. Not changed |
| The account's copy | Clerk's `syntaxCloudV1` | `clerkSync.ts` | One home; its shape is the original's and stays |

## Old shapes: which stay and how it was decided

A reader of an older saved shape stays if a build that real people opened ever wrote that shape: the live sites (the original until 2026-12-12, then `main` with the rebuild), a pull request preview, or the owner's link. They all share the browser's storage for their address, so any of them may have left it. Checked with `git log -S` on every branch that was served. A shape no served build wrote goes.

Stays, each with its test:

- A course record with no document (`docFromLegacy`): written by the rebuild before 2026-12-12, and `main` served it.
- A lesson place in the save shape before 2026-12-12 (`upgradePlace`): the same.
- `syntax.home.recency.v1` holding `lastOpenedByCourse`: written until this change. Read once and moved into progress (below).
- The account cache in the original's shape (`{ state: { account } }`): the original wrote `syntax.account.v3` on the live site.
- Course files in schema 1 with a lesson `body`, and graph pages: course files a person may still hold.

Goes:

- The diary as a bare list: never written by any build.
- `readLessonActivity`'s second way of reading the diary.

## The website's saved data

1. **"Last opened" has one home: the course's progress.** `recordCourseProgressOpened` wrote the time and lesson into progress and, in the same call, into `syntax.home.recency.v1`; every reader then took the larger. Every build people opened did the same since 2026-12-07 (checked on `main` and every branch since), and finishing a lesson moves only progress, so progress always holds the newer one. Nothing has to be moved: the copy stops being written and read, and the next write of the recency record drops it. The recency record keeps the day of the first lesson and the lesson just finished.
2. **One reader of the diary.** One parser of `{ version: 1, records }`, used by both the quiet read and the timeline's read that reports a broken diary.
3. **Kept, with the reason now written down:** which lessons are finished (progress) and the day each was finished (the diary) stay apart, as above; a made course's "You" and "A course you made." live on its record, not in its document, because the document goes to the server and to other people, so the record's author and line stay.

4. **A course file is read only by the course core.** Adding a file read a course file in the course core's format through the core, and any other JSON as the original's extension format (`tags`, `tagline`, `accentColor`, an author object, lessons named by `title` with no pages, `kind: "plugin"`). The original's catalogue does not carry forward and no build of the rebuild ever wrote that format, so every course file now goes through the core (which now also takes a file that leaves out `schemaVersion` and `kind`), and a tool file says `"kind": "tool"`. A file in the original's format is refused like any other file that is not a Syntax course: the person reads "This file isn't a Syntax course or tool. Choose another file.", and the core's problems go to the log. Before, it became a course of empty lessons.
5. **Syntax's own course is one record however it is added.** Added from its own page it was stored as Syntax's course (it read the current file, so fixes reached it, and Accolades showed it as Syntax's); added from Community, onboarding, Home, the arrival link or Settings it was stored as a frozen copy that never got a fix and showed no origin in Accolades. Every way in is now `installOfficialCourseById`'s one record, and a record whose id is one of Syntax's course files reads the current file, so the frozen copies older builds made are read the same way (`syntaxCourse` in `realCourses.ts`). The record still keeps its copy, so the course still opens if its file is ever taken out of Syntax.
6. **Code nothing used:** `getCloudSyncState`, `useSessionStatus`, `SAMPLE_ACTIVITY_COURSE_IDS`, and the demo's "left" mark (`syntax.demo.left.v1`), which was written on leaving the demo and read by nothing since Dev stopped opening in the demo by itself. `recordRecentFinishTransition` is kept, since the fix for Home's roll needs it.

Files: `src/site/courses/activityStore.ts` (`HomeRecencyState` without `lastOpenedByCourse`; `recordFirstLessonDay` in place of `recordCourseOpened`; `parseActivity`), `src/site/courses/deviceStore.ts` (and `validateExtensionPayload`), `src/site/courses/index.ts` (progress alone), `src/site/courses/samples.ts`, `src/site/courses/installCourse.ts`, `src/site/courses/realCourses.ts`, `src/site/account.ts`, `src/site/account/accountState.ts`, `src/site/core/sync/clerkSync.ts`, `src/site/core/storage/saved.ts`, `scripts/verify-in-course.mjs`, `src/site/core/storage/olderShapes.test.ts`.

Tested by `olderShapes.test.ts`, which loads each older shape a browser may hold: a course record with no document and its progress, a recency record still holding when each course was opened, a frozen copy of one of Syntax's courses, a lesson place in the save shape before 2026-12-12, and the original's cached account. `oneShape.test.ts` holds that every way of adding Syntax's course gives the same record. `settings-area.test.tsx` holds that a file in the original's format gets the same refusal as any wrong file. The readers stay where the data they read is read (`docFromLegacy` in `fromDoc.ts`, `upgradePlace` in `progress.ts`, the account in `account.ts`); moving them into one file would move lines without removing an idea, so they are kept together by this one test and this list instead.

## The course server, ready for the MCP

A pretend AI was walked through today's actions against a real local server over HTTP, as an MCP client would: connect through OAuth, learn the kinds, find a course, make one, read it, add a page of every kind from each kind's own example, make the mistakes a small AI makes, undo and redo, send two edits at once, and try to read and change another person's course. The script and both runs are in the planning folder (`rebuild-2026-12-19/data-second-pass/`).

What was awkward, and the change:

1. **The first thing an AI reads was 82 KB.** `list_kinds` answered every kind's full schema, then the whole course schema (the same schemas again), then a written guide (the same again in prose), then the edits with their full schemas. It now answers each kind and each edit in a line (2.9 KB), and the new `read_kind` gives one kind whole: its input schema, its answer, an example the checker passes, and advice (0.6 to 7 KB). This is the same idea as `read_outline` and `read_lesson`. A short course schema is in `create_course`'s input schema (`inputJsonSchema`), with each page's `input` left to `read_kind`.
2. **Every change answered with the whole course.** `edit_course`, `undo` and `redo` answered the course after the change, 4 to 5 KB for a ten-page course and about ten times that for one of Syntax's own. Now they answer `{ version, change }`, 200 to 1,900 bytes. `create_course` answers `{ id, version }`. The website used only the version. With the course gone from the answers, the copy of the whole course the change log kept for every change sent with a `requestId` (so a retry could answer the same course) is not needed: the column goes, with a migration.
3. **"The course changed" pointed at an address, not an action.** It now says: read it again with `read_outline`, then send your edits with this `baseVersion`.
4. **A small AI's first course was refused for two fields that have only one possible value** (`schemaVersion: 1`, `kind: "course"`). The course core's `upgradeCourse` now reads a course that leaves them out as meaning them, and says so in the check's notes. `create_course` now reads a course exactly as `check_course` does (upgraded, worked out, checked): before, a course that passed `check_course` could be refused by `create_course`.
5. **A refusal for no course named a command line tool** ("Start from `syntax-course new`"). It now says what to send.

Checked and found right: a stranger's AI reading or changing a course is told there is no such course (nothing leaks); an AI may undo only its own connection's changes; two edits from the same version give one success and one `stale_version`; an unknown edit lists the edits there are; a wrong answer id says which ids there are.

## Files

- `packages/course/src/actions.ts`: `list_kinds` short, `read_kind` new, `Changed` without the course, `create_course` without it.
- `packages/course/src/upgrade.ts`: `schemaVersion` and `kind` filled when left out, with a note each.
- `packages/course/src/work/index.ts`: the no-course refusal says what to send.
- `server/src/courses.ts`: `prepareCourse` (one reading for check and create), `kindList`, `kindOf`; `commit` and `createCourse` answer without the course; no `resultDocument`.
- `server/src/door.ts`, `server/src/app.ts`: `read_kind`, one line each.
- `server/src/db/schema.ts`, `server/drizzle/0005_drop_result_document.sql`: the column goes.

## Tested by

- `server/test/reference.test.ts`: the list is every kind and edit, under 6,000 characters; each kind read whole has its schema and an example that passes the page check; an unknown kind lists the kinds.
- `server/test/door.test.ts`: every action answers in its listed shape, `read_kind` too; a course without `schemaVersion` and `kind` is checked and made, with two notes; change answers hold only `version` and `change`.
- `server/test/http.test.ts`, `server/test/runs.test.ts`: the change tests now read the course back to see the change.

## Other ways it could have been written

- **Keep `list_kinds` whole and let the MCP trim it.** The MCP would then carry a second idea of what an AI should read first; the action is what the MCP lists, so it should already be right.
- **A `detail` flag on `list_kinds` instead of `read_kind`.** One action with two answer shapes; the outline and lesson pair already set the pattern of a short read and a whole read.
- **Answer changes with the parts they touched.** More precise, but each edit would need its own rule for what it touched; the AI can read the lesson it changed.

## Measured, before and after

Read on `feat/core-app` at 7b9eea29 and at the end of this pass, with the same scripts (in the planning folder).

| | Before | After |
|---|---|---|
| Lines of code (`src`, `packages`, `server/src`) | | 90 fewer: 261 added, 351 removed |
| What an AI reads first (`list_kinds`) | 81,652 bytes | 2,899 bytes, then 622 to 7,305 for each kind it uses |
| One edit's answer, a ten-page course | 2.9 to 5.3 KB | 330 to 1,892 bytes |
| A first course from a small AI | refused twice (`schemaVersion`, `kind`) | refused once, for an empty lesson, then made |
| Homes of "when was this course last opened" | 2 | 1 |
| Readers of the lesson diary | 2 | 1 |
| Ways a course file becomes a course | 2 (the core, the original's format) | 1 (the core) |
| Ways Syntax's own course is stored | 2 (Syntax's record, a frozen copy) | 1 |
| Saved keys | | one fewer: the demo's "left" mark |
| Browser storage calls outside tests and School | 170 in 43 files | 166 in 43 files |
| First download, JavaScript (gzip) | 477.9 KB | 477.5 KB |

The first download hardly moves: what goes is mostly server code and rarely used site code. Its large part is Syntax's own course files, below.

The saved-progress proof: the build before this pass was opened in a browser, a course was added, a lesson finished and the next one left on an answered page with a hint showing. The build after it was then opened in the same browser. Every saved key was the same on opening, the Library showed the course under Continue with its first lesson done, and the lesson opened on the same page with the same answer and hint.

## A course is only where the account has it (N149)

The owner kept seeing a course on an account that did not have it, once with no courses at all on the account. Every way in was walked:

1. **A lesson's address played a course not in the Library**, and saved progress for it. A lesson of a course not in this account's Library now says "This course isn't in your Library." with Add It and See the Course (`CourseRemakePage`, `inLibrary` from `SiteApp`). The course page itself stays the separate preview before adding.
2. **Another account's courses were cleared after the course sync had started.** The device is now claimed for the signed-in account first (`core/auth/deviceOwner.ts`, `claimDevice`), before anything is read or sent.
3. **A server course its owner removed, or took this person off, stayed on the device for good.** The course sync treats `list_courses` as the whole truth: such a copy leaves the Library (`forgetCourseCopy`), its progress stays, and an unsaved change of the person's own is kept.
4. **The account never held the Syntax courses added**, so each device had its own Library, and **while sign-in loaded the app drew the device's copy**: the flash the owner saw. The account's saved data now holds `library`, the ids of Syntax's courses in it (`cloudSchema.ts`). At sign-in the device copies it exactly (`courses/accountLibrary.ts`); an account saved before this takes the device's list; an id this build does not know is kept on the account. Until the account and the course server have answered on this page load, `getSiteCourses` gives no courses and says `waiting`: Home shows its loading state, the Library its shape, a course address a loading page and never "Not Here" (`courses/libraryGate.ts`). Nothing waits signed out, offline, with sign-in not in the build or failed to load, and never longer than 6 seconds (then the device copy shows, logged).

The server's rule was already one place, `requireRole`: a course you may not see reads as missing.

Rejected: keeping the Library on the course server (it is not in every build, and progress already lives on the account, so the two sync together); letting a device's own courses join the account at sign-in (signed-out people see only the welcome, so a device has nothing of its own to add); showing the device copy at once and correcting it (that is the flash).

Cost: on opening Syntax signed in, Home shows its loading state until sign-in has loaded, where before it drew at once.

Tested by `clerk-auth.test.tsx` (another account's courses gone on the first frame; sign out and in as someone else; a lesson not in the Library; a course the account lacks never shows, even while it answers; a course added on another device arrives; an older account takes the device's list) and `serverCourses.test.ts` (a course the account lost leaves and comes back with its progress; an unsaved change is kept).

## Found and left: Syntax's own courses arrive whole

Syntax's eight course files are 46 KB (gzip) of the 478 KB first download. Their outlines (names, lessons, page ids and kinds) would be 5 KB. Shipping outlines first is left for its own change, because a course is promised to every screen as a whole document at once: the lesson screen, the demo and 19 test files read official courses' pages directly. The design, when it is done:

1. A small build step (a Vite plugin answering `?outline` imports, about 15 lines) gives each course file's outline, checked at build time as CI already checks the files.
2. The full files load with `import.meta.glob` without `eager`, one chunk each.
3. `realCourses()` returns outlines; `loadCourse(id)` loads one file, checks it, puts it in place of the outline and announces it with the event the course list already listens to.
4. The lesson route waits for `loadCourse` (started when the person presses, so it is usually there), and the test setup loads every course first.

It would save about 41 KB, 8.5% of the first download, for one new idea (a course that is still arriving). [performance.md](performance.md) points here.

Also left, for the owner: Home's roll from a finished lesson to the next has never played since 2026-12-07, because nothing calls `recordRecentFinishTransition`. Wiring it is a change a person sees.
