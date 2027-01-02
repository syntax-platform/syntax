# Syntax course server

Syntax's first server. It keeps each course as one checked document with an ordered change log, and it is the one way in for every writer: the website's course editor, the CLI, and AIs. Every change goes through the course core in `packages/course`, so it is checked the same way whoever sends it.

AI apps reach Syntax at `/mcp`. That is `packages/mcp`, mounted in one place, `src/mcp.ts`, for every connection. Admins have more tools at `/mcp/admin` from the admin system, a service of its own that `src/admin.ts` hands calls on to (`docs/running/admin.md`); the server runs without it. Each tool calls `runAction` in `src/door.ts` with the same OAuth 2.1 tokens. A session is one run and lives entirely in its id, so a deploy or restart never ends a conversation. `test/mcp/` tests the whole way, from a real AI client to the database, and `bench/` (`npm run test:courses`) marks the courses a weak AI makes that way (`docs/running/releases.md`). Publishing, unpublishing, removing and restoring stay person-only.

## Run it locally

Node 26 and npm.

```sh
cd server
npm run course   # install and build packages/course once (the server imports its build)
npm ci
npm run dev      # http://localhost:8787, restarts on change
```

With no `DATABASE_URL` it keeps a PGlite database in `server/data/pg`. Migrations run at start.

Environment (names only; never commit values):

| Name | What |
|---|---|
| `PORT` | Port, default 8787. |
| `DATABASE_URL` | A `postgres://` URL for Postgres, or a folder for PGlite. Default `./data/pg`. |
| `CLERK_JWT_KEY` | Clerk's PEM public key, for checking session tokens with no network call. |
| `CLERK_SECRET_KEY` | Used to fetch Clerk's keys when `CLERK_JWT_KEY` is not set. |
| `SYNTAX_SERVER_URL` | This server's public address, used in the OAuth metadata. Default `http://localhost:<PORT>`. |
| `SYNTAX_SITE_URL` | The website, which shows the approval screen at `/connect`. Default `http://localhost:5189`. |
| `SYNTAX_ORIGINS` | Comma-separated website origins a token may be made for (`azp`). Default `http://localhost:5189`. |
| `SYNTAX_ADMIN_USER_IDS` | Comma-separated Clerk user ids of the owners of Syntax. They see `/admin` and may make other admins there. Left out, there are none. |
| `SYNTAX_ADMIN_URL` | Where the admin system is: an address, or a `file:` URL to run it inside this process, as Dev does. Left out, there is no portal for anybody. |
| `SYNTAX_LOG_QUIET` | `1` hides info logs. |
| `SYNTAX_SLOW_QUERY_MS` | A query slower than this is logged, without its values. Default 300. |
| `VOICE_URL` | The voice of the robot in a lesson: [serve.py](voice/serve.py), running beside this server, which needs Python and ffmpeg. How it says things is one file, [profile.json](voice/profile.json). Left out, it says nothing. |
| `SYNTAX_REPORT_READ_KEY` | Lets `npm run reports` read the problems people report. At least 32 characters. Without it nobody can read them. |

Checks: `npm run typecheck` and `npm test` (in-process with PGlite, a few seconds). `TEST_POSTGRES=postgres://postgres@127.0.0.1:5432/postgres npm test` runs the same tests on a real Postgres, as CI also does: PGlite does one thing at a time, so two requests at once only meet there.

## Auth

Every call under `/api` sends `Authorization: Bearer <token>`:

