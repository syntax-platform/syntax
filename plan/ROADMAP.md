# Roadmap

The rebuild is finished only when every milestone below is done, including the build milestones that M4 adds. A milestone is done when its check passes and the evidence is recorded under it.

## For the owner

Nothing blocks the rebuild. Two things are yours:

- **Material from another product in the public repository.** The original commit, which is public, contains fonts, catalogue images and data, lesson text and other assets that appear to come from another product (see DECISIONS N10). The rebuild will not carry them forward. Whether to remove them from the existing public branches and history, or to make the repository private until `next` replaces `main`, is your call. A full list will be in the provenance audit (research question A7).

- **Switch on automatic review of every pull request.** The workflow and the reviewer's instructions are in the repository. Two things need your accounts and a browser, so only you can do them. The easy way: open Claude Code in the Syntax folder, type `/install-github-app`, and follow it. It installs the Claude app on the `syntax-platform` organisation and saves a sign-in token for the workflow. It will also offer to open a pull request with its own workflow files; let it, and that pull request will be tidied up afterwards. If your Claude sign-in cannot make a token, an API key saved as the repository secret `ANTHROPIC_API_KEY` works too. Until this is done, every pull request is still reviewed: a reviewer agent reads it with the same instructions and posts its findings on the pull request. The hosted "Code Review" product was not used because it needs a Team or Enterprise plan.

## Status

| Milestone | Status | Evidence |
|---|---|---|
| M0. Fresh start | Done | [M0 evidence](#m0-evidence) |
| M1. Understand | In progress | |
| M2. Design the experience | Not started | |
| M3. Design the system and prove it | Not started | |
| M4. Plan the build | Not started | |
| Build milestones | Not listed yet. M4 adds them here, one row each. | |
| S. Sema polish (runs alongside) | In progress | |
| R. Repository face (uses spare capacity) | Started: instruction file, review rules and three skills for `next` | |

## Milestones and checks

### M0. Fresh start

A new branch from the original app, the abandoned attempt removed, and the plan in place.

Check: `next` exists at the original commit; the fourth attempt's pull request is closed and its branches are gone; `plan/` is on `next`.

### M1. Understand

Know the ground before designing. Four subjects: the original app, why the earlier attempts failed, everything the owner has asked for, and how the best real products and libraries solve each part of the problem.

Check:
- The private reference study has finished its synthesis, and its findings have been read into the research synthesis (DECISIONS N11).
- A provenance audit lists every asset and piece of content in the original as ours, openly licensed, or to be replaced (DECISIONS N10).
- Every research question in the queue has a report with sources. A second agent has re-checked the claims the design is most likely to depend on, and the orchestrator has read both.
- `plan/research/SYNTHESIS.md` states what was learned, what it means for the design, and what is still unknown.
- A register of the owner's requirements exists, each traced to the owner's own words, with conflicts resolved by the latest statement.
- A keep, remake, drop list sorts every part of the original (DECISIONS N14).
- Reports that are safe to publish are in `plan/research/`.

### M2. Design the experience

What a learner sees and does, and what an author sees and does, before any system design. Covers the product's screens, the lesson experience, how courses and tools are found, added and managed, and the authoring loop from an empty folder to a running lesson.

Check:
- For each main screen and flow there are at least five alternative designs, a council of about twenty critics has judged the finalists (see [PROCESS.md](PROCESS.md)), and the choice is recorded with the reason.
- The owner can open the chosen screens as a working preview, in light and dark, on a desktop and a phone-sized screen.
- Every unusual situation in those flows has its screen state, exact words and next step written down.
- The authoring experience is written as the exact commands and files, and at least two alternative shapes were compared.

### M3. Design the system and prove it

The system underneath the experience: how extensions are written, loaded, isolated from the core, kept compatible, shared and tested; the lesson engine and block contract; the libraries; data and accounts; the repository and tooling.

Check:
- Each major decision has competing plans from independent designers (about fifty for the shape of the codebase, five to twelve for the others), a council's verdict on the finalists, and a record in DECISIONS.md of the choice and what was rejected.
- The chosen design was attacked again by fresh critics until a full round found nothing serious. Accepted problems are written down with the reason.
- The organisation of the codebase is written down: packages, folders, layers, what may import what, and the naming rules.
- Every assumption the design depends on has a small experiment that passed, with its code and output kept.
- Small AI models were given the proposed tools and asked to build a lesson. The results are recorded, and the design was changed where they struggled.
- The complete design is in `plan/design/`, and a reviewer who has seen none of the earlier work can follow it end to end.

### M4. Plan the build

Turn the design into build milestones.

Check: the build milestones are listed in this file as thin slices. Each one ends in something the owner can open, and each has a check that runs against the exact build at the live preview. The first slice goes end to end through every layer. Each slice names the organisation plans that must be written and reviewed before its code is started.

### Build milestones

Added by M4. Each is done only when its check passes on the exact build at the live preview, with the commands, output, commit and link recorded here.

### S. Sema polish

Keep the current Sema and make it truly beautiful. The owner named four problems: the eyes jitter even when Sema is not moving, the tail needs improvement, the shading could look better, and the small purple patch can look bad.

Check:
- A test that compares consecutive frames shows the eyes perfectly steady at rest, in Chromium and Firefox. The same test fails on the version before the fix.
- Before and after sheets for the tail, the shading and the purple patch, in every expression, state, size and colour.
- Drag, petting, tail grab and pointer follow work in both browsers.
- The owner can open the result as a live preview.

### R. Repository face

The public face of the repositories, done when the core work is waiting on something.

Check:
- The README of each repository in the organisation says plainly what it is, shows it, and tells a newcomer how to start. Banners and images render in light and dark.
- The issues page has pinned issues that state the rules for reporting and contributing, clear and colourful, with labels and templates that match.
- Instruction files and skills for AI agents exist for the `next` branch. They were written after studying how well-run projects write theirs, and a fresh agent given only those files can find its way around.

## M0 evidence

Done on 2026-12-04.

- **New branch.** `git ls-remote --heads origin next` returns `eb8d86022c27327f622eb93d866711a43315e5cb refs/heads/next`, the commit of the tag `baseline-original`.
- **The original builds.** In a checkout of `next`, `npm ci` and `npm run build` finished without errors ("built in 13.25s"), and the built app answers at a local preview address with HTTP 200.
- **The abandoned attempt is removed.** Pull request #60 is closed without merging. Ten remote branches were deleted: `docs/v1-roadmap`, `docs/v1-s0-done`, `feat/v1-s0-ground-truth`, `feat/v1-s0-monorepo`, `feat/v1-s05-contracts`, `feat/v1-s05-diagnostics`, `feat/v1-s05-lesson`, `feat/v1-s05-runtime`, `fix/parity-moved-layout` and `test/journal-real-crash`. Nine local checkouts of that attempt were deleted. A git bundle of the work is kept on the owner's machine.
- **Left in place on purpose.** `main` still contains the parts of that attempt that were merged before the restart (pull requests #50 to #59), because the live sites deploy from `main`. They go away when `next` replaces `main`.
- **The plan is in place.** This folder.
