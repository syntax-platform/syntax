# Syntax course server

Syntax's first server. It keeps each course as one checked document with an ordered change log, and it is the one door every writer uses: the website's course editor, the CLI, and later AIs. Every change goes through the course core in `packages/course`, so it is checked the same way whoever sends it.

Decided in N64 (`plan/DECISIONS.md`); the design is `plan/research/editor/doop-server.md`, section 5.

This is the foundation the MCP will sit on. There is no `/mcp` endpoint yet. Each action (read, apply ops, changes after, undo, redo, check a page, publish) is one function in `src/courses.ts`, and the change log already records the actor kind (`person`, `cli`, `ai`) and an AI's run id, so MCP tools can later be thin calls into the same functions.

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
| `CLERK_SECRET_KEY` | Used instead to fetch Clerk's keys when `CLERK_JWT_KEY` is not set. |
| `SYNTAX_ORIGINS` | Comma-separated website origins a token may be made for (`azp`). Default `http://localhost:5189`. |
| `SYNTAX_LOG_QUIET` | `1` hides info logs. |

Checks: `npm run typecheck` and `npm test` (in-process with PGlite, a few seconds).

## Auth

Every call under `/api` sends `Authorization: Bearer <token>`:

- a Clerk session token from the website (`getToken()`); the user id is its `sub`;
- or a personal API key (`sk_syntax_...`), made with `POST /api/keys` while signed in. Only its SHA-256 is stored. A key acts as the CLI; with `X-Syntax-Actor: ai` and an optional `X-Syntax-Run: <id>` it acts as an AI, and its changes carry that run id.

## HTTP

| Route | Role | Does |
|---|---|---|
| `GET /api/reference` | none | The ops and page kinds with input schemas, examples and advice. |
| `POST /api/check-page` | none | `{ kind, input }`: a dry run of one page through the checker. |
| `GET /api/published/:id` | none | The published copy, for learners. |
| `GET /api/courses` | signed in | My courses, owned and shared. |
| `POST /api/courses` | signed in | `{ course }`: checked, saved as version 1. |
| `GET /api/courses/:id` | viewer | `{ version, course, role, linkAccess, publishedVersion }` |
| `GET /api/courses/:id/changes?after=N` | viewer | Changes after version N, oldest first. |
| `POST /api/courses/:id/ops` | editor | `{ ops, baseVersion? }`. 409 when stale, 422 with the core's fix when refused. |
| `POST /api/courses/:id/undo` | editor | `{ version? }`: applies the stored inverse as a new change; without a version, my latest change. Refused with a plain reason when it no longer applies. |
| `POST /api/courses/:id/redo` | editor | Redoes my latest undo, if I made no edit since. |
| `POST /api/courses/:id/publish` | owner | Publishes the current version. |
| `GET /api/courses/:id/members`, `PUT /api/courses/:id/members/:userId` | viewer, owner | `{ role }`: editor, commenter, viewer, or null to remove. |
| `PUT /api/courses/:id/link` | owner | `{ access }`: none, viewer, commenter or editor. |
| `POST /api/keys`, `GET /api/keys`, `DELETE /api/keys/:id` | signed in | API keys. |

A course you may not see answers 404, not 403.

## Live (`/api/live`, websocket)

One room per course. Edits never go over the socket; it only announces what committed.

- Client: `hello { token, courseId, since? }`, `here { lessonId?, pageId? }`, `reauth { token }` (before the token expires, or the room closes the socket with 4001).
- Server: `ready { clientId, version, role, people }`, then any changes after `since`; `change { version, kind, target, actor, ops, createdAt }`; `people { joined | moved | left }`; `role { role }` (null, then close 4003, when access is removed).

A tab whose version is not `change.version - 1` reads `changes?after=` to catch up.

## Logs

One JSON line per event on stdout (warnings and errors on stderr): `time`, `level`, `event`, `requestId` and fields. Every refusal is logged with its reason.

## Where the code came from

Ported from files Syntax wrote in the old Canvas fork (commit `113ec4a5`): the data layer from `canvas/server/courses.ts`, `courseRoutes.ts` and `db/courseDocs.ts`, and the Clerk token check from `canvas/server/clerkToken.ts`. Everything else (roles, the live room, API keys) is written new; no Doop code is copied.
