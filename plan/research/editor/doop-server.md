# Research: Doop's server, sync and data, and what a course editor needs

Status: research for the editor rewrite (after N62), written 2026-12-11 from `origin/next`.
Angle: `canvas/server/`, `canvas/shared/`, `canvas/cli/` and `packages/course/`.

**The latest ruling shapes section 5.** The course editor will live inside the Syntax website (the app at the repo root), and `canvas/` is being removed. So this paper treats Doop as a reference only. The proposed server serves the website's editor and AIs over MCP, uses Syntax's Clerk directly and stays as small as it can.

## 0. The short version

- Doop's server is huge: about 106,000 lines of server TypeScript (plus 53,000 in `shared/`, 8,500 in `cli/` and 98,000 in tests), 62 tables, 76 migration files and 54 runtime dependencies. A course editor needs perhaps 3% of it.
- The useful ideas are few and small. Verify the Clerk token by its public keys. Keep one checked course document with a versioned change log. Use one websocket room per document for presence and changes. Give roles as view, comment and edit.
- The course data layer already on `next` is the right shape: `courses` plus `course_changes`, `applyOps` from the core, and an optimistic version check. Its weakness is that it is bolted onto Doop. It draws frames as views, tabs learn of changes only through Doop's frame messages, the undo op is returned but never stored, and it has no presence of its own.
- The rewrite should keep `packages/course` as is, port the data layer ideas (it is Syntax's own code), and write a server of roughly 1,000 to 1,500 lines. That server has 4 tables, about 10 HTTP routes, 6 websocket messages and 8 MCP tools.

## 1. How Doop's server works, end to end

### 1.1 Process and storage

- One Node process: `canvas/server/index.ts` (4,218 lines) holds Express, every HTTP route, the websocket server (`new WebSocketServer` at line 3732) and the boot.
- Database: `canvas/server/db/index.ts`. Postgres when `DATABASE_URL` is set, otherwise PGlite (embedded Postgres in WASM) persisted to `./data/pg`. Drizzle ORM. Migrations come from `drizzle-kit generate` and are applied at boot. `pgliteUpgrade.ts` upgrades old PGlite directories.
- Schema: `canvas/server/db/schema.ts` (1,310 lines, 62 tables) plus `auth-schema.ts` (Better Auth's `user`, `session`, `account`, `verification`, and the OAuth provider tables `oauth_application`, `oauth_access_token`, `oauth_consent`, `jwks`).
- Migrations: `canvas/server/db/migrations/0000` to `0075` (76 files, 1,228 lines of SQL). `0000` doubles as an idempotent baseline. Most of the later ones add design-tool features: storybook sources (0065), agent webhooks (0066), the OAuth provider (0067), CLI agent preferences (0068), folders and groups (0071), canvas previews (0072). Only `0074_course.sql` (adds `canvases.course jsonb`) and `0075_course_documents.sql` are course work.

### 1.2 The store and the journal

- `canvas/server/store.ts` (1,938 lines) is an in-memory model of canvases, pages and frames. Reads are served from memory. Writes are written through to Postgres by `canvas/server/db/persist.ts` (2,456 lines). Frame HTML is paged in and out lazily (`frameHtml.ts`, `frameRest.ts`, and `store.loadPages(id, 'all' | scope)`).
- `canvas/server/journal.ts` (359 lines) is a unit of work built on `AsyncLocalStorage`. A write changes memory at once and records its own undo. Everything that leaves the process waits for the commit: database writes, room broadcasts, events and jobs. A throw rolls memory back in reverse. Each HTTP request, MCP tool call and agent tool call is one transaction (`runOperation` in `workBudget.ts`). It gives no isolation, so undos check that they still own what they put back.
- `canvas/server/actions.ts` (3,903 lines) holds the named operations (`createFrame`, `updateFrame`, `deleteFrame`, `setCanvasPages`, `renameCanvas` and many design ones). Routes, MCP tools and the agent all call these.
- Why it is this complex: frames are big HTML blobs streamed by AIs, so Doop keeps them in memory, batches the writes and needs rollback across memory and database. A course document is small JSON (kilobytes), so a course server needs none of this. One awaited database transaction per change is enough, which is exactly what `db/courseDocs.ts` already does.

### 1.3 Auth: Better Auth plus the Clerk bridge

- `canvas/server/auth.ts` (669 lines) sets up Better Auth on Doop's own database: email and password, cookie sessions, the `admin` plugin (roles by email list, bans, impersonation), `genericOAuth` for SSO, and `mcpOAuthPlugins` from `mcpOAuth.ts` (Doop is an OAuth provider, so MCP clients can sign in).
- The Clerk bridge, written for Syntax: `canvas/server/clerkToken.ts` (64 lines) and `canvas/server/clerkSession.ts` (109 lines). The page signs in with Clerk and posts its session token to `/api/clerk/session`. `clerkIssuerFromPublishableKey` derives the issuer from the publishable key. `verifyClerkToken` checks the signature against `<issuer>/.well-known/jwks.json` (via `jose`), the issuer, the time and `azp` against the allowed origins. The person is keyed by the token's `sub`, never by email, which is correct. It then creates a Better Auth user with a placeholder email (`clerk-<sub>@users.syntax.invalid`) and an `account` row with `providerId = 'clerk'`, and sets a Better Auth session cookie.
- So two identity systems run side by side, and every Clerk person also gets a shadow user. The rewrite should drop the shadow. Verify the Clerk token on each request, or once per websocket, and use `sub` as the user id.

### 1.4 Access, roles and link sharing

- `canvas/shared/canvasRole.ts`: `CanvasRole = 'view' | 'comment' | 'edit'` and `LinkAccess = 'none' | 'view' | 'comment' | 'edit'`.
- `canvas/server/access.ts` (408 lines) and `accessReads.ts`: access is the owner, plus `canvas_members` rows, plus everyone when `canvases.link_access` allows. There are also workspaces (`workspaces.ts`, 815 lines), folders and groups (0071), invites and seats.
- `canvasShares.ts` and `links.ts` build share and deep links (`/c/<id>?frame=&page=&comment=`).
- A course needs: an owner, members with a role, and link access. Workspaces, folders, groups and seats are not needed.

### 1.5 The websocket room

- One room per canvas in `canvas/server/index.ts`, from line 3732. The client sends `join`, then `cursor`, `viewport`, `editing` and `frame:drag` (schemas in `canvas/shared/roomSchemas.ts`, union `ClientMessage` in `shared/types.ts:671`).
- The server sends `init` (the whole canvas plus presences, activity, tasks, feedback, comments, decisions and proposals), then `presence:join`/`presence:leave`, `cursor`, `viewport`, `editing`, `status` and `role`. It also sends a long list of change messages: `frame:created`, `frame:updated`, `frame:deleted`, `frame:streaming`, `canvas:renamed`, `canvas:pages`, `comment`, `task`, `activity`, `tokens`, `component`, `library` and more (`shared/types.ts:704` onwards).
- Broadcasts are queued in the journal and sent after commit. Cursors and viewports are relayed without being stored. A `role` message is pushed when the share link changes.
- For courses, change messages are frame messages. A tab sees a course change only as "frame X's HTML changed". It never sees "version 7, ops [...]".

### 1.6 History and versions

- `frame_versions` (`schema.ts:305`): append-only snapshots of a frame's HTML before a burst of edits, pruned per frame. Served by the MCP tools `list_frame_versions` and `restore_frame_version` and by the `restore-version` route.
- The undo stack in the journal is for rollback only, not user undo.
- For courses this is replaced by `course_changes`. It is a better history: each row names its ops and actor, not only an HTML snapshot.

### 1.7 Comments

- `comments` table (`schema.ts:528`): anchored to a frame and element (`element_id`, `element_origin`), or to a page and a world point. It is threaded by `parent_id`, can be addressed to an agent (`for_agent`, `target_agent`, `claimed_by`, `failed_at`) and can be resolved. `commentNotifications.ts` sends email, and the room pushes `comment`.
- For courses, the anchor should be course ids (`lessonId`, `pageId`, optionally a path into the page input), not pixels or DOM ids.

### 1.8 MCP and how AIs edit

- `canvas/server/mcp.ts` (2,040 lines) registers 46 tools on `McpServer` ("doop-canvas"), served over Streamable HTTP at `/mcp`. Auth is by agent key (`agentKeys.ts`, `dpk_` keys) or by Doop's own OAuth (`mcpOAuth.ts`, consent at `/api/mcp-consent`).
- The tools are design-centric: `create_frame`, `set_frame_html`, `edit_frame_html`, `append_frame_html`, `inspect_frame`, `get_frame_screenshot` (Puppeteer, `screenshot.ts` with 1,002 lines and `renderBrowser.ts`), tokens, guidelines, prototypes, `generate_image`, comments (`get_comments`, `reply_to_comment`, `resolve_comment`), `set_status` and versions. There are no course tools. Course frames are protected by `courseWriteGuard.ts`, which refuses raw HTML writes to them.
- Each tool call is one journal transaction, so a refused call writes nothing. Writes stream into the room live, which is what made AI edits "appear in the windows".

### 1.9 The resident and local agents

- `resident.ts` (2,438 lines) is Doop's in-app agent, with model accounts, providers, allowances and work budgets (`modelAccounts.ts` with 1,792 lines, `agentModel.ts`, `openaiAgent.ts`, `chatCompletionsAgent.ts`, `customProviders.ts`).
- `localAgent.ts` (206 lines) plus `localAgentRuns.ts` (234) let a person's own Claude Code or Codex act on a canvas. The server exposes a per-run MCP endpoint (`/local-agent/mcp/:id`, `index.ts:1247`) and the desktop side runs the CLI agent with that endpoint.

### 1.10 The CLI

- `canvas/cli/doop.ts` plus `canvas/cli/doop/*.ts` (about 8,500 lines with the server side). It is built to `public/cli/doop.mjs` by `scripts/build-doop-cli.mjs`, so the server always hands out a matching CLI.
- Commands: `login` (browser approval, `cliConnect.ts`, or `--key`), `link`, `pull`/`push` (frames as files, with conflict checks in `sync.ts`), `screenshot`, `wait` (blocks until someone comments) and `call <tool>` (any MCP tool over HTTP, `client.ts`).
- `packages/course/src/cli.ts` (123 lines) is already a course CLI over files (`syntax-course`). The rewrite needs only that, plus a remote mode that calls the server's ops endpoint.

## 2. The course data layer on `next`

Files: `canvas/server/courses.ts` (263 lines), `canvas/server/courseRoutes.ts` (75), `canvas/server/db/courseDocs.ts` (81), `canvas/server/courseWriteGuard.ts` (20), `canvas/server/db/migrations/0075_course_documents.sql`, `canvas/shared/coursePages.ts` (88), and `packages/course/` (5,180 lines).

### 2.1 What it does

- Tables (0075): `courses(canvas_id pk, document jsonb, version int, updated_at)` and `course_changes(canvas_id, version, actor jsonb, ops jsonb, created_at)` with a unique `(canvas_id, version)` index.
- `insertCourseDoc` writes version 1 with a `course.create` log row. `saveCourseChange` does `UPDATE ... WHERE version = base` and inserts the log row in one transaction, and throws `CourseVersionConflict` if no row matched. That is correct optimistic concurrency that holds across processes.
- `applyCourseOps` (`courses.ts`) serialises per course in memory, reads the document, checks the optional `baseVersion` (409 with a "read changes after N" fix), runs the core's `applyOps`, saves, then calls `drawCourse` to write frames as views. A frame failure is logged and does not undo the saved change.
- Routes (`courseRoutes.ts`): `GET /api/courses/reference` (ops and kinds), `POST /api/courses`, `GET /api/courses/:id`, `GET /api/courses/:id/changes?after=N`, `POST /api/courses/:id/ops` and `GET /api/courses`. Roles are reused from the canvas (view to read, edit to change).
- `packages/course`: a zod `Course` document (`src/doc.ts`: course, lessons, pages of a `kind` with `input`, stable kebab-case ids, levels derived from `levelSize`), `checkCourse` (`src/check.ts`), a kind registry with per-kind input schemas (`src/kinds.ts`, `src/parts/`), and 10 reversible ops (`src/ops.ts`: `course.rename`, `course.describe`, `lesson.add/remove/restore/move/rename`, `page.add/remove/set`). Each returns `{ course, undo }`. It also has `listOps()` for self-description, a `CourseStore` interface with `subscribe` (`src/store.ts`), schema upgrades (`src/upgrade.ts`) and learner work and marking (`src/work/`).

### 2.2 What is good

1. One source of truth: the document row, never frames.
2. Every change is ops through the core, so it is checked identically for the website, the AI and the CLI.
3. The change log with the actor is history, audit and catch-up feed in one.
4. The optimistic version check is in SQL, not only in memory.
5. Error replies are written as fixes an AI can act on ("Read GET ... /changes?after=3 and send the ops again").
6. Structured, prefixed logs on every refusal (`[courses] ...`).

### 2.3 What is missing

1. **Live updates to tabs.** No course message goes over the websocket. Tabs only see frame HTML change. A Syntax-site editor would see nothing at all. It needs a `change {version, actor, ops}` push per course.
2. **Undo from the log.** `applyOps` returns `undo`, and the route returns it to the caller, but `course_changes` does not store it. So nobody can undo someone else's change, or undo after a reload. Store `undo` (the inverse op list) in each row and add `POST /undo` that applies the inverse of the latest change made by that actor, as a new change.
3. **Presence.** Doop's presence is per canvas and per frame (`editing.frameId`). A course needs "who is here, and on which lesson or page".
4. **Course-level roles.** Access borrows the canvas's members and link access. Without canvases, a course needs its own members table.
5. **Publishing and releases.** N60 asks for numbered releases. Nothing stores "published version N" yet, so Syntax cannot read a release.
6. **Ids are canvas ids.** `courses.canvas_id` is the key, and `course.id` (the kebab id) is not unique anywhere. The rewrite should key by its own id and keep `slug` unique per owner.
7. **The in-memory `serialize` queue** is per process. The SQL check makes it safe, but with two processes the second gets a 409 instead of waiting. That is fine and should be kept, but documented.
8. **Comments on course parts**, and an AI-facing "check this page renders" tool, do not exist.
9. **Assets** (images in page inputs) have no story outside Doop's `assets.ts` and S3.

### 2.4 What the rewrite should keep

- `packages/course` whole, as the only way a course changes.
- The two tables, extended (section 5), and `saveCourseChange`'s SQL pattern.
- The route shapes `/reference`, `/:id`, `/:id/changes?after=`, `/:id/ops` with `baseVersion`, and the fix-style errors.
- Drop `drawCourse`, `coursePages.ts`, `courseWriteGuard.ts` and frames. The website renders pages from the document directly.

## 3. Each server feature for a course editor

| Feature (files) | Verdict | Reason |
|---|---|---|
| Express monolith (`index.ts`) | Rebuild simpler | A small router is enough for about 10 routes. |
| Better Auth, email sign-in, admin plugin (`auth.ts`, `auth-schema.ts`) | Drop | Syntax signs in with Clerk. A second identity system means shadow users. |
| Clerk token check (`clerkToken.ts`) | Keep the logic, port it | Correct and small: JWKS, issuer, `azp`, `sub`. It is Syntax-written (see licence notes). |
| Clerk session bridge (`clerkSession.ts`) | Drop | It exists only to feed Better Auth cookies. Verify the Clerk token per request instead. |
| In-memory store, write-through persist, journal (`store.ts`, `db/persist.ts`, `journal.ts`, `frameHtml.ts`, `frameRest.ts`) | Drop | Course documents are small JSON. One DB transaction per change replaces all of it. |
| Postgres via Drizzle, PGlite fallback (`db/index.ts`) | Keep the idea, rebuild simpler | Postgres for production. PGlite is useful for tests and local work, but it costs about 1 s of migration per boot and adds a WASM dependency (see section 4). |
| 76 migrations | Drop | Start a fresh schema at 0000 with 4 tables. |
| Websocket room: presence, cursors, viewport, editing (`index.ts` 3732+) | Rebuild simpler | Keep join, presence and "where am I" (lesson or page). Drop canvas cursors and viewports unless the editor keeps a canvas. Add course change pushes. |
| Frame change broadcasts, streaming | Drop | Replaced by `change {version, ops}`. |
| Canvas roles and link access (`canvasRole.ts`, `access.ts`) | Keep the model, rebuild | view, comment and edit, plus link access, fit a course. Re-key to courses. |
| Workspaces, folders, groups, seats, invites (`workspaces.ts`, 0071) | Drop | Not needed for courses. Invite by Clerk user or by link. |
| `frame_versions` | Drop | `course_changes` is the history. |
| Course change log (`db/courseDocs.ts`) | Keep and extend | Add `undo`, `summary` and release markers. |
| Comments (`comments` table, `commentNotifications.ts`) | Rebuild simpler, later | Anchor to `lessonId`/`pageId`, threaded, resolvable. Email can come later. |
| MCP server (`mcp.ts`, 46 tools) | Rebuild simpler | About 8 course tools on the same SDK (`@modelcontextprotocol/sdk`). |
| MCP auth: agent keys, OAuth provider (`agentKeys.ts`, `mcpOAuth.ts`) | Rebuild simpler | Start with per-user API keys (hashed) for MCP and CLI. Clerk OAuth for MCP later, if Clerk's OAuth server fits. |
| Resident agent, model accounts, providers (`resident.ts`, `modelAccounts.ts` and others) | Drop | N60 and N62: the AI window is interface only until the MCP. AIs come in over MCP. |
| Local agent (`localAgent.ts`, `localAgentRuns.ts`) | Drop for now | A person's Claude Code connects to the MCP directly. |
| Screenshots, Puppeteer (`screenshot.ts`, `renderBrowser.ts`) | Drop for now | Heavy (Chromium). An AI can check a page with the core's checker. Rendering previews can come later if needed. |
| Image generation, icons, photos, backgrounds, fonts | Drop | Design-tool features. |
| Components, tokens, prototypes, guidelines, propagation | Drop | N62 cut them. They return only inside the course system. |
| Integrations (Slack, Linear, webhooks, design sync, Storybook) | Drop | N61 and N62. |
| Assets and storage (`assets.ts`, `storage.ts`, S3) | Rebuild simpler, later | Images in course pages need an upload endpoint. Content-hashed keys. |
| Doop CLI (`cli/`) | Drop | Extend `packages/course/src/cli.ts` with `--remote` (pull, push as ops, ops). |
| Publishing (`publishing.ts`) | Rebuild | As course releases: a pointer to a version, readable without sign-in. |
| Analytics, PostHog, error reports, billing, entitlements | Drop | Syntax has its own logger (N60). |
| Rate limits (`rateLimit.ts`) | Rebuild simpler | One limiter on writes and MCP. |

## 4. Measurements

Counted with `wc -l` on `origin/next` at `2f047e36`.

| Area | Lines |
|---|---|
| `canvas/server/**/*.ts` | 106,363 |
| of which the 10 largest: `index.ts` 4,218, `actions.ts` 3,903, `db/persist.ts` 2,456, `resident.ts` 2,438, `componentEngine.ts` 2,073, `componentActions.ts` 2,066, `mcp.ts` 2,040, `store.ts` 1,938, `modelAccounts.ts` 1,792, `db/schema.ts` 1,310 | 24,234 |
| `canvas/shared/**/*.ts` | 52,677 |
| `canvas/cli/**/*.ts` | 8,521 (client plus server helpers) |
| `canvas/tests/**` | 97,784 (465 files: 77 server tests, 64 browser tests, the rest unit) |
| SQL migrations | 1,228 lines in 76 files |
| Course layer on `next` (5 server and shared files) | 527 |
| `packages/course/src` | 5,180 (`ops.ts` 258, `doc.ts` 70, `check.ts` 78, `store.ts` 77; most of the rest is the question parts) |

- **Dependencies (`canvas/package.json`):** 54 runtime and 33 dev. Server-relevant heavy ones are `puppeteer-core`, `sharp`, `mupdf`, `@electric-sql/pglite` (three packages), `@aws-sdk/client-s3`, `better-auth`, `nodemailer`, `parse5`, `postcss` (three packages), `css-select`, `@anthropic-ai/sdk` and `undici`. A course server needs `@syntax-platform/course`, `zod`, `jose`, `ws`, a Postgres client (`pg` or `postgres`), and optionally `drizzle-orm` and `@modelcontextprotocol/sdk`. That is 6 or 7.
- **Start-up time:** not measured. This worktree has no `canvas/node_modules`, and installing them was out of scope. What the code says: `tests/harness.ts` notes that replaying the migration journal on an empty PGlite costs "~1s per boot". The boot also loads every module of `index.ts`'s import graph (about 150 server files), and runs `node` with type stripping on `.ts` files, which is why the harness shares a `NODE_COMPILE_CACHE`. Anyone who installs it can measure with `node --env-file-if-exists=.env server/index.ts` against `/health`.
- **How tests are set up (`canvas/vite.config.ts`, `canvas/tests/`):** vitest has three projects, unit, `*.server.test.ts` and `*.browser.test.ts`. `tests/globalSetup.server.ts` builds one migrated PGlite template directory per run. Each server test spawns a **real server child process** (`tests/harness.ts`) on a copy of that template in a temp directory, and drives it over HTTP and WebSocket "with no mocks". Browser tests also launch Chromium (`tests/globalSetup.browser.ts`, `tests/browser.ts`).
- **Why they are slow:** a process spawn and a full module graph load per server, a copy of a PGlite (WASM Postgres) directory per server, PGlite itself being slow compared with native Postgres, Chromium for 64 browser files, and long `expect.poll` timeouts (the config comments note that polls outlasted the 1 s default). The template and the compile cache are the mitigations already in place.
- **Lesson for the rewrite:** test the data layer as functions against one Postgres or PGlite instance per file, with transactions rolled back. Keep only a handful of end-to-end tests that start the server.

## 5. Proposed minimal server for the rewrite

### 5.1 Where it sits

The website is a static Vite app today. It has no server. Its cloud data is the signed-in person's progress, preferences and activity, stored in Clerk's `user.unsafeMetadata.syntaxCloudV1` (`src/site/cloudSchema.ts`, `src/site/clerkSync.ts`) under an 8 KB ceiling (the code keeps a 7,200 byte hard limit). Courses cannot live there: one course document can exceed it, and other people must read it. So the editor needs a real server, and it should be the smallest one that does the job.

- A new `server/` folder (or `packages/course-server/`) at the repo root. It is one Node process with no in-memory store, so any number of processes can run against one Postgres.
- The website's editor calls it with the Clerk session token (`await getToken()` from `@clerk/react`) as `Authorization: Bearer`. The learner side keeps using Clerk metadata for progress for now. It reads published courses from the server.
- Logs go through Syntax's structured logger, one line per refusal and per change, as `courses.ts` does today.

### 5.2 Auth with Syntax's Clerk

- HTTP: verify `Authorization: Bearer <clerk session JWT>` with a port of `clerkToken.ts` (`jose` `createRemoteJWKSet` on `<issuer>/.well-known/jwks.json`, issuer from `VITE_CLERK_PUBLISHABLE_KEY`, `azp` checked against the site's origins). The user id is `sub`. No user table, no sessions and no cookies.
- Websocket: the token is sent in the first message (`hello`), not in the URL, and checked the same way. The server closes the socket when the token's `exp` passes unless the client sends `reauth` with a fresh token.
- MCP and CLI: personal API keys (`sk_syntax_...`) made from the editor, stored only as a SHA-256 hash in `api_keys`. Later, Clerk's OAuth (if it supports MCP's discovery) can replace keys.
- Display names and avatars come from Clerk on the client. The server stores only `sub` and the name the actor had when the change was made (as `course_changes.actor` does now).

### 5.3 Tables (fresh schema, migration 0000)

```sql
courses (
  id text primary key,                 -- server id (nanoid)
  slug text not null,                  -- the document's kebab id
  owner_id text not null,              -- Clerk sub
  document jsonb not null,             -- checked by packages/course
  version integer not null,
  link_access text not null default 'none',  -- none | view | comment | edit
  published_version integer,           -- the release learners see
  updated_at bigint not null,
  unique (owner_id, slug)
)
course_changes (
  course_id text not null, version integer not null,
  actor jsonb not null,                -- { id, name, kind: 'person' | 'ai' | 'cli' }
  ops jsonb not null, undo jsonb not null,  -- the inverse ops, from applyOps
  undoes integer,                      -- set when this change undid another
  created_at bigint not null,
  primary key (course_id, version)
)
course_members (course_id text, user_id text, role text, added_at bigint, primary key (course_id, user_id))
api_keys (id text primary key, user_id text not null, hash text unique not null, name text, created_at bigint, last_used_at bigint)
```

Later, when they are needed: `course_comments` (anchored by `lesson_id`, `page_id` and an optional `path`, with `parent_id` and `resolved_at`), `course_releases` (if published versions need notes), and `assets`.

For a full release, the published document can be rebuilt by replaying `course_changes` up to `published_version`. A snapshot column is simpler: store the published document in `course_releases` once releases exist.

### 5.4 HTTP endpoints

| Method and path | Role | Does |
|---|---|---|
| `GET /api/reference` | none | `listOps()` and the kinds with their purpose and input schema. |
| `GET /api/courses` | signed in | The person's courses (owned and member): id, name, cover and updated time, for the course cards. |
| `POST /api/courses` | signed in | `{ course }`, checked by `checkCourse`. Writes version 1. |
| `GET /api/courses/:id` | view | `{ version, course, role }` |
| `GET /api/courses/:id/changes?after=N` | view | Catch-up, oldest first. |
| `POST /api/courses/:id/ops` | edit | `{ ops, baseVersion? }` gives `{ version, course }`, or 409 or 422 with a fix. |
| `POST /api/courses/:id/undo` | edit | Undo the caller's latest change that is not yet undone (or `{ version }`), as a new change. Refused with a fix if later changes make the inverse fail. |
| `PUT /api/courses/:id/members` and `PUT /api/courses/:id/link` | owner | Roles and link access. |
| `POST /api/courses/:id/publish` | owner | Sets `published_version`. |
| `GET /api/published/:id` | none, or link | The published document, for learners. |
| `POST /mcp` | API key | The MCP endpoint (5.6). |
| `POST /api/keys`, `DELETE /api/keys/:id` | signed in | API keys. |

### 5.5 Websocket messages (one room per course, at `/api/live`)

Client to server:
- `hello { token, courseId, since }` joins the room. The server replies with `ready`, then any changes after `since`.
- `here { lessonId?, pageId? }` is presence, meaning where I am. It is throttled and never stored.
- `reauth { token }`

Server to client:
- `ready { version, role, people: Person[] }`
- `change { version, actor, ops }` is sent after the commit. A tab applies the ops with the same core, or refetches if its version is not `version - 1`.
- `people { joined?, left?, moved? }` carries presence deltas (`Person = { clientId, userId, name, kind, lessonId?, pageId? }`). AIs appear as `kind: 'ai'` while an MCP call runs.
- `role { role }` is sent when access changes, and closes the room when access is removed.

With several processes, `change` must reach every process holding the course's room. Postgres `LISTEN/NOTIFY` on a `course_changes` trigger does this with no new infrastructure. With one process, an in-process emitter is enough. Edits go over HTTP, not the socket, so every writer (website, AI, CLI) uses the same door, as N62 asks.

### 5.6 MCP tools an AI needs

Built on `@modelcontextprotocol/sdk` (Streamable HTTP), each tool a thin call into the same functions as the routes:

1. `course_reference`: the ops and kinds, with input schemas and examples (`packages/course/src/parts/*/examples.ts`).
2. `list_courses`
3. `get_course { courseId }`: the document and version. Optionally `lessonId` returns one lesson, to keep context small.
4. `apply_ops { courseId, ops, baseVersion }`: the only write. Errors come back as fixes.
5. `list_changes { courseId, after }`
6. `undo { courseId, version? }`
7. `check_page { kind, input }`: a dry run of the kind's checker, so the AI can test a page before writing it.
8. `publish { courseId }`: owner only. It may be left out of the AI's grant.

Comments can come later as `list_comments`, `reply_comment` and `resolve_comment`. Every MCP write shows up live in open editors through `change`, which is what made Doop's AI edits feel live.

### 5.7 What to port, and licence notes

Doop is AGPL-3.0 (`canvas/LICENSE`, `canvas/CLA.md`). Code copied from Doop's own files brings AGPL obligations with it. For a network service, that means offering the source of the whole combined server to its users. Code that Syntax contributors wrote in the fork is Syntax's own copyright, so it can be relicensed by its authors. The owner should confirm this before copying.

Port, as Syntax-written code (check `git log --follow` for authorship before copying):
- `canvas/server/clerkToken.ts`: Clerk token checking (64 lines, written for Syntax on 2026-12-11).
- `canvas/server/db/courseDocs.ts`: the versioned save in one transaction and the conflict error.
- `canvas/server/courses.ts`: `applyCourseOps` and `serialize`, without `drawCourse` and `drawSaved`.
- `canvas/server/courseRoutes.ts`: route shapes, validation of `after` and `baseVersion`, fix-style errors.

Keep as is: `packages/course` (Syntax's own package).

Reimplement from the idea only, without copying (Doop's code, AGPL): the role ladder and link access (`canvas/shared/canvasRole.ts`, `canvas/server/access.ts`), the room's join, presence and broadcast-after-commit (`canvas/server/index.ts` 3732+), the MCP tool registration pattern (`canvas/server/mcp.ts`), and hashed agent keys (`canvas/server/agentKeys.ts`). Each is small enough to write fresh in under 200 lines, which avoids the licence question entirely.

Size estimate: about 300 lines for routes and auth, 250 for the data layer, 250 for the room, 250 for MCP and 100 for keys and members. That is about 1,200 lines and 7 dependencies, against Doop's 106,000 lines and 54.
