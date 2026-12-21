# Blueprint: Syntax MCP Server and Live Chat Card

Status: active (layers 3 and 5, merged from `mcp.md` and `mcp-server.md` on 2026-12-20).
Builds on [../design/create-and-mcp.md](../design/create-and-mcp.md), [../design/create-mcp-study.md](../design/create-mcp-study.md), [../design/create-together.md](../design/create-together.md), [../arch/MCP.md](../arch/MCP.md), [create-data.md](create-data.md), and decisions N57, N60, N74, N81, N116, N122, N130, N149.

## 1. Purpose

Let any MCP-capable AI client (Claude, ChatGPT, Gemini, Cursor, or a test client) create and edit courses in a signed-in person's Syntax account over Streamable HTTP, while showing the course building itself live inside the AI's chat as an interactive MCP App card with a Paper-inspired Full Screen view. Only a person publishes, inside Syntax's own Publish window (N81).

## 2. Where the code lives

| Path | Role |
|---|---|
| `packages/course/src/actions.ts` | Single source of truth for the 13 MCP tools (including read-only `prepare_publish`) and the one shared `CourseJobSnapshot`, `JobState`, `CourseStatus`, `JobPlace`, `CourseWindowPage`, `CourseJobOutline`, `MCP_APP_RESOURCE_URI`, and `MCP_APP_MIME_TYPE` types imported by the server, the card, and Create. |
| `server/src/mcp.ts` | Streamable HTTP MCP endpoint mounted at `/mcp` (`GET`, `POST`, `DELETE`) on the existing course server (`server/src/app.ts`) using `@modelcontextprotocol/sdk`'s `Server` and `WebStandardStreamableHTTPServerTransport`. No second server. |
| `server/src/courses.ts`, `events.ts`, `makers.ts`, `runs.ts`, `releases.ts` | Course server data layer split by job: `events.ts` (post-commit event bus, per-course `serialize` queue, shared types), `makers.ts` (maker identity, official check, public profiles), `runs.ts` (AI run tracking, place inference, disconnect stopping, boot recovery), `releases.ts` (numbered releases, `preparePublish`, person-only publish/unpublish), and `courses.ts` (course CRUD, checked edits, undo/redo, roles, outline/lesson/kinds, re-exporting the others). |
| `src/site/create/aiWindow/` | The shared React MCP App, adapted from `excalidraw-mcp` (MIT, notice in `THIRD-PARTY-NOTICES.md`) and split into single-job parts: `AiWindow.tsx` (thin coordinator), `CanvasStage.tsx` (damped camera, zoom/pan, inline vs side-panel slots), `CourseArtboard.tsx` (one playable/editable page), `OutlineSidebar.tsx` (collapsible outline), `PublishSheet.tsx` (human-only Publish confirmation window), `AgentCard.tsx` (connected AI popover), `NoticePill.tsx` (alerts and toasts), `cardHelpers.ts` (pure helpers), `mcpBridge.ts`, `editContext.ts`, `mcpApp.tsx`, and CSS (`aiWindow.css`, `artboard.css`, `chrome.css`, `aiWindowDevPage.css`). Built into `dist/mcp-app/course-window-1.html` via `vite.mcp-app.config.ts` and served by `server/src/mcp.ts`. |
| `src/site/create/PageWordsEditor.tsx` & `pagePreview.tsx` | Shared words editor (`compact` mode in the card, full page in `CreateEdit`) and shared `KIND_NAMES`, `kindName`, `previewLine`, and `PageMiniPreview`. |

## 3. Tools

Exactly the 12 actions in `packages/course/src/actions.ts`, and nothing else:

- Read: `list_courses`, `read_course`, `read_outline`, `read_lesson`, `list_kinds`, `read_kind`, `check_course`
- Write: `create_course`, `edit_course`, `undo`, `redo`, `undo_run`

