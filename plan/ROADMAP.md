# Roadmap

The rebuild is finished only when every milestone below is done, including the build milestones that M4 adds. A milestone is done when its check passes and the evidence is recorded under it.

## For the owner

Nothing blocks the rebuild. One matter is yours to decide and is separate from it:

- **Material from another product in the public repository.** The original commit, which is public, contains fonts, catalogue images and data, lesson text and other assets that appear to come from another product (see DECISIONS N10). The rebuild will not carry them forward. Whether to remove them from the existing public branches and history, or to make the repository private until `next` replaces `main`, is your call. A full list will be in the provenance audit (research question A7).

## Status

| Milestone | Status | Evidence |
|---|---|---|
| M0. Fresh start | Done | [M0 evidence](#m0-evidence) |
| M0b. The reference build is running, and the owner has the link | Done | [M0b evidence](#m0b-evidence) |
| M1. Understand | In progress | |
| T1. Trial: one real lesson in new code | In progress | |
| M2. Design the experience | Not started | |
| M3. Design the system and prove it | Not started | |
| M4. Plan the build | Not started | |
| Build milestones | Not listed yet. M4 adds them here, one row each. | |
| S. Sema polish (runs alongside) | In progress | |
| R. Repository face (uses spare capacity; for part of 2026-12-05 one slot with a budget, DECISIONS N33) | Started: instruction file, review rules and three skills for `next`. The organisation's page and `syntax-dev` show their header picture again. The banner and the README of the organisation's page are being remade. | |

## Milestones and checks

### M0. Fresh start

A new branch from the original app, the abandoned attempt removed, and the plan in place.

Check: `next` exists at the original commit; the fourth attempt's pull request is closed and its branches are gone; `plan/` is on `next`.

### M0b. The reference build

The original app, unchanged, at a private address the owner can open on a desk and on a phone. Every new piece is compared with it side by side (PROCESS.md, section 0).

Check: the address answers from another machine on the owner's private network; a real lesson can be opened and a problem answered, at a desk-sized and a phone-sized screen, with no page errors; the build is from source identical to the tag `baseline-original`; the owner has been sent the address.

### M1. Understand

Know the ground before designing. Four subjects: the original app, why the earlier attempts failed, everything the owner has asked for, and how the best real products and libraries solve each part of the problem. Research is pulled by need: what the next trial, slice or decision depends on comes first, and the rest fills spare slots. M1 does not hold up T1.

Budget: 6 days of running and about 100 agent runs, from 2026-12-04.

Check:
- The private product study has finished its synthesis, and its findings have been read into the research synthesis (DECISIONS N11). Its UI standard and its code-structure standard are written first (DECISIONS N31), with its code origin list, which says how each piece of its own code was written (DECISIONS N32).
- A provenance audit lists every asset and piece of content in the original as ours, openly licensed, or to be replaced (DECISIONS N10).
- Every research question in the queue has a report with sources. Where a decision rests on a report, a second agent has re-checked the claims it rests on, and the orchestrator has read both.
- `plan/research/SYNTHESIS.md` states what was learned, what it means for the design, and what is still unknown.
- A register of the owner's requirements exists, each traced to the owner's own words, with conflicts resolved as DECISIONS N17 describes.
- A keep, remake, drop list sorts every part of the original (DECISIONS N14).
- Reports that are safe to publish are in `plan/research/`.

### T1. Trial: one real lesson in new code

The largest experiment, run early (PROCESS.md, section 5). One real lesson of the math course, "Slopes & Lines", with its graph and its graded answers, runs in new code at a private address beside the reference build. Up to three shapes are tried by different agents. These first shapes are chosen by the orchestrator from the study of the original lesson system; the three families from the fifty sketches are tried later, in M3. A further trial loads the same lesson as an extension through the thinnest possible seam. Trial code lives on `trial/` branches and never enters `next`. What it teaches goes into the design.

It starts now. Its first part needs only the study of the original lesson system, which is done. Until the provenance audit is in, a trial uses no font, sound, image or animation file from the original. The extension trial starts when the study of how outside code is loaded in a browser is in.

Budget: 7 days of running from 2026-12-05, and about 30 agent runs. If the owner cannot open a real lesson in new code by then, the approach is changed, not extended.

Check:
- The owner has been sent at least two trial versions of the same lesson at private addresses, each beside the reference build, for a desk and for a phone.
- An evaluator that did not write them has played the lesson in each and in the reference, and listed what is the same, what is better and what is missing.
- For each shape: the number of files, the number of things an author must learn, and what a small AI did when asked to change the lesson.
- At least one trial loads the lesson as an extension, and a deliberately broken copy leaves the rest of the page working.
- What was learned is written in `plan/research/`, naming each trial branch. No trial code is in `next`.

### M2. Design the experience

What a learner sees and does, and what an author sees and does, before any system design. Covers the product's screens, the lesson experience, how courses and tools are found, added and managed, and the authoring loop from an empty folder to a running lesson.

Budget: set when M2 starts, in days of running and agent runs, and written here.

Check:
- Every chosen screen of a kind the product study's UI standard covers was judged against it, principle by principle, and the record says where it matches, where it exceeds and where it falls short (DECISIONS N31). Screens of a kind the standard could not see are listed, with what they were judged against instead (DECISIONS N15).
- For each main screen and flow there are at least five alternative designs. The owner was sent two or three of them as working versions with real content, each labelled with what is finished and what is not, before any council sat. Any reaction is recorded.
- The main lesson screen went before a full council. The other screens had five seats each. No decision had more than two rounds (see [PROCESS.md](PROCESS.md), sections 3 and 4). Each choice is recorded with the reason.
- The owner can open the chosen screens as a working preview, in light and dark, on a desktop and a phone-sized screen, beside the reference build.
- Every unusual situation in those flows has its screen state, exact words and next step written down.
- The authoring experience is written as the exact commands and files, and at least two alternative shapes were compared.

### M3. Design the system and prove it

The system underneath the experience: how extensions are written, loaded, isolated from the core, kept compatible, shared and tested; the lesson engine and block contract; the libraries; data and accounts; the repository and tooling.

Budget: set when M3 starts, in days of running and agent runs, and written here.

Check:
- The council judged each family of sketches for the shape of the codebase against the product study's code-structure standard, and the record says where the chosen one matches, where it exceeds and where it falls short (DECISIONS N31).
- Each major decision has competing plans from independent designers: about fifty one-page sketches for the shape of the codebase, five to twelve for the others. The best three families for the codebase shape were each tried on the real lesson, as in T1, and the council judged those results.
- Decisions that are costly to undo went before a full council; the others had five seats. No decision had more than two rounds. Serious findings, each showing its case, were fixed or shown wrong by experiment. What remained is written down as accepted, with the reason.
- Each decision records how many things an author must learn, before and after its council.
- The organisation of the codebase is written down: packages, folders, layers, what may import what, and the naming rules. The layering and naming rules also exist as lint rules or tests that fail the build.
- Every assumption the design depends on has a small experiment that passed, with its code and output kept.
- Small AI models were given the proposed tools and asked to build a lesson. The results are recorded, and the design was changed where they struggled.
- The complete design is in `plan/design/`, and a reviewer who has seen none of the earlier work can follow it end to end.

### M4. Plan the build

Turn the design into build milestones.

Budget: set when M4 starts, in days of running and agent runs, and written here.

Check: the build milestones are listed in this file as thin slices, in the starting order below unless the design gave a reason to change it. Each has a budget. Each one ends in something the owner can open, and each has a check that runs against the exact build at the live preview. The first slice goes end to end through every layer. Each slice names the blueprints its code needs.

### Build milestones

Added by M4. Each is done only when its check passes on the exact build at the live preview, with the commands, output, commit and link recorded here.

The starting order, in kept code. M4 may change it within the two rules in PROCESS.md section 11:

1. One real lesson of the math course, with its graph and a graded answer, beside the reference build.
2. The same lesson, loaded as an extension.
3. One unit, with progress saved and picked up where the learner left off.
4. A deliberately broken extension is added, and Syntax carries on.
5. The rest of the math course, a unit at a time, until the whole course is at least as good as the original on a desk and on a phone.
6. A small AI builds a second course in another subject with the tools.
7. Home and Library.
8. Managing extensions.
9. Authoring tools.
10. Sharing.

### S. Sema polish

Keep the Sema the owner likes, and make it truly beautiful. That Sema is the earlier version, as DECISIONS N28 defines it. On 2026-12-04 the owner named four problems: the eyes jitter even when Sema is not moving, the tail needs improvement, the shading could look better, and the small purple patch can look bad. Their reaction of 2026-12-05 sets the third aside: the shading keeps the earlier version's tones (N28).

Budget: 3 days of running from 2026-12-05, one agent at a time, and about 10 agent runs.

Check:
- A test that compares consecutive frames shows the eyes perfectly steady at rest, in Chromium and Firefox. The same test fails on the earlier version (DECISIONS N28).
- Before and after sheets, the earlier version beside the result, in every expression, state, size and colour. They show the tail changed, and the shading unchanged wherever the purple patch was not removed.
- Drag, petting, tail grab and pointer follow work in both browsers.
- An agent that did not build it, and that can see it (PROCESS.md, section 7), judges it ready to show the owner as polished.
- That agent finds none of the owner's complaints of 2026-12-05 still true (DECISIONS N28). It judges each of the owner's sentences on the frames the Sema agent pinned to that sentence, and on frames of its own. Two parts are measured as well. A pixel comparison of the before and after sheets lists every region that differs: each region is recorded with the problem of the owner's it answers, and a region with none fails the check. And a count of the tones on the head shows no more than the earlier version's, at rest and while stretched. The tail reads as the comma of a semicolon at rest and while it is pulled, swung and let go. Where the owner has chosen between two running versions, their choice stands in for the sentence it settles.
- The owner can open the result as a live preview.

### R. Repository face

The public face of the repositories, done when the core work is waiting on something. It has no budget of its own: it uses spare slots only. The one exception is DECISIONS N33: for part of 2026-12-05 it holds one slot, with a budget of three agent runs that ends at midnight Eastern after that day.

Check:
- The README of each repository in the organisation says plainly what it is, shows it, and tells a newcomer how to start. Banners and images render in light and dark.
- The issues page has pinned issues that state the rules for reporting and contributing, clear and colourful, with labels and templates that match.
- Instruction files and skills for AI agents exist for the `next` branch. They were written after studying how well-run projects write theirs, and a fresh agent given only those files can find its way around.

## M0b evidence

Done on 2026-12-05. Every check below was run that day between 04:25 and 04:50 Eastern, after the service had been up for half an hour or more. The one exception is the look at the lesson, which was made at about 09:40 for the reason given with it.

- **Where.** On the owner's always-on machine, reachable only on the owner's private network. The address is in `LINKS.md` in the planning folder and is not written here, because this repository is public. It is a small user service there (`syntax-reference.service`): `systemctl --user is-active` printed `active`, `is-enabled` printed `enabled`, and the user's `Linger` is `yes`, so it starts again after a restart with nobody signed in.
- **What it is.** The original app, built from source identical to the tag. In a clean checkout of `next`, `git diff --quiet baseline-original HEAD -- . ':!plan' ':!.claude' ':!.agents' ':!AGENTS.md' ':!CLAUDE.md' ':!REVIEW.md'` exited 0: nothing the build can read differs from the tag, `shared/` included. A fresh `vite build` of that checkout was then compared with the served folder file by file: 356 files in each, and the list of SHA-256 hashes and names is identical (`diff` exited 0).
- **It answers from another machine.** `curl` from the development machine: HTTP 200, 1,495 bytes.
- **A real lesson plays.** A browser opened the course page, opened "Slopes & Lines", pressed Enter to continue past the first page (an interactive lab with two draggable points), pressed 3 to choose an answer on the second page ("A line has slope 3/4. What is the slope of a line perpendicular to it?") and Enter to check it. At 1440 by 900 and at 390 by 844 the page then showed "Continue" and "Why?", with 0 page errors in each run.
- **How the lesson is drawn.** Looked at with the seeing tool at about 09:40 Eastern (DECISIONS N26 says why not earlier), on screenshots of the same page of the same build, taken by script at the same two sizes. Before the answer is checked, at 1440 by 900: the question, the graph, the four options and the footer are all drawn, and nothing is cut off (proof line 6988). At 390 by 844: the graph and the footer are drawn, and the fourth option sits under the footer until the page is scrolled. In a screenshot taken with the page scrolled to its end, all four options are clear of the footer (both pictures in one call, proof line 1742). The page scrolls by 110 pixels, measured in the browser. After the answer is checked the footer shows "Why?" and "Continue" at both sizes (both pictures in one call, proof line 9685). That call also reported a flaw in the original itself: each of the two lines on the graph runs through the start of its own label. A second call, on an enlarged cut of the desk screenshot, agreed (proof line 5903). It was not measured.
- **The owner has the link.** It was sent in the working conversation on 2026-12-05 at about 04:40 Eastern, with what to look at.
- **Not checked.** Whether the owner's own devices can reach the address, and whether the owner has opened it. Sign-in (the build has no account key, so it runs signed out and progress stays in that browser). Sound. Dark mode. A real phone, as opposed to a phone-sized browser window. The drawing space and the video walkthroughs. The page header: a look at an enlarged cut of the desk screenshot showed a green badge with a separate comma-shaped mark under it (proof line 2008). It is probably the small Sema and its tail, and that was not confirmed.

## M0 evidence

Done on 2026-12-04.

- **New branch.** `git ls-remote --heads origin next` returns `eb8d86022c27327f622eb93d866711a43315e5cb refs/heads/next`, the commit of the tag `baseline-original`.
- **The original builds.** In a checkout of `next`, `npm ci` and `npm run build` finished without errors ("built in 13.25s"), and the built app answers at a local preview address with HTTP 200.
- **The abandoned attempt is removed.** Pull request #60 is closed without merging. Ten remote branches were deleted: `docs/v1-roadmap`, `docs/v1-s0-done`, `feat/v1-s0-ground-truth`, `feat/v1-s0-monorepo`, `feat/v1-s05-contracts`, `feat/v1-s05-diagnostics`, `feat/v1-s05-lesson`, `feat/v1-s05-runtime`, `fix/parity-moved-layout` and `test/journal-real-crash`. Nine local checkouts of that attempt were deleted. A git bundle of the work is kept on the owner's machine.
- **Left in place on purpose.** `main` still contains the parts of that attempt that were merged before the restart (pull requests #50 to #59), because the live sites deploy from `main`. They go away when `next` replaces `main`.
- **The plan is in place.** This folder.
