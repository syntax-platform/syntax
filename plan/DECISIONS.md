# Decisions

Each decision has a number, the date, what was decided, why, and what was rejected. Newest at the bottom. A later decision may replace an earlier one; say so in both.

## N1. Restart from the original app on a new branch (2026-12-04)

The rebuild starts from the tag `baseline-original` (commit `eb8d860`) on a new branch, `next`. `main` and the live sites are left alone until `next` is ready to replace them.

Why: the owner ended the earlier attempts ("We're going to completely restart everything, the whole Syntax project, from the ground up. We're going to make a new branch for the next system") and asked to get back "our original brilliant implementation". The original is the last version whose lesson experience the owner likes.

Rejected: continuing on `main` (it carries four abandoned systems); resetting `main` to the original now (it would take down what the live sites deploy from before anything is ready to replace it).

## N2. Earlier attempts are evidence only (2026-12-04)

Nothing from the four earlier extension systems is used as a starting point: not their designs, code, package format, or documents. They are studied to learn what went wrong. If research leads back to an idea one of them used, the idea must be justified from the new evidence.

Why: the owner's words: "The old plugin system: consider it trash, consider it deprecated, consider it horrible."

What was removed: pull request #60 was closed without merging. The ten remote branches of the fourth attempt were deleted, and so were its local checkouts. A git bundle of that work is kept on the owner's machine in case something needs to be looked up. The parts of that attempt that had already been merged into `main` stay there until `next` replaces `main`.

## N3. Understand, design, prove, build (2026-12-04)

Work happens in that order. No product code is written until the design is recorded in `plan/` and has survived independent critique. During design the owner is shown real screens, not only documents. Risky ideas are tested with small experiments before the design depends on them. Building then happens in thin slices, each ending in something the owner can open.

Why: the owner asked for this ("Actually properly do the research this time", "plan this out to be as simple and good as possible. Every part."). The fourth attempt also showed the opposite risk: days of work with little the owner could look at. Showing screens during design and working in thin slices afterwards addresses both.

Rejected: starting to build at once from a quick plan; a long planning phase that produces only documents.

## N4. The plan lives in `plan/` (2026-12-04)

Plan files live in `plan/` on `next`. Research that is safe to publish goes in `plan/research/`, and the design in `plan/design/`.

Why: the state must live with the code so any session can pick it up. The original `.gitignore` ignores `docs/`, and changing that would be a needless edit to the original.

## N5. Private material stays out of the repo (2026-12-04)

The owner's private reference captures, raw copies of the owner's messages, and agents' working notes stay in a planning folder outside the repository. The reference captures guide layout, hierarchy, spacing and states only. Code, styles, artwork, wording and branding are our own.

Why: the repository is public, and the owner asked that private study material stay out of public repositories.

## N6. At most three agents run at once (2026-12-05)

Research and design agents run at most three at a time. Each works alone on one focused question, saves notes as it goes, and writes one report. When one finishes, the next in the queue starts. The total can run into the hundreds over time. The orchestrator reads every report, checks its key claims, and does the synthesis.

Why: starting about forty agents at once restarted the server twice and stopped all of them mid-run, and a first cut to seven still ran into usage limits. The owner then set the number: "actually do 3 subagents at a time" and "eventually process requests from the hundreds i just dont want to hit rate limits".

Rejected: dozens of agents in parallel; agents that start helpers of their own.