- a Clerk session token from the website (`getToken()`); the user id is its `sub`;
- or the access token of an **AI connection**. Nobody handles a key. An AI app (an MCP client, or the CLI) connects the way a person signs in, with OAuth 2.1 as the MCP spec asks:
  1. it finds the server from `/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server` (a 401 also points there in `WWW-Authenticate`);
  2. it registers itself at `POST /oauth/register` (dynamic client registration);
  3. it sends the person to `GET /oauth/authorize` with PKCE (S256). The server checks the request and redirects to the website's approval screen, `/connect?...`;
  4. the website, signed in with Clerk, shows "Let Claude work on your courses?" (the app's name comes from `GET /api/connect/app?client_id=`), and sends `POST /api/connect { ...the same params, allow }`. The answer is where to send the browser, back to the app with a one-use code;
  5. the app exchanges the code at `POST /oauth/token` for an access token (1 hour) and a refresh token (30 days, rotated on use).

  Calls with a connection's token act as `ai`; with `X-Syntax-Run: <id>` the change carries that run id, and with `X-Syntax-Actor: cli` they act as the CLI. Only hashes of codes and tokens are stored. A person sees and removes their connections in Profile: `GET /api/connections` (name, when allowed, last used) and `DELETE /api/connections/:id`, which ends every token of that connection at once.

## HTTP

The actions an AI and the website use (plan, write a lesson, list, read, outline, lesson, kinds, check, create, edit, undo, redo, undo a run) are written once in `packages/course/src/actions.ts` and run through one door, `src/door.ts`, which checks the input and the caller's role before the work in `src/courses.ts`. The MCP's tools are the same actions. An AI's course must also pass the craft check (`packages/course/src/craft.ts`), and its choices are put in a mixed order. Every refusal is `{ code, error }`, with `problems` when the course core found some; `code` is one of `not_signed_in`, `not_allowed`, `not_found`, `bad_input`, `conflict`, `stale_version`, `id_taken`, `refused`, `too_many`, `server_error`.

The server keeps the authoring plan separately from learner progress in `src/plans.ts`. Send only `courseId` to `plan_course` to recover the next lesson, pending unit or a refused draft. A plan without a saved lesson is private to its owner. Once a course exists, resuming requires editor access. Everything an AI did to make it, each refusal among it, is kept by `src/trail.ts` for its owner and for admins (`GET /api/courses/:id/trail`), and never goes out with the course. See the [tool responses](../packages/mcp/README.md#how-a-course-continues).

To retry a create, edit (`/ops`), undo or redo safely, send the same `requestId` in the JSON body. Use 1 to 64 letters, digits, underscores or hyphens. Use a fresh id for each new action, even after another edit. A retry returns the first successful answer. A rejected write leaves its id free. Create ids are unique per owner. Edits, undo and redo share ids per course. A different caller or connection gets 409 if it uses an id already taken.

| Route | Role | Does |
|---|---|---|
| `GET /api/reference` | none | Each lesson type and each edit in a line (`list_lesson_types`), and a `version` hash. |
| `GET /api/reference/:kind` | none | One lesson type whole (`read_lesson_types`): its input schema, answer shape, an example that passes the checker, and advice. |
| `POST /api/check-course` | none | `{ course }`: upgraded, worked out and checked as a save would be, writing nothing. Returns `{ ok, problems, warnings, notes }`. |
| `POST /api/voice` | none to hear, signed in to have one made | `{ sentences, courseId?, ahead? }`: for each, its recording (`id`, when each word begins and ends, and how the mouth looks) or null, and `more`: the missing ones are being made, ask again. The whole protocol is at the top of [voice.ts](src/voice.ts). |
| `GET /api/voice/:id` | none | The sound of a recording, as m4a. |
| `GET /api/published/course/:id` or `GET /api/published/course/:id/:number` | none | The newest or a numbered release, with its course, draft version, release number, note, publication time and maker name. |
| `GET /api/contributors` | none | Who on GitHub has an account here (`{ contributors: [{ github, maker }] }`). An admin ties them together in the portal, through `setContributor` ([contributors.ts](src/contributors.ts)). |
| `GET /api/makers/:makerId` | none | Public maker profile (`{ maker, courses }`): lists only published, unremoved courses from their latest releases. |
| `GET /api/maker` and `PUT /api/maker` | signed-in person | Read or set your own `displayName`, returning `{ id, displayName, official }`. Choose a name of 1 to 80 characters before publishing. |
| `GET /api/courses` | signed in | My courses, owned and shared, with `status` (`draft` or `published`), `lastAi` and `maker` from the account. |
| `POST /api/courses` | signed in | `{ course }` read and checked as `check-course` does and saved as version 1; answers `{ id, version }`. `schemaVersion` and `kind` may be left out. A short id the owner already has is refused with 409 and a free one to use (`slopes-2`). On creation and edits the server works out keypad and tiles answers. Send the question without `worked`. |
| `GET /api/courses/:id/trail` | owner or admin, signed in on Syntax | How an AI made it: what was asked, the plan, every try at a lesson and every refusal. A plan that never became a course has one too. |
| `POST /api/plans` | signed in | `plan_course`. A subject and a topic are answered with how to teach them and a `key`; the plan sent back with that key is kept (`src/plans.ts`) and answered with its `courseId`. The course itself appears with its first lesson. |
| `POST /api/plans/:id/lessons` | editor | `write_lesson`: `{ lessonId, pages, words? }`, one lesson of the plan. It is refused with every problem at once, or saved and answered with the plan of the next one. |
| `GET /api/courses/:id` | viewer | `{ id, version, course, role, linkAccess, status, listed, publishedVersion, maker }` |
| `GET /api/courses/:id/outline` | viewer | The course's fields, each lesson and page by id, kind and task line, and the checker's warnings by lesson and page id. No page inputs. |
| `GET /api/courses/:id/lessons/:lessonId` | viewer | One lesson whole. An unknown lesson answers 404 with the lesson ids. |
| `GET /api/courses/:id/changes?after=N` | viewer | Changes after version N, oldest first. |
| `POST /api/courses/:id/ops` | editor | `{ ops, baseVersion?, summary? }`. Answers `{ version, change }`, as undo and redo do. 409 when stale, 422 with the core's fix when refused. The summary (one line) is kept on the change. |
| `POST /api/courses/:id/ops` summary | | An optional `summary` (one line) is kept on the change. |
| `POST /api/courses/:id/undo` | editor | `{ version? }`: applies the stored inverse as a new change; without a version, my latest edit from this sign-in or this exact connection. A connection can only select its own changes. Undoing an undo is a redo. Refused with a plain reason when it no longer applies. |
| `POST /api/courses/:id/redo` | editor | Redoes my latest undo from this sign-in or connection, if I made no edit since. |
| `POST /api/courses/:id/publish` | owner, signed in on Syntax, never a connection | Checks the current course and optional `note`, creates a numbered release and lists it. Returns `{ number, publishedVersion }`. At most 20 per maker per UTC day. A 429 includes `resetAt` in milliseconds and `next`. |
| `POST /api/courses/:id/unpublish` | owner, signed in on Syntax, never a connection | Hides the course from public release routes and profiles while keeping release history. |
| `DELETE /api/courses/:id` | owner, signed in on Syntax, never a connection | Moves the course to Removed for 30 days and closes live rooms. |
| `GET /api/courses/:id/members`, `PUT /api/courses/:id/members` | viewer, owner | `{ userId, role }`: editor, commenter, viewer, or null to remove. |
| `GET /api/runs` | signed in | Recent AI runs across the account (`?status=working` optional). |
| `POST /api/runs/:id/undo` | starter or their signed-in user | Returns `{ undone, kept }` with ids, names and a reason for each course kept. One new version per course, newest edits reversed first. New courses go to Removed. Published copies stay available. |
| `GET /api/removed` | owner | Drafts available to put back for 30 days. |
| `POST /api/courses/:id/restore` | signed-in owner | Put a removed course back with its history. |
| `GET /api/courses/:id/runs` | viewer | The AI runs, newest first, with `status` (`working`, `finished`, `stopped`), `lessonId`, `pageId` and summary. |
| `PUT /api/courses/:id/runs/:runId` | editor | `{ status: working \| finished \| stopped, summary?, job?, lessonId?, pageId? }`, by whoever started the run. A run also opens on its first change. |
| `PUT /api/courses/:id/link` | owner | `{ access }`: none, viewer, commenter or editor. |
| `GET /api/connections`, `DELETE /api/connections/:id` | signed in person | The AI apps I allowed; removing one deletes its tokens, marks its active runs `stopped` and announces `connection_revoked`. |

A course you may not see answers 404, not 403.

## Live (`/api/live`, websocket)

One room per course, plus an account room (`scope: "account"`). Edits never go over the socket; it only announces what committed.

- Client: `hello { token, courseId, since? }` or `hello { token, scope: "account" }`, `here { lessonId?, pageId? }`, `reauth { token }` (before the token expires, or the room closes the socket with 4001).
- Server (course room): `ready { clientId, version, role, people, runs }`, then any changes after `since`; `change { version, kind, undoes, actor, summary, ops, createdAt }`; `run { run }`; `published { version, number }`; `unpublished {}`; `people { joined | moved | left }`; `role { role }` (null, then close 4003, when access is removed).
- Server (account room): `ready { clientId, runs }`; `run { run }`; `course { courseId, version, kind, status, lastAi }`; `connection_revoked { connectionId }`.

A tab whose version is not `change.version - 1` reads `changes?after=` to catch up.

## Logs

One JSON line per event on stdout (warnings and errors on stderr): `time`, `level`, `event`, `requestId` and fields. Every refusal is logged with its reason. The website sends the `requestId` with each call and writes it in its own log, so one id goes from a press to the query it caused. A failed query is logged without its values, because they are somebody's words.

**Problem reports.** Report a Problem sends the website's log from a minute before the problem, at most 150 lines, as `packages/course/src/reports.ts` allows: event names, ids, codes and times, nothing that could be a name or an answer. Words the person adds come as a second report that names the first, with every word not on its short list made a star. They are kept 30 days. `npm run reports` lists them, each with its added words, and `npm run reports -- <id>` shows one with the server's own lines beside it. It needs `railway login`.

## Where the code came from

Ported from files Syntax wrote in the old Canvas fork (commit `113ec4a5`): the data layer from `canvas/server/courses.ts`, `courseRoutes.ts` and `db/courseDocs.ts`, and the Clerk token check from `canvas/server/clerkToken.ts`. Everything else (roles, the live room, OAuth for AI connections) is written new from the idea and the specs; no Doop code is copied.
