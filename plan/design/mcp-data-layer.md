# The data layer the MCP stands on

Written 2026-12-13 for a Codex builder. It answers one question: what is still missing or fragile before an AI can read a course, check it, list the kinds and apply edits with undo through the course server. The MCP itself is the last pull request here, and it stays thin, as the finish plan's step 5 says: "read a course, check it, list kinds, apply edits with undo".

**Since 2026-12-13:** this plan's steps are ordered with the others in [create-build-order.md](create-build-order.md), and [create-system.md](create-system.md) wins where the two disagree (its section 11 lists every change).

The MCP still waits for the owner's word that the website is right ([STATE.md](../STATE.md), the row "6. The link, then the MCP"). Pull requests 1 to 9 do not: they make the server and the core sound for the website too, and each one is small.

## What is there today

Read before starting: [server/README.md](../../server/README.md), `packages/course/src/ops.ts`, `packages/course/src/check.ts`, `server/src/courses.ts`, `server/src/app.ts`, `src/site/courses/serverCourses.ts`.

- **The course core** (`packages/course`). It has the course document, a checker that returns every problem with where it is and what to write, and 12 checked edits. Each edit returns its exact undo and is refused if it adds a problem. `listOps()` gives the edits as JSON Schema, and `courseKinds()` registers the eight page kinds.
- **The course server** (`server/`). It keeps one checked document per course with an ordered change log: who made each change, a person, the CLI or an AI, with the AI's run id. It has stored undo and redo, edits queued one at a time per course, publish on the same queue, roles and link sharing, live announcements over a websocket, and OAuth 2.1 so an AI app connects the way a person signs in. `GET /api/reference` lists the ops and kinds, and `POST /api/check-page` dry-runs one page.
- **The website** saves a course you made with `course.replace` and the version it read, and on sign in pulls your courses from the server.

So the base is real. What follows is what breaks, or is missing, once an AI is the one calling.

## What is wrong or missing, found by reading the code

1. **`page.move` is declared twice** in `ops.ts`. `listOps()` lists it twice, so an MCP tool list built from it would hold two tools with one name.
2. **An AI's undo and the person's undo are mixed up.** An AI connection acts with the person's own user id (`app.ts`, the `/api/*` middleware), and "undo my latest change" picks by that id (`undoChange` in `courses.ts`). So the person pressing Undo can take back what Claude just did, and Claude's undo can take back the person's edit.
3. **An AI cannot write a keypad or tiles page.** Those pages must carry `worked`, the answer the maths library works out, and "never write worked by hand" (`packages/course/src/parts/index.ts`). Only the CLI and the website's paste route run that work. The server does not, so every `page.add` of a keypad page from an AI is refused with an instruction to run a command it cannot run.
4. **A repeated request makes a repeated change.** An MCP client that times out and sends `POST /ops` again gets two versions. `page.move` and `course.replace` applied twice are not harmless.
5. **Some course fields have no edit.** Colour, picture, subject, author and level size can only be changed by replacing the whole course, which is heavy for an AI and makes a large undo.
6. **The reference is not enough to write a course from.** `GET /api/reference` leaves out each kind's usual task line, its answer shape, the course's own JSON Schema (`courseJsonSchema` exists in the core but is not served) and the plain kind guide (`kindReference`). There is no whole-course check without saving.
7. **Reading means reading everything.** A small model has to take the whole document to find one page id. There is no outline.
8. **Two courses can share a short id.** The server gives each course its own id, but the document has its own `id` too, and an owner can have two server courses with the same one. The website then shows only one of them (`sync` in `serverCourses.ts` skips the second), so an AI that makes "slopes" twice makes a course the person never sees.
9. **A conflict on the website leaves a course stuck.** When the website's save meets a newer version on the server (409), it logs a warning and keeps the course waiting to save. Sync then skips that course for good, so the person never sees the newer version and is never told. Once an AI edits courses, this will happen often.
10. **The server runs nowhere the website can reach**, and the second device proof is still owed (STATE, data layer row).

## The pull requests, in order

Each is one pull request into `next`, with its blueprint in the same pull request (a leaf part) unless it says otherwise. Each ends with `npm run typecheck` and `npm test` in `server/`, `npm test` in `packages/course`, and the site's `npx tsc -b`, `npm test` and `npm run build` when the site is touched.

### 1. One `page.move`, and a guard

Remove the second `page.move` from `OPS` in `packages/course/src/ops.ts`. Add `before` to `PAGE_KEYS` in its schema position (`id`, `before`, `kind`, `task`, `input`), so an undo that puts it back lands in the same place.

Check: a core test asserts that `listOps()` names are unique, and a round trip `page.set` with `before`, then undo, gives byte-identical JSON.

### 2. `course.set` for the card's fields

One new op, `course.set`, takes any of `colour`, `picture`, `subject`, `author` and `levelSize`, with the same rules as `Course` in `doc.ts`. Its undo puts back each field exactly, and removes one that was absent. Keep `course.rename` and `course.describe` as they are.

Check: a core test sets and undoes each field on a course that had it and on one that did not, and gives byte-identical JSON. An unknown colour is refused with the list of colours.

### 3. The server works out keypad and tiles answers

Before `applyOps` in `commit`, and before `checkCourse` in `createCourse`, run `workPage` from `@syntax-platform/course/work` on every keypad or tiles page that the ops add or set, or that the new course holds. It fills in `worked`. If the work fails, refuse with 422 and the work's own message, saying which page. Pages already worked are worked again only if their question changed. The website's paste route already does the same (`src/site/create/message/workGate.ts`), so read it first and share code rather than write it twice.

