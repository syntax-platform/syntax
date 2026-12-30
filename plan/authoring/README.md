# Course authoring rebuild

Working notes for the rebuild of how Gemini makes a Syntax course through the browser MCP. PR #741 is already merged to Beta; follow-up work now sits on an isolated branch based on that merged version. The code changes land in `packages/mcp`, `packages/course` and `server` on the same branch. Start with [PROGRESS.md](PROGRESS.md).

| Step | State |
| --- | --- |
| Research: hosts, small models, writing, learning science, course structure, chapters, openings and reuse | Done: research/01 to 08 |
| Source study: full freeCodeCamp repository and Railway MCP / skill code | Done: research/17-freecodecamp-and-railway.md; source rights and role in SOURCES.md |
| Design | Done: DESIGN.md, WALKTHROUGH.md |
| Base course-system work | Merged to Beta in PR #741 |
| Baseline pilot on today's Syntax | Done: baseline/ (15 of 30 lesson saves refused) |
| First rerun on this branch, strong model, scored blind | Done: rerun-1/ (10 of 48 refused; maths better, Java and optics worse, causes found) |
| Learner-page lens and support progression in MCP briefs | Implemented on this branch; MCP checks pending |
| Locate and inspect the real Gemini Fabric draft | Not found in the connected account list; the visible Fabric draft is recorded as ChatGPT |
| Matched Gemini rerun and blind learner review | Pending the actual Gemini source course and browser Gemini access |
| Small model | Not proved: none reachable from the build machine |

The follow-up branch is not merged. Do not promote Beta until the verified candidate is ready and the owner approves it.
