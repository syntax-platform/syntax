# The plan for the rebuild

Syntax is being rebuilt on this branch (`next`), starting from the original app. This folder holds the plan. Read it before touching anything.

| File | What it holds |
|---|---|
| [VISION.md](VISION.md) | What we are building and why, in one place. An interpretation of everything the owner has said. Check it first when a design question comes up. |
| [GOAL.md](GOAL.md) | The standing goal, in the owner's terms. The file is the goal text and nothing else, and it stays under 4,000 characters so it can be pasted whole into `/goal`. The detail lives in PROCESS.md. |
| [STATE.md](STATE.md) | What is happening right now, what is next, and what is waiting. Read this first in every session. Keep it current. |
| [PROCESS.md](PROCESS.md) | How the work is done: research, many plans, councils of critics, proof, the rule that code organisation is decided before coding, and the review stages. |
| [ROADMAP.md](ROADMAP.md) | The milestones, their checks, and the evidence for each one that is done. |
| [DECISIONS.md](DECISIONS.md) | Every decision, with the reason and what was rejected. |
| `research/` | Research reports that are safe to publish. Added during the Understand milestone. |
| `design/` | The design. Added during the Design milestone. |

## The order of work

Understand, design, prove, build. No product code is written until the design is recorded here and has survived critique. See [GOAL.md](GOAL.md).

## What is on this branch

`next` starts at the tag `baseline-original` (commit `eb8d860`): the original app with the math course, the lesson player, the graph system, the drawing workspace, video walkthroughs and Sema. The root `README.md`, `AGENTS.md` and `ARCHITECTURE.md` describe that original and are unchanged.

`main` still holds the abandoned extension-system work and is what the live sites deploy from. It is left alone until `next` is ready to replace it.

## What stays out of the repo

- The owner's private reference captures of another product. They guide layout, hierarchy, spacing and states. Nothing from them is copied.
- Raw copies of the owner's messages.
- Working notes and scratch files of research agents.

These live in a planning folder beside the repository checkout (`../syntax-next-planning`). `BRIEF.md` there is the shared brief every research and design agent reads first.

## Rules for anyone working here

- Small pull requests into `next`. No direct commits.
- Plain English. No em dashes.
- Record a decision in DECISIONS.md when you make it, not later.
- Do not build on any of the earlier extension systems. They are evidence of what failed.
