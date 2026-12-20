# The MCP endpoint (`/mcp`)

Layer 3 of [../design/create-and-mcp.md](../design/create-and-mcp.md), following [../arch/MCP.md](../arch/MCP.md) and [create-data.md](create-data.md). Serves the official Model Context Protocol over Streamable HTTP on the course server so any AI client (Claude, ChatGPT, Gemini, or a test client) can build and edit courses directly in a person's account.

## Design

- **Where:** `server/src/mcp.ts`, mounted at `/mcp` (`GET`, `POST`, `DELETE`) in `server/src/app.ts` using `@modelcontextprotocol/sdk`'s `Server` and `WebStandardStreamableHTTPServerTransport`. No second server.
- **Origin and size guards:** If an `Origin` header is present on `/mcp`, only configured `auth.origins` and the server's own origin are allowed; any other `Origin` is refused with `403 not_allowed` (DNS rebinding and browser CSRF protection). Non-browser MCP clients omit `Origin` and work normally. Requests over 8 MB are refused by the global body limit with `413 bad_input`.
- **Auth and session isolation:** Every `/mcp` request checks `Authorization: Bearer <token>` through `authenticate(db, auth, bearer)` (OAuth 2.1 `sat_` tokens or Clerk session tokens). Missing, expired or revoked tokens receive `401 not_signed_in` with `WWW-Authenticate` pointing at `/.well-known/oauth-protected-resource`; after refreshing an OAuth token, the client can resume the same session. `/.well-known/oauth-protected-resource/mcp` is also served for RFC 9728 path-scoped discovery. Each session is bound to its `userId` and `connectionId`: another account sending that `mcp-session-id` receives `404 not_found` (revealing nothing about session existence), and another connection of the same account receives `403 not_allowed`.
- **Tools:** Exactly the 12 actions in `packages/course/src/actions.ts` (`list_courses`, `read_course`, `read_outline`, `read_lesson`, `list_kinds`, `read_kind`, `check_course`, `create_course`, `edit_course`, `undo`, `redo`, `undo_run`). Each tool uses `action.does` and `inputJsonSchema(name)` verbatim so the tool list stays about 6 KB (`server/test/door.test.ts`). Publishing, unpublishing, removing, restoring, members and links are never exposed; an AI attempting a `publish*` tool is told that only the person can publish in Syntax.
- **One session = one run, bounded and self-cleaning:**
  - Each initialized MCP session gets a `runId` (`mcp_<32 hex chars>`). Concurrent open sessions per account are capped (`maxSessionsPerUser`, default 16; over-limit initialize requests receive `429 too_many`).
  - Every session holds a single unref'd idle timer (`idleMs`, default 15 minutes), reset on each request with no polling loop. If a client abandons a session, the timer closes the transport and server and marks any still-`working` run `stopped`.
  - When a session closes cleanly (`DELETE /mcp`), any still-`working` run is marked `finished`.
  - When a person disconnects an AI (`DELETE /api/connections/:id`), `events.on('connection_revoked')` immediately closes every active MCP session for that connection.
  - After a server restart, `recoverRuns(db)` marks interrupted runs `stopped`, and requests carrying an old `mcp-session-id` receive `404 not_found` telling the client to start a new session with `initialize`.
- **Tool results and card progress:**
  - Success returns `{ content: [{ type: 'text', text: JSON.stringify(answer) }], _meta: { syntax: { runId, courseId, lessonId, pageId, status, version } } }` so the chat card can redraw from tool results alone without adding noise to the model's text.
  - Refusal returns `{ isError: true, content: [{ type: 'text', text }] }` with `error` and each problem's `at`, `message` and deduplicated `fix`. `undo_run` defaults to the session's `runId` if omitted, and if refused for a wrong `runId`, tells the AI its current session `runId`.

## Proof

- `server/test/mcp.test.ts`: real `@modelcontextprotocol/sdk` `Client` + `StreamableHTTPClientTransport` over real HTTP verifying OAuth 401/metadata, unique ~6 KB tool list, building a course with every installed page kind via `list_kinds` + `read_kind`, `_meta.syntax` progress updates, two small-AI walks with actionable refusals, second-account isolation, `undo_run`, and immediate disconnect revocation.
- `server/test/mcp-hardening.test.ts`: hostile review suite over real HTTP proving cross-account 404 / cross-connection 403 session isolation, idle session auto-close stopping abandoned runs, per-account session cap (`429 too_many`), 8 MB body limit (`413`), wrong `Origin` refusal (`403`), two AIs editing one course concurrently, server restart mid-session (`404` + `stopped` run + fresh reconnect), and mid-session token expiry (`401`) followed by OAuth refresh and session resume.
