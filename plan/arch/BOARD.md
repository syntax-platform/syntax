# The re-architecture board

The one place that says what the re-architecture is doing, who does what, and what waits. Kept on the branch `arch/data-layer`. Last updated 2026-12-19.

## What the owner asked

"re-architecture the code base, make it a lot better. Because we are almost ready for the MCP. So think hard, make the code share the courses are ready, make the overall architecture of the code base much simpler", "using T3 code as the ultimate reference". Then: "dont run that many subagents combine so like one claude, two agy". Then, about the server's API: keeping old versions of it is not what they want ("why do we need to have old code in the codebase at alll", then "i was moreso talking about the api is that best pratice"). Answered: no outside app uses the server yet, so the API changes in place with the website in the same commit, and only readers of learners' saved data keep older shapes. They said to leave the deleting of School alone ("no its fne forget about it"). On hosting: "NO FLY.io", so the advice is Railway and Neon.

## The goal in one paragraph

One data layer. Every piece of saved information has one home and one typed way in. The website and the MCP (the server an AI uses to make and change courses) use the same actions, so an AI can list, read, make and change a course and its pages through one typed interface with clear errors. Saved progress is never lost: not on reload, not on an update, not when a course or a tool is removed.

## The team

| Who | Where | Does |
|---|---|---|
| Claude (Opus), the lead | this Mac, branch `arch/data-layer` | Everything below, because the helper could not start |
| Neon helper (Gemini Neon, high) | Iris, would be `~/syntax-arch/neon`, port 5301 | **Did not start.** Antigravity refused it on 2026-12-19: "You have reached your Antigravity quota for this period", resetting in about 22 hours. Its three jobs (the server, the hosting research, the agent files) were done by the lead |
| Neon MCP planner | Iris, started by the orchestrator | Plans the MCP itself. What it needs is below, and it is built |
| The orchestrator | main checkout | Changes the website's screens; merges this branch |

## Done

| Step | Commit | What a person would notice |
|---|---|---|
| Map and plan, decision N101 | 4352666e | Nothing; [MAP.md](MAP.md), [PLAN.md](PLAN.md), [COUNCIL.md](COUNCIL.md) |
| 1. One list of saved keys | 27737ef4 | Signing in as a different person on the same device no longer hands the previous person's Create drafts, course order, removed courses and AI lesson marks to the new person. The demo protects those too |
| 2 and 3. The server's actions written once, one door | 9e7c4198 | Nothing on screen. Every refusal from the server has a code an AI can act on |
| 4. One client for the server on the website | b0d6c976 | Nothing on screen |
| 5. The starter course is a course file | 2b1a4ae9 | Nothing on screen |
| 6. Agent files, hosting research | this commit | [HOSTING.md](HOSTING.md): Railway plus Neon, about $5 a month now (the owner ruled out Fly.io) |
| 7. Second pass (N116): small answers for an AI, `read_kind` | a02487f4 | Nothing on screen |
| 8. One home for "last opened", one diary reader | 49e7af72 | Nothing on screen. "Finished" stays in two places on purpose: which lessons, and which days ([data-second-pass.md](../blueprints/data-second-pass.md)) |
| 9. Course files read only by the course core; unused code gone | 7f799996 | A file in the original's extension format is refused like any other wrong file, instead of becoming a course of empty lessons |
| 10. Syntax's own course is one record | 622bdc7a | Added from Community, onboarding or Home, Syntax's course now gets fixes and shows as Syntax's in Accolades, as it already did when added from its own page |

## Waiting

| Work | Waits on |
|---|---|
| An independent council of five on the revised plan | Gemini Neon's quota (the council in COUNCIL.md was written by the lead alone) |
| Hosting the server (Railway and Neon) | The owner opening the accounts |
| Progress on the course server instead of Clerk's 8 KB field | The server being hosted |
| The MCP itself, `/mcp` on the server | The owner's word that the website is right; the MCP planner's plan |

## What the MCP planner needs, and where it is

- **The tools:** `ACTIONS` in `packages/course/src/actions.ts` (`@syntax-platform/course/actions`): `list_courses`, `read_course`, `read_outline`, `read_lesson`, `list_kinds`, `read_kind`, `check_course`, `create_course`, `edit_course`, `undo`, `redo`, `undo_run`. Each has `does` (the tool's description), `gate`, `input` and `answer` (zod).
- **The schemas an AI sees:** `inputJsonSchema(name, kinds)` puts the real list of edits and the real course schema in place of the loose shapes the door checks.
- **The one call:** `runAction(db, caller, actor, name, input)` in `server/src/door.ts`. An MCP tool is one line: build the actor from the connection (as the `/api/*` middleware in `app.ts` does), call `runAction`, return `answer` or the refusal.
- **Answers kept small (N116):** `list_kinds` is a line per kind and edit; `read_kind` gives one kind whole; a change answers `{ version, change }`, not the course.
- **The plan:** [MCP.md](MCP.md), one page.
- **Errors:** every refusal is `{ code, error, problems? }`; `code` is one of `ERROR_CODES`. `stale_version` means read again and resend; `refused` comes with the course core's problems, each with where and what to write.

## Decisions

- N101: one data layer, ready for the MCP ([../DECISIONS.md](../DECISIONS.md)).
- N116: the second pass: dead shapes gone, small answers for an AI ([../blueprints/data-second-pass.md](../blueprints/data-second-pass.md)).

## Open questions for the owner

None.

## Rules every worker follows

AGENTS.md is binding. A blueprint in `plan/blueprints/` before kept code. Decisions in `plan/DECISIONS.md`. No em dashes anywhere. Plain English. Only our own work ships. Never touch `main`, never move the tag `baseline-original`, never push a tag like v1.2.3, never run the release workflow.
