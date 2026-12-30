# Course authoring rebuild

Working notes for the rebuild of how an AI makes a Syntax course through the browser MCP. The code changes land in `packages/mcp`, `packages/course` and `server` on the same branch. Start with [PROGRESS.md](PROGRESS.md).

| Step | State |
| --- | --- |
| Research: hosts, small models, writing, learning science, course structure, chapters, openings and reuse | Done: research/01 to 08 |
| Design | Done: DESIGN.md, WALKTHROUGH.md |
| Build with tests | Done; every check on the PR passes |
| Baseline pilot on today's Syntax | Done: baseline/ (15 of 30 lesson saves refused) |
| First rerun on this branch, strong model, scored blind | Done: rerun-1/ (10 of 48 refused; maths better, Java and optics worse, causes found) |
| Fix what the rerun showed, then rerun | Next |
| Course-writing repertoire: moves, voice, example lessons per subject | Plan v2, decide first: REPERTOIRE-PLAN.md, trial-intent/ (blind, version 2 against the old guidance: Java 9 vs 4, maths 10 vs 6), research/09 to 12. Waits for the owner's yes |
| Small model | Not proved: none reachable from the build machine |

Nothing here is merged or released. A merge to `main` becomes an Alpha, so this branch waits for the owner's yes.
