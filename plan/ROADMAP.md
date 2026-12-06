# Roadmap

The rebuild is finished only when every milestone below is done. A milestone is done when its check passes and the evidence is recorded under it.

## For the owner

Nothing blocks the rebuild. Two matters are yours to decide and are separate from it:

- **Material from another product in the public repository.** The original commit, which is public, contains fonts, catalogue images and data, lesson text and other assets that appear to come from another product (see DECISIONS N10). The rebuild will not carry them forward. Whether to remove them from the existing public branches and history, or to make the repository private until `next` replaces `main`, is your call. A full list will be in the provenance audit, which milestone 4 owes.
- **A licence.** GitHub reports no licence for any of the organisation's eight public repositories (read on 2026-12-05). GitHub's own guidance is that without one nobody else may copy, change or share the code. So the READMEs do not say "open source" until you choose a licence. Nothing else waits on it.

## Status

The milestones are in the order the owner set on 2026-12-05 (DECISIONS N35): the system, then the look, then skills, then the MCP. Every one ends in something the owner opens. A number with no letter before it is a milestone of this roadmap. The names M1 to M4, T1, S and R belong to the roadmap before it, and "The roadmap before this one" below says where each went.

| Milestone | Status | Evidence |
|---|---|---|
| M0. Fresh start | Done | [M0 evidence](#m0-evidence) |
| M0b. The reference build is running, and the owner has the link | Done | [M0b evidence](#m0b-evidence) |
| 1. Map every component | In progress | |
| 2. The shape every component shares | Briefed. It starts when a slot is free. | |
| 3. The first wave of components | Not started | |
| 4. One real lesson, in code we keep | Not started | |
| 5. Courses live outside Syntax | Not started | |
| 6. The author's kit | Not started | |
| 7. The look, measured | In progress | |
| 8. Every main screen | Not started | |
| 9. Sema | In progress | |
| 10. Skills | Not started | |
| 11. The Syntax MCP | Not started | |
| 12. "Make me a math course" | Not started | |
| A. The organisation's page (alongside) | Three banners are drawn and judged. Fixes are owed before the owner is shown them. | |
| B. The repositories, put in order (alongside) | Started under the old name R: an instruction file, review rules and three skills for `next`, and two header pictures repaired. | |
| C. A real beta (alongside) | Not started | |

## Milestones and checks

A milestone is done when its check passes and the evidence is recorded under it. One that builds kept code is done only on the exact build at the live preview, with the commands, output, commit and link recorded here. Each gets its budget before it starts (PROCESS.md, section 10). Where a budget below says "set when it starts", that is when it is written here. A milestone that builds kept code is split into slices before it starts, each ending in something the owner opens and each naming the blueprints its code needs (PROCESS.md, section 11).

### M0. Fresh start

A new branch from the original app, the abandoned attempt removed, and the plan in place.

Check: `next` exists at the original commit; the fourth attempt's pull request is closed and its branches are gone; `plan/` is on `next`.

### M0b. The reference build

The original app, unchanged, at a private address the owner can open on a desk and on a phone. Every new piece is compared with it side by side (PROCESS.md, section 0).

Check: the address answers from another machine on the owner's private network; a real lesson can be opened and a problem answered, at a desk-sized and a phone-sized screen, with no page errors; the build is from source identical to the tag `baseline-original`; the owner has been sent the address.

## The system

The most important part, in the owner's words. At least two of the four agent slots are on these six milestones whenever one of them has work that can start (PROCESS.md, section 8).

### 1. Map every component

A component is one thing a learner does in a lesson: choose an answer, type a number, drag a point on a graph. The private workshop (DECISIONS N35) holds a very large number of them. This milestone counts every kind, names each kind in our own words, and ranks the kinds for rebuilding.

The owner opens: a board with one tile for each kind, showing how many there are, how hard it is to rebuild, and whether it is rebuilt. It is the board that fills up from here on.

Budget: 1 day of running from 2026-12-05, and about 4 agent runs.

Check:
- Every interactive in the workshop's inventory is counted under a kind or counted as a one-off, and the rule that tells one kind from another is written down.
- The kinds are grouped into waves, with the share of all interactives and of all graded problems that each wave would cover. The first three kinds to rebuild are named, with the reason.
- An agent that did not make the count has recounted a sample and agrees. It has also confirmed that the report kept for Syntax holds none of the studied product's names, wording or lesson text (DECISIONS N35).
- The owner has been shown the board inside the conversation.

### 2. The shape every component shares

Hundreds of components will be written in one shape, so the shape is found first, on three real ones from "Slopes & Lines": choose one answer, type a number or an expression, drag a point on a graph. A component is declared once: what it takes in, what state it is in, and what can be done to it. Its reference page, the check a lesson passes before it runs, and the controls an AI uses to play it are all produced from that one declaration.

The owner opens: a workbench. On one side the component as a learner sees it, in every state. On the other what an AI sees, with buttons that drive it.

Budget: 2 days of running from the day it starts, and about 30 agent runs, most of them council seats.

Rests on: the first two shapes of the lesson trial, and the study of how an AI learns, builds and drives a UI (both in the planning folder).

Check:
- On each of the three components, one call from an AI answers, presses Check and reads back that the answer was right. Ordinary browser tools can do the same by role and name.
- A lesson with each of seven kinds of mistake is refused before it runs, with a message that says what to write.
- A small, cheap model adds a fourth component from the reference pages and one guide, and a script proves the result without the model's word for it. Where the model struggled, the shape changed, not the instructions (PROCESS.md, section 5).
- The shape went before a full council with the workbench in front of it, because the component contract is costly to undo (PROCESS.md, section 3). No more than two rounds. The record says how many things the writer of a component must learn, before and after.
- The chosen shape is written in `plan/design/`, and what the trials taught is in `plan/research/`, naming each trial branch. No trial code is in `next`.

### 3. The first wave of components

The most used kinds, about ten, as milestone 1 ranks them, rebuilt in the workshop in our own code and in the shape milestone 2 chose. After this wave one agent is always rebuilding, wave after wave, until the board is full.

The owner opens: the board. A rebuilt tile opens that component in the workbench.

Budget: set when it starts.

Check:
- Each rebuilt component has every state (empty, answered, right, wrong, out of tries, answer shown) and works by touch and by keyboard, in light and dark.
- An agent that did not build it has used it beside the interactive it rebuilds, and listed what is the same, what is better and what is missing.
- Each has its entry in the workshop's code origin list, saying how it was written (DECISIONS N32).
- The five seats that DECISIONS N32 names have sat once, with the first rebuilt components and their entries in front of them (DECISIONS N35), and their findings are answered.
- The board shows how many kinds are rebuilt, and the share of all interactives that a lesson made only from rebuilt components could cover.

### 4. One real lesson, in code we keep

The first kept product code on `next`: the lesson player, and "Slopes & Lines" built from components in the shared shape. How the codebase is laid out is decided before its first line.

The owner opens: the lesson at a preview address, beside the reference build.

Budget: set when it starts.

Check:
- The shape of the codebase has about fifty one-page sketches from independent designers. The best three families were each tried on the real lesson, and a full council judged those results (PROCESS.md, sections 2, 3 and 5), against the workshop's code-structure standard where one exists (DECISIONS N31).
- The organisation of the codebase is written in `plan/design/`: packages, folders, layers, what may import what, and the naming rules. The layering and naming rules also exist as lint rules or tests that fail the build.
- Every part has a reviewed blueprint, and every change passed the review stages (PROCESS.md, sections 6 and 7). A component that came from the workshop crossed as DECISIONS N35 says.
- A provenance audit lists every asset and piece of content in the original as ours, openly licensed, or to be replaced (DECISIONS N10). A keep, remake, drop list sorts every part of the original (DECISIONS N14).
- An agent that did not write it has played it beside the reference build on a desk and on a phone, in light and dark, by keyboard alone. The thirteen behaviours measured in the lesson trial match, and nothing the owner tuned is worse (DECISIONS N13).
- An AI plays it from the first page to the last through the components' own controls.
- Whether Storybook becomes the workbench for the kept library was tried on these components and decided.

### 5. Courses live outside Syntax

The extension system, designed from a blank page. An extension is real code, like a mod in a game: it can add a course, a component, a page or a tool. The math course moves out of core Syntax into a folder of its own and is loaded as an extension.

Its slices, in order (PROCESS.md, section 11): the same lesson loaded as an extension; a deliberately broken extension is added and Syntax carries on; one unit, with progress saved and picked up where the learner left off; an extension that adds a new component; a course added by file or by link, and shared; then the rest of the math course, a unit at a time, with the drawing space and the video walkthroughs.

The owner opens: Syntax with the course added from outside, and a switch that loads a deliberately broken extension.

Budget: set when it starts.

Research it pulls: how Obsidian, VS Code and the Minecraft mod loaders build their extension systems; hooks and patching; staying compatible across versions; sharing and installing. The study of how outside code is loaded in a browser is written. A second agent checks the claims the design rests on.

Check:
- The design has five to twelve competing plans. How extensions are loaded and kept from breaking the core, and the format of saved data, each went before a full council. No decision had more than two rounds, and every assumption the design depends on has a small experiment that passed.
- Core Syntax with nothing added contains no course.
- A broken extension of every kind that was tried leaves the shell, the library, settings and the place where extensions are managed working, in the Chromium, Firefox and WebKit engines.
- An extension adds a new component, and it appears in the reference and on the board with no change to core Syntax.
- The whole math course is at least as good as the original on a desk and on a phone, unit by unit, by the judgement of an agent that did not build it, beside the reference build.

### 6. The author's kit

What an author uses to make a course, whether a person or an AI: one command from an empty folder to a running lesson, a checker that explains every mistake, and reference pages produced from the components themselves, so they are never out of date. This is the SDK, which the owner asked to have designed again from nothing.

The owner opens: a lesson a small, cheap model built with the kit, and the record of how it went.

Budget: set when it starts.

Research it pulls: what makes the best developer tools easy; designing for AI authors; today's AI building tools.

Check:
- The authoring experience is written as the exact commands and files. At least two shapes were compared, one of them for an author who uses no developer tools.
- A small, cheap model, given the kit and an idea, builds a correct lesson three times out of three with no help. Each is judged by a script and by an agent that can see it.
- A second course, in another subject, is built without changing core Syntax.
- Every error the model met told it what to do next. Where it struggled, the kit changed.
- The complete design is in `plan/design/`, and a reviewer who has seen none of the earlier work can follow it end to end.

## The look

Second in the owner's order. One slot whenever it has work that can start.

### 7. The look, measured

The owner named one site as the bar for how Syntax's own screens look, and called it made by a person, not generated. Its name is in the planning folder. This milestone finds out what makes it read that way, measured screen by screen as a visitor would see it, on a desk and on a phone, and writes it as rules. Then Syntax's library page is built once to that bar, as a trial.

The owner opens: the library page, at desk and phone widths, in light and dark, with tabs at the bottom on a phone.

Budget: 1 day of running from 2026-12-05, and about 3 agent runs.

Check:
- Ten to fifteen rules, ranked, each with the number or picture that shows it, a test, and what breaking it looks like.
- Each main screen of the original is set beside its nearest relative on that site, with the first three changes that would close most of the gap.
- An agent that did not build the trial page has judged it against every rule, and what falls short is listed.
- The owner has been shown the page inside the conversation.
- Nothing of that site's code, artwork, wording or name is in the page.

### 8. Every main screen

Home, the library, a course page, the frame around a lesson, the profile with a view of the learner's activity, settings, and the one place where extensions are managed. Each is a working page with real content. For the important ones the owner picks between two or three.

The owner opens: each screen, beside the original.

Budget: set when it starts.

Research it pulls: the best learning products; how products present extensions to ordinary people; the UI foundation, where shadcn's component code is the first candidate for Syntax's own screens.

Check:
- For each main screen and flow there are at least five alternative designs. The owner was sent two or three of them as working versions with real content, each labelled with what is finished and what is not, before any council sat. Any reaction is recorded.
- The main lesson screen went before a full council, and the other screens had five seats each. No decision had more than two rounds.
- Each chosen screen was judged against the rules of milestone 7, and, for the kinds of screen it covers, against the workshop's UI standard (DECISIONS N31). The record says where it matches, where it exceeds and where it falls short.
- Every unusual situation in those flows has its screen state, exact words and next step written down.
- The chosen screens are in the app at the beta address, in light and dark, on a desk and on a phone-sized screen.

### 9. Sema

Keep the Sema the owner likes, and make it truly beautiful. That Sema is the earlier version, as DECISIONS N28 defines it. On 2026-12-04 the owner named four problems: the eyes jitter even when Sema is not moving, the tail needs improvement, the shading could look better, and the small purple patch can look bad. Their reaction of 2026-12-05 sets the third aside: the shading keeps the earlier version's tones (N28). This milestone was called S, and its budget and check are unchanged.

The owner opens: one page with two choices for the tail at rest, and picks. Then Sema in the new screens.

Budget: 3 days of running from 2026-12-05, one agent at a time, and about 10 agent runs.

Check:
- A test that compares consecutive frames shows the eyes perfectly steady at rest, in Chromium and Firefox. The same test fails on the earlier version (DECISIONS N28).
- Before and after sheets, the earlier version beside the result, in every expression, state, size and colour. They show the tail changed, and the shading unchanged wherever the purple patch was not removed.
- Drag, petting, tail grab and pointer follow work in both browsers.
- An agent that did not build it, and that can see it (PROCESS.md, section 7), judges it ready to show the owner as polished.
- That agent finds none of the owner's complaints of 2026-12-05 still true (DECISIONS N28). It judges each of the owner's sentences on the frames the Sema agent pinned to that sentence, and on frames of its own. Two parts are measured as well. A pixel comparison of the before and after sheets lists every region that differs: each region is recorded with the problem of the owner's it answers, and a region with none fails the check. And a count of the tones on the head shows no more than the earlier version's, at rest and while stretched. The tail reads as the comma of a semicolon at rest and while it is pulled, swung and let go. Where the owner has chosen between two running versions, their choice stands in for the sentence it settles.
- The owner can open the result as a live preview.

## The skills

Third in the owner's order.

### 10. Skills

A skill is a set of written instructions that steers an AI to good work on one job. Three come first: make a lesson, make a component, test a course. Then one for each job, dozens in the end.

The owner opens: a page of every skill, with what a small, cheap model made with it and without it.

Budget: set when it starts.

Research it pulls: how well-run projects write their skills and instruction files.

Check:
- For each kept skill, a small model with the skill did better on the same task than the same model without it, judged by a script and by an agent that can see the result. A skill that does not win is rewritten or dropped.

## The MCP

Last in the owner's order, and what the rest is for.

### 11. The Syntax MCP

One server that hands any AI the whole kit. Through it a model finds a component, reads its reference, checks a course, opens a preview and clicks through it. It must work for a model shut in a browser that can install and download nothing.

The owner opens: Claude or ChatGPT with the server connected. They ask for a lesson, and its preview appears in the conversation.

Budget: set when it starts.

Check:
- The design has five to twelve competing plans and five seats.
- A model in a browser that can install nothing connects to it, and builds, checks and plays a lesson from start to finish. This was tried in at least two AI products.
- Every tool's errors say what to do next.

### 12. "Make me a math course"

The final exam, in the owner's words: a weak model in a browser is handed the Syntax MCP, an assignment is pasted in, and it makes a course in one go.

The owner opens: the course it made.

Budget: set when it starts.

Check:
- Three different assignments gave three courses, each made in one go with no help.
- Every problem in each course was checked by script. An agent that can see has judged each course against the rules of milestone 7 and the quality of the reference build.
- The owner has opened each.
- Each line of "How we know we are there" in VISION.md is shown true, with its evidence.
- `next` is ready to replace `main`. The replacement itself waits for the owner's word.

## Alongside

These use slots only when the milestones above are waiting (PROCESS.md, section 8). They have no budget of their own.

### A. The organisation's page

The banner and the README of the organisation's page on GitHub, remade (DECISIONS N33).

The owner opens: three banner candidates, inside the conversation and on GitHub, and picks one.

Check:
- The three candidates are drawn by our own scripts, show no box around them in light or dark, and an agent that did not draw them has judged them.
- The README says what Syntax is for and what is true of it today, and every link in it works.
- The owner has picked. The script that draws the chosen banner is written again from a blueprint and read by a second agent.

### B. The repositories, put in order

What each repository in the organisation is for, written on one page. A proposal says what happens to each one. Nothing that a live site reads is moved or archived until `next` replaces `main`.

The owner opens: the organisation on GitHub.

Check:
- The README of each repository says plainly what it is, shows it, and tells a newcomer how to start. Banners and images render in light and dark.
- The issues page has pinned issues that state the rules for reporting and contributing, clear and colourful, with labels and templates that match.
- Instruction files and skills for AI agents exist for the `next` branch. They were written after studying how well-run projects write theirs, and a fresh agent given only those files can find its way around.

### C. A real beta

Today's previews open only on the owner's own network. From the first kept code, every change merged into `next` appears at a public beta address, apart from the live sites.

The owner opens: the beta, on any device.

Check:
- The address opens from outside the owner's network, and the page names the commit it shows.
- It holds only kept code, which ships only our own or openly licensed work (DECISIONS N10).
- The live sites and `main` are unchanged by it.

## The roadmap before this one

Until 2026-12-05 the roadmap ran M1 Understand, T1 the lesson trial, M2 Design the experience, M3 Design the system, M4 Plan the build, then ten build milestones, with S Sema and R Repository face alongside. DECISIONS N35 says why it was redrawn. What it owed is kept, except where this table says otherwise:

| Before | Now |
|---|---|
| M1. Understand | No longer a milestone of its own. Research is pulled by the milestone that needs it, and each one above names what it pulls. Five reports are written: the original lesson system, the register of the owner's requirements, how the earlier attempts were run, loading outside code in a browser, and how an AI learns, builds and drives a UI. The provenance audit and the keep, remake, drop list are owed by milestone 4. The workshop's code origin list is owed by milestone 3, its code-structure standard by milestone 4, and its UI standard by milestone 8. Three things M1 owed are no longer owed as it had them. The list of forty research questions is not owed as a whole: a question gets its report when a milestone needs it. One synthesis file gives way to what each milestone writes in `plan/research/`. And the study's seven stages are not done in order: the count of milestone 1 takes the place of its stage on building blocks, and its stages on how a lesson is storyboarded and on authoring are pulled by milestones 6 and 10. |
| T1. The lesson trial | Its first shape is with the owner. Its second is built and with the owner, and gets no evaluator of its own. Its third is not built (DECISIONS N35). What they taught feeds milestones 2 and 4. The trial of a small model moves to milestone 2, and the trial that loads the lesson as an extension to milestone 5. |
| M2. Design the experience | Milestones 7 and 8, and the authoring experience in milestone 6. |
| M3. Design the system and prove it | Milestones 2, 4, 5 and 6. |
| M4. Plan the build | This roadmap. Its ten build milestones are the slices of milestones 4 and 5, with authoring in 6, the screens in 8 and sharing in 5. |
| S. Sema polish | Milestone 9, unchanged. |
| R. Repository face | A and B. |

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
