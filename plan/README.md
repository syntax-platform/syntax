# The plan for the rebuild

Syntax is being rebuilt on this branch (`next`), starting from the original app. This folder holds the plan. The order to read it in is in the root [AGENTS.md](../AGENTS.md).

| File | What it holds |
|---|---|
| [VISION.md](VISION.md) | What we are building and why, in one place. An interpretation of everything the owner has said. |
| [GOAL.md](GOAL.md) | The standing goal, in the owner's terms. The file is the goal text and nothing else, and it stays under 4,000 characters so it can be pasted whole into `/goal`. The detail lives in PROCESS.md. |
| [STATE.md](STATE.md) | What is happening right now, what is next, and what is waiting. Keep it current. |
| [PROCESS.md](PROCESS.md) | How the work is done: the owner sees it first, research, many plans, real trials, councils of critics, the rule that every part has a reviewed blueprint before its code is kept, the review stages, and the time budgets and stop signs. |
| [ROADMAP.md](ROADMAP.md) | The milestones, their checks, and the evidence for each one that is done. |
| [DECISIONS.md](DECISIONS.md) | Every decision, with the reason and what was rejected. |
| `research/` | Research reports that are safe to publish. Added with the first one. |
| `design/` | The design. `design/screens/` holds one text file for each screen, from milestone 1 of ROADMAP.md. The layout of the codebase is added by milestone 4. |
| `blueprints/` | The reviewed plan for each small part of the code, one file per part. Added with the first blueprint. |

## The order of work

The owner set the order on the evening of 2026-12-05 (DECISIONS N36): the website's own screens first, with the lesson's components rebuilt beside them, then the extension system as one whole, and offering it to an AI through an MCP server last. [ROADMAP.md](ROADMAP.md) has the milestones, and each ends in something the owner opens. Inside a milestone the work is understand, design, prove, build, with a throwaway trial early. No product code is kept until its design is recorded here and has survived critique. See [GOAL.md](GOAL.md) and [PROCESS.md](PROCESS.md).

## What is on this branch

`next` starts at the tag `baseline-original` (commit `eb8d860`): the original app with the math course, the lesson player, the graph system, the drawing workspace, video walkthroughs and Sema. Its source is unchanged and stays that way, because every comparison is made against it. The exact list is in the root `AGENTS.md`. The root `README.md` and `ARCHITECTURE.md` still describe that original. The root `AGENTS.md` now describes the rebuild; the original's is at `git show baseline-original:AGENTS.md`.

`main` still holds the abandoned extension-system work and is what the live sites deploy from. It is left alone until `next` is ready to replace it.

## What stays out of the repo

- The owner's private reference captures of another product. They guide layout, hierarchy, spacing and states. The captures themselves never enter the repository. What may be used from the private study of that product is in DECISIONS N32.
- Raw copies of the owner's messages.
- Working notes and scratch files of research agents.

These live in a planning folder beside the repository checkout (`../syntax-next-planning`). `BRIEF.md` there is the shared brief every research and design agent reads first.

## Rules for anyone working here

- Small pull requests into `next`. No direct commits.
- Plain English. No em dashes.
- Record a decision in DECISIONS.md when you make it, not later.
- Do not build on any of the earlier extension systems. They are evidence of what failed.
