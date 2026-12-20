# Blueprint: Syntax MCP Server and Live Chat Card

Status: proposed (layer 3 and layer 5 plan, written 2026-12-20 before any server code is written).
Builds on [../design/create-and-mcp.md](../design/create-and-mcp.md), [../design/create-mcp-study.md](../design/create-mcp-study.md), [../arch/MCP.md](../arch/MCP.md), and decisions N57, N60, N74, N81, N116, N122, N130, N149.

## 1. Purpose

Let any MCP-capable AI client (Claude, ChatGPT, Gemini, Cursor) create and edit courses in a signed-in person's Syntax account, while showing the course building itself live inside the AI's chat as an interactive MCP App card with a Paper-inspired Full Screen view. Only a person publishes, inside Syntax's own Publish window (N81).

## 2. Where the code will live

| Path | Role |
|---|---|
| `server/src/mcp.ts` | Streamable HTTP MCP endpoint mounted at `/mcp` on the existing course server (`server/src/app.ts`). Registers all tools and the `ui://` card resource. No second server. |
| `src/site/create/aiWindow/` | The shared React MCP App (`AiWindow.tsx`, `mcpBridge.ts`, `editContext.ts`), adapted from `excalidraw-mcp` (MIT, notice in `THIRD-PARTY-NOTICES.md`). Built once into a small single-file HTML bundle served by `server/src/mcp.ts`. |

## 3. Tools

One MCP tool per action in `packages/course/src/actions.ts`, and nothing else:

- Read: `list_courses`, `read_course`, `read_outline`, `read_lesson`, `list_kinds`, `read_kind`, `check_course`
- Write: `create_course`, `edit_course`, `undo`, `redo`, `undo_run`

Rules:
- Each tool's name is the action's name, its description is `action.does`, and its JSON Schema comes from `inputJsonSchema(name)` (never duplicated).
- Each tool handler is a thin wrapper calling `runAction(db, caller, actor, name, input)` in `server/src/door.ts`.
- **Left out on purpose:** publishing, members, link sharing, and restoring removed courses. Publishing is always a person's press in Syntax (N81).
- **Tool list budget:** stays under 6.6 KB total (measured by `server/test/door.test.ts`, N130). `create_course` leaves page `input` shapes to `read_kind`; `edit_course` lists each op on one line; `requestId` is omitted from tool schemas.

## 4. The card's address and MCP App wiring

- **Resource URI:** `ui://syntax/course-window-1.html`
- **MIME type:** `text/html;profile=mcp-app` (from `@modelcontextprotocol/ext-apps/server` `RESOURCE_MIME_TYPE`)
- **Versioning:** any breaking change to the card bumps the suffix (`course-window-2.html`), while older versions remain served so existing chat threads never break.
- **Linked tools:** `create_course`, `edit_course`, `check_course`, `read_course`, `read_lesson`, `undo`, `redo`, and `undo_run` declare `_meta: { ui: { resourceUri: 'ui://syntax/course-window-1.html' } }`.
- **Client library:** official `@modelcontextprotocol/ext-apps` (`App`, MIT) wrapped in `src/site/create/aiWindow/mcpBridge.ts` with `autoResize: true` and `availableDisplayModes: ['inline', 'fullscreen']`.

## 5. How progress reaches the card while a tool runs

Adapted from `excalidraw-mcp`'s streaming and edit-context architecture (MIT):

1. **While a single tool call is still streaming (`ontoolinputpartial`):**
   - As the AI writes arguments to `create_course` or `edit_course`, MCP Apps hosts stream healed partial JSON via `ui/notifications/tool-input-partial`.
   - The card parses any complete fields and progressively reveals the active page in stages (words, then picture or interactive graph, then choices) under one quiet accent outline. Incomplete chunks never blank or flicker the card.
2. **When a tool call settles (`ontoolinput` and `ontoolresult`):**
   - Every course-displaying tool returns `structuredContent.show` containing `{ window: AiWindowJob, url?: string }`, where `window` carries `courseId`, `courseName`, `makerName` (from the account, never from course text), `ai`, `phase`, `pages`, `activePageId`, `plannedPages`, and optional `problem` / `problemPageId`.
   - Because the full snapshot is in `structuredContent`, the card renders immediately with zero extra network round-trips inside the sandbox.
