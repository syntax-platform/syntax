# The re-architecture board

The one place that says what the re-architecture is doing, who does what, and what waits. Kept on the branch `arch/data-layer`. Last updated 2026-12-19.

## What the owner asked

"re-architecture the code base, make it a lot better. Because we are almost ready for the MCP. So think hard, make the code share the courses are ready, make the overall architecture of the code base much simpler", "using T3 code as the ultimate reference". Then: "dont run that many subagents combine so like one claude, two agy".

## The goal in one paragraph

One data layer. Every piece of saved information (courses, progress, the Library, Community, the account, settings) has exactly one home and one typed way in. The website and the MCP (the server an AI uses to make and change courses) use the same functions, so an AI can list, read, make and change a course and its pages through one typed interface with clear errors. Saved progress is never lost: not on reload, not on an update, not when an extension is removed.

## The team

| Who | Where | Does |
|---|---|---|
| Claude (Opus), the lead | this Mac, branch `arch/data-layer` | Maps, plans, runs the council, builds the website's data layer, reads every helper commit line by line before taking it, keeps this board |
| Neon helper (Gemini Neon, high) | Iris, `~/syntax-arch/neon`, branch `arch/neon`, served on port 5301 | 1. The server: simpler code on its proven libraries, ready for `/mcp`. 2. Hosting research with sources and monthly prices, one recommendation. 3. Later: AGENTS.md and the agent skills made simpler and clearer. 4. Data layer pieces the lead hands over here |
| Neon MCP planner (Gemini Neon, high) | Iris, started by the orchestrator | Plans the MCP itself. What it needs from the data layer is below |
| The orchestrator | main checkout | Changes the website's screens; merges this branch when it is done |

## Order of work

1. Map: `plan/arch/MAP.md`. Lead. In progress.
2. Plan: `plan/arch/PLAN.md`, a council of five, decision N101. Lead.
3. Build in small commits, each with its blueprint. Lead and helper.
4. Check: `npx tsc -b`, `npx vitest run` in three shards, `npm run build`, server `npm run typecheck` and `npm test`.

## Who is on what now

| Work | Who | State |
|---|---|---|
| MAP.md | Lead | In progress |
| Server simplification, blueprint first | Neon helper | Starting |
| Hosting research | Neon helper | Starting |
| AGENTS.md and skills | Neon helper | Waits for PLAN.md |

## What the MCP planner needs from the data layer

- One module the MCP calls, with typed inputs and outputs, one function per tool: list courses, read an outline, read a lesson, list page kinds, check a course, make a course, change a course with checked edits, undo, undo a whole AI run. Today these are the functions in `server/src/courses.ts`; the plan keeps that as the single door.
- Every error has a code, a plain message and what to write instead (the core's problems already do this).
- Tool descriptions come from the course core's declarations, never written twice.

## Open questions

- None yet for the owner.

## Decisions

- N101 (to be written after the council).

## Rules every worker follows

AGENTS.md is binding. A blueprint in `plan/blueprints/` before kept code. Decisions in `plan/DECISIONS.md`. No em dashes anywhere. Plain English. Only our own work ships. Never touch `main`, never move the tag `baseline-original`, never push a tag like v1.2.3, never run the release workflow.