Check: an HTTP test adds a keypad page with no `worked` and reads back a page that has it. A keypad question with no answer is refused with the work message and the page's path. Undo of that add removes the page.

### 4. Each change knows its connection, and undo stays with its maker

Add `connection_id` (null for a person) to `course_changes` with a migration, and set it from the caller. "Undo my latest" for a person picks only changes with no connection. For an AI it picks only changes from the same connection. Add `POST /api/courses/:id/runs/:runId/undo`: every change of that run that is not undone, reversed in one new change (one `batch` of the stored inverses, newest first), refused with the core's fix if a later edit by someone else touched the same part.

Check: in an HTTP test, the AI edits, the person edits, the AI undoes, and only the AI's edit is gone, then the same the other way round. Undoing a run of three changes is one new version, and the course matches the version before the run.

### 5. A repeated request changes nothing twice

`POST /ops`, `/undo`, `/redo` and `POST /api/courses` accept an optional `requestId` (letters, digits, `-` and `_`, at most 64). Store it on the change, unique per course, with a migration. A repeat with the same id returns the first answer and writes nothing. A create keeps its `requestId` on the course row.

Check: an HTTP test sends the same `page.move` twice with one `requestId` and finds one new version, and both answers are the same.

### 6. One short id per owner

`POST /api/courses` refuses a course whose document `id` the owner already has, with 409 and a free id to use instead (`slopes-2`). `course.replace` keeps the id, as it does today. The website's sync keys records by the server's id, so even old duplicates all show.

Check: an HTTP test that creates "slopes" twice gets the second refused with `slopes-2` in the message. A site test with two server courses sharing a short id shows both in the Library.

### 7. A reference an AI can write from, and a whole-course check

`GET /api/reference` gains, beside `ops` and `kinds`:
- each kind's `task` and answer shape (`x-answer`, as `courseJsonSchema` builds it);
- `courseSchema`, from `courseJsonSchema(kinds)`;
- `guide`, from `kindReference(kinds)`;
- `version`, a short hash of the whole reply, so a client can keep it.

Add `POST /api/check-course` with `{ course }`. It runs `upgradeCourse`, the work from pull request 3 and `checkCourse`, and returns `{ ok, problems, warnings, notes }`, writing nothing.

Check: a test asserts that every kind from `courseKinds()` is in the reference, that each kind's example passes `check-page`, and that the sample physics course (`courses/sample-springs-and-pendulums.syntax`) passes `check-course` with no problems.

### 8. An outline to read

`GET /api/courses/:id/outline` (viewer) returns the course's name, version and fields, then each lesson's id and name, and each page's id, kind and task line. It ends with the checker's warnings keyed by lesson and page id. It returns no inputs. `GET /api/courses/:id/lessons/:lessonId` returns one lesson whole.

Check: an HTTP test reads the outline of the physics course and finds 4 lessons and 36 pages. An unknown lesson answers 404 with the list of lesson ids.

### 9. The website never gets stuck on a conflict

When the website's save gets 409, it keeps the person's version as a new course on the device, named "<name> (Your Copy)", and saves it to the server as its own course. The newer server version replaces the original. A notification says: "This course was changed somewhere else. Your version is kept as a copy." The log entry stays. Nothing is waiting forever.

Check: a site test with a mocked server answering 409 ends with two Library courses and no record left waiting to save. Look at it in both browsers, light and dark, desk and phone.

### 10. The server runs somewhere, and the second device proof

This is not code alone; it needs the orchestrator's decision on where the server runs (see [open-questions.md](open-questions.md), question 1). Then:
- set `VITE_SYNTAX_SERVER_URL` in the preview build;
- run a Playwright script with two separate browser contexts signed in as the agreed Clerk test user;
- make a course on one, then reload the other and open the same course there.

Check: the recorded run, with pictures from both contexts. This closes the owed second device proof.

### 11. The MCP (after the owner's word)

`/mcp` on the same server, over Streamable HTTP, with the official TypeScript MCP SDK. It uses the OAuth that is already there: the protected-resource metadata names `/mcp`, and an AI app connects once and is shown in Profile. Each tool is one call into the functions above, and the tool descriptions come from the core's declarations, never written twice:

| Tool | Calls |
|---|---|
| `list_courses` | `listCourses` |
| `read_outline` | pull request 8 |
| `read_lesson` | pull request 8 |
| `list_kinds` | the reference's `kinds` and `guide` |
| `check_course` | pull request 7 |
| `create_course` | `createCourse` |
| `edit_course` | `applyCourseOps`, with `baseVersion`, `summary` and `requestId` |
| `undo` | `undoChange` for this connection |
| `undo_run` | pull request 4 |

The guide's shorter list of tools replaces this table ([agent-guide.md](agent-guide.md), section 8). An AI may ask to publish, and a person presses the button (open question 3). What classes need on top is in [classes.md](classes.md), section 8. Each tool call carries the run id the client gives, so the AI Steps panel groups them.

Check: an in-process test with the SDK's client connects with a test token and lists the tools, with names unique and matching the table. It makes the physics course from its file, renames a lesson, adds a keypad page with no `worked`, undoes the run, and finds the course as it was made. Then a real Claude client is connected to a local server once, by the orchestrator, recorded.

## What this plan does not do

- No new page kinds, no change to how a lesson plays, no change to the Library or Home.
- No comments, members or sharing screens on the website. The server has them, and the website can come later.
- No second store or cache. The server's document and change log stay the one truth, and the device copy stays a copy.
