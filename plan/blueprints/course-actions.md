# The course server's actions, and the one door

Steps 2 and 3 of [arch/PLAN.md](../arch/PLAN.md), decision N101. A part others build on: the server's routes, the website's client and the coming MCP all read the action list.

## What it is for

To write once what an AI or the website can ask the course server to do (each action's name, what it is for, who may call it, what it takes, what it answers and how it can fail), and to run every such request through one function on the server that checks it the same way. It is not the work itself: that stays in `server/src/courses.ts`, unchanged.

## Files

- `packages/course/src/actions.ts`, published as `@syntax-platform/course/actions`: the list, as data. No server code, no database.
- `packages/course/package.json`: the new entry point.
- `server/src/door.ts`: `runAction(db, caller, actor, name, input)`.
- `server/src/courses.ts`: `Fail` gains `code`; `fail()` takes it from the status unless given; the stale version and taken short id give their own codes.
- `server/src/app.ts`: the routes of the eleven actions become one line each through `door.ts`.
- `server/test/door.test.ts`: the codes, the checks, and every answer read against its answer schema.

## `actions.ts`, in order

1. `ERROR_CODES`: `not_signed_in`, `not_allowed`, `not_found`, `bad_input`, `conflict`, `stale_version`, `id_taken`, `refused`, `too_many`, `server_error`, with `type ErrorCode`, and `codeOf(status)`: 400 `bad_input`, 401 `not_signed_in`, 403 `not_allowed`, 404 `not_found`, 409 `conflict`, 422 `refused`, 429 `too_many`, anything else `server_error`.
2. `ROLES` (`viewer`, `commenter`, `editor`, `owner`) and `type Role`. The server's own `ROLES` is this one.
3. Small shared schemas: `CourseId`, `RequestId` (1 to 64 letters, digits, `_` and `-`), `Version`, `Change`, `Problem`.
4. `ACTIONS`: an object, one entry per action, each `{ does, method, path, gate, input, answer }`:
   - `does`: one line an AI reads.
   - `method` and `path` (`/api/courses/:courseId/ops`): how the website reaches it over HTTP. Path words after `:` are input fields.
   - `gate`: `'anyone'` (no sign-in), `'signed-in'`, or the least `Role` on the course named by `courseId`.
   - `input`: a zod object. It checks the shape only; the course core still checks the course and the edits and answers with where and what to write. So `course` and `ops` are `unknown` here, and optional to the door so the core can say what is missing.
   - `answer`: a zod object for what comes back.

   The twelve: `list_courses`, `read_course`, `read_outline`, `read_lesson`, `list_kinds`, `read_kind` (added by N116), `check_course`, `create_course`, `edit_course`, `undo`, `redo`, `undo_run`.
5. `type ActionName`, `ActionInput<N>`, `ActionAnswer<N>`.
6. `inputJsonSchema(name, kinds)`: the JSON Schema an MCP tool shows, with `ops` replaced by the real list of edits (`listOps()`) and `course` by the course's schema (`courseJsonSchema(kinds)`), so an AI sees `lesson.rename` and its arguments rather than "anything".

## `door.ts`

`runAction(db, caller, actor, name, input): Promise<Done<answer>>`, in this order:
1. Parse `input` with the action's schema. A failure is `400 bad_input`, the message naming the first field and what it must be (`requestId: ...`), so the existing "requestId" refusals keep their words.
2. If the action's role is a course role, `requireRole` on `courseId` (as `gate` does today), then refuse a removed course with `404 not_found` and the words it has today.
3. Call the function in `courses.ts` with the parsed fields.

`app.ts` makes each action's route with `act(name)`, which gathers the input from the path and the JSON body (the routes say `:id`; `act` names it as the action's path does, `courseId` or `runId`), runs it, and answers as `reply` does today. The door's answer keeps `ok` apart from the action's own answer, because a course check answers with an `ok` of its own. Only the actions' routes change; every other route is as it was.

## What changes for a caller

- Every refusal from the server carries `code` beside `error` (and `problems` where there were problems), because `reply` in `app.ts` adds it for every route, not only the actions'. Nothing else in any answer changes. The 54 existing server tests prove it.
- The list of courses in Removed moves from `GET /api/courses?removed=1` to its own route, `GET /api/removed`, so `list_courses` has one meaning. Nothing outside Syntax calls the server yet, so the API is changed in place with no old form kept (the owner, 2026-12-19: one clean API, the website and the server changed together).
- `undo` with a `version` that is not a whole number, `edit_course` with a non-text `summary` or a non-whole `baseVersion`: still 400, now with `code: 'bad_input'` and the field's name.

## Tested by

`server/test/door.test.ts`:
- each code from a real request: `bad_input` (a bad `requestId`), `not_signed_in`, `not_allowed` (another person's course), `not_found` (an unknown lesson), `stale_version` (an old `baseVersion`), `id_taken` (a second "slopes"), `refused` (a page with a problem, with `problems`), `conflict` (nothing to undo);
- every action called once on a real course, and its answer parsed with its `answer` schema;
- `inputJsonSchema('edit_course', ...)` lists `lesson.rename` among the edits;
- names unique and in `snake_case`, every path's `:words` present in its input.

## Other ways it could have been written

- **Checks inside each function of `courses.ts`.** Eleven parse-and-role blocks, and still no list for the MCP to show.
- **A new `packages/contracts`.** Its own build, install and CI step for one file; the course package is already what the server, the CLI and the website share.
- **Every route made from actions,** including publish, members, links, runs and makers. They are the website's alone; a later need can move them.
- **Deep input schemas** (the real course and edit schemas in `input`). The core's own refusals say more ("There is no lesson "x". Lessons are: ..."), and the tests hold those words. The deep schemas are shown to an AI through `inputJsonSchema` instead.

## The original

The original app has no course server. Nothing to match.