Rules:
- Each tool's name is the action's name, its description is `action.does`, and its JSON Schema comes from `inputJsonSchema(name)` verbatim (never duplicated).
- Each tool handler calls `runAction(db, caller, actor, name, input)` in `server/src/door.ts`.
- **Left out on purpose:** publishing, unpublishing, members, link sharing, removing, and restoring courses. Publishing is always a person's press in Syntax (N81); an AI attempting a `publish*` tool is told that only the person can publish in Syntax.
- **Tool list budget:** stays around 6 KB (under 6.6 KB, measured by `server/test/door.test.ts`, N130). `create_course` leaves page `input` shapes to `read_kind`; `edit_course` lists each op on one line; `requestId` is omitted from tool schemas.

## 4. The card's address and MCP App wiring

- **Resource URI:** `ui://syntax/course-window-1.html` (`MCP_APP_RESOURCE_URI`)
- **MIME type:** `text/html;profile=mcp-app` (`MCP_APP_MIME_TYPE`)
- **Bundle path:** `dist/mcp-app/course-window-1.html` (resolved from repo root, with `SYNTAX_MCP_APP_DIR` / `McpOptions.appHtmlPath` override for tests).
- **Versioning:** any breaking change to the card bumps the suffix (`course-window-2.html`), while older versions remain served so existing chat threads never break.
- **Linked tools (Point 9):** only `create_course`, `edit_course`, and `prepare_publish` declare `_meta: { ui: { resourceUri: 'ui://syntax/course-window-1.html' } }` so internal reads, checks, and undos never spawn extra cards in chat. `read_course` still returns the full `CourseJobSnapshot` in `_meta.syntax` so `Open latest` and Full Screen on any card load the live latest course via `app.callServerTool`.
- **Client library:** official `@modelcontextprotocol/ext-apps` (`App`, MIT) wrapped in `src/site/create/aiWindow/mcpBridge.ts` with `autoResize: true` and `availableDisplayModes: ['inline', 'fullscreen']`.

## 5. How progress reaches the card without bloating the model

1. **While a tool call is streaming (`ontoolinputpartial`):**
   - Hosts stream healed partial JSON via `ui/notifications/tool-input-partial`.
   - The card progressively reveals the active page in stages (words, then figure/graph, then choices) under one quiet accent outline without blanking or flickering.
2. **When a tool call settles (`ontoolresult`):**
   - Model text (`content[0].text`) stays compact `JSON.stringify(done.answer)`.
   - `structuredContent` carries only a tiny `{ courseId, version, runId }` pointer.
   - The full `CourseJobSnapshot` rides in `_meta.syntax` (UI/host only, invisible to the LLM so a 40-page course never bloats model context). For courses over 12 pages on `edit_course`, `pages` carries the touched pages plus full `outline`, and the card merges by `lessonId + page.id`.
   - `aiName` is the free-form string from the OAuth connection (recognized brand marks for Claude, ChatGPT, Gemini; neutral fallback for any other MCP client).
   - `urls` carries `{ publish: '<site>/#/create?publish=<id>', create: '<site>/#/create?course=<id>', ops: '<server>/api/courses/<id>/ops', open?: '<site>/#/course/<id>' }`.
3. **Full Screen (`requestDisplayMode`):**
   - Inline builds vertically downward so the active page reads at a glance; pressing Full Screen animates into a horizontal Paper spread (`transform` and `opacity` only) with floating left outline, gliding tool rail, trackpad/wheel zoom, and keyboard shortcuts (`+`, `-`, `0`, `Escape`). On phones, Full Screen uses Syntax's shared swipe-down `Sheet`.