3. **Full Screen (`requestDisplayMode`):**
   - Pressing Full Screen calls `app.requestDisplayMode({ mode: 'fullscreen' })` (always inside a user click handler, as Claude requires).
   - The host responds via `onhostcontextchanged` with `displayMode`, `containerDimensions`, `safeAreaInsets`, and `theme`. Escape, Close, and swipe-down on a phone return to `inline`.
4. **User interaction and word edits while the AI works:**
   - Every arrived page is rendered by Syntax's real lesson player (`renderPage` + `siteCourseKinds`), so learners/authors can click choices, move plot sliders, and check answers live.
   - Changing a word in a page persists locally and debounces `app.updateModelContext(...)` (`editContext.ts`) so the AI learns of the edit without being interrupted.
5. **Publishing (N81):**
   - Pressing the raised `Publish` key calls `app.openLink({ url })` to open Syntax's own signed-in Publish window (`#/course/<id>#publish`), where one human press publishes the course.

## 6. Sign-in, attribution, and runs

- **OAuth 2.1:** uses the server's existing OAuth flow (`server/src/oauth.ts`, `sat_` tokens). Unauthenticated requests to `/mcp` receive `401` with `WWW-Authenticate` pointing at the protected resource metadata so Claude and ChatGPT start OAuth automatically.
- **Actor and ownership:** the connection resolves to the same `Caller` and `Actor` shape used by `/api/*` in `server/src/app.ts` (`actor = { kind: 'ai', id: connectionId, runId: sessionId }`). A connection can only touch courses belonging to its signed-in account; another user's course returns `not_found`.
- **Maker integrity (N122):** `makerName` and `official` always come from the signed-in account on the server, never from course JSON.
- **Runs:** each MCP session id (`mcp-session-id`) maps to one `runId`, so `undo_run` cleanly reverts everything that conversation changed.

## 7. Errors and unusual situations

| Situation | Server / MCP response | Card display |
|---|---|---|
| Bad input or checker failure (`400` / `422`) | MCP `isError: true` with `error` plus up to 3 problem lines (`at`, `message`, `fix`). | Plain-English banner naming the page and what to fix; `Publish` stays flat. |
| Stale version (`409 stale_version`) | MCP `isError: true` telling the AI to call `read_outline` and quoting the current `baseVersion`. | Card stays calm on the latest valid snapshot. |
| Unauthorized or revoked token (`401`) | HTTP `401` with OAuth discovery header; no tool runs. | Plain-English disconnected banner; draft remains safe. |
| AI stops partway | Partial course remains saved as a draft in the account. | "Stopped partway" banner with kept pages still playable. |
| Network offline | Transport error. | Plain-English offline notice; local edits preserved. |

## 8. What a small model sees

1. Calls `list_kinds` (~3 KB) once to see the 8 page kinds and edit ops, one line each.
2. Calls `read_kind` only for the kinds it plans to use (gets schema, valid example, and short advice).
3. Calls `create_course` (or `read_outline` + `edit_course` with `baseVersion`).
4. Calls `check_course` if needed; every refusal names the exact path and fix so a small model recovers in one try.

## 9. Exact needs from the Data helper (`feat/create-data`)

1. `runAction(db, caller, actor, name, input)` in `server/src/door.ts` to keep accepting `actor.runId` and returning structured `{ ok, answer }` / `{ ok: false, status, error, problems? }`.
2. A helper on `server/src/courses.ts` (or `door.ts`) returning the course's current `AiWindowJob` snapshot (with account-backed `makerName` and `publishedVersion`) after `create_course`, `edit_course`, `check_course`, `undo`, `redo`, and `undo_run` so `server/src/mcp.ts` can attach `structuredContent.show` without re-querying.
3. Run status tracking (working / ended) so Create inside the app and the live card agree on whether an AI session is active.

## 10. Verification plan (layers 3 and 5)

- **Layer 3 (MCP tools):** point the course walk script at `/mcp` over Streamable HTTP; verify OAuth sign-in, all page kinds, `stale_version` conflict handling, cross-account isolation (`not_found`), `undo_run`, refusal of publish from an AI token, and tool list size under 6.6 KB.
- **Layer 5 (Live card):** connect Claude to `/mcp`, ask for a course, verify pages stream live into the card, click and play a page while Claude works, edit a word without stopping Claude, toggle Full Screen (desktop and phone, light and dark), and publish via Syntax's Publish window.
