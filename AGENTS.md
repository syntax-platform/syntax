# Syntax, the `next` branch

Syntax is an open learning platform. Lessons are things you do, not things you read, and anyone, including a small AI, can make a course out of excellent ready-made pieces. This branch is a rebuild from scratch. The original app is still in the tree as the example of what the owner wants. The new code has not been started.

## Read first

1. [plan/VISION.md](plan/VISION.md): what we are building and why. Check it before any design choice.
2. [plan/STATE.md](plan/STATE.md): what is happening right now.
3. [plan/PROCESS.md](plan/PROCESS.md): how work is done here. It is binding.
4. [plan/DECISIONS.md](plan/DECISIONS.md): every decision, with its reason and what was rejected.
5. [plan/ROADMAP.md](plan/ROADMAP.md): the milestones and their checks.

## The rules that matter most

- **Order of work.** Understand, design, prove, build. No product code is written until its design is recorded in `plan/` and has survived critique.
- **Every line is planned first.** Each small part gets a blueprint (its files, exports, order, key lines, edge cases and the alternatives it beat) that is reviewed and merged before the code. Code is then read line by line against it. See PROCESS.md section 6 and the `write-a-blueprint` skill.
- **Nothing the owner tuned may get worse.** The original is the specification of behaviour and feel. Prove any change against it side by side.
- **Rank every choice** by what it can do, then how reliably it works, then how simple it is, then how easy it is to extend.
- **The simplest thing that fully works.** Use a proven library when a good one exists. Delete before adding.
- **Only our own work or openly licensed work ships.** Nothing from another product, and nothing of unknown origin.
- **Small pull requests into `next`.** Never commit directly. Leave `main` alone.
- **Plain English, no em dashes,** in code comments, messages, documents and anything a person reads.
- **Decide and record.** Do not ask the owner technical questions. Make the call a senior engineer and designer would make and write it in DECISIONS.md.

## What is in the tree today

| Path | What it is |
|---|---|
| `plan/` | The plan. The only part of this branch that is new. |
| `src/`, `public/`, `shared/`, `server/`, `scripts/`, `tools/`, `manim-pipeline/` | The original app, unchanged. Read it as the example. Do not build on it and do not edit it. |
| `.claude/skills/` | Skills for working on the rebuild: `write-a-blueprint`, `review-a-change`, `council`. |
| `REVIEW.md` | What a reviewer checks on every pull request. |
| `README.md`, `ARCHITECTURE.md`, `.agents/skills/` | Written for the original app. They describe the example, not the rebuild. The original's own instruction file is at `git show baseline-original:AGENTS.md`. |

The original contains an earlier plugin layer and material from another product. Neither carries forward (DECISIONS N10 and N14).

## Checking your work

There is no test suite or linter yet. They arrive with the first build milestone. Until then the only command is `npm run build` for the original, which must keep passing because nothing in it should change.
