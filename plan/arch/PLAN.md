# The plan: one data layer, ready for the MCP

Written 2026-12-19 from [MAP.md](MAP.md), revised after the council ([COUNCIL.md](COUNCIL.md)). Decision N101 records it. The board ([BOARD.md](BOARD.md)) says who does which step and where each stands.

## What the owner gets

- An AI connected to Syntax can list, read, make and change a course and its pages through one typed list of actions, and every refusal tells it, by a code and a sentence, what went wrong and what to send instead.
- The website and that AI use the same actions and the same shapes, checked by the same code, so they cannot drift apart.
- Every piece of saved information has one home and one name, written in one list. Saved progress is never lost: not on reload, not on an update, not when a course or a tool is removed.
- Fewer ideas in the code: one list of saved keys instead of three that disagree, one course server client instead of two, one set of server answer shapes instead of two.

## The shape, borrowed from T3 Code's idea and not its code

T3 Code keeps three things apart: a package of **contracts** (the exact shapes that travel between server and clients, and nothing else), **services** on the server (each thing a person can do is one function, which HTTP and MCP both call), and a **client runtime** that owns connection and saved state so screens stay simple. Syntax already has the first two in part. The plan finishes them, in Syntax's own words:

```
packages/course        the course core: the course document, the checker, checked edits, kinds
  src/actions.ts       NEW, imported as @syntax-platform/course/actions: the course server's actions as data: name, who may call it, what it takes, what it answers, its error codes
server/src
  courses.ts           the work of each action (unchanged in behaviour)
  door.ts              NEW: runs an action by name: checks the input with its schema, checks the caller's role, calls courses.ts, answers with a code
  app.ts               HTTP: each course route is one line into the door
  (mcp.ts, later)      MCP: each tool is one line into the same door; its descriptions and schemas come from actions.ts
src/site
  core/storage/saved.ts   NEW: the one list of every key Syntax saves in the browser, with what kind of thing it is
  core/server.ts          NEW: the one client for the course server, typed by actions.ts
  courses/                courses and progress on this device (kept, made smaller)
```

There is no new library. The server stays on Hono, Drizzle, Postgres and zod; the website on React and the browser's own storage. A local database for the website (IndexedDB through a library such as Dexie) was considered and rejected below.

## The steps

Each step is one commit on `arch/data-layer` with its blueprint in `plan/blueprints/` committed with or before it. Each ends with `npx tsc -b`, the site's tests in three shards and, when the server changed, the server's type check and tests.

### 1. One list of saved keys (`saved-keys`)

`src/site/core/storage/saved.ts` names every key Syntax saves in the browser once, each with its group:

- **learning**: what the learner did and owns (courses, progress, lesson places, the diary, Library order and choices, Create drafts, AI marks). The demo puts these aside and back. Delete Everything removes them.
- **settings**: the person's preferences (theme, sound, Sema, the Home arrangement). Carried through the demo.
- **screen**: a screen's memory of this person (the welcome they saw). Delete Everything removes it.
- **device**: belongs to this device or this build (sign-in caches, Dev switches, extension safety). Nothing removes it.