4. **Person edits from the card (Mismatch 4):**
   - Every arrived page runs on Syntax's real lesson player (`renderPage` + `siteCourseKinds`), playable while the AI works.
   - Editing wording uses the shared `PageWordsEditor` (`compact` mode). Saving sends `OpCall[]` directly to `POST /api/courses/:id/ops` using a short-lived (15 min) course-scoped person-only edit token (`spe_...`) minted by `POST /api/courses/:id/edit-token` (Clerk `personOnly`, refused `403` to any AI token).
   - That edit runs with `actor: { kind: 'person', id: userId }` (never the AI's `runId`), broadcasts live to Create, forces `stale_version` if the AI does not re-read, and survives `undo_run`. The card also debounces `app.updateModelContext(...)` so the AI learns of the edit without being interrupted.
5. **Publishing (N81):**
   - Pressing `Publish` opens Create's deep link `#/create?publish=<courseId>` via `app.openLink({ url })`, where one human press publishes the course.

## 6. Auth, session isolation, and hardening

- **Origin and size guards:** If an `Origin` header is present on `/mcp`, only configured `auth.origins` and the server's own origin are allowed; any other `Origin` receives `403 not_allowed` (DNS rebinding and CSRF protection). Non-browser MCP clients omit `Origin` and work normally. Requests over 8 MB receive `413 bad_input`.
- **OAuth 2.1 and token refresh:** Every `/mcp` request checks `Authorization: Bearer <token>` via `authenticate(db, auth, bearer)` (`sat_` OAuth tokens or Clerk session tokens). Missing, expired, or revoked tokens receive `401 not_signed_in` with `WWW-Authenticate` pointing at `/.well-known/oauth-protected-resource` (and `/.well-known/oauth-protected-resource/mcp` for RFC 9728 path-scoped discovery). After refreshing an OAuth token, the client resumes the same session.
- **Session isolation:** Each session is bound to its `userId` and `connectionId`: another account sending that `mcp-session-id` receives `404 not_found` (revealing nothing about session existence); another connection of the same account receives `403 not_allowed`.
- **Maker integrity (N122):** `maker` (`{ id, name, official }`) always comes from the signed-in account on the server, never from course JSON.
- **One session = one run, bounded and self-cleaning:**
  - Each initialized MCP session gets a `runId` (`mcp_<32 hex chars>`). Concurrent open sessions per account are capped (`maxSessionsPerUser`, default 16; over-limit initialize requests receive `429 too_many`).
  - Each session holds one unref'd idle timer (`idleMs`, default 15 minutes), reset on each request with no polling loop. Abandoned sessions close cleanly, mark still-`working` runs `stopped`, and broadcast `status: 'stopped'` on `/api/live`.
  - Clean `DELETE /mcp` marks still-`working` runs `finished`.
  - Disconnecting an AI (`DELETE /api/connections/:id`) fires `events.on('connection_revoked')`, closing every active MCP session for that connection immediately.
  - After a server restart, `recoverRuns(db)` marks interrupted runs `stopped`, and stale `mcp-session-id` requests receive `404 not_found` telling the client to re-initialize.

## 7. Errors and unusual situations

| Situation | Server / MCP response | Card display |
|---|---|---|
| Bad input or checker failure (`400` / `422`) | MCP `isError: true` with `error`, deduplicated problem lines (`at`, `message`, `fix`), and `_meta.syntax.problems` with `pageId`. | Top-center alert naming the page and fix with Go to Page; `Publish` stays flat. |
| Stale version (`409 stale_version`) | MCP `isError: true` telling the AI to call `read_outline` and quoting the current `baseVersion`. | Card stays calm on the latest valid snapshot. |
| Unauthorized or revoked token (`401`) | HTTP `401` with OAuth discovery header; no tool runs. | Disconnected notice; draft remains safe. |
| AI stops or idles out | Partial course remains saved; run marked `stopped`. | "Stopped partway" notice; kept pages stay playable. |
| Network offline | Transport error. | Offline notice; local edits preserved. |

## 8. Proof

- `server/test/mcp.test.ts`: real `@modelcontextprotocol/sdk` `Client` + `StreamableHTTPClientTransport` over real HTTP verifying OAuth 401/metadata, ~6 KB tool list, `ui://syntax/course-window-1.html` resource serving, `_meta.syntax` `CourseJobSnapshot` delivery, building a course with every installed page kind via `list_kinds` + `read_kind`, actionable refusals, second-account isolation, `undo_run`, and immediate disconnect revocation.
- `server/test/mcp-hardening.test.ts`: hostile review suite over real HTTP proving cross-account 404 / cross-connection 403 session isolation, idle session auto-close stopping abandoned runs, per-account session cap (`429 too_many`), 8 MB body limit (`413`), wrong `Origin` refusal (`403`), `spe_` edit-token isolation and person attribution, concurrent AIs, server restart recovery, and mid-session OAuth token refresh.
- Row C & visual verification: real server + real card edit attribution test (`actor.kind = 'person'`, live broadcast, `stale_version` protection, survives `undo_run`) and Playwright desk/phone light/dark verification.
