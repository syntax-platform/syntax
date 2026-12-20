# The MCP endpoint (`/mcp`)

Layer 3 of [../design/create-and-mcp.md](../design/create-and-mcp.md), following [../arch/MCP.md](../arch/MCP.md) and [create-data.md](create-data.md). Serves the official Model Context Protocol over Streamable HTTP on the course server so any AI client (Claude, ChatGPT, Gemini, or a test client) can build and edit courses directly in a person's account.

## Design

- **Where:** `server/src/mcp.ts`, mounted at `/mcp` (`GET`, `POST`, `DELETE`) in `server/src/app.ts` using `@modelcontextprotocol/sdk`'s `Server` and `WebStandardStreamableHTTPServerTransport`. No second server.
- **Auth:** Every `/mcp` request checks `Authorization: Bearer <token>` through `authenticate(db, auth, bearer)` (OAuth 2.1 `sat_` tokens or Clerk session tokens). Unauthenticated or revoked calls receive `401` with `WWW-Authenticate` pointing at `/.well-known/oauth-protected-resource`. `/.well-known/oauth-protected-resource/mcp` is also served for RFC 9728 path-scoped discovery. Each session is bound to its `userId` and `connectionId`; another account or connection sending that `mcp-session-id` is refused with `403`.
- **Tools:** Exactly the 12 actions in `packages/course/src/actions.ts` (`list_courses`, `read_course`, `read_outline`, `read_lesson`, `list_kinds`, `read_kind`, `check_course`, `create_course`, `edit_course`, `undo`, `redo`, `undo_run`). Each tool uses `action.does` and `inputJsonSchema(name)` verbatim so the tool list stays about 6 KB (`server/test/door.test.ts`). Publishing, unpublishing, removing, restoring, members and links are never exposed.
- **One session = one run:** Each initialized MCP session gets a `runId` (`mcp_<32 hex chars>`). Every tool call runs through `runAction(db, caller, actor, name, args)` with that `runId`. When a session closes cleanly (`DELETE /mcp`), an active run is marked `finished`. When a person disconnects that AI (`DELETE /api/connections/:id`), `events.on('connection_revoked')` immediately closes every active MCP session for that connection.
- **Tool results and card progress:**
  - Success returns `{ content: [{ type: 'text', text: JSON.stringify(answer) }], _meta: { syntax: { runId, courseId, lessonId, pageId, status, version } } }` so the chat card can redraw from tool results alone without adding noise to the model's text.
  - Refusal returns `{ isError: true, content: [{ type: 'text', text }] }` with `error` and each problem's `at`, `message` and `fix`.

## Proof

`server/test/mcp.test.ts` connects a real `@modelcontextprotocol/sdk` `Client` + `StreamableHTTPClientTransport` over real HTTP against a real server (`setupHttp`):

1. Lists tools: unique names matching `ACTIONS`, total serialized tool list under 6.6 KB.
2. Uses `list_kinds` and `read_kind` to build a course with a page of every installed kind, then edits it and verifies `_meta.syntax` carries `runId`, `courseId`, `lessonId`, `pageId`, `status` and `version`.
3. Triggers refusals (invalid input and stale version) and verifies `isError: true` with actionable text.
4. Calls `undo_run` to take back the session's run.
5. Connects a second account's AI and verifies it cannot see or edit the first account's course.
6. Disconnects the first AI and verifies its live MCP session is closed and further calls return `401`.