The list holds single keys and families of keys by their start (`syntax-flow-added:`, `syntax.problem.v1.`), and a key's `.unreadable` copies belong with it. The demo's list and Delete Everything's list (which also runs when a different person signs in on this device) are worked out from this one list instead of being written by hand. A test reads every `'syntax.` text in `src/` and fails if it matches neither a key nor a family, so a new key cannot be forgotten.

One rule protects people in the demo: a learning key is never taken out of the list, because leaving the demo refuses a copy that names a key it does not know, and the person would be stuck. A test holds every key the demo has ever put aside.

Fixes on the way: the demo no longer names one key twice, and it now puts aside the Library's dragged order, Community's sort and the AI lesson marks, which it used to leave behind on the person's device. Delete Everything, which also runs when a different person signs in on this device, now removes the previous person's Create drafts, dragged order, removed-course list and AI lesson marks, which it used to leave for the next person.

### 2. The course server's actions as data (`course-actions`)

`packages/course/src/actions.ts` describes the actions an AI and the website need, each with a name, one line of description, the least role that may call it, a zod schema for what it takes and for what it answers, and the error codes it can give:

`list_courses`, `read_course`, `read_outline`, `read_lesson`, `list_kinds`, `read_kind` (added by N116), `check_course`, `create_course`, `edit_course`, `undo`, `redo`, `undo_run`.

Every error from the server gains a code from one short list: `not_signed_in`, `not_allowed`, `not_found`, `bad_input`, `stale_version`, `refused` (the checker said no; the problems say where and what to write), `id_taken`, `too_many`, `server_error`. The sentence stays as it is today, so the website's words do not change.

`edit_course` takes the real list of edits: its schema is built from the course core's `listOps()`, so an AI sees `lesson.rename` and what it takes, not "anything". The descriptions and schemas are what the MCP will list as its tools, so they are written once, here. The answer schemas are checked by the server's tests against every real answer, not on every call.

### 3. One door on the server (`server-door`)

`server/src/door.ts` runs an action by name: it parses the input with the action's schema (a wrong input is `bad_input` with zod's path and the fix), checks the caller's role on the course, calls the function in `courses.ts`, and answers `{ ok: true, ...answer }` or `{ ok: false, code, error, problems? }`. The routes in `app.ts` for these actions become one line each. Every HTTP answer stays the same apart from the added `code`, which the 54 server tests prove, with new tests for each code.

`courses.ts` keeps the work. It is not split now: it reads in order and a split would move lines without removing an idea.

### 4. One client for the course server on the website (`server-client`)

`src/site/core/server.ts` replaces the two clients (`courses/serverCourses.ts` `call` and `ai/wire.ts` `callServer`) with one: `callAction(name, input)`, which knows the route from the action, sends the sign-in token, gives up after 10 seconds, drops an answer that arrives after the person signed out, and returns the typed answer or `{ ok: false, code, say }`. The hand-written `Wire*` shapes are replaced by the types from `actions.ts`.

### 5. Syntax's starter course is a course file (`starter-file`)

The unit circle starter moves from TypeScript into `courses/starters/unit-circle.syntax`, read and checked through the course core like every other course file. The CLI and an AI can then check and open it.

### 6. The agent files

`AGENTS.md` and the skills in `.claude/skills` gain a short section on where data lives and the one rule for new saved data ("add it to `saved.ts`"), and lose text that repeats `PROCESS.md`. The owner's rules and words are kept as they are.

## Not now, and why

- **Progress on the course server instead of Clerk's 8 KB field.** It is the right home and removes the second sync path, but it needs the server hosted first ([HOSTING.md](HOSTING.md)), and it changes what a signed-in person sees across devices, which the owner should see running. Planned as the next step after hosting.
- **One "last opened" and one "finished".** The duplicates in MAP.md are real, but folding them changes Home, Profile and the streak, which are the orchestrator's screens this week. Planned after the screens settle, with a one-time move of old data that keeps every finish.
- **A local database (IndexedDB, Dexie) for the website.** It would hold more than the browser's key store, but every key would have to move, saved data would need a migration that cannot be undone on an update, and today's largest saved key is far under the limit. The browser's store with one list of keys is simpler. Reconsider if courses with many pictures are stored on the device.
- **Storing a course only as its document** (dropping the copied name, subject and lessons from the record). The copies are always taken from the document when written, so they cannot disagree, and a tab still running the previous build accepts a course record only if it has a name: without one, the newest course would vanish there until it updates (COUNCIL.md, seat 7).
- **Splitting `courses.ts` into files.** Moves lines without removing an idea.
- **Generating every HTTP route from the actions.** The routes outside the MCP's list (publish, members, links, runs, makers, connections) stay hand-written; they are used by the website only, and turning them into actions adds nothing until something else needs them.

## How each part keeps saved progress

- Step 1 changes no key and no stored value. The demo puts aside more than before, never less.
- Steps 2 to 4 change no stored value.
- Step 5 keeps the course id `sample-unit-circle`, so progress against it stays.
- Removing a course or a tool still only marks it left; its progress stays (`removeSiteExtension`, unchanged).

## Counting ideas

Before: 3 lists of keys, 2 server clients, 2 sets of server answer shapes, server input checks in 2 places (routes and functions). After: 1, 1, 1, 1. New ideas: 2 (the action list, the door). An author learns nothing new. A builder adding saved data learns one rule.
