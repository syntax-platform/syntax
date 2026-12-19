# The MCP, on one page

Written 2026-12-19 after the data layer's second pass (N116). The MCP is the server an AI app such as Claude connects to, so it can make and change a person's courses. It waits for the owner's word that the website is right ([../STATE.md](../STATE.md)). This page says what it will be, so building it is short.

## What the AI sees

One tool for each action in `packages/course/src/actions.ts`, and nothing else: `list_courses`, `read_course`, `read_outline`, `read_lesson`, `list_kinds`, `read_kind`, `check_course`, `create_course`, `edit_course`, `undo`, `redo`, `undo_run`. A tool's name is the action's name, its description is the action's `does`, and its input schema is `inputJsonSchema(name, kinds)`. Nothing is written twice.

The order a small AI follows, proved by the pretend AI's walk against a real server (the planning folder, `rebuild-2026-12-19/data-second-pass/`): `list_kinds` (3 KB), `read_kind` for each kind it will use, `create_course` or `read_outline`, then `edit_course` with the version it read, `read_lesson` to see the result, `undo` if it went wrong.

## How it is built

- **Where:** `server/src/mcp.ts`, served at `/mcp` on the course server, with the official MCP TypeScript SDK's Streamable HTTP transport. No second server.
- **Each tool is one line** into `runAction(db, caller, actor, name, input)` in `server/src/door.ts`, which already checks the input, checks who may do it, runs it and answers with a code.
- **Who is calling:** the AI app connects with OAuth 2.1, which the server already has (`sat_` tokens, a person approves the connection once). The actor is built from the connection exactly as the `/api/*` middleware in `app.ts` builds it, so a change is recorded as made by that AI for that person, and `undo` takes back only that connection's changes.
- **A run:** each MCP session is one run (`x-syntax-run` today), so `undo_run` takes back everything one conversation did.
- **Answers:** a success is the action's answer as JSON text. A refusal is an MCP tool error whose text is the refusal's `error`, then each problem's where and what to write. `stale_version` already says to read again with `read_outline` and which `baseVersion` to send.

## One thing to settle first: the tool list is 77 KB

Listed today, the twelve tools' schemas are 77 KB, because `check_course` and `create_course` (26 KB each) carry the whole course schema with every kind inside it, and `edit_course` (21 KB) carries every edit with every kind's page inside. Every conversation would pay that before the AI does anything. The fix, in the same pull request as the MCP: those three take a page's `input` as an object whose shape `read_kind` gives (the door already checks it fully, and its refusals say what to write), so the list falls to about 5 KB. The website is not affected: it does not read these schemas.

## Checks it must pass

- The walk script, pointed at `/mcp` instead of the HTTP routes, gives the same results.
- A connection's tools work only on that person's courses; a stranger's course is "no such course".
- Two edits at once: one is applied, one is told to read again.
- A real client (Claude) connects, makes a course with a page of every kind, and the person sees it in their Library.

## Left out on purpose

Publishing, members, links and restoring a removed course: they are the person's choices, made on the website. Rate limits: the `too_many` code exists but nothing sends it; add it when a real AI floods the server, not before.
