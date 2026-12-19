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

Refined by N22: the proof starts early. One real lesson runs in new code as a trial while research and design continue. Refined by N35: the four are no longer stages of the whole. Each milestone does its own.

Work happens in that order. No product code is written until the design is recorded in `plan/` and has survived independent critique. During design the owner is shown real screens, not only documents. Risky ideas are tested with small experiments before the design depends on them. Building then happens in thin slices, each ending in something the owner can open.

Why: the owner asked for this ("Actually properly do the research this time", "plan this out to be as simple and good as possible. Every part."). The fourth attempt also showed the opposite risk: days of work with little the owner could look at. Showing screens during design and working in thin slices afterwards addresses both.

Rejected: starting to build at once from a quick plan; a long planning phase that produces only documents.

## N4. The plan lives in `plan/` (2026-12-04)

Plan files live in `plan/` on `next`. Research that is safe to publish goes in `plan/research/`, and the design in `plan/design/`.

Why: the state must live with the code so any session can pick it up. The original `.gitignore` ignores `docs/`, and changing that would be a needless edit to the original.

## N5. Private material stays out of the repo (2026-12-04)

Refined by N32, which says what may be used from the private product study. The captures themselves still enter no repository.

The owner's private reference captures, raw copies of the owner's messages, and agents' working notes stay in a planning folder outside the repository. The reference captures guide layout, hierarchy, spacing and states only. Code, styles, artwork, wording and branding are our own.

Why: the repository is public, and the owner asked that private study material stay out of public repositories.

## N6. At most three agents run at once (2026-12-05)

Refined by N35: the owner raised the count to four, and named the model the agents run on. Refined by N36: five, then ten, on Fable 5.2, with a fast model for research and testing (its item 8). Refined by N37: seventeen, with standing testers among them.

Research and design agents run at most three at a time. Each works alone on one focused question, saves notes as it goes, and writes one report. When one finishes, the next in the queue starts. The total can run into the hundreds over time. The orchestrator reads every report, checks its key claims, and does the synthesis.

Why: starting about forty agents at once restarted the server twice and stopped all of them mid-run, and a first cut to seven still ran into usage limits. The owner then set the number: "actually do 3 subagents at a time" and "eventually process requests from the hundreds i just dont want to hit rate limits".

Rejected: dozens of agents in parallel; agents that start helpers of their own.

## N7. Every important decision goes through plans, a council, and proof (2026-12-05)

Refined by N22: the same depth, spent on running things, with a cap on rounds. N22 also corrects the reason given below: the earlier attempts did have plans and critics.

The method in [PROCESS.md](PROCESS.md) is binding. For a decision that shapes the system or the product: independent designers write competing plans (about fifty for the shape of the codebase, five to twelve for others), the finalists go before a council of about twenty critics who each attack from a different seat, the chosen design is attacked again by fresh critics until a round finds nothing serious, and every assumption it depends on is proved by a small experiment.

Why: the owner asked for exactly this depth: "get 20 differnet subagents to critic an idea", "councels are great ideas", "completely restarting the codebase having 50 deiffernet planns", "so much review so much research". Four earlier attempts were each designed once, by one mind, and built at speed. The limit of three agents at a time changes how long this takes, not how much is done.

Rejected: one designer and a few reviewers per decision (what the fourth attempt did); voting without evidence (a council's count never outweighs one critic with proof).

## N8. Code organisation is decided before code is written (2026-12-05)

Replaced by N18, which makes this stricter.

A rule of the codebase. The packages, folders, layers and naming rules are designed and recorded before the first product commit. Before any part is implemented, an organisation plan for it (its files, what each exports, the order inside each file, names, dependencies and tests) is written, reviewed and merged. Each pull request names the plan it implements and is checked against it. A file with no place in a plan is not added.

Why: the owner's rule: "every way how every line of code is orginized IS THOUGHT ABOUT before implemenation". The earlier attempts grew their structure while coding and ended with three runtimes side by side and duplicated code.

Rejected: letting structure emerge and refactoring later; a one-time architecture document that nobody checks code against.

## N9. Two tracks: core first, repository face with spare capacity (2026-12-05)

Refined by N22, which says what "waiting" means now that research is pulled by need. Refined by N33: for part of one day the owner put the repository face among three basics, each with a slot. Refined by N35: there are four slots, and the repository face is among three jobs that run alongside the milestones. Refined by N36: the screens and the lesson share the core track, and the public beta moves into milestone 4 (its items 1 and 8).

The core track (research, design, proof, build) always has first claim on the three agent slots. A second track improves the repository's public face: READMEs, the issues page with colourful pinned rules, and instruction files and skills for AI agents written after studying how well-run projects do theirs. It runs only when the core track is waiting.

Why: the owner asked for this work and set its priority: "in the hours ahead when the way more important slots are done".

## N10. The rebuild ships only our own work or openly licensed work (2026-12-05)

Refined by N32, which says when code written in the private product study counts as our own.

Nothing of third-party or unknown origin is carried into the new system: not fonts, sounds, images, animation files, catalogue data or lesson content. Each asset and each piece of content in the original is audited. It is kept only if it is shown to be our own work or under a licence that lets an open project ship it. Everything else is replaced by our own work or dropped.

Why: the goal says "Everything we ship is our own work". A first look at the original found material that appears to come from another product: three font families that look commercial, a course catalogue whose own comments call it "captured", 242 catalogue images with another site's file names, lesson text for the Thinking in Code course described in its comments as captured, and animation and sound files of unknown origin. The repository is public and has no licence file.

What this means for "keep what is good in the original": the owner's math course, the lesson behaviour, the graph system, the drawing workspace and Sema stay. The captured catalogue and Topics page, the Thinking in Code content, and any font, sound, image or animation that the audit cannot clear do not. The good ideas in that material (for example an interactive that reports its own result to the player) are kept as ideas and rebuilt as our own.

Not done here: the material is already in the public repository's history. Changing or removing public history is the owner's decision, so it is written at the top of ROADMAP.md under "For the owner". It does not block the rebuild.

Rejected: carrying the material forward and replacing it later (it would be built on and shipped in the meantime); deciding asset by asset as each comes up (things would slip through without an audit).

## N11. A private product study, kept apart from Syntax (2026-12-05)

Refined by N31: the study is also the quality bar for the screens and for how the code is organised. Its own agents may look at its rebuilt lessons with the seeing tool. Who reads what in the study is otherwise unchanged until the decision N31 points to. That decision is N32: things from the study are taken into Syntax, and agents designing Syntax may read a piece of its code once that piece has passed its origin check. Refined by N35: the study's own agents also rebuild every kind of component there, as the base of Syntax's component library. Refined by N36: it keeps one name, the product study (its item 12).

A separate private repository holds a comparative study of how one leading learning product builds its lessons. Its purpose is understanding: how a lesson is put together, how a problem behaves, how the pieces fit, and what makes the result good. The study rebuilds a readable model of that product's lesson runtime in order to understand it.

The boundary is one-way and narrow. Only written findings, in our own words, may inform Syntax's design. No code, style, text, artwork, sound, font or name crosses over. People and agents designing Syntax read the study's findings folder and nothing else in it. Captured material and account data never enter any repository, and the study works only from material already captured, without signing in to anything.

Why: the owner asked for it and set its nature: "it's comparative analysis, not something we're going to take. It's a private repo in the organization, purely for understanding and research purposes." The quality bar for Syntax is that product, so knowing how its quality is produced, especially how lessons are storyboarded, is worth real effort. Keeping the study in its own private repository, with its own rules and a guard script, keeps decision N10 (ship only our own work) safe.

Rejected: doing this analysis inside the Syntax repository or planning folder (too easy for material to leak into the product); skipping it and working from screenshots alone (screenshots show the surface, not how lessons are structured).

## N12. The codebase is written fresh; the original is the example (2026-12-05)

Refined by N32: a piece of the private product study's own code may be the first draft of a part, under conditions.

The new codebase is written from scratch, with every part planned first (N18) and its libraries chosen fresh from current research. The original app, its history, and everything the owner said while shaping it are the example of what is wanted and how it was adjusted over time. Behaviour and tuning the owner likes are carried forward deliberately: each is written down, protected by a check that compares against the original, and then rebuilt or moved into the new structure. The original's code is not a base to patch.

Why: the owner restated the scope: "It was a complete remaking of the whole codebase from scratch ... We have the example of the codebase, the things I wanted, and how I adjusted things over time. We are going to carry that forward in a much better way", and "the UI became terrible over time. The system was horrible, the libraries were outdated and bad". This refines N1: `next` begins at the original so that the example is in the branch's history and can be compared against, not so that the new code is built on top of it.

Settled by N13: whether a tuned part is moved as it is or rebuilt is decided piece by piece, under the rule that nothing the owner tuned may get worse.

Rejected: patching the original in place (it carries three lesson systems, an earlier plugin layer and material that cannot ship); a rewrite that ignores the original (earlier rewrites lost the tuning).

## N13. The one fixed rule: nothing the owner tuned may get worse (2026-12-05)

Refined by N36: for the lesson page, the player and the question components, the original is no longer the floor. The rule stands for everything else the owner tuned (its item 5).

The rebuild is a remake. The original is the specification of behaviour and feel, not a base and not a target. One rule is fixed: every part the owner tuned must look and work at least as well as before, proved by comparing with the original side by side, and then be raised to the Brilliant standard.

Whether a tuned part is moved as it is or rebuilt is decided piece by piece. Moving proven code is the cheapest way to guarantee no regression, so it is the default for the graph system, the grader, the lesson rules, the drawing workspace and the Sema engine. It is a means, not a rule.

Why: the requirements register read every owner message and found that "move, never rewrite" was wording from AI-drafted goal prompts, not the owner's. In the owner's own words the complaint is always about the result: the rewritten course, assets and drawing tool were worse. The owner's newest words are "a complete remaking of the whole codebase from scratch", with the original as "the example". The owner also calls the original "far, far, far from perfect". This replaces the "move tuned work" wording wherever it appears as a rule, including in GOAL.md, which is read in this light.

Rejected: move everything and never rewrite (it would carry forward the earlier plugin layer and the three lesson systems); rewrite freely without comparison (every earlier rewrite that was not compared came out worse).

## N14. A keep, remake, drop list for the original comes before design (2026-12-05)

Refined by N36: from the original's lesson system only the graph with its slider is kept, and the course's content. How a lesson is presented is rebuilt (its item 5).

Before design starts, the original is sorted into three lists, recorded in `plan/design/`:

- **Keep and carry forward** (the specification): the math course and its lesson behaviour, the graph system, the drawing workspace, the video walkthroughs, Sema.
- **Remake**: the app shell and its screens, the lesson player's structure, progress storage, authoring.
- **Drop**: the earlier plugin layer already inside the original (the Plugins page, the separate Community Hub, the JSON-only package format with its size cap, author-written "touches core" text, the HTML widget sandbox, theme packs, the account switcher, courses wired into the shell by name), and everything that fails the provenance audit (N10).

UI the owner praised that exists only in the abandoned line is carried forward as requirements, not as code: the "welcome back" home, Ctrl+K search, reset buttons in Settings, per-course data deletion, and bottom tabs on phones.

Why: the register showed that the original commit is not clean. Its plugin pages, hub, package format and sandbox were added two days before it, and the owner had attacked them before and after. "Keep what is good in the original" is only safe with an explicit list of what is not good in it.

## N15. The requirements register is binding (2026-12-05)

Refined by N17: the register is read as the evidence behind the vision, not as a checklist. Refined by N36: its third open item, which references govern which screens, is settled (its item 4).

`research/B1-owner-requirements.md` in the planning folder is the record of what the owner asked for: 199 requirements traced to the owner's own words, 23 conflicts with the reading the evidence favours, what angered the owner, what the owner praised, and 37 asks never delivered. Every design document cites the rows it relies on. A new owner instruction adds a row and marks what it replaces. Before anything is put to the owner, the register is checked for an existing answer.

Text the owner adopted from an AI draft counts as weak evidence. The register showed that several working assumptions were AI wording the owner never chose. They are open for design, each to be decided on evidence and recorded here, saying plainly where the result departs from the owner's last words:

- **Where the libraries live.** The owner's last word was "a separate new repo", with a request for a senior engineer's view. One repository for everything was an AI choice.
- **The setup command.** The owner wants commands that start with "create syntax" and say what they set up. Whether authors must use npm at all is undecided, and it sits badly with authors who do not use developer tools.
- **Which references govern which screens.** Brilliant governs lessons, blocks and the general look. The owner's strongest praise for mobile navigation and the profile page went to another site and was never withdrawn.

Why: earlier attempts worked from summaries. One summary held 17 items for a period in which the owner typed 92 messages, and the missing ones included the ranking of priorities. The most frequent cause of the owner's anger in the record is being ignored and having to repeat corrections.

## N16. Automated review without bought stars (2026-12-05)

N19 records how the review is done.

Pull requests on `next` get automated review that needs no star count. Stars are not bought or automated.

Why: an early message asked for a free service to reach ten GitHub stars so that a review tool would work. GitHub's Acceptable Use Policies name automated starring as abuse, and it would put the organisation's account at risk for a convenience. The aim (review on every pull request) is kept through the review stages in PROCESS.md.

## N17. A shared vision comes before the requirements list (2026-12-05)

`plan/VISION.md` states what we are building and why, as one picture. It is the first thing to check when a design question comes up. The requirements register (N15) is the evidence behind it and the place to look up what the owner said about a particular thing. Where a single remark in the register pulls against the vision, the vision wins, and the choice is made as a senior engineer and designer would make it and then shown to the owner as a real thing to open.

Why: the owner asked for exactly this: "I'm not a developer so don't keenly take my words too much ... It's about us being on the same page, with you interpreting and outputting something that I will like and be happy with. That is the ultimate goal, not just satisfying the criteria of everything I've said, because maybe I didn't understand. I just picked one of your random question answers." This refines N15: the register stays binding as a record, and it is read for what the owner was after, not as a checklist.

Rejected: treating all 199 rows as equal requirements (some were quick answers to questions the owner did not fully follow); ignoring the record and designing from taste alone (being ignored is the owner's most frequent complaint).

## N18. Every line is planned, reviewed and proved (2026-12-05)

N20 says what this covers. N22 changes how the plan is made: a throwaway trial may come first, and a leaf part's blueprint travels in the same pull request as its code.

Section 6 of PROCESS.md is strengthened from "organisation is planned" to "every line is planned, reviewed and shown to be the simplest and best way to write it". Each small part gets a blueprint that names its files, exports, the order inside each file, the key lines, the edge cases and the alternatives. The blueprint is reviewed by at least five critics and merged before code is written. Every pull request is then read line by line against its blueprint.

Why: the owner's words: "every line of code has to be planned, reviewed, and seen as the simplest, best possible implementation. That way we actually know that every piece of code was proven to be the most organized, simplest, and best way to write it." Unlimited help makes this affordable. This replaces the lighter wording of N8.

## N19. Every pull request into `next` is reviewed automatically (2026-12-05)

Refined by N23, which says which pull requests the service reviews and as whom, and by N24, which stops it at two reviews of one pull request.

Each pull request into `next` is reviewed by an AI reviewer when it is opened and whenever it is pushed to, in addition to the review stages in PROCESS.md. The reviewer follows `REVIEW.md`, read from `next` and never from the pull request, and it can only read. It runs on the owner's always-on machine, using Claude Code. The service itself is added in its own pull request, with its blueprint. This is how the aim of N16 is met.

Why: the owner asked for it: "we can have Fable reviewing every PR as it comes in ... so set that up". The owner said the review should be automated through Claude Code and should run on their always-on machine, not on the development machine.

Rejected: the hosted Code Review product (it needs a Team or Enterprise plan and chooses its own model); GitHub's own runners (they need an app installed and a token stored as a secret, and they cannot reach the owner's inference service); a reviewer started by hand for each pull request (it would be forgotten).

## N20. The blueprint rule covers all code, including tooling (2026-12-05)

Refined by N22: a leaf part's blueprint may be in the same pull request as its code. The rule still covers all code.

The rule that a part has a merged blueprint before its code (N18) applies to every file of code in this repository: product code, scripts, services and workflows alike. Documents under `plan/`, instruction files and skills are not code and do not need one. They are still reviewed.

Why: the first review found that the review service itself arrived as 254 lines of script with no blueprint, in the same pull request that made "writing code before its blueprint is merged" one of the ways to hurt the project. PROCESS.md said "product code" while AGENTS.md and REVIEW.md said "code". One word, one rule: code. The service was taken out of that pull request and comes back with a blueprint.

Rejected: exempting tooling (the review service runs on the owner's machine and reads untrusted text, and the review found two real security holes in it. Tooling is where a blueprint would have helped most).

## N21. One instruction file for agents, and skills that point at the plan (2026-12-05)

The root `AGENTS.md` is the single instruction file for AI agents on `next`. `CLAUDE.md` is one line that loads it. Three skills live in `.claude/skills/`: writing a blueprint, reviewing a change, and running a council. A skill says when to use it and how to start. A rule that `plan/PROCESS.md` or `REVIEW.md` states is never restated in a skill. The skill points there.

The file is modelled on how the T3 Code repository writes its own, in order and in spirit: what is never compromised, a note from the owner, the terms, the ways to cause harm, a list to walk before calling work done, where things are, what to read first by area, and taste. The words are our own.

Why: the owner asked for project skills and for the instruction file to be as good as that repository's. The first reviews showed what happens otherwise: the same lists were kept in three places and had already drifted apart.

One of the original's skills, `syntax-release-and-pr`, is removed from this branch. It told an agent how to trigger a release to the live sites, which is one of the things an agent here must never do, and agent tools offer a skill whenever its description matches. The original's other skills stay as part of the example. The worst they can cause is an edit to the original, which review catches. A release cannot be undone.

Rejected: keeping the original app's instruction file (it describes the example, not the rebuild); skills that restate the rules (they drift); a long instruction file (agents read it on every task, so every line costs).

## N22. The owner sees it first, and the depth is spent on running things (2026-12-05)

Refined by N26: a look counts only if it could see. Refined by N32: a piece of the private product study's own code may be the first draft of kept code, which a trial's code may not. Refined by N33: for part of one day the repository face held a slot of its own, which item 9 gives it only when the core track is waiting. Refined by N34: the owner's own direct request is the one exception to the evaluator's and the orchestrator's look before a send. Refined by N35: one new thing a day was not enough, and every milestone now ends in something the owner opens. Refined by N36: a screen is a text file before it is built, and work is shown to the owner as it is made (its items 2 and 18).

The method keeps its depth and changes where the depth goes. This refines N3, N7, N9, N18 and N20, and each of those now points here. The changes, all written out in PROCESS.md:

1. **The reference build.** The original app runs at a private address the owner can open. Every new piece is compared with it side by side.
2. **Something new to open every day the work runs.** Two days without is a stop sign.
3. **A trial of the whole path, early.** One real lesson of the math course in new code, in up to three shapes, then the same lesson as an extension. It runs while research and design continue. Trial code lives on `trial/` branches and never enters `next`. (Refines N3.)
4. **Research is pulled by need.** What the next trial, slice or decision depends on comes first. The second check of a report runs when a decision is about to rest on it, not on every report.
5. **The codebase shape is chosen by trial.** About fifty one-page sketches, the best three families tried on the real lesson, and the council judges the results. A full design is written only for the winner. (Refines N7.)
6. **Councils have a size and a stop.** About twenty seats where a decision is costly to undo, five otherwise. A finding is serious only if it shows its case: the failing case, the simpler version, or the clearer name. Two rounds at most on one decision. The number of things an author must learn is counted before and after. (Refines N7.)
7. **Blueprints meet real code.** A throwaway trial may come before the blueprint. A part that others build on still has its blueprint merged first. A leaf part's blueprint is in the same pull request as its code. Where writing the code shows the blueprint was wrong, the blueprint is corrected in that pull request. Machines hold the layout. For a part that others build on, two implementers write it and the simpler one is kept. A blueprint gets five seats. The full council sits only on blueprints that carry a decision that is costly to undo, where before it sat on every part that others build on: most such parts are small, and twenty critics on each would cost more than writing the part twice and comparing. (Refines N18 and N20.)
8. **Review stages follow the slice.** Done is agreed before code. An evaluator that did not write the code uses the running preview beside the reference. Line review has two rounds at most, and the automatic review of a pull request counts toward them. The full correctness sweep and the fresh-eyes read move from every piece to once per milestone. A lesson learned is relied on only once a machine checks it.
9. **What "waiting" means for the second track.** The public face uses a slot when nothing that the next trial, slice or decision depends on needs one. (Refines N9.)
10. **Budgets and stop signs.** Each milestone has a budget in days of running and agent runs, and PROCESS.md lists the stop signs.
11. **A starting order for the build slices**, in ROADMAP.md, with the real course in every slice and the extension seam in by the second.

Why: the study of how the four attempts were run found that none failed for lack of plans or critics. Attempt 4 had ten designs, four critiques and outside reviews, and its own simplicity critic counted 149 things an author would have to learn. What every attempt lacked was the owner looking at a running thing: the first real look came 9 to 23 hours in, or never, and each ended in a rejection. The same study estimated that the method as first written would put about 1,500 agent runs, five days at best, between the owner and the first screen, and twelve before a working lesson, which is longer than attempt 4 lasted. Those are estimates, and the study says they could be wrong by a factor of two either way. No second agent has checked the study. The orchestrator re-checked these of its claims against their sources, and they held: attempt 4's ten designs of 10,411 lines and four critiques of 437, the simplicity critic's "149 to 106", the three owner quotes, 55 of 60 pull requests merged at a median of 3.1 minutes with one review among them, and the four review rounds on this branch. One figure did not match the orchestrator's own count and is not used. The hours to each first look and the estimates of runs and days are Unverified. The first live review loop on this branch went four rounds and never came back empty. And the owner has said the same thing in their own words many times: "what is new that I ... see and test in the browser", "I don't believe you that this plugin system is working", "this is my third reset and I don't know if we've made a lot of progress".

This is a different form from what the owner asked for in words (twenty critics, fifty plans, every line planned first). It is the same aim. The owner said on 2026-12-05 not to take the words too literally, and that the goal is something they will like and be happy with (N17). Twenty critics still sit on the decisions that are costly to undo. Fifty plans are still written for the codebase. Every line is still planned and reviewed. What changed is that a real lesson runs first, and the owner looks before the critics do. The owner is told this in plain words and can overrule it.

Rejected: keeping the method as first written (it repeats the long silence of attempt 4); dropping councils and blueprints (the owner asked for them, and review found real faults within its first hour); daily written reports in place of links (the owner asked for reports eight times in one day and still did not believe them); showing the owner toys, bare technical demos or anything unlabelled (the owner reacts strongly to work that looks unfinished, so what is shown is the reference, real lessons from the real course, real screens with real content, Sema, and side-by-side comparisons, each labelled with what is finished and what is not).

## N23. Which pull requests the review service reviews, and as whom (2026-12-05)

Refines N19, which said every pull request is reviewed when it is opened. Refined by N25, which says how the reviewer is kept sealed. Three things are now decided:

1. The service reviews a pull request once it is ready for review and comes from a branch in this repository. A draft waits until it stops being a draft.
2. A pull request from a fork is not reviewed automatically. It is reviewed by hand on the review machine before it is merged, so the rule that nothing merges unread still holds.
3. The service posts as a second GitHub account that can read and comment but cannot push. It trusts only that account's comments, and only those that have never been edited.

Why: the repository is public, so reviewing a stranger's pull request automatically would let anyone start long runs on the owner's machine. A draft is its author saying "not ready". And a review that the reviewed party can mark as done is not a review: the agents that open pull requests use an account with admin access, which can post comments and can edit anyone's. A test on 2026-12-05 showed that GitHub keeps the first author's name on an edited comment and marks it as edited, so the mark is what the service checks.

Rejected: reviewing forks automatically (above); posting as the account that opens pull requests (any agent using it could mark its own review as done); trusting every comment by the review account (an edit by another account keeps the author's name); a setting for which account to post as (there is no reason to change it, and it could undo the protection).

## N24. The review service stops at two reviews of a pull request (2026-12-05)

Refines N19, which said a pull request is reviewed whenever it is pushed to. The service reviews a pull request at most twice, counted by the different commits it has reviewed. The second review says in its last lines that it is the last. A push after it is not reviewed. A failure note is not a review and does not count.

Why: PROCESS.md section 7 gives a pull request two rounds and says the service keeps to that "by itself", but the blueprint as first written reviewed every new head. The first pull request reviewed this way went four rounds (N22) and the blueprint's own went three, each finding new things, which is the loop N22 was written to end. A limit the service enforces is a limit that holds when nobody is counting.

What it costs: a push that fixes the findings of the second review is not read by the automatic reviewer. PROCESS.md already says so, and what remains is answered in the pull request. Where a further review is really wanted there are two ways, and both leave a record: open a new pull request, or delete one of the review comments, which needs write access and which GitHub records in the pull request's timeline with the name of who did it.

Rejected: reviewing every push (the loop); leaving the rule to authors and saying so in PROCESS.md (nobody counts, and three rounds had already happened); counting failure notes as rounds (an outage would use up a pull request's reviews).

## N25. The reviewer is tested before every review, and the service stores no secret (2026-12-05)

Refines N23. Three things are decided about how the review service keeps its promise that a pull request cannot weaken or take over its own review:

1. Before every review the service runs one short test of the reviewer, the probe. It passes only if Claude Code answers, loaded no instruction file, ran no hook and started no tool server from the folder it was given, could not read outside that folder, and could not write a file. If the probe fails the run stops: nothing is posted and no attempt is counted against any commit.
2. No version of Claude Code is written down or required. Claude Code updates itself, and the promise rests on how one version treats four flags. The probe tests what a version number would only stand for.
3. The service stores no token. At the start of each run it asks `gh` for the review account's token and hands it only to its own `gh` calls.

Why: the five-seat review of the blueprint showed that the first check of the seal planted too little to fail (removing a flag left it passing), that it ran only when the service's own folder changed, and that an outage beginning in the middle of a run would use up attempts. Tests on the review machine on 2026-12-05 then showed that one call of eight to nine seconds answers all of it: the probe passed five times out of five with the review's flags, and stopped when the flag that seals the reviewer was removed and when the reviewer was allowed one folder more. The same tests showed that `gh` gives the review account's token to a unit of the user's service manager, so a stored copy is not needed.

What the probe does not show: two of the four flags can be removed without the probe noticing, because the first already blocks what they block. They are kept as a second layer, and the blueprint says so plainly.

Rejected: a one-word ping once per run (it misses an outage that starts mid-run, and it proves only that the reviewer answers); refusing to run on any version but one (every update would stop all reviews until a person ran the checks, and nobody is watching); a token file (a second copy of a secret, an install step, and a step to remember for every run by hand).

## N26. A look counts only if it could see (2026-12-05)

Refined by N31: the seeing tool may now be used on screenshots of the study's own rebuilt lessons. The owner's raw captures stay closed to it. N32 says which agents may do so. Refined by N34: the owner's own direct request is the one exception to the evaluator's and the orchestrator's look before a send.

A judgement of how something looks is evidence only when it names the pictures and was made with a tool that proved, in that same call, that it could see. A measurement is evidence only for what it measures. This binds everyone who makes such a claim. It refines N22, which put an evaluator's comparison and the orchestrator's own look ahead of every send. PROCESS.md section 7 states the rule, AGENTS.md and the `review-a-change` skill point to it, and milestone S gains a check to match: an agent that did not build Sema, and that can see it, judges it ready.

Why: on 2026-12-05 a test with a known answer (a picture of a random number) showed that, on the service these agents run on, a picture opened as a file reaches the model as nothing, with no error. A picture placed directly in a message is seen. So every "I looked at the screenshots" written before that, by the orchestrator and by every agent, was not a look. The cost showed at once. The rework of Sema fixed what could be measured (the eyes hold still at rest, the wedge colour is gone) and damaged what had to be seen (the cheeks, the smile, several expressions), and it was sent to the owner on the strength of measurements. The first agent that could see judged it not ready. Its looks were made before the tool proved each call, and STATE.md says which of its findings have since been seen with the proof. One such claim stood in the record as evidence, under M0b in ROADMAP.md. It has been replaced there by a real look.

What changed: a small tool sends pictures and one question to the model in a way that is seen, and prints the answer. It proves every call. It adds a picture of a random four-digit number made for that call, and it prints the answer only if the number is read back, followed by a proof line that says so. If the number does not come back it prints nothing and fails. The proof was tested both ways: with the pictures withheld the tool fails, and with them sent it passes. Every brief names the tool, and a report quotes the proof line beside the pictures that call covered. The tool describes and can be wrong, so a finding made by sight is serious only when a measurement agrees with it, or a second call does, on the same picture or another. A second call on an enlarged cut of the same picture counts: it guards against a wrong description, which is the fault this guards against.

Where the tool lives: today it is one script in the planning folder, `tools/see.py`. That is a gap, not an exemption. It is kept code that the method depends on, so N20 covers it, and a session on another machine cannot pick it up from the repository. It comes into the repository in its own pull request, with its blueprint, as a leaf part (N22). Until that is merged, the copy in the planning folder is the one in use.

The owner's private captures: the goal says they guide layout, hierarchy, spacing and states. Council seat 13 judges against them, and research question A5 compares the original's screens with them. Today no agent can see them. Opened as a file a capture arrives as nothing, and the captures are not sent through the tool. The tool was written in a morning for our own screenshots, and widening what is done with the owner's private material is the owner's call, not an agent's. The decision that applies is N5: private material stays private and out of this repository. So until the service passes pictures to agents, or the owner says the tool may be used on the captures, seat 13 and A5 rest on written material only: the notes kept with the captures, and the written findings of the product study (N11). A critic in that seat says in its verdict that it saw no capture. A description of how a capture looks that was written before 2026-12-05 is treated as unchecked, because its writer may not have seen it either. This is listed for the owner in STATE.md, with the fault itself.

Rejected: trusting measurements alone (they passed while the face got worse); a tool tested once (the fault is silent, so it could come back unnoticed); waiting for the service to be fixed before judging anything by sight (the owner has been told, and work does not wait on it); sending the owner's private captures through the tool on an agent's own authority (seat 13 could then see, but it widens what is done with private material, and that is the owner's to allow); leaving the tool outside the repository for good (the method would rest on code that no review has read).

## N27. Stop sign 7 on Sema: the earlier version is the floor for every part (2026-12-05)

Refined by N28: after the owner's own reaction, the work starts again from the earlier version, and the rework is no longer a candidate. N28 also says where each version is. Refined by N34: two parts of the third version fell under this floor, and a third, the resting tail's tip, is a trade. They are repaired to the earlier version's level, or reported to the owner as still under it. N34 names stop sign 7 for them. Refined by N36: the face is drawn again as true pixel art, and each candidate is compared blind with what it replaces before it is shown (its item 9).

Stop sign 7 was hit on 2026-12-05. Sema, which the owner likes, came out of the rework with a worse face than the version the owner had. The sign was not named when it was hit. This is its record.

What was expected: a rework that fixed the four things the owner named and left the rest as good as before. What happened: an evaluator found two of the four fixed and the face worse. The assumption that failed: that the builder, and the orchestrator checking it, could see what had been drawn (N26).

What the sign asks for, and what was done. The owner was sent the verdict as it stood, about the page they already had. One thing changed, the approach: looks are judged only by an agent that can see, and a second evaluator must say yes before the owner is sent Sema again. The sign also says new design and review work stops. Not all of it did. The review of the review-service blueprint was in its last round and was finished, and the lesson trial went on being built. Neither touches Sema.

Revert, part by part. PROCESS.md section 7, stage 4, says a change that makes something the owner tuned worse is reverted, not patched. The rework is not reverted whole, because that would throw away the fix for the eye jitter, the first thing the owner asked for, which a real-time test in two browsers shows is fixed. So the rule is applied to each part of the face, and the earlier version is the floor. The fixer's brief makes going back to the earlier version's drawing the first choice wherever it was better. Where the fixer redraws a part instead, the second evaluator compares that part with the earlier version, and a part that is still worse goes back to the earlier version's.

Rejected: reverting the whole rework (it loses the jitter fix); patching the new face forward with no floor (stage 4 forbids it, and it is how the face got worse); taking the preview down (it shows both versions side by side, the owner has been told what is wrong with the new one, and nothing of the rework is in `next`).

## N28. The owner's reaction to Sema: start again from the earlier version, and change less (2026-12-05)

Refined by N33: how the banner art was made is now known. Refined by N34: the third version's verdict, and a fourth version, for the tail at rest. Refined by N36: the owner chose tail A, then widened the goal, and true pixel art replaces "change less" for how Sema is drawn (its item 9).

The owner looked at the reworked Sema on 2026-12-05, after the evaluator's verdict had been sent, and disliked it. This is stop sign 2 as well as 7: on 2026-12-04 the owner had said the Sema they had was "super good" and should be kept and polished, and the rework replaced how it is drawn. PROCESS.md section 0 says a reaction from the owner outranks any critic. This refines N27.

What the owner said, in their words: "It's a bit too much." "I don't like how it moves on the face anymore." "It's too smooth and I don't like the tail." "I don't like how it stretches, really weird, like dragging on it." "The tail is honestly the worst part." The tail does not look like a semicolon (the owner speaks their messages, and the transcription spelt the word two other ways). "When I stretch on the face, the shading looks a little bit weird. It looks a little too smooth." And the goal: "I'm trying to make it look cute" and like a semicolon. They agree with the evaluator's verdict.

What was expected: that fixing the four named problems would read as polish. What happened: the owner sees a different Sema, and likes it less. The assumption that failed: that "polish" could be answered by redrawing, as long as the four problems measured as fixed. The evaluator weighed the face at rest. The owner weighs how it moves, how smooth it is, and above all the tail.

Three versions are named here, and in STATE.md and ROADMAP.md, by these names only. All three are folders on the branch `trial/sema-pixel`, which is never merged into `next`.

- **The earlier version**: `trial/sema/lit-before/`, as it is at commit `723e744`. This is the pixel Sema the owner called "super good" on 2026-12-04, and the one shown beside the rework on the preview page. It is not the original's Sema. The original (`src/mpm2d/mascot/`) draws Sema as smooth shapes, and the earlier version reads that engine unchanged and redraws each frame as pixel art with shading.
- **The rework**: `trial/sema/lit/` at the same commit. This is what the owner saw and disliked. The repair of it that had begun is saved in the commits after that one, up to `75abcc9`.
- **The third version**: `trial/sema/lit-next/`, begun as a copy of the earlier version.

The one thing that changes is the approach:

- **The third version starts from the earlier version.** The rework stays on the branch as a record and is no longer a candidate. The earlier version's folder is never edited.
- **Each change answers one thing the owner named, and is the smallest change that fixes it.** It is shown beside the earlier version, and undone if it is not better in the owner's terms.
- **The order.** First the eyes hold still at rest, with the smallest part of the rework's fix that does it, and the earlier version's way of moving the face kept. Then the tail: it reads as the comma of a semicolon, at rest and while it is pulled, swung and let go. That is now the most important visual task. Then the purple patch, only if removing it does not smooth the shading.
- **The shading is set aside.** On 2026-12-04 the owner said the shading could look better. Their reaction to the rework, which changed it, is that it is too smooth. So the third version keeps the earlier version's few, clear tones, and the earlier request is not worked on. It is raised again only if the owner asks. Milestone S in ROADMAP.md now says so.
- **A reference for "cute" and "a semicolon"**: the pixel Sema in the banner art, `public/assets/syntax-pixel-banner-light.png` and `-dark.png`. On 2026-11-27 the owner said of it: "Not only is that the closest thing to actually looking like, or ever looking like, a semicolon, but it actually looks cute." Who made it is not established. The files came into the repository on 2026-11-26 (commit `4c0c016`), and the provenance audit (question A7) has not run, so N10 has not cleared them. Until it has, the art is used as the owner's own description is used: for what reads as cute and as a semicolon. One look at the light banner found flat blocks of colour, few tones and a dark outline (seeing tool, proof line 1928; a single call, so a lead for the Sema agent to confirm, as PROCESS.md section 7 has it). These are qualities to aim for, not shapes to follow. No pixel, shape or proportion is copied or traced from it. These two files go first in A7.
- **Who looks.** The Sema agent pins each of the owner's sentences to something it can show, frame by frame, before it changes code. The orchestrator had begun that analysis itself, and the owner said (2026-12-05): "the sub-agent should be doing this. You have more important work to work on." So the analysis is the agent's. The orchestrator's own look before anything is sent (PROCESS.md, section 0) stays, and it checks a sample of the agent's claims. The second evaluator judges against the owner's sentences first, then N27's floor, which stays: no part may be worse than the earlier version.
- Milestone S gains a check to match (ROADMAP.md).

What stopped and what did not. The repair of the rework stopped, and its work was saved on the branch. No new design or review work was started: N29, recorded beside this decision, corrects a trial's brief and decides nothing about the design. The lesson trial went on being built and fixed, and the review service's checks went on on the review machine. Neither touches Sema.

What the owner was sent. A message the same hour: the change of approach in plain words, that the shading keeps the tones it had and is not smoothed further, and both caveats below (the jitter fix may be part of what changed how the face moves, in which case they get two running versions to choose from; and going back does not fix the tail). When the third version is sent, its label says again that the shading was left as it was, and why, so the owner need not repeat the earlier request to have it heard. The page they already have still shows the rework beside the earlier version. No new link was sent, because there is nothing new to open yet.

The budget. Milestone S has three days from 2026-12-05 and about ten agent runs. Three are used: the rework, its evaluation, and the repair, whose agent is now making the third version in the same run. About seven are left.

The strongest facts against this course, stated so they are not lost. First, the rework's fix for the jitter draws the eyes and the mouth separately from the head so that they hold to the pixel grid at rest. That may be the very thing that changed how the face moves. If the fix cannot come over without that cost, the agent says so and the choice is shown to the owner as two running versions. Second, going back does not fix the tail. One look at one drag in each version found that neither holds the comma while pulled: the earlier version's tail swells into a drop and the rework's goes nearly straight (seeing tool, proof line 9400; a single call, so by the rule in PROCESS.md section 7 it is a lead for the Sema agent to confirm, not yet a finding). If it holds, the tail needs new work in the third version. Third, the owner saw the rework as it was before any repair. A repair of what the evaluator found was under way on the branch, and nobody had judged it. Its brief was aimed at the face at rest, not at smoothness, the stretch or how the tail moves, so it would not have answered what the owner said.

Rejected: going on repairing the rework part by part, as N27 had it (the owner's complaint is about the whole feel, and "too much" is plain); going back to the earlier version and stopping (it keeps the jitter, the owner's first complaint, and a tail the owner had already asked to have improved); designing a new Sema (the owner asked to keep this one); the orchestrator doing the frame-by-frame analysis itself (the owner said not to).

## N29. In the lesson trial, "Why?" does not show the answer while a try remains (2026-12-05)

Refined by N36: the lesson trial is over, and this rule is no longer a candidate for the design (its items 5 and 6).

This corrects the brief of the lesson trial (T1). It is not a decision about the lesson design. The lesson and block contract is one of the decisions PROCESS.md section 3 lists as costly to undo, so the design settles this question by the method in sections 2 to 4, and the rule written here is one candidate for it.

The rule in the trial. A page's explanation has two parts, both written by the author. **The method** says how to get to the answer and never gives it, and its figure is the given figure, never the solved one. **The full explanation** has the answer. While a try remains, "Why?" opens the method. In a final state (correct, or out of tries) it opens the full explanation. A page that has a full explanation and no method does not offer "Why?" while a try remains, and the trial's check of the lesson names every such page, so its author is told.

What it costs an author: one more thing to learn and to write, the method.

Why: the trial's brief asked for two behaviours that conflict. The right answer is not shown while tries remain. And "Why?" appears from the second wrong try and opens the explanation the author wrote. The first shape built both, so with one try left "Why?" showed the answer on four of its pages. Its evaluator found it. In its default setup the original does not meet the conflict, because "Why?" there opens a walkthrough window, which on most pages holds general sentences and not the author's explanation (STATE.md, "Done so far"). With the walkthrough switched off in its settings, the original opens the full explanation from the second wrong try, answer included.

The name. The brief first called the method a "nudge". The original already has a field of that name on a typed-answer page (`src/mpm2d/pageTypes.ts`): a one-line cue added to the message after a wrong answer, which is a different thing. So the trial says "the method", and its builders were told.

Other ways, for the design to weigh:

- While a try remains, "Why?" opens the original's own help that gives no answer ("Guided hints"), which is built from text already on the page, so the author writes nothing new. Not used in the trial: on most pages that help is general sentences and not the author's work (the study of the original found filler in the help menu on 112 of 128 pages). Where a page has steps of its own it is a real option.
- Hiding "Why?" until a final state. The original offers it after two wrong tries, and a learner who is stuck needs it most then.
- Showing the full explanation early, as the original does with the walkthrough off. It gives the answer away and makes the last try meaningless.
- One explanation with a marked part to hide. The author must then write a single text that reads well with its middle cut out, which is harder than writing two short ones.

## N30. Stop sign 2: the orchestrator stops building tooling, and research always holds a slot (2026-12-05)

Refined by N33: the owner put three basics first for a time, and the research floor is set aside while each of them needs its slot. Refined by N35: the floor stands, inside four slots of which two are on the system. Refined by N36: both floors are counted inside the core track's share (its item 8).

Stop sign 2 was hit on 2026-12-05: the owner repeated a correction. This is its record. Stop sign 10 describes something close to what happened and did not fit as it was worded, so it is amended in the same pull request (below).

What the owner said, about the review service: "You shouldn't be working on this. Once you fully finish this, I thought the hundreds of subagents that you run through would plan the UI and the unplugging system, which are important things." The message was spoken, and "unplugging system" is the plugin system, which this project calls the extension system. Then: "What's your overall project progress on this whole overarching thing because I don't know how much you're actually going through?" And, on building those two things now: "Not to swap those things, because you're going to do a terrible job, but you lay the foundation and do your research." It was the second correction of the same kind that day. About an hour earlier the owner had said of the Sema analysis that an agent should be doing it and that the orchestrator had more important work (N28).

What was expected: tooling would use spare slots only, and the research behind the design would keep moving (N22, and STATE.md's own "Next" list). What happened: between about 03:45 and 12:30 on 2026-12-05, six pull requests were merged into `next` (#67, #69, #70, #68, #71, #75) and a seventh was opened (#72). Every one was about the method, the plan or the review service. The last report on a research question was finished at about 04:00 that day, and none in the eight and a half hours after it. In that time the lesson trial's first report and two evaluations did come in. Three of the forty research questions have a report. The three agent slots were on the lesson trial and on Sema, which are things the owner opens. The orchestrator's own turns went to writing and checking the review service. The assumption that failed: that work the orchestrator does itself costs no slot. It costs the one thing nothing else supplies: starting, steering and checking the research.

Stop sign 10. As it was written: "The next thing the owner will open has no agent working on it, while slots go to process tooling or the public face." By that wording it was not hit, because every slot was on something the owner opens. What was starved was the research the next trial and the next designs depend on. PROCESS.md section 9 says a lesson is relied on only once it is a check, so two things change in PROCESS.md:

- Sign 10 now reads: "The next thing the owner will open has no agent working on it, or the research the next trial or design depends on has none." It is checked by looking at what is running. It does not turn on what counts as tooling.
- Section 1 gains a floor: while research that the next trial or design depends on is outstanding, at least one of the three slots is on it.

By the new wording the sign was hit for more than eight hours, from about 05:00 on 2026-12-05, when the product study's first stage ended, until about 13:30, when the first slot to come free went to the study of how outside code is loaded in a browser.

What the owner was sent. The same hour, in the conversation: the progress as a plain table, with what is done, what has not started, and how the day was spent. No link went with it, because nothing new was ready to open. That departs from section 10, which asks for a link and not a report, and N28 did the same that morning. The cure is the one N22 names: a thing to open. The next one is the first shape of the lesson trial, once its fixes have been looked at.

What stopped and what did not. Stopped: the orchestrator writing and testing the review service. The write-up of its live checks, which had already run, was posted on its pull request so that the work is not lost, and the rest was handed over in a brief. Not stopped: the three running agents; the labels on the open pull requests, which the owner asked for at once; and two things that are the orchestrator's own work and not tooling, which are writing the plan's records and starting each pull request's automatic review by hand on the review machine until the service is installed. Neither is free: a slot that comes free is filled before the orchestrator does anything else. The owner's same messages asked for new abilities for the review service. That is new design work, so it is not decided here. It goes to the agent that owns the review system, and its decision is recorded with its blueprint, in its own pull request.

The one thing that changes is the approach:

- **The orchestrator writes no tooling, and does no analysis that an agent can be briefed to do.** It writes a brief, gives it to one agent, and judges what comes back. Reading every report, checking the claims a decision rests on, and the synthesis stay its own (N6, and PROCESS.md section 1). This is the goal's "you orchestrate and judge", applied.
- **One agent owns the review system to the end.** Tooling holds at most that one slot.
- **Research always holds at least one slot**, while any that the next trial or design depends on is outstanding (the floor above). So at most two slots are on things already built and on tooling together.
- **The order of that research.** First, how outside code is loaded in a browser: the next trial, the lesson loaded as an extension, cannot start without it (ROADMAP.md, T1), and PROCESS.md section 1 puts what the next trial depends on first. Then the product study's two standards and its list of its own rebuilt code (N31). Then how the leading extension systems are built (Obsidian, VS Code, the Minecraft mod loaders), what makes a UI excellent, and the original's screens against the study's UI standard. The evaluators that a thing already built is waiting on (the second Sema evaluation, the second lesson shape's) take the other slots, because the owner opens those. The third shape of the lesson trial waits behind this research.
- **Nothing of the UI or the extension system is built yet.** The owner's order is foundation and research first. The roadmap already has it that way: M2 and M3 design them, with their competing plans and councils, before M4 plans the build.
- **Progress is reported as a table of milestones**, whenever the owner asks and in STATE.md, with what has not started said as plainly as what is done.

The fact against, stated so it is not lost: three agents run at once, and the three finished reports took between one and three hours each. So the research alone is a long run, and nothing in this decision makes it shorter. The floor only stops it being starved. And a slot held for research is a slot that a built thing waits for, so the owner may wait longer for the next thing to open.

Rejected: finishing the review system by the orchestrator's own hand first (it is what the owner said to stop); dropping the review system (the owner asked for more of it the same hour); starting to build the UI or the extension system to show progress (the owner said not to, and four earlier attempts began that way); giving research only the slots that happen to come free (with the trial, Sema and the review system holding three, it would have none).

## N31. The product study is the quality bar for the screens and for the code's organisation (2026-12-05)

Refined by N32, which decides what is taken from the study and who may read it. Refined by N35: the two standards no longer come before the study's other work. Refined by N36: the study is the bar for the lesson page, its components and a course's own page. The website's own screens have a bar of their own (its item 4).

What the owner said of the private product study (N11), in a spoken message: "It has good UI and good code structure." "It's already perfect, so that's what the quality would be up to match and exceed every time". They called it something "we look at".

The decision. The study is the bar for two things: how Syntax's screens look and behave, and how its code is organised. Syntax matches the bar and then exceeds it.

What is not decided here. Minutes later the owner sent a short message about copying. The orchestrator read it the wrong way round, as "nothing is copied", wrote that into this decision and told the owner so. The owner corrected it at once: "NO, i meant, no, stuff WILL be copied". So things from the study are to be taken into Syntax. That reverses part of N5, N10 and N11. The rule files on `next` say the opposite today (`AGENTS.md`, `REVIEW.md`, `plan/README.md`), `plan/VISION.md` says "Not a copy", and the goal says "Everything we ship is our own work". What exactly is taken, what never is, and who among Syntax's designers may read the study's code or look at it running, changes those files and is the costliest part to get wrong in a public repository. So it is decided next, in its own pull request with its own review. Until that is merged, the rules on `next` stand as written, and nothing has been taken.

What changes now:

- **The study owes two written standards, before its other stages.** A UI standard: layout, hierarchy, spacing, states and motion, measured wherever that is possible with the measurements written down exactly, set out as principles a critic can apply, each with its evidence, a test, and what breaking it looks like. And a code-structure standard: the parts and what each owns, what an author touches and what they never need to know, the names, how one part is kept from breaking another, how it is tested. Each also says where the studied product is not excellent, because a bar that is only praise cannot be exceeded.
- **Motion is covered, and N5 is not changed.** N5 and the goal name four things that the owner's captures guide: layout, hierarchy, spacing and states. The UI standard is a written finding of the study, and N11 lets a finding be about any part of how the studied product behaves. How a screen moves is part of that.
- **The study also owes a list of its own rebuilt code**, piece by piece, saying how each piece was written. The decision that follows rests on it.
- **Who applies the standards.** Council seat 13 (PROCESS.md, section 3) judges screens against the UI standard, for the kinds of screen it covers. Seat 6 judges how code is organised against the code-structure standard, and the council on the shape of the codebase judges each family of sketches against it. Milestones M2 and M3 each gain a check to match.
- **N15's third open item stays open.** It asks which references govern which screens, and records that the owner's strongest praise for phone navigation and the profile page went to another site. The study's viewer runs lessons. The UI standard lists the kinds of screen it could not see, and seat 13 and M2's check cover only the kinds it did see. The others are judged against whatever N15's item decides.
- **The study's own agents may look at the study's rebuilt lessons with the seeing tool.** Only they: the agents that work in the study's repository and write its findings. Agents designing Syntax still read the findings folder and nothing else there (N11), until the decision that follows says otherwise. The pictures are kept in a folder beside the study's checkout. They enter no repository, and they are not kept in Syntax's planning folder.
- **This departs from N26, and says so.** N26 left any widening of what is done with the owner's private material to the owner, and rejected doing it on an agent's own authority. A screenshot of a rebuilt lesson shows a captured lesson's words and figures, so sending one through the tool is such a widening. The owner did not say "use the tool on it". They called the study's rebuilt lessons something "we look at". The orchestrator read that as allowing the study's agents to look at them running, and told the owner the same hour (2026-12-05, about 12:20 Eastern): the pictures go only to the inference service the agents already run on, and the raw capture folder stays closed. The owner has written twice since and has not objected, and their later message, that things from the study will be taken into Syntax, points the same way. That is a reading and a silence, not the owner's yes. So STATE.md lists it under "Waiting on the owner", where one word ends it.
- **What it exposes.** The service the pictures go to is the one a study agent already runs on, and an agent that reads a capture file sends that file's text to it. So no new party sees anything. This rests on how the agents run and was not tested.
- **The owner's raw captures stay closed to the tool**, and account data is never touched. That part of N26 stands.

The seeing tool, as it is today. It refuses, before anything is sent, any picture whose path is inside the capture folder, and it no longer refuses the study's folder. Both were tested by hand on 2026-12-05: a picture under the capture folder was refused, and a picture under the study's folder was answered (proof line 1834). This is code outside the repository that no review has read, which N26 already calls a gap. More rests on it now. So its move into the repository, with a blueprint that states this rule and how it is tested, comes before any new work on the review service (STATE.md, "Next").

The facts against. Today the bar is a name and not a document: the study is at the first of seven stages and has written neither standard. Until both exist, seat 13 and seat 6 rest on what there is, and say so. A UI standard written before the study's own stage on the player and screens may be thin, and it must say what it could not see or measure. And a rebuilt lesson shows how the studied product behaves in the study's viewer, which is evidence about that product only as far as the study's copy of its behaviour is faithful.

Rejected: a bar that is only praise (the owner said to exceed it); sending the raw captures through the tool as well (still the owner's to allow); letting agents that design Syntax look at the study's rebuilt lessons under this decision (N11 keeps them to the findings, and changing that belongs with the decision on what is taken); deciding in this same record what may be copied (it changes the rule files and deserves its own review).

## N32. What is taken from the product study, and what never is (2026-12-05)

Refines N5, N10, N11, N12, N22, N26 and N31. Refined by N35: a rebuilt component no longer waits for the two standards. It waits for its own origin check and for the five seats, who sit once with the first rebuilt components in front of them. Refined by N83: agents who design Syntax may open the study and look at it running.

Two names change with this decision. "The reference study" (N11, N31) is "the product study" in every file from now, because the old name was one word away from "the reference build", which is a different thing. The file in which the study records where its own code came from is "the code origin list".

What the owner said. The orchestrator had told the owner that nothing from the private product study would be copied (N31 has how that happened). The owner: "NO, i meant, no, stuff WILL be copied". That morning the owner had set the study up as "comparative analysis, not something we're going to take" (N11). The newer words replace those. Of the study's rebuilt code the owner had said, the same hour: "It's good. It has good UI and good code structure." The goal's sentence is not replaced, and this decision is read under it: "Everything we ship is our own work, and private material never enters a repo."

The decision is three lists, and the checks the first two wait behind.

**Taken.** Whatever the study finds about how the studied product is designed and built:

- how a screen is laid out: its hierarchy, spacing and sizes, and every state of every control, with the measured values;
- how it moves: what moves, for how long, and with what easing;
- how a lesson is put together and paced;
- how the code is organised: the parts, the boundaries between them, what an author touches, and the shape of the messages between a lesson and its player.

These are used directly, and a measured value may be used as it is: a spacing step, a size, a duration, an easing. What is taken is the structure and the numbers. What is not taken is the product's own expression of them: its names for messages, fields, classes and tokens, its interface wording, and any reproduction of one of its files rule for rule or field for field. A message in Syntax is designed for Syntax, under Syntax's names, and may carry the same information. A stylesheet in Syntax is written for Syntax's own components and may use the same numbers.

How a design gets them. From the study's written findings, and from nowhere else: its two standards (N31), and the earlier findings that N11 already lets agents of Syntax read. Each of those files marks every name and every piece of wording that is the product's as theirs. A study agent that did not write the file checks the marking against the capture and says so in the file's first lines. A design may cite a file only after that. A name marked as theirs is never used in Syntax.

**Read, and taken, after a check: the study's own code.** The study's rebuilt lesson runtime and viewer were written by our agents, with the product's shipped code open. The study keeps a code origin list, a file in its findings folder with one entry for each piece of that code. A piece passes its origin check when two things hold:

1. Its entry says how the piece was written: from behaviour seen on the page and in recorded messages, or from an idea in the product's code set down in a different shape. A piece whose structure follows the product's own file function by function is not ours, however it was tidied, renamed or translated.
2. A study agent that did not write the piece has compared it with the product's own file for the same job, with that file open, and has added to the entry what it compared and what it found. It confirms two things: that the structure of the piece is not the structure of that file, and that no name, wording or field layout of the product remains in the piece. Only a study agent can do this, because only the study's agents open the capture. An agent of Syntax cannot make this check and does not sign it.

Before a piece has passed, no agent of Syntax reads it. After, two things are allowed:

- An agent of Syntax whose brief names the piece may read it.
- The piece may be the first draft of kept code, when the part's blueprint says so. The blueprint gives the study's commit, the path of the entry, and the thread of the agent that checked it, so that someone with access to the study can confirm all three. The code then passes the same line review as any other (PROCESS.md, section 6). Coming from the study is a source, not a pass: each line is still shown to be needed and to be the simplest way to write it.

A piece that does not pass is written fresh from the standards.

What the automatic review can check. It cannot open the study. So it checks only that a blueprint which says it takes a piece gives those three things, and it says that this is all it checked. It cannot catch a piece that is not declared, and it cannot tell a name of the product from a name of Syntax's. Two guards stand in for it. Only a piece that has passed is ever given to an agent of Syntax. And before a blueprint that cites the study is merged, a study agent compares the blueprint's names and wording with the product's, as the study has recorded them, and the pull request says which agent did and what it found.

How this sits with code written fresh. N12 says the codebase is written from scratch, and N22 that nothing is copied from a trial branch into kept code. A study piece is a third case, and not because its code is better. It was written by agents in hours, as a trial's is, and no reviewer has judged it. The owner called it good, and the owner is not a developer and says so. So a study piece gets no credit for quality. It is read line by line against its blueprint. For a part that others build on it counts as one of the two competing attempts, the other is written from the blueprint alone by an implementer who has not read the piece, and the simpler one that passes the same checks is kept. The reason for the third case is the owner's direction, and one fact. An agent that designs Syntax to this bar has to read how the bar is built, and what it has read it will write. So the origin check is needed for reading alone. Once a piece has passed it, a rule against using that piece as a first draft would add a rule and remove no risk.

**Never taken.** The other company's own material: its code and stylesheets as they shipped, in any form; its text, which means its lesson text and its interface wording; its pictures, artwork, sounds and fonts; its name and branding. The raw capture and account data enter no repository (N5, N11). Syntax keeps its own name, wording, artwork, sounds, typeface and colours.

Who sees what. The raw capture is opened only by the study's own agents. No earlier decision says so in those words, so this one does. Agents of Syntax do not run the study's viewer, because it shows captured lessons. They are given pictures of it, taken by a study agent and kept beside the study's checkout, in no repository, and they look at those with the seeing tool, as the study's own agents do under N31. This departs from N26 in the same way N31 does, for more agents: a picture of a rebuilt lesson shows a captured lesson's words and figures. Of the study's findings folder, agents of Syntax read what N11 already allowed, and each standard once it has been checked.

What may be taken is not what must be. How far Syntax's look follows the study is decided screen by screen in M2, where the owner is sent working versions to react to. Two rules already bound it: nothing the owner tuned may get worse (N13), and which reference governs which screen is still open (N15). The bar is to exceed the studied product, not to reproduce it (N31).

When each part comes into use. On merge, this decision changes what the rule files say, and it changes nothing that any agent may do. Every permission above waits for three things: the two standards, written and checked; the code origin list; and a review of this decision by five seats with those in front of them. The seats: the owner's requirements, what a public repository may hold, simplicity, the maintainer a year from now, and a sceptic. Until then agents of Syntax read what N11 allowed and no more, no agent of Syntax is given a standard, and no design cites a measured value from the study.

What changes with this decision, in the same pull request:

- `AGENTS.md`: section 6 of "What we never compromise on", the third of "The four ways to hurt the project", and a new entry under "Terminology".
- `REVIEW.md`: what is Important about outside material, and a new line for a blueprint that takes or cites the study without saying where its check can be found.
- `plan/VISION.md`: the line "Not a copy".
- `plan/README.md`: what is said of the owner's captures.
- `plan/PROCESS.md`, section 6: a blueprint states what it takes from the study, "Writing" says a study piece may be the first draft, and "The competing attempt" says what the other attempt is then written from.
- `plan/ROADMAP.md`: M1's check on the study names the code origin list.
- Every file: the two names above.

Why the line is drawn here. What is learned by studying a product, how it is laid out, how it moves, how its code is organised, is ours to use. A file the other company made is not ours to publish, and this repository is public. The owner's own goal rules that out, and N10's audit exists to remove such files from the original. The owner said "stuff" and did not say how far. This line takes everything that makes the studied product good and leaves out only what is not ours to publish.

What the owner was sent. At about 12:40 Eastern, the same hour: the three lists in plain words; that Syntax's designers and builders may read the study's code and its viewer; the one line kept and the reason; that the newer words are read as replacing the morning's and not the goal's; and the first fact below. That message did not say that looking at the viewer sends pictures of it through the seeing tool. The owner had been told of that route at about 12:20, for the study's own agents (N31). At 14:29 Eastern, before this decision was merged, the owner was told two more things in one message. First, that agents designing Syntax's screens will look at pictures of the rebuilt lessons, taken by the study's agent and sent through the same seeing tool to the same service, with the raw capture closed to it, and that one word from the owner stops it. Second, that an agent of Syntax reads a piece of the rebuilt code only after its origin check, which is tighter than the 12:40 message said. Both were told, not asked. STATE.md lists them for the owner.

How this was reviewed. By the automatic review of its pull request, twice, and by no council. N31 called this the costliest part to get wrong, and PROCESS.md section 3 gives a decision five seats. They have not sat, because until the standards and the code origin list exist there is only wording to judge, and N22 moved the depth of review off wording and onto real things. That is why nothing above comes into use before they sit. An earlier wording of this paragraph said that the part which can do harm had not come into use. The second automatic review showed that to be false: that wording let agents of Syntax read unchecked code from the day of the merge.

The facts against:

- "Ours" is not yet shown for any piece. The study's code was written by agents that had the product's shipped code open. So no piece is read or moved until the code origin list exists and the entry for that piece has been checked.
- The second check is made by another agent of the same study, under the same instructions. It is a second look, not an outside one. The same is true of the check on a blueprint's names.
- The owner did not say "code". "Stuff" is read as including it, because the owner had called that code good the same hour, was told at about 12:40 that it may move, and has not objected. If that reading is wrong, the middle list goes and nothing else changes.
- The owner may have meant more than this line allows: the product's own lessons, or its artwork. If so, that is the owner's to say, and the answer turns on what a public repository may hold, not on this decision. STATE.md lists it for the owner.
- A look built from another product's spacing, sizes and motion will resemble it. `AGENTS.md` and `plan/VISION.md` both say "in our own style". This decision does not settle how close is too close. M2 does, with the owner looking. A stylesheet that uses the same numbers for every state of every control may also come close to reproducing one rule for rule. No case exists yet, and the five seats are asked it.
- A piece moved from the study was not written from its blueprint. The line review and the competing attempt are the guards, and neither has yet been run on a single line of product code.

Rejected:

- Findings only, as before. The owner said the opposite, and corrected the orchestrator for writing it.
- Taking everything, the product's own files included. The repository is public, and the goal and N10 forbid it.
- Moving the study's code in bulk as a base to build on. N12: no base to patch, and every earlier attempt that started on a base failed.
- Treating the study's code exactly as trial code: read by Syntax's agents, never moved. The second automatic review put this forward as the simpler version. It deletes the first-draft rule and keeps the risk, which comes from reading a piece and not from moving it. So the origin check would still be needed, and with the check in place a rule against moving buys nothing. It would also give the owner less than "stuff WILL be copied" for a second time.
- Letting Syntax's agents read the study's code before it is checked. This was an earlier wording of this decision. What an agent has read it will write, and no reviewer of Syntax could tell.
- Letting code move while keeping Syntax's agents to the findings. They would review code they may not read.
- A clearance signed by an agent of Syntax. It cannot open the product's file, so it could only confirm that an entry describes its piece.
- Deciding per piece with no written list. N10 rejected the same for the original's assets: things slip through.

## N33. Basics first, until the owner's infrastructure message or the end of the day (2026-12-05)

Refines N9, N22, N28 and N30. Departs, for a time, from PROCESS.md sections 1, 8 and 10. Its slot order was ended by N35: the owner's message arrived at about 17:47 Eastern. Its rules for the banners stand. Refined by N36: all three banners are used (its item 10).

What the owner said, at about 14:45 Eastern: "I will be sending a huge infrastructure message when I get home. Work on the basic fundamentals right now, like SEMA: pulling the review system, fixing the readmes, especially the organization readme. The header is broken. The banners are bad. Those things are non-negotiable, probably not changeable."

How it is read. The message was spoken, so its punctuation is the transcriber's. Three basics are named, and each gets one of the three slots:

- Sema.
- The review system.
- The READMEs and banners, the organisation's page first.

Two parts of it can be heard more than one way.

- "Pulling". It is read as the pull request review system, which the owner asked at midday to have finished and extended. It may belong to Sema instead: "Sema pulling", the way Sema stretches when it is pulled, which the owner disliked that day ("I don't like how it stretches, really weird, like dragging on it", N28). Both readings give the same three slots. Under the second, the Sema slot is already on the pull. By its builder's report the third version puts the earlier version's face and shading back on the stretched head, which the builder found to be what made the stretch look wrong, and keeps the tail a comma while it is pulled. The head's own stretch is the earlier version's, unchanged. Whether that answers the owner's sentence is the evaluator's to say (ROADMAP.md, S). It is not read as taking the review system out.
- "Those things are non-negotiable, probably not changeable." It is read as: these three get done, and the infrastructure message is not expected to change that. It says the work is certain. It does not say how many slots the work holds once the message is here. It is not read as "leave the banners as they are". The same message calls them bad, and on 2026-11-29 the owner said: "our banners massively need to be improved because they're just completely broken so I want you to remake the banners completely." Two days before that the owner had praised one thing in the present banner, its small pixel Sema (N28 has the words). So the remake keeps that idea and replaces the rest.

What this sets aside. Three rules give way to the owner's newer word. PROCESS.md is not reworded, because the order is temporary. ROADMAP.md gains one sentence that points here.

- N30's floor under research (PROCESS.md, section 1).
- The core track's first claim on the three slots (N9, N22 item 9, PROCESS.md section 8).
- The repository face having spare slots only and no budget (N9, PROCESS.md sections 8 and 10, ROADMAP.md).

The second half of stop sign 10 does not count as hit while this decision holds.

What each event gives back. There are three, and each gives back something different:

- A basic is finished, or is waiting on the owner. N30's floor returns: that slot goes to research, in N30's order. The other two basics keep their slots. If a second basic finishes, its slot goes to the core work that has waited longest for the owner to open it.
- The owner's message arrives. From then N9's and N30's order applies to every slot, unless the message says otherwise. The three basics are still finished, each with the slot those decisions give it: the review system its one tooling slot (N30), Sema a slot while it is the next thing the owner will open (stop sign 10), and the repository face spare slots only.
- The day ends: 2026-12-05 becomes 2026-12-06, Eastern time. The owner said the message would come "when I get home". If it has not come by then, N30's floor returns: one slot goes back to research, and it is the repository face's, which has the lowest claim (N9).

So research is without a slot for the rest of one day at most.

The repository face's budget under this decision. It had none, because it used spare slots only. While it holds a slot it has one: three agent runs (a builder, an evaluator that did not build it, and one round of fixes), and the limit of the day above. The budget buys one thing: candidates in front of the owner. What follows the owner's choice uses spare slots, as N9 has it.

What was done at once:

- The two research agents were stopped at saved points. The report on loading outside code in a browser was written from the results in hand, with what was not tested listed in it. The product study saved a draft of its UI standard and where it stopped.
- The review system went to one agent, as N30 already had it.
- The organisation's page showed a broken header picture in both themes. Its README names the banner in three places, for two picture files: one for a dark theme, one for a light theme, and the light one again as the fallback. All three named a folder that stopped existing when the `syntax` repository became a workspace. The three were corrected in the organisation's profile repository and merged. Each of the two picture addresses answered 404 before and 200 after, and the live page was looked at in both themes (seeing tool, proof line 6560, one call on a picture of each theme).
- The `syntax-dev` repository's README had the same fault in the same three places and got the same fix. Its two picture addresses answered 404 before and 200 after, and its page was looked at the same way (proof line 1444).
- The corrected addresses point at the `main` branch of the `syntax` repository. On the day `next` replaces `main` they break again, because the folder is different there. Keeping the remade banners elsewhere removes that (below).
- An agent began remaking the organisation's page: three candidate banners, each a different idea and each for a light and a dark theme, and one README. The owner is sent the candidates on GitHub itself, and one is chosen, before anything replaces what is there.

Which rules those two fixes met. The goal says: "Leave `main` and the live sites alone until `next` is ready to replace them." That is read as the `main` branch of the `syntax` repository and the published sites. A README in another repository is neither, and the owner asked for the READMEs to be fixed. Before each merge it was checked that the merge publishes nothing: the profile repository has no workflow, and `syntax-dev` publishes from another branch and runs its one workflow on version tags only. No run started after either merge. Neither change had an automatic review, because that review covers pull requests into `next`. Each was three addresses in one file. The README on the `main` branch of `syntax` is not touched under this decision.

Code and review for the remake. A candidate banner is drawn by a script, so that it can be changed and made again, and so that it is provably our own work (N10). The candidates are trials (PROCESS.md, section 5). Their scripts are written fast, with no blueprint, to put something in front of the owner, and they are thrown away. What is kept from the chosen candidate is its drawing: the grid of pixels and the colours, which are artwork and not code. Then:

- A blueprint for the script that draws it is written in this repository, at `plan/blueprints/banner-script.md`, in a pull request into `next`. A blueprint is a document, so the automatic review reaches it.
- The script is written again from that blueprint. It lives beside its output in the organisation's profile repository, and the banner, the script and the README come into that repository as one pull request.
- N20's rule and the automatic review do not reach that repository. So before that pull request is merged, an agent that did not write the script reads it line by line against the blueprint, and reads the README against the owner's sentences. Its findings are answered on the pull request. Two rounds at most.
- The candidates sit on a branch until then and replace nothing.

Where the banners live. The present banner files are in the `syntax` repository's app folder, and two other repositories ask for them by address. That is why moving a folder broke two pages. Remade banners are kept in the organisation's profile repository, and every README asks for them there.

How the present banner was made. N28 said this was not established. It is now. The agent remaking the banner traced it through the saved sessions of 2026-11-26, and the orchestrator checked the fact it rests on. Both files are the output of a generative image model, made from a written instruction with no picture given to it, then cropped and repainted by script the next day. The model's first output still exists, and it carries a signed content credential that says a generative model made it. So no person drew the banner, and nobody can show what its pixels derive from. By N10 it is not shown to be our own work, so it is replaced, which the owner has asked for anyway. N28's rule stands: nothing of it is copied or traced. The idea is kept, a cute face over a comma that reads as a semicolon. This is the answer the provenance audit owed for these two files (N28).

What the owner was sent. At about 15:13 Eastern: that the three slots are on the three things named and what each is doing (for the review system: finishing it, installing it, then labels, closing, rare merges and choosing to add a reviewer's fixes; for the READMEs and banners: remade candidates to open on GitHub before anything is replaced), that the organisation's header loads again, with the link, and that research is paused at saved points. At about 15:27: the second header, what this order costs (neither design moves until the message arrives, and one word puts a slot back), and the one research result that landed. Neither message said in so many words how "pulling" or "non-negotiable" had been read. Each said what the slots are doing. Both readings are listed for the owner in STATE.md.

The facts against:

- At midday the owner called the screens and the extension system "the important things" and asked for foundation and research (N30). This order puts no slot on either, for up to the rest of the day.
- The infrastructure message may change how the repositories are laid out. A README written for today's layout may then be written twice. So the first stage is the organisation's page and its banner only, which do not depend on the layout.
- "Pulling" may mean neither of the two readings above. Then a slot may be on the wrong work.
- A blueprint, a second writing and a second reader for a script that draws a banner is more method than the script may deserve. It is applied because the owner's rule is that every line of kept code is planned and reviewed, and because the banner is the first thing a visitor sees.

Rejected:

- Keeping one slot on research as N30 has it. The owner named three things and there are three slots.
- No end but the message's arrival. This was the first wording of this decision. Research could then sit at no slot for as long as the message took.
- Stopping the research agents where they stood, with nothing saved. Hours of measurement would be lost.
- Remaking every README now. The layout may change within hours.
- Waiting for a remade banner before fixing the header. A broken picture on the organisation's page is the first thing a visitor sees, and the fix was three addresses.
- Drawing the banner by hand with no script. It could not be changed, made again, or shown to be ours.
- Keeping the chosen candidate's script as it was written. This was the second wording of this decision. A blueprint written afterwards would describe the code, and its reader would check the script against a description of itself.

## N34. Sema's third version: yes with caveats, and the tail at rest comes next as two choices (2026-12-05)

Refines N22, N26, N27 and N28. Changes PROCESS.md, section 0. Departs from N27 and from PROCESS.md section 7, stage 4, for two parts (point 4 below). Refined by N36: the exception for the owner's own request becomes the usual way of working, and the owner chose between the two tails (its items 9 and 18).

What happened. The third version (N28) was finished in the early afternoon and went to a second evaluator, an agent that had built none of it. At about 16:04 Eastern, before that agent had finished, the owner wrote to the Sema agent directly: "Give me an HTML, like in your response, like you usually do it, that shows me the latest SEM that can interact with fully", and then "sema * not sem". The agent showed the third version inside the conversation at about 16:07, at commit `75514d9`, the build its tests ran on. Its label said that the evaluator had not given a verdict, and named three things that were not improved: the tail at rest, the head being much larger than the tail, and a pulled tail that reads as moved more than stretched. The owner has not reacted yet.

Which rule that met. PROCESS.md section 0 says an evaluator compares a thing with the reference before it is sent. This was not sent: the owner asked for it. The owner's request outranks the order of the stages, and the agent was right to answer at once and to say what had not been judged. Section 0 now names that as its one exception. The exception does not remove the evaluation: it still runs, and the owner is sent its verdict, as happened here. It also now says that a thing which can run inside the conversation is shown there as well as by link, because that is how the owner asked to see it.

The verdict, in the late afternoon: **fit to show the owner, with named caveats.** It is not milestone S's check (ROADMAP.md). That check asks that none of the owner's complaints is still true, and the one about the resting tail is. The evaluator's advice on how to show it: as the version the owner liked, with the jitter and the purple gone and a tail that stays a comma when it is pulled, and not as "the tail is fixed". An art pixel, below, is one block of the drawing: four screen pixels at the default size. For each of the owner's sentences (N28), would the owner still say it:

- "It's a bit too much": no. The face was not redrawn: its code and the page are byte for byte the earlier version's. The shading changed in one place, where the purple was, which is now part of the dark band.
- "I don't like how it moves on the face anymore": no. In each of seven recorded motions the eyes and the mouth sit, on average, less than one screen pixel from where the earlier version puts them.
- "It's too smooth": no. The resting head has 11 colours where the earlier version's has 12, and the purple is at 0 pixels in every render that was counted.
- "When I stretch on the face, the shading looks a little bit weird. It looks a little too smooth": no, with one thing to watch. Two looks at the stretched head, the sides unlabelled and then swapped, found one dark band that follows the shape, no stripes and no added tone. The evaluator counted tones on the resting head only. The count while stretched, which ROADMAP.md asks for, is still owed, and the next evaluator is asked for it. To watch: the dark band is now one larger shape, 15.3% of the resting head where the darkest tone was 7.4%.
- "I don't like how it stretches, really weird, like dragging on it": less. The head's stretch is the earlier version's. The tail's is new, and the owner had not seen it before 16:07. Grabbed, it keeps its comma. Pulled down, it also grows only 3 art pixels where the earlier one grew 11, and held to one side it stays 28 to 39 screen pixels from the pointer.
- "The tail is honestly the worst part": yes while it sits still, less while it is pulled.

Why the tail at rest does not read as the comma of a semicolon at a glance. It is the earlier version's tail, which the owner had already said needs improvement. Measured, it hangs 3 art pixels under the head where the original's hangs 7 (28 screen pixels on a screenshot of the same page set to "Finish: Original", at the default size). It is also small beside the head, half its width and three quarters of its height, and six looks said so unprompted. Asked which punctuation mark Sema looks like, the seeing tool says a semicolon every time. Asked what a person sees in one second, it says a ball or a balloon with a separate blob under it.

Two parts are worse than the earlier version, which N27 makes the floor for every part, and a third is a trade. Neither of the two shows at the default settings.

- At the largest pixel size the smile touches the left eye on 251 of 400 resting samples. In the earlier version it was 41. The hold that stopped the jitter keeps whichever pose it settles on, and at that size it settles on the joined one.
- On the ink colour, on a dark background, the lower right edge of the head is hard to see on 48% of its arc. In the earlier version it was 8%, because the purple was what showed that edge.
- The trade: the resting tail's tip. The tail's edge no longer crawls. Its picture was redrawn on 188 of 300 resting frames in the earlier version and on 7 in the third. In exchange the tip moves in fewer, larger steps: about four times in ten seconds it jumps two art pixels in one frame, where the earlier version's never moved more than one and a quarter. Point 5 below rules on it.

This is stop sign 7 again (PROCESS.md, section 10): something the owner tuned is worse beside the version they had. It is named here, as N27's was not at the time. What the sign asks for was done. The owner was sent the state as it stood, and one thing changes: the scope of the next step, which carries these repairs ahead of anything new. It is a smaller case than N27's. The third version was not offered as finished, and the two parts do not show at the default settings.

What the orchestrator checked itself. Three of the claims the next step rests on, each with one call of the seeing tool on the evaluator's own picture, with a question that did not say which side was the new one. The smile meets the left eye corner to corner in the third version and not in the earlier one (proof line 7865). The ink head loses its bottom edge on dark in the third version, and the earlier version's purple band closes it (4792). And of four paste-ups, the one with a slightly bigger tail was ranked the cutest, with its ground shadow against the bottom edge of the tile (5112). The evaluator's own two calls on those paste-ups had ranked the wider gap alone as the cutest. So the tool does not agree with itself on which of the two is cuter, and that is the owner's to settle with both in front of them.

What is decided:

1. **The third version is frozen** as it is at commit `75514d9`, in `trial/sema/lit-next/`. The owner has seen it, so from here it is a comparison, like the earlier version, and is never edited.
2. **A fourth folder**, `trial/sema/lit-tail/`, begun as a copy of the third version, on the same trial branch. What it builds is called **the fourth version**, here and in STATE.md, and A and B are its two choices for the tail.
3. **The tail at rest, as two choices, and no other change to its shape.** A: the gap under the head goes from 3 art pixels to 7, which is the original's own spacing, with the tail unchanged. B: that, and the tail about 1.2 times larger, the same shape. Both are built into the fourth version, with one control, so that the owner flips between "as it was", A and B in place. The owner picks. ROADMAP.md already says that the owner's choice between two running versions stands in for the sentence it settles.
4. **The two parts above are repaired to the earlier version's level, not reverted.** The smile is kept one art pixel clear of the eye at the largest size, and the ink colour gets an edge in its own family on dark. This departs from N27 and from PROCESS.md section 7, stage 4, which say a part that got worse is reverted and not patched. The reason: reverting the first brings the jitter back and reverting the second brings the purple back, and the owner named both. If either repair cannot be done well, the part is left as it is, and STATE.md lists it for the owner as still under the earlier version's level.
5. **The resting tail's tip moves one art pixel at a time.** The evaluator left this to the orchestrator. In the third version the tail holds still and then redraws, and about four times in ten seconds its tip jumps two art pixels in one frame, where the earlier version's never moved more than one and a quarter. On 2026-11-29 the owner rejected a pixel Sema, its rough motion among the reasons (the requirements register, row S6), and a bigger tail shows a jump more. What the third version won is kept: the tail's edge no longer crawls (its picture was redrawn on 188 of 300 resting frames in the earlier version and on 7 in the third). If both cannot be had, the calm edge is kept and the numbers are reported.
6. **Not touched:** the face, the cheeks, the shading, the colours, the outline, the breathing, the head's stretch, and how the tail moves when it is grabbed, swung and let go. Whether a grabbed tail feels right in the hand is something no still picture settles. It waits for the owner's own reaction.
7. **Before the owner is shown the fourth version**, an agent that built none of it judges it. The earlier version is the floor for every part (N27), and the third version is the floor for what it won: still eyes, no purple, and a tail that stays a comma when pulled. That agent also counts the tones on the stretched head, which the second evaluation did not. Then the page is shown inside the conversation and at the private address, both from one commit.
8. **The preview address** showed the rework the owner disliked. Since about 17:35 it shows the third version, with the earlier version and the rework as the owner saw it beside it. The third version's file is the one at commit `75514d9`, the rework's the one at `723e744`, and the earlier version's is the same file at both. Each published file's hash was compared with its commit's. The published page was looked at on a desk and a phone-sized screen (proof line 3045).

What the owner was sent, at about 17:28: the verdict as a table of their own sentences, why the resting tail reads as a ball with a drop under it, the two choices being built, the two parts that go back, and that the feel of the tail in the hand is theirs to judge. It was the verdict on a page they already had, not a new thing to open.

Is this a third review round on the same thing (stop sign 4)? No. Each of Sema's evaluations judged a different build: the rework, the third version, and next the fourth version. No build has been judged twice. The limit that does apply is the budget.

The budget. Milestone S has three days from 2026-12-05 and about ten agent runs. N28 counted three. The second evaluation is the fourth, this step is the fifth, and its evaluator will be the sixth. About four are left. The two minutes in which the agent answered the owner's own request are not counted.

The strongest facts against this course:

- The owner has not reacted to the third version. Their first words may be about something else, the grabbed tail above all. Then this step is on the second thing they mind, not the first. It is taken anyway because they have named the resting tail twice, and it is unchanged.
- The evidence for A and B is one screenshot cut and pasted, ranked by a model that disagreed with itself. It says where to look first. It does not say the owner will like either.
- B may be aimed at the wrong cause. The original's tail is narrower still, about a third of the head's width, and of the three it reads as a semicolon most clearly. So the gap may be the whole of it, and size none. What supports B is six unprompted remarks that the head is far larger than the tail, and two paste-up rankings by a tool that disagreed with itself on the same pictures. That is why A is built by itself and B only on top of it.
- B changes the proportions of a Sema the owner called cute. That is why A exists and why "as it was" stays one press away.
- A longer tail needs room under it, may show the tip's steps more, and may sink further into the ground shadow when the head is dragged down. A paste-up shows none of that. The evaluator checks each on the built page.
- The edge of the ink colour on dark was tried once by the same agent and failed.

Rejected:

- Showing the third version as "the tail is fixed". At rest it is the same tail.
- Redrawing the tail. The agent's one redraw looked worse under the head and was undone, and the owner's word for the rework was "too much".
- A flat dark tail like the banner art's. On a paste-up it came last in both calls, and N33 has since found that art is not shown to be our own.
- A tail one and a half times larger, or a gap wider than 7. On the paste-ups the first read as bottom heavy and the second as a tail that had come off.
- The orchestrator or the agent picking between A and B. The tool cannot, and the owner can in a few seconds.
- Waiting for the owner's reaction before doing anything. The resting tail is a complaint they have already made.
- Changing how the grabbed tail stretches now. It is new, the owner has had it for an hour, and the two looks at it disagreed.

## N35. The owner's whole picture: the system first, and the roadmap redrawn (2026-12-05)

Refines N3, N6, N9, N11, N22, N30, N31 and N32. Ends the slot order of N33, and with it the two readings of the owner's earlier message that STATE.md listed for them. N33's rules for the banners stand. Refined by N36, which replaces the order and the milestones, and corrects two sentences here. Replaces the milestones in ROADMAP.md. Changes PROCESS.md (its opening and sections 0, 1, 6, 8, 10 and 11), GOAL.md, VISION.md, AGENTS.md and `plan/README.md`, a few lines each.

What the owner said, at about 17:47 Eastern, in one long spoken message. It is kept word for word in the planning folder and not here (`plan/README.md`). In their words:

- The order: "the most important part is the system", "The UI is the second most important part", "MCP is our final thing we're going to be making", "We have to build the foundational stuff before that".
- The system: "such a strong system with such extensive libraries, the most extensive best libraries", "I'm going to completely rearchitecture the SDK library", "The native courses things should be, first off, moved out of Syntax", "We're going to make dozens of these ironclad-quality skills".
- Where it ends: "you ask them all, "Make me a math course." You paste in your assignment", for a model that "can't download stuff", with "a whole testing thing so it can click around".
- The look: "a beautiful UI", as beautiful as one site they named, which they called "fully human-made".
- The private study: "We're not going to use it for studying work. It's going to be the foundation." and "You can have a subagent re-implementing".
- Alongside: "huge GitHub organization reorganizing", "actually setting up our beta thing", "completely changing the READMEs".
- Help: "I'm going to raise the cap so you can have 4 subagents", on another model, with the first kept "for the most important planning work".
- Pace: "We weren't working, really, so a lot of the planning we're going to restart." "I like to see progress. I like something I can click in." They asked for the work to be broken down into milestones that can be reached.

This is stop sign 2 (PROCESS.md, section 10): at about 20:40 the owner asked what there was new to open. The message of 17:47 had said the same in other words. What was expected: that one new thing a day (N22) was enough for the owner to see the work move. What happened: from N22's own pull request on, nine pull requests were merged into `next` and every one was a document, eight plan records and one blueprint, each reviewed at least twice. Which assumption failed: that recording each decision with care was the work. The one thing that changes is the approach, below. The owner was sent the state as links at about 20:50.

The decision:

1. **The order is the owner's, and the roadmap is redrawn to it.** Twelve milestones in four groups: the system (1 to 6), the look (7 to 9), skills (10), the MCP (11 and 12). Three jobs run alongside: the organisation's page, the repositories, a real beta. Every milestone names what the owner opens when it is done. ROADMAP.md has them, and says where each part of the roadmap before it went. What that roadmap owed is kept, except the things its table names.
2. **Understand, design, prove and build are no longer four stages of the whole (N3).** Each milestone does its own. Research is pulled by the milestone that needs it and is no longer a milestone itself. The method in PROCESS.md is unchanged: many plans, councils, trials, blueprints and the review stages apply inside each milestone.
3. **Four agents at once, where N6 said three.** They run on Claude Opus 5.5, at extra high effort, in fast mode, with ultracode off. Fable 5.2 is kept for the orchestrator, and for an agent whose planning job is among the most important. Of the four slots, at least two are on the system whenever one of its milestones has work that can start, and one is on the look whenever it has. N30's floor stands, inside those: research that the next thing depends on has an agent.
4. **The private study gains a second job, and a name for it: the workshop.** It stays private, under N5 and N11's rules for the capture and for account data. In it the study's own agents rebuild every kind of component in our own code and our own structure, from what the interactive does and from reading the product's code to understand an idea. That is how the study's code was always written (N32). What is new is the purpose and the scale: the rebuilt components are to become the base of Syntax's component library.
5. **What waits behind what, changed from N32.** N32 held every permission behind three things: the two written standards, the code origin list, and five seats. The owner has put the rebuilding first, so the standards no longer come before the study's other work (N31), and a rebuilt component no longer waits for them. It crosses into Syntax by itself, when three things hold. It has passed its origin check (N32): a workshop agent that did not write it, with the product's file open, has confirmed that its structure is not that file's and that no name, wording or data layout of the product remains. The five seats N32 names have sat once, with the first rebuilt components and their entries in front of them, which is the real thing N32 said they were waiting for. And it is taken as N32 says: named in a blueprint, as a first draft, and read line by line like any other code.
6. **What does not change.** (Refined by N83: agents of Syntax may now run the viewer.) Until a component has passed, no agent of Syntax reads it, and no agent of Syntax runs the workshop's viewer. Pictures of that viewer are given to agents of Syntax only once the five seats have sat. What rests on a standard still waits for that standard: a design that cites a measured value, and a council seat that judges against one. A written finding of the workshop, such as its count of components, may be read by agents of Syntax once a workshop agent that did not write it has confirmed that it holds none of the product's names, wording or lesson text. N32's third list stands whole: the other company's code in any form, its text, pictures, artwork, sounds, fonts and name are never taken.
7. **What the research found is tried, not adopted.** A study written that evening found that the tool the owner had seen is most likely Vercel Labs' UI SDK, a six-week-old beta, and drew one rule from it: a component states once what it takes in, what state it is in and what can be done to it, and everything else is produced from that. Milestone 2 tries that rule on three real components and puts it before a council. No library is adopted by this decision.
8. **The lesson trial's open parts are folded in.** Its second shape is not given its own evaluator and its third is not built. The shapes are compared in milestone 2, on what each makes of a component. The trial of a small model moves to milestone 2, and the trial that loads the lesson as an extension to milestone 5.
9. **The second shape, Sema's fourth version and a first draft of the library page were shown before an evaluation**, at about 20:50, because the owner asked what was new. Each carried a label saying so. The three banner candidates were linked the same minute. Their drawings had been judged ready, and the four corrections their evaluator asked for, in the text under them, were not yet made: the owner was told to judge the pictures. All of this uses the exception in PROCESS.md, section 0, on the orchestrator's reading: the owner asked for whatever was new, not for these by name. The evaluations of Sema and of the library page are still owed, and the owner is sent each verdict.
10. **The word is component.** It is the owner's word for one thing a learner does in a lesson: choosing an answer, typing a number, dragging a point. Earlier files say "block" or "piece" for the same thing, and are not rewritten.

The line, as the owner was told it at about 17:55: what moves into the public repository is code we wrote, under our own names. Never the other company's files, text or art, and never its code translated line by line. The owner was told to say so if they want that line somewhere else, and has not.

What the owner was sent. At about 17:55: the message as it was read, in five points, the count of four, and the line above. At about 19:45: what the tool they had seen most likely is, and that shadcn's component code is MIT licensed and usable for Syntax's own screens. At about 19:55: the milestones, as a page inside the conversation. At about 20:50: four things to open, each with its label.

The facts against:

- It is a long road. Only milestones 1, 2, 7 and 9 have a budget, and the first kept code is milestone 4.
- Tonight one slot is on the system, not two. Sema's agent and the review service's were mid-run when the message came. The next slot freed goes to milestone 2.
- The finding about UI SDK rests on one report. The orchestrator checked that the repository and the package exist and say what the report quotes. No second agent has re-opened its sources, which PROCESS.md section 1 asks for before milestone 2's council decides anything on it. That the owner saw this tool and not another is the report's own guess, at about four in five.
- The origin check is made by another agent of the same workshop, under the same instructions (N32). At hundreds of components it may become routine. The five seats are asked how to keep it honest.
- No agent here can say what the law allows. The line is drawn where a public project is most exposed, and it is the owner's to move.
- The effect of the other model on the quality of an agent's work is not known. It is judged by what comes back.

Rejected:

- Keeping the earlier roadmap and adding to it. It put three design milestones before any kept code, and the owner said the planning restarts.
- A thin MCP first, to have something to show. The owner: foundation first.
- Taking UI SDK as a dependency now. It is a beta under terms that say its interfaces may change.
- Moving the workshop's code into `next` in bulk, or letting agents of Syntax read it before its check, to go faster (N12, N32).
- Keeping the two standards as a gate on rebuilt code. The owner put the rebuilding first, and a standard says nothing about where a component's code came from.
- Dropping the five seats. They were never about wording, and they now have something real to judge.

## N36. The owner's evening: the screens first, the lesson rebuilt to the best, and the extension system as one whole (2026-12-05)

Replaces the order of N35 (its items 1 and 3, and the milestones), and corrects two sentences of N35 in place (below). Refines N6, N9, N11, N13, N14, N15, N22, N27, N28, N29, N30, N31, N33, N34 and N35. Refined by N37, for what the owner said after midnight. Changes PROCESS.md (its opening and sections 0, 1, 2, 3, 5, 6, 7, 8, 9, 10 and 11), ROADMAP.md, GOAL.md, VISION.md, AGENTS.md and `plan/README.md`, and two lines each of `REVIEW.md` and the `write-a-blueprint` skill. Three departures from PROCESS.md are named below.

At about 21:13 Eastern the owner opened the four things sent at about 20:50 (N35) and answered in one spoken message. They said more in a dozen messages until midnight, several typed straight to an agent. All of it is kept word for word in the planning folder and not here (`plan/README.md`). The short phrases that decide an item are quoted in it.

The decision:

1. **The order.** The owner: "the extension system is kind of hard right now, and the MCP is not being done at all, not until our base of the website is absolutely perfect". First, the website's own screens: milestones 1 to 4 of ROADMAP.md. Beside them from the first day, the lesson: one agent is always rebuilding components in the product study (5 to 8). Sema is finished (9). Then the extension system, the author's kit and skills (10 to 12), designed as one whole, with their research running now (item 16). Offering all of it to an AI through an MCP server is last (13 and 14), and is not started before the owner has said the website is right. N35's twelve milestones are fourteen, and ROADMAP.md says where each went. What N35's roadmap owed is kept, except the things ROADMAP.md's two tables name.

2. **How a screen is made.** The owner: "We're not actually making the UI, we're doing text files", with "dozens of subagents" perfecting each. One text file for each screen, in plain English: what the screen is for, who arrives and wanting what, what the eye lands on, the page from top to bottom on a desk and on a phone, every state, the exact words, and what is deliberately left off. Three writers draft it alone, each from a different stance, and an agent that wrote none of them merges the three. Twelve reviewers attack it, each from one seat, under the finding rule of PROCESS.md section 4, and every finding is answered. Twelve fresh reviewers attack the revision. There is no third round. A builder who has only the finished file, the rules of the look and the map builds the page, an agent that built none of it judges it, and the owner is shown it. Their reaction changes the file and the page together. A map of every screen comes before any one screen's file. PROCESS.md section 2 has this, and the files go in `plan/design/screens/`. Two things were added in answer to the second review of this record: a draft page may be shown before its file exists, and the lesson page is exempt from this method.

3. **Both versions are evidence.** Every agent that designs or judges a screen is given the original and the latest Dev site, which the owner went on shaping by hand after the original. Where the two differ, the Dev site is the later statement of what the owner wants, and the file says which it follows and why. The extension system inside the Dev site is not a model for anything (N1).

4. **Which bar governs which screen.** This settles the third open item of N15. The website's own screens (the home, the library, search, the profile, settings, the first visit, the lesson's header and end screen, the place where courses and tools are managed) are judged against the rules of the look, which milestone 2 writes from the site the owner named, and they are to be better than it. The lesson page, its components and a course's own page are judged against the product study's standards (N31) and are to be better than them. N31 is narrowed to those. Council seat 13 (PROCESS.md, section 3) names which of the two it judged against.

5. **The floor has moved for the lesson page.** The owner looked at a faithful rebuild of the original's lesson page and called it "just a worse version" of the best product's: "I spent a long time designing but it's not as good". Two faults they named: an answer is judged the moment a thing is clicked, and the Check and Skip buttons move from their place. So for the lesson page, the player and the question components, the bar is the product study's standard, and the original is no longer the floor (N13). One part of the original's lesson system is kept: "the graph thing with the sliding thing that was custom". N13 stands as written for that graph, the drawing space, the video walkthroughs, Sema, and everything else the owner tuned outside the lesson page. The math course's content carries forward: its lessons, questions, hints and answers. How they are presented does not. N14's first list is read with this change, and N29's rule about "Why?" is no longer a candidate for the design.

6. **The lesson trial is over.** Its third shape is not built, and its second gets no evaluation. What it leaves: proof that the original's behaviour can be matched in new code, and a checker for lesson files. The branches stay as the record (PROCESS.md, section 5).

7. **One agent is always rebuilding, and it has milestones.** The owner: "Always have a subagent dedicated to slowly chipping away at that". The product study's builder rebuilds the lesson player and then one kind of component after another, in our own code, in the order the count gives (N35, items 4 to 6, stand whole). Milestone 6 is the player and the first three kinds. Milestone 8 is every kind, as kept code on `next`, each wave with its own budget.

8. **The slots, and which model does what.** Four became five at about 22:30, and ten at about 23:57, with "4-5 ultrafast max at a time". It rose again after midnight (N37, item 1). Long-running agents, and anything that plans or writes kept code, run on Fable 5.2 at extra high effort in fast mode. That replaces N35's choice of Opus 5.5. The fast model, GPT-6.2 Astra Ultrafast at extra high effort, is for what the owner trusts it for: "great for research, great for ideation, great for testing", and quick work on a well-scoped job. They trust it "way, way less" for planning and for code that is kept, so a second agent re-opens its sources before a decision rests on one of its reports (PROCESS.md, section 1). The jobs that hold a slot: the screens, the lesson rebuild, Sema, the private rebuild of item 15, the research of items 16 and 17, and the trial of item 16. N30's two floors are counted inside these: the review system's tooling slot comes from the core track's share while it has work, and research that the next step depends on has an agent (PROCESS.md, section 8).

9. **Sema: tail A, then a wider goal, true pixel art, and shown whole.** The owner chose A for the tail at rest, with more space above the tail. At about 22:13 they widened the goal and gave it to one agent with no fixed list. What holds Sema back, in their words: the tail "doesn't look like semicolon", and "I hate how it stretches when I grab it"; the face changes form while it moves; the changes between expressions are "not smooth enough"; and the shadow is bad under a big stretch. They asked whether Sema is smooth art put through a pixelator. It is: each eye is a smooth shape, and a pixel is drawn where its centre falls inside. So true pixel art, drawn on the grid and moved in whole pixels, is now the approach. This supersedes N28's "change less" for how Sema is drawn, and keeps N28's taste: cute, a semicolon, the earlier tones. What they like stays: how beautiful Sema is, and the tail being smaller than the head. The end goal is theirs: "dynamic page-based lighting", at almost no cost, with the tool chosen by measurement. At about 23:50 they rejected the first three true-pixel tails, with one direction left ("the slanted one could be worked on"), and said "You didn't even do everything": a part shown alone read as unfinished. So Sema is shown whole, and judged harder first: candidates are compared blind and in pairs with what they replace, by an agent that can see, and at most two are shown. Milestone 9 has the check and the budget.

10. **All three banners are used** (N33): "It's not like we're picking a candidate." The first goes on the organisation's page and the main repository, the other two on other repositories. The buttons under them go back to lettering that reads as easily as GitHub's default badges. N33's rules for the banners stand: drawn by our own script, written again from a blueprint, read by a second agent.

11. **The organisation is reorganised**, as a proposal the owner sees before anything moves (ROADMAP.md, B).

12. **One name for the private study.** N35 gave the product study a second name, a syllable away from "the workbench", which is a page the owner opens. The one name is the product study, and its second job is said in words: its own agents rebuild components there. N35's text is left as written, apart from the two corrections below.

13. **The word "component", made exact.** A component is one thing a learner does in a lesson (N35, item 10). The buttons, menus and dialogs of the website's own screens are called controls. PROCESS.md section 6 now lists a part as "a module, a component, a control, a function family", and what section 3 called "the lesson and block contract" is "the component contract and what an author writes for a lesson".

14. **The owner's rulings on the library page.** At about 22:30 the owner opened a rework of the library's first draft, which they had liked ("This is already quite good"), and rejected it: "It was just worse." Seven rulings, which the library's file quotes and the page keeps (ROADMAP.md, milestone 2):
    - The card is the thing you press, with no Continue button on it: "Why put the Continue button before you could just click on the thing?"
    - Far less text on a card: "I hate how much text you add on actual courses."
    - The tabs at the top are the outlined kind, with the pill that slides, never the underline: "I like the outlined version".
    - The Profile button stays: "I like the Profile button".
    - The part of the page that offers more courses is rethought from nothing.
    - The page for adding a course, and all its wording, are rethought from nothing. The button that opens it is liked.
    - The first draft was better than its rework, and "that still had room for improvement".

    The fact against the third: in the Dev site's code the underline is still the default, and the original has only the underline. The owner said they had made the outlined one the default. Their word outranks the code, and the file says so.

15. **The admired site is rebuilt whole, privately, as a reference.** The site the owner named as the bar for the look (N35) is not named in this repository. The owner asked for all of its UI, rebuilt by us in our own code, in a private repository of their own outside the organisation: "We can use it as a reference". It is not Syntax, and nothing of it enters this repository. One agent does it. Six lines hold:
    1. Their files stay out of every repository.
    2. The rebuild is code we wrote, never theirs copied or translated.
    3. No sign-in and no account: only what a signed-out visitor's browser is sent.
    4. None of the works the site lists.
    5. Fonts and icons only from their own open sources.
    6. A person's pace, and the site's own rules read first.

    There are three references in all: that site for how a website's own screens feel, the product study for the lesson, and a second learning product, studied from its public pages, for how a lesson feels. That last is the orchestrator's reading of one sentence, and the owner was told it. The facts against: the site's robots file tells named AI crawlers to stay out, so this job must stay as small as one visitor's one download. And no agent here can say what the law allows. The lines are drawn where a public project is most exposed, and they are the owner's to move. They moved the third after midnight (N37, item 6).

16. **The extension system is one whole system, and its research runs now.** It still waits to be built (item 1). The owner said what it is: "its own whole thing", with five agents of its own when it starts: a command-line tool for building extensions, the tooling, the testing, the good practice and the documentation. "We're not making an MCP. We're making a beautiful, fundamentally thought-out, constructed system." It is drawn from "something someone's already thought of": products that designed an extension system and have lived with it, read from their own sources and then used for real. The person it is for sees none of it ("A teacher won't know about MCP or all this"), so it is thought about as journeys from start to finish before any part. How the tool is installed is settled and "unimportant": a plugin for coding agents. The subject is "the primitives, the low-level things": what an AI is handed, and "how we can really force them all to make something good". It starts with a kit made for an agent, tried on the tool from Vercel that the evening's research identified (N35, item 7), which the owner confirmed is the one they meant.

    The orchestrator's answer is thinking under trial, not a design: four locks, each closing what the one before leaves open. One: the pieces will not let it be bad. A component owns how it looks, how it judges an answer and how it behaves, and the AI says only what to ask and what is true. Two: the system leads, and the AI fills in small blanks, one checked step at a time. Three: the AI takes its own course before anyone else does, and a course that has not been walked cannot be shared. Four: one exam, sat by a weak model and scored by a script, and climbed by small changes to a piece or a step, never by a longer instruction. A trial of the four started around midnight: a small real lesson, the things an AI uses built two ways (on that tool, and as the smallest thing of our own that does the same), and a first exam of six assignments. No library is adopted.

17. **The codebase is organised with mods in mind.** The owner: code quality so good that "every line will be scrutinized", components and libraries shared "to make the codebase as small as possible", and the website's own UI built "laying the foundation for mods", so that a mod can later change a screen directly and safely. This does not start the extension system. Milestone 4 owes it, as a line of its check, and its research runs now.

18. **How agents write for the owner.** The owner reads the agents' threads, and asked for "way more useful and more user-facing updates so I actually understand what they're doing". So an agent's updates say what a person would see, in plain words, with no inside names, and a term is explained in half a sentence the first time. The thing itself is shown inside the conversation the moment it can be looked at. When the owner writes to an agent directly, the agent answers them first, does what they ask, and passes their words to the orchestrator. This makes standing the exception in PROCESS.md section 0 for the owner's own request: work is shown as it is made, labelled as not yet judged, and its evaluation follows. What is called finished is still judged first, and item 9 is stricter for Sema.

Three departures from PROCESS.md, each named:

- **Section 0, three things shown unjudged.** The second shape of the lesson trial, Sema's fourth version and the library's first draft were shown at about 20:50 with no evaluation (N35, item 9), under the exception for the owner's own request. That exception says the evaluation still runs. None ran. The owner rejected the lesson page the second shape reproduces, and reacted to the other two within the half hour, so each was replaced by what they asked for next. Sema and the library are judged in their new form, by the checks of milestones 9 and 2.
- **Section 0, the count of components.** The orchestrator opened the product study's count and its board before the second agent's check that N35, item 6, asks for. Nothing from them was shown to the owner or written here beyond numbers. The check now comes before the board is shown and before the names of the kinds are written here, and STATE.md's order says so.
- **Section 2, screens.** It asked for working versions of a screen to be sent to the owner before any council sat. The owner asked for the opposite order: the file first. Section 2 is changed.

Mistakes, named plainly:

- The orchestrator misread the owner's sentence about the Dev site's top bar, wrote the misreading into two briefs, and corrected it within the hour: the name in the top left stays, and the small Sema beside it is what the owner removed.
- Two attempts to explain the extension system were rejected. A page of five switches made the idea small ("It's not simple, like a mod"), against PROCESS.md section 0, which already says never a toy. A picture of how a toolkit's parts fit was the generic thing.
- A fresh browser window opened by an agent signed itself into an account of the owner's. The site it was visiting saw a signed-out visitor. The profile folders were deleted, and browsers are now started so that they cannot sign in.

Two corrections inside N35. Its text stays as written except two sentences that were false when they were written, and a pointer cannot make a false sentence true. Item 1 said "Nothing that roadmap owed is dropped", while the roadmap's own table named things no longer owed. It now reads "What that roadmap owed is kept, except the things its table names." The header said "Ends N33", while the roadmap still relied on N33's rules for the banners. It now says that N33's slot order ends and its rules for the banners stand.

This is stop sign 2 (PROCESS.md, section 10), for the fourth time that day: the owner corrected the order four hours after N35 set it. The earlier three are N28, N30 and N35. What was expected: that the order of the 17:47 message, the system first, would hold. What happened: shown four real things, the owner liked one screen, rejected the lesson, and reordered around what they saw. Which assumption failed: that an order could be fixed from a description before the owner had seen the pieces. What changes is the order above. The owner was sent the state at about 21:37.

The facts against:

- Fourteen milestones, and when this was decided only 1, 2, 5, 6 and 9 had a budget. The first kept code is milestone 4.
- The method spends about thirty agent runs on a screen before the owner sees it built, and reviewers asked to find problems always find some (PROCESS.md, section 4). The two-round rule and the finding rule have not been tried on a screen yet. A text file may also read well and build badly. The library goes the whole way through first for both reasons.
- The rules of the look come from one site and one study, and no second agent has checked them against it yet.
- Moving the lesson's floor rests on one reaction to one trial page, and the original's lesson was shaped by the owner over many sessions. The reference build stays up, so the owner can set the two side by side at any time.
- The order changed twice in four hours. Each change rests on the owner's words after seeing real things, which outrank a plan (PROCESS.md, section 0).
- Nothing rebuilt in the product study has passed an origin check yet, and the five seats of N32 have not sat.
- Ten agents at once is watched: about forty at once restarted the server twice on 2026-12-04 (STATE.md).
- The four locks are one evening's thinking, and no measurement supports them yet. The quick research behind them was written fast, from documentation, and none of it had been checked when this was decided.
- A teacher installing one thing depends on what each AI product lets a person who is not a developer install. That is their rule and not ours.

Rejected:

- Keeping N35's order and adding the screens to it. The owner's words are plain: the extension system waits and the MCP is not started.
- Dropping the lesson work until the screens are done, or keeping the original's lesson page as the floor and polishing it.
- Rebuilding a second product component by component as well. One is already studied, and the owner's next sentence names it.
- A third review round for a screen's file, or "dozens" of reviewers in one round. Twenty-four across two rounds is dozens, and stop sign 4 stands.
- Naming the admired site here, or keeping its files where an agent of Syntax can read them.
- Adopting the tool from Vercel, or any library, on the strength of one evening. It is tried beside the smallest thing of our own, and the numbers decide.

## N37. After midnight: seventeen agents, standing testers, and the owner's words on the first things shown (2026-12-06)

Refines N6 and N36 (its items 8, 14, 15 and 16). Changes PROCESS.md (its opening and sections 5 and 8), AGENTS.md, STATE.md, and ROADMAP.md, where milestones 2, 7, 11, 12, 13 and 14 and the note above milestone 10 cite it.

Every message of the owner's is dictated, and they said so that night: an odd word is a mistake of dictation and never an instruction, and what was assumed is said in one line.

1. **Seventeen agents at once.** Thirteen at about 00:20, sixteen at about 00:52, seventeen at about 01:40. At most four or five run on the fast model (N36, item 8). Inside the seventeen: four standing testers on the fast model with a lead on Fable 5.2, a second orchestrator that helps keep every thread on track, and one place kept so that the lesson rebuild is always running. A session that never ends is given a standing goal to work to.
2. **The testers are the check on quality, in a loop that does not end.** They make courses with small models, judge what was made, write down where a small model goes wrong, write the guidance that corrects it, and measure whether it did. The skills of milestone 12 are written from that record. Of a table of passed checks, the owner said a count of passed checks is not a benchmark. So a real one comes first: reviewers that rate what was made on a scale, proved on faults planted on purpose before their number is trusted.
3. **What "a weak model" means, and few steps.** The smallest Claude model is not available to this project, and nobody works around that. The owner: use "a small OpenAI model equivalent", "what you would get if you just had a free browser" model, and "minimizing the steps it takes to make a course is also important". So in any check, a weak model, or a small, cheap one, is the kind a person gets free in a browser chat, tried with a small OpenAI model and with a second maker's model beside it when one is available. Every such check reports the steps a course took beside its score: the calls to the model, the time on the clock, and what the person had to do. The second lock of N36, item 16, is read as the fewest steps that still hold the score.
4. **Answers are worked out, never typed, and so is every number in an explanation.** The owner: "we don't want to hallucinate an answer in the JSON that is wrong". A lesson with a wrong answer key teaches a false thing while looking perfect. So a question holds what is given and a checked rule, Syntax works the answer out, and every number in a hint, an explanation or a reply to a wrong answer comes from the same givens. "The original didn't have this": its source holds 59 answers and 19 lists of common mistakes, all typed by hand. This is under trial, as part of the first lock of N36, item 16.
5. **The Library is a collection, like albums, and the hierarchy belongs on Home.** At about 00:12, of a new Library page: "I do like the fundamentals of what I'm seeing", with four things to improve, one of them hierarchy. At about 00:42, of a page that gave the courses three sizes in three groups: "this is more like a homepage than a library. The library shows you albums." Where the two differ the second holds. The Library is one even set of covers that a person sorts and filters easily: on a phone the filters are a row that scrolls sideways, and finished courses go to the bottom. What a person is in the middle of stands out on Home. A state with nothing to show is designed as carefully as the full page, and search as built "breaks your whole flow". These join the seven rulings of N36, item 14, in the library's file. Those Library pages were built before the library's file existed, at the owner's direct word in the agent's thread.
6. **The private rebuild starts again, and the owner changed its third line.** Its first piece was rejected outright: it was not the same as the site, and it did not use the libraries the site uses. The fault was the orchestrator's brief. What the owner asked for: the same libraries as the site, and the whole of what the site sends a browser, downloaded and proved complete before anything is rebuilt. For that they changed the third line of N36, item 15, for this one site and this one job. The line as it now reads is in that job's brief in the planning folder, under "The lines that hold", and not here: this repository is public, and the owner has not been asked whether that detail may be. What still holds: a person's pace, the screens that only the site's staff use are left alone, and lines 1, 2, 4 and 5 of that item.
7. **Syntax's screens shown inside a chat, later.** When Syntax is offered to an AI chat (milestone 13), the owner wants it to show things as well as do them: the course being made, drawn as a page in the conversation. Nothing is built for that now. One condition is taken from it today: a course, a lesson and a list of courses must each be showable as one page that stands by itself.
8. **Where the orchestrator runs.** Since about 02:00 its thread runs on the owner's always-on machine, which is also the review machine, and every agent stays on the development machine. If that machine drops its connection, the orchestrator stays up and can start a few agents where it is.

This is stop sign 2 again (PROCESS.md, section 10): the owner repeated one correction several times, about how that download may be done. What was expected: that the six lines of N36 would hold through the night. What happened: the owner moved one of them. Which assumption failed: that a line drawn to protect the owner could be kept against the owner's own word. What changes is item 6.

The facts against:

- Seventeen at once is far more than has run here for a whole day. About forty at once restarted the server twice on 2026-12-04.
- The testers and their lead are five agents that build nothing the owner opens. Their worth is the first number that can be trusted, and it does not exist yet.
- A download of everything a site sends is more than one visitor's one look, and no agent here can say what the law or the site's own terms allow.
- The second reaction to the Library reversed part of the first within half an hour.
- Worked-out answers do not close everything: a weak model can pick the wrong rule, and not every question can be worked out.

Rejected:

- Working around the rule to reach the smallest model.
- Treating a count of passed checks as a benchmark.
- Keeping the third line of N36, item 15, against the owner's own word.
- Building the hierarchy the owner asked for at 00:12 into the Library after they had seen it and called it a Home.

## N38. Implementation starts now: the website's UI system, with fewer agents (2026-12-07)

Refines N36 and N37. Changes the order in ROADMAP.md (milestone 4 starts before milestones 2 and 3 are done) and replaces N37, items 1 and 8.

On 2026-12-07 the owner sent one dictated message, twice, because the orchestrator on the always-on machine could not answer it (its model was refused there). What was meant:

1. **Start implementation of the foundational things now: the whole UI system.** Finish the website's UI and perfect it. The screens files for Home and the Library and the site map exist and have been merged by a judge, so they are the spec. Milestone 4 starts in thin slices, each ending in a live preview, before the reviewer rounds of milestones 2 and 3 have sat. The first slices: the frame and the look; Home; the Library.
2. **The Library is its own menu**: its own tab and screen, as the site map already says. Its layout is confusing and is to be improved a great deal.
3. **Home gets the activity timeline**, a calendar of days in the style of a code host's contribution graph, studied from the site whose look is the bar and written again in our own code, as the earlier Dev version of Syntax did on its profile page.
4. **The Brilliant bar for styling.** The mockups were plain; the screens built from them are styled to the bar.
5. **The channel word is a rainbow.** On the Dev site "Dev" follows the mark in a moving rainbow, and on the Beta site "Beta" does. Stable shows the plain mark.
6. **Sema and the page.** Plan the layer that connects Sema to the page: light from the page that comes from a direction and takes the colour of what is on that side, cheap enough to cost nothing while nothing changes.
7. **Agents.** Every earlier standing on agents is void, because the owner no longer has unlimited use. Agents are used sparingly: at most three at once, as the goal says. Builders run on a second maker's model at medium to high effort, on the always-on machine where it is installed; research runs on OpenAI's models. The four standing testers, their lead, the second orchestrator and the sessions that never end are not restarted.
8. **Where the orchestrator runs.** Back on the development machine, because the always-on machine refuses the orchestrator's model. Builders run on the always-on machine.

How the method changes for this, and what does not change:

- The fifty sketches and the council for the shape of the codebase (milestone 4's first check) do not run before the first slice. The first slice keeps the original's stack (React, TypeScript, Vite, the router it has) and puts new kept code in one new folder, `src/site/`. The council's question is asked again, smaller, once three slices exist and there is real code to judge, and what it finds is changed before milestone 4 is called done. This is the cheaper order to undo: a folder can move, a month without a screen cannot be given back.
- Still binding: each slice has a blueprint before its code (PROCESS.md, section 6), each change is read line by line by the orchestrator before it merges, each slice ends with a live preview and screenshots, and nothing of another product's code, art, words or fonts is kept.
- The first brick of the extension system goes in with the frame: a named place on a screen that renders whatever is added there, each addition fenced so that one broken addition leaves the screen working (the research in M1, candidate 4).

The facts against:

- The site map's walk by a second agent and the screens files' two reviewer rounds have not happened. Building before them may build faults a reviewer would have found.
- A builder model that has not been tried on this project before may need more correction than the one used so far.
- Milestones 2 and 3 were meant to be finished as files before milestone 4. Now they will be finished as files and pages at once.

Rejected:

- Waiting for the reviewer rounds before any code. The owner asked for implementation now, twice.
- Keeping seventeen agents. The owner withdrew it.

## N39. A clean start without the old app (2026-12-07)

Refines N1, N12 and N38. Changes what lives on `next`: the old app is removed from `next` and remains untouched on `main` and at the tag `baseline-original`.

On the afternoon of 2026-12-07, after opening the `web-next` preview, the owner asked (dictated): "Why is it using the whole old website? I told you we would be starting a codebase. Why does it have all the old courses when we're completely remaking the system?"

What was cut from `next`:

- All of the old application source outside `src/site/`: `src/app`, `src/contracts`, `src/core`, `src/courses`, `src/interactives`, `src/lessons`, `src/mpm2d`, `src/packages`, `src/reports`, `src/services`, `src/settings`, `src/shell`, `src/stages`, `src/ui`, `src/you` and `src/styles.css`.
- The old catalogue of 66 courses, the old package registry and community fetcher, the old progress services, the old lesson stage host and every old course and lesson asset under `public/assets/`.
- The old backend server (`server/`), shared legacy data modules (`shared/`), old video pipeline (`manim-pipeline/`), old MCP tool (`tools/`), legacy graph verification script (`scripts/verify-graphs.mjs`) and every unused dependency in `package.json`.

What was kept on `next`:

- The new website in `src/site/`, with one typed course source (`src/site/courses/`) and its own on-device progress, activity and extension stores.
- Sema, moved unchanged into `src/site/sema/`, with Sema's appearance settings kept in the new settings store (`src/site/settings/settingsModel.ts`).
- The plan in `plan/`, the build and test configuration, the new site verification scripts, `public/favicon.svg` and the README banner assets.

How courses work now:

- On a real build, `src/site/courses/` holds only courses installed through the new system on this device, which today is none. Every screen (Home, Library, Add, Extensions and the activity timeline) renders its designed empty state.
- Preview and test builds can load six invented sample courses (each marked `isSample: true`, with original names and geometric SVG covers, never the old courses' names or art) only when `VITE_SYNTAX_SAMPLES=1` is set.
- Opening any course or lesson shows a quiet page in the new site explaining that the lesson player is being remade, with a clear way back. No old stage, engine or lesson runs.
- Real courses return only through the new course system in ROADMAP milestone 10 ("Courses live outside Syntax").

Rejected:

- Keeping the old app beside `src/site/` on `next` until milestone 7 or milestone 10 (it leaked the old catalogue, old registry and old lesson player into every new screen, against the owner's direct instruction).
- Deleting the original from `main` or from the tag `baseline-original` (both stay intact as the reference build and live deployment baseline).


## N40. The extension system: one engine, three doors (2026-12-07)

Refines N36 item 16 and ROADMAP milestones 10 to 13. The design is in `plan/design/extension-system.md`.

On the evening of 2026-12-07 the owner asked (dictated) for "something better than a SDK, with a CLI to make it super easy to make extensions", for "uploading and managing extension UI", and for courses to be very easy to make through the eventual MCP, built from the research already done.

Decided:

1. **One engine, the kit, and three doors onto it:** the `syntax` command, the Extensions screens (Add, Manage, Make), and later the MCP server. No door can do what the others cannot.
2. **The kit runs in the browser.** The MCP door must work for a model that can install nothing, and the Add screen checks a file before running it.
3. **Places, not patching.** The website's screens are built from named places that core fills the same way an extension does. One stated rule settles two entries that want the same place.
4. **The loader is the one C6 ran:** an import map, plain ES modules, a `.syntax` zip served by a service worker, and a blob fallback.
5. **Recovery, not prevention:** a boot mark that starts Syntax with extensions off after a start that never finished, a safe mode link, and a notice naming the extension.
6. **A course is two files to start,** with answers worked out by the kit and never typed, and each course, lesson and list works as a small page on its own.
7. **The order:** places, then loader and recovery, then Add and Manage, then the kit and command, then courses with the walker, then the Make page and the small-model trial, then the MCP server.

Rejected: a plain SDK with documentation; JSON courses; iframes for safety; Module Federation; runtime patching; the MCP first; building on any earlier system.

Revised the same evening (`plan/design/extension-system.md`, section 8), after a council of seven critics and the owner's next message:

8. **Mods rely on mods, on purpose.** A runtime registry with `provide` and `require`, dependencies declared once and installed together, everything shared named `<extension>/<thing>`, and official first-party mods (`syntax.math`, `syntax.draw`) that others build on, tested against every change to Syntax.
9. **Studio**, a second site on its own subdomain with the same account, is where things are made: drafts, a live view of an AI building through the MCP, edit, review and publish. An AI acts for the person's account and may add to their own Library; sharing with a class or the hub takes the person's click.
10. **Building code leaves the browser.** The browser checks, walks and loads; the command and the server behind Studio build. The Make page is replaced by Studio.
11. **The recovery the council showed failing is fixed in X0:** safe mode in both forms, a boot stack with a 3 second check, `contain: layout` on every mod root, page-wide error handlers, and versioned places generated from code.
12. **The exam that counts is L1's outside exam**, with and without the kit, not our own 36 of 36.

## N41. Smooth before fast: what made scrolling lag, and what stays (2026-12-08)

The owner reported heavy scrolling lag on Profile and Home and asked whether lazy-loading Clerk or saving memory would help. Measured with Chrome traces at 390x844 and 1440x900 under 4x CPU slowdown:

1. **The lag was repainting, not JavaScript.** The Dev badge's rainbow animated `background-position` forever inside the sticky header, so the page was repainted twice a frame on every screen (about 150 ms/s of Paint). Sema kept asking for frames while unseen, and the phone Dock re-blurred the page under it every scrolled frame. All three are fixed (#130); Paint while scrolling is now 0 on Profile and Home.
2. **Rule:** animate only transform and opacity; nothing loops unless it is on screen; no backdrop blur over scrolling content; every slice that touches a page shows a scroll trace. The rules live in the builder briefs (`scratch/orchestrator/briefs-1208/_perf-rules.md`).
3. **Clerk stays loaded up front; CK2 (lazy Clerk) is dropped.** No Clerk code runs while switching to Profile; on a cold start Clerk's own scripts cost about 50 ms spread over several tasks. Lazy loading would add a signed-in state that is unknown for a moment and the lost-tap bug (B9) for a small gain. B9 is fixed on its own if it still happens.
4. **Memory is not worth optimizing now.** All three tabs kept alive use about 10 MB of JavaScript heap; keeping them alive is what makes switching instant. Tabs pre-mount hidden while the browser is idle, inside a React transition (#133); the first switch to Profile went from about 470 ms to 175 ms at 4x slowdown.
5. **Next cost is Sema's pixel drawing** (SP1: at least 3x cheaper, pixel-identical output, proven by golden hashes).

## N42. The original's leftover documents leave `next` (2026-12-08)

Finishes N39. N39 removed the original's code from `next` but left three things written for it: `ARCHITECTURE.md`, `COURSE_PLAN.md` (the old math course plan, which names a real teacher) and `.agents/skills/` (video pipeline and old course skills, whose pipeline N39 already removed). They described code that is no longer here, and `AGENTS.md` had to warn readers not to follow them. All three are removed from `next`; they stay at the tag `baseline-original` and on `main`. The `.gitignore` lines for the removed `manim-pipeline/` go with them.

Rejected: keeping them with the warning, because a reader who skips `AGENTS.md` meets a wrong map of the code first.

## N43. Issue forms as organisation defaults, and private security reports (2026-12-08)

GitHub shows issue forms only from a repository's default branch, which is `main` and stays untouched until `next` replaces it. No repository in the organisation has forms of its own, so the two forms from `next` (`.github/ISSUE_TEMPLATE/`) are also placed in the organisation's `.github` repository, which supplies defaults to every repository without its own. When `next` replaces `main`, the copy in `syntax` takes over for that repository; the organisation copy stays for the others.

Private vulnerability reporting is turned on for `syntax`, so the pinned report guide (#154) can send security problems somewhere private. The organisation page lists no email.

Rejected: editing `main` to add the forms (forbidden until `next` replaces it); a public email address (none exists, and an inbox nobody watches is worse than none).

## N44. Agentation keeps feedback per page; SP2 is not merged (2026-12-08)

Agentation itself was removed on 2026-12-19 (N115). What this says about SP2's other changes still stands.

Returning to Home from Profile on desktop stalled about 200 ms at 4x CPU slowdown on the Dev channel. SP2 (PR #163) found that the Dev and Beta feedback overlay, Agentation, rebuilds its whole toolbar on every hash change when `useHashLocation` is on, and removed the option. That option "separates feedback and sessions by pathname + hash". Syntax routes by hash, so without it every page's notes share one list and attach to the wrong page. Functionality ranks above speed, so the option stays. Agentation never runs on Stable.

With the option kept, SP2's other changes (a cache of tab pill positions, a memoized Profile hero, a hoisted constant) measured no gain on Dev or Stable, six runs each: Stable `next` 85 to 104 ms, Stable SP2 89 to 119 ms. They are not merged (about 400 changed lines with no measured gain). The remaining Stable cost is Sema resuming and drawing on Home; SP3 takes that on.

Rejected: dropping per-page feedback for a Dev-only speed gain; merging changes whose gain is not measurable.

## N45. Speed never removes motion the owner can see (2026-12-08)

The owner, 2026-12-08: the site is "overoptimised"; the rainbow "Dev" mark is broken unless hovered; swapping pages "should be fast and smooth" with a good animation. Two earlier speed changes had taken motion away. #130 played the rainbow flow only on hover, because its repaint spread over the sticky header. U6 (#159) played the page entrance only on the first visit to a tab, and as a faint fade.

Now the rainbow always flows, inside its own small layer so only the word is repainted (scrolling at 4x CPU slowdown measured the same before and after: 1 frame over 20 ms in 3 seconds). Every tab switch plays a 200 ms fade and a 14 px slide from the side of the tab it replaces, with opacity and transform only, and the transform is dropped when it ends. The switch's longest task rose about 15 ms at 4x CPU slowdown, a cost the owner's request outweighs. #166 (Sema's idle cache, reverted) was the third case of the same mistake.

Rule from here: a speed change that stops, shortens or removes visible motion needs the owner's yes first. Speed work keeps every pixel and every animation, and proves it on a real screen.

Rejected: keeping hover-only motion; an entrance only on first visits.

## N46. Profile's owner rulings of 2026-12-08 evening

The owner, dictated: the Sign in button "needs to be more prominent and in a better location"; "the profile thing for Sema shouldn't have pixel edges" meant only the top bar profile button, and the Sema in the Profile orbit "before was perfect"; then "I want the pixel art, but designed so the corners are smooth and it fits exactly and perfectly"; "when highlighting a planet it should slow the moving down, not stop it"; Learning activity should use the Library's filter control instead of a list of every course.

So: on Profile, when signed out, Sign in is a filled accent button placed directly under the progress title and its "Saved on this device" line (#193). This overrides the map's rule 3 line "never a sign-in prompt first" and judge J2's row 7 only to this extent: progress stays the first thing seen, and the button follows it. The orbit-centre Sema is kept as at f980f19 (#189). The top bar profile button shows the whole pixel Sema with a smooth traced outline, fitting the circle with an even margin (#192). A highlighted planet eases the orbit to a quarter of its speed (#189), which also keeps N45. Learning activity and the Library share one filter menu component (`src/site/ui/menu/FilterMenu.tsx`, #193).

Rejected: a quiet text-link Sign in (#189, the owner found it too hidden); zooming Sema's face into the button's circle to hide the edge (#184); stopping the orbit on highlight.

## N47. The owner's rulings of 2026-12-09 night

The owner, dictated, after seeing the night's work: "way too much usage", revert and fix; "so buggy, the UI looks so bad". The rulings:

1. Sign in leaves the top bar. It lives on Profile only, where it stays prominent (N46). Signed out, the profile button is the grey person outline with a small accent dot at its top right, and a click opens Profile (#202). This replaces O1's centred Sign in (#196).
2. The streak ("days in a row") tile is removed from Home; it will be remade, not restyled. "Welcome Back" is much larger and centred (#202).
3. Labels are Title Case across the site (#202).
4. The tab nav never shrinks or clips. The owner refused an error or warning for it: the layout itself must leave room. The bar is a flex row; the tabs and the logo never shrink; the search field gives way first, then folds to an icon, and in the tightest case the back label hides (`useBarRoom` in `DesktopBar.tsx`, #204). *(How the bar makes room was replaced by N73 item 2; the tabs still never shrink.)*
5. The Dev site opens in the demo by default, so the owner can see and test everything without signing in. Leaving the demo from the menu is remembered (#204).
6. Tests: `npm test` runs a quick sample of the Sema combinations (92 s instead of 8 min); `npm run test:full` runs every combination and is required before merging Sema renderer changes (#203).
7. The Sema face is a pure function of a small discrete state; smooth inputs reach it only through one place with hysteresis, so the eyes cannot flicker (#205). Further renderer speed that would change body shading by a pixel of tone waits for the owner (N45).
8. One builder per area at a time, no competing implementations; the orchestrator does small fixes itself.

Rejected: an error or console warning when the tabs lack room; keeping Sign in in the bar centre; restyling the streak tile.

## N48. The Sign In window returns, with Demo as a tab and a bubble (2026-12-10)

The Sign In window from the first pass (`e191a80`) is the one that stays. Sema sits in the bar as it did there. Sign In and Sign Up are tabs, and Clerk's own form sits inside the window. The window's height follows the form. The CRT is that first pass: a point of light at full opacity, gone by 88 percent, stretching into a line that opens into the window, and the same motion backwards to close.

On the Dev site, Demo is a third tab. It is not a row under the form. A bubble sits on the bottom rim. Touching it grows a bubble that rises and meets the window, and the Demo tab is where that touch lands. A press on that tab starts the demo.

The dark acrylic top bar, the Syntax Dev press, the font and button restyles, and the orbit loading disc from the merged preview of 2026-12-10 stay off. The pixel planets stay.

Rejected: the old three-row dialog wearing the CRT; a "Just Looking?" strip; a flask button in the form.

## N49. A lesson opens on a question, not a notice (2026-12-10)

The lesson page no longer says the player is being remade. It asks one question. Check stays where it is. A wrong try shows a hint and does not give the answer. A second wrong try, or a right one, says why. Nothing is judged before Check. Curves in Motion has a question for each of its eight lessons. Any other lesson asks what you press when you want the work checked, which is Check.

Rejected: leaving the notice in place; revealing the answer on the first miss; a button that moves when the hint appears.

## N50. A right answer continues from the same button (2026-12-10)

Check stays where it is. A right answer turns that button into Continue. Continue records the lesson as finished and opens the next unfinished lesson in the course, or the course page when it was the last one. A miss still does not move on: the first wrong try is a hint, and the second says why with the button left as Checked.

## N51. A lesson choice moves with the arrow keys (2026-12-10)

The choices are one radio group. Arrow keys move the choice and select it. Home and End jump to the ends. Only the chosen choice stays in the tab order, then Check. Nothing is judged until Check. The button keeps one width from Check through Continue and Checked.

## N52. The lesson is not taken (2026-12-11)

The owner, after seeing the lesson that asks a question and is finished by answering it: that is not the system that was planned. There is no taking the lesson.

The lesson page says again that the player is being remade. The question, Check, and the graphs that were only there to be answered are off that page. N49, N50 and N51 described that question. They do not put it back.

The player that stays planned is the one in the product study. One button, and it does not move. Each piece is declared once. An answer is worked out, not typed. A walk of a lesson is a check that the course is right. It is not the page, and it is not a replay of an AI taking a quiz.

Rejected: keeping the question on the lesson page.

## N53. The lesson page uses the player that was already built (2026-12-11)

The owner asked to see the remade player. The notice is not that player.

The lesson page keeps its frame: Close, the bar, Sounds. Inside it is the study's player. One button, one place. Nothing is judged until Check. A right answer turns that button to Continue, records the lesson, and opens the next lesson, or the course when it was the last. Showing the answer does not record the lesson. A miss does not.

The question on the page is one of the study's own choose-one examples, in the order they were written, skipping the two that exist to show an author's mistake. It is not a question written for the course. Build-from-tiles and the keypad are not on this page. The graph that belongs to the course is not on this page either.

This is a first draft of that player on the site. The five seats have not sat, and the council on the shared shape has not sat. Milestone 6 is not done.

The code is the study's, from commit `d8938c1` (which contains `0855e99`). The blueprint is `plan/design/lesson-player.md`.

Rejected: another question invented for the page; leaving the notice up; calling the milestone done.

## N54. Tiles and the keypad are on the lesson too (2026-12-11)

The other two kinds from the same study commit are on the lesson page. Lessons take turns: choose one, then tiles, then the keypad. Their questions were worked out by the study's checker, and the page does not carry the maths library. They are still the study's own questions, not the course's. The seats have not sat. Milestone 6 is not done.

## N55. The lesson is the graph that was designed (2026-12-11)

The owner, after seeing the study player on the lesson: it is worse than the original lesson, and the graph they designed is not on the page.

The lesson page is that graph. Curves in Motion uses the graph for the lesson: the distance slider, then average speed, steepness, the turning point, area, acceleration, the bend, and one trip. Any other lesson keeps the distance slider. The course cover is not on the lesson. The graph is centered and the page is one screen.

The study player is not the page. N53 and N54 put it there. This replaces that.

Rejected: a question on the lesson; the course icon on the lesson; a page the graph does not fit on.

## N56. Inside a course is the original's again; one course core; Syntax Canvas opens over Syntax (2026-12-11)

The owner, dictated, after using `next`: inside a course it "looks immediately bad", "way, way worse than the original". The original's course page and lesson screen were designed with the owner and approved; `next`'s list of small circles is scrapped. Courses are made only through a schema and tools that strong authors make, so a weak model can make a good course in one go. Syntax Canvas, the course maker built on Doop, must feel like the same site: same sign-in, same profile menu, opened over Syntax with a smooth way back. `syntax-sdks` is retired into a stricter repository. Mods stay separate from courses. The owner asked for the work to be done without subagents.

> 1. The course page and the lesson screen are the original's, taken from its code under Syntax's names and driven by course data. This overrides AGENTS.md's caution about copying the original's code for these two screens only; its content (text, pictures, the MPM2D unit) does not come back.
> 2. One course core, `syntax-course`, holds the schema, the checker, the renderers and the CLI. Syntax and Canvas both use it.
> 3. Syntax Canvas is its own repository, `syntax-canvas`, under Doop's AGPL with Doop credited. It opens in a full-window layer over Syntax and talks to it through a small typed message set. One Clerk application signs in both.
> 4. The order and the shapes are in `plan/design/course-core-and-canvas.md`.

Rejected: Canvas inside Syntax's repository or build (the AGPL would cover Syntax, and Doop needs a server); a separate Canvas website with its own accounts (the owner: it would disconnect people); keeping `next`'s course list and restyling it.

## N57. The course core is primitives: document, store, checked operations, view registry (2026-12-11)

The owner asked for a really extensible way to render and manage courses, with courses and extensions as different systems, and a data layer of good primitives that Canvas shares and the MCP later exposes.

1. The course core (`syntax-course`) is four primitives: the course document, one store interface, a list of named checked operations, and a registry of views. They are written down in `plan/design/course-core-and-canvas.md`, part 1a.
2. Every change to a course, from Syntax, Canvas, the CLI or the MCP, is one of those operations. The MCP's tools are that list.
3. The course system does not import the extension runtime. Mods add a page component kind by declaring its schema and registering its renderer.
4. Progress lives in its own store keyed by the course's ids, never inside the course document.

Rejected: letting Canvas keep its own course model and converting at the edge (two truths); giving the MCP its own write path (it would skip the checks).

## N58. A course file ends in `.syntax` (2026-12-11)

The owner, dictated, on seeing a course file named `parts.syntaxcourse`: "no it should be .syntax" (heard as ".sytax"; read for sense).

1. A Syntax course file is named `<course-id>.syntax`. It is the JSON course document of the course core (`syntax-course`).
2. Add from a file offers `.syntax` first. `.syntaxcourse` and `.json` files still open, so nothing already saved stops working.
3. The core's README and examples use `.syntax`.

Rejected: dropping `.syntaxcourse` at once (files people already have would stop opening); a different extension per kind of file (the owner named one).

## N59. Clerk on both: Canvas signs in with Syntax's Clerk itself (2026-12-11)

The owner, dictated, on a first blueprint that had Syntax hand a token to Canvas while Canvas kept its own sign-in form: "no we use clerk on both".

1. Canvas runs Clerk with Syntax's Clerk application, Syntax's appearance and Syntax's Sign In window. Its own email form shows only when no Clerk key is set (a self-hosted Canvas).
2. Canvas's server checks the Clerk session token with public keys only and opens its own session record for the Clerk person (`sub`, never an email), so the rest of Canvas is unchanged.
3. Log Out in Canvas signs out of both; a Clerk sign-out closes the Canvas session.

Blueprint: `plan/design/canvas-sign-in.md`. Built in syntax-canvas #14.

Rejected: the token handoff over the bridge (two sign-in screens for one account); replacing Better Auth inside Canvas (every Canvas feature reads its session).

## N60. The foundation first: one course system, Canvas remade on it (2026-12-11)

The owner, dictated on the evening of 2026-12-11: the most important thing is Canvas, the CLI and the course data primitives; understand Doop first; reorganise the codebase and its logs; remake Canvas (much to remove, much to add); the course and its player are the worst part and are redesigned; the MCP is a separate, larger system for later; the AI button gets its window as interface only; the changelog comes from a library and is live, never hand-written.

1. The course core's operations are the only way a course changes, everywhere. The core gains a page renderer (learn and author modes) and numbered releases.
2. In Canvas a course is a canvas, a lesson is a page, a course page is a frame whose HTML wraps the page's JSON for the core's renderer, so Doop's live room, versions, comments and roles keep working. Doop's raw HTML tools refuse course frames.
3. Canvas loses its apps, plugins, integrations and design-tool features; it keeps auth, the frame model, the room, comments, roles and the resident agent; it gains course frames, a course-first shell, Publish and the people on a course.
4. Syntax is reorganised by what a person does, with one structured logger. The AI window is interface only until the MCP.
5. The changelog: release-please writes it, the page reads GitHub releases live (`plan/design/landing.md`, parked).
6. The landing page waits behind the foundation.

Blueprint: `plan/design/foundation.md`; the study: `plan/research/doop-system.md`.

Rejected: a separate course store beside Canvas (two places a course lives); courses as plain frame HTML (no checks); the MCP as Canvas's own tools (the owner: the MCP is larger and separate); rebuilding Canvas from an empty repository (loses the working room, versions and roles that are the reason to use Doop).

## N61. Rework what can serve courses, remove only the rest (2026-12-11)

The owner, dictated, as the first prune landed: there are many features to simplify; remember the audience; improve the interface and fit it to Syntax; Doop's clickable prototypes could be reworked to fit the course system.

1. Each Doop feature is judged by course authors and learners. If it can serve them once reshaped, it stays and is reworked; only what has no use for them is removed.
2. Reworked: prototypes (page flow and interactions inside a lesson), components and libraries (reusable course parts), tokens, themes and fonts (a course's look), image and icon search, PDF export (printable lessons), guidelines and skills (the course's style guide for the AI), the CLI.
3. Removed: the apps and plugins, the desktop shell's web code, the team integrations, automations, design sync and import tools.
4. Every kept screen is restyled to Syntax.

Blueprint: `plan/design/foundation.md` section 3.

Rejected: removing every design-tool feature (it throws away working parts a course needs, such as page links and themes).

## N62. Canvas and the core move into Syntax; course work only; one data layer (2026-12-11)

The owner, dictated: make this a monorepo within Syntax with just the course work; the other rendering is old; getting in shows only the courses, as the cover with its name, plus the AI button with three icons; redesign the rest in Syntax's look. Then: "this is not what I want at all" (to a from-scratch editor of forms), and "the data layer between is bad... you've been doing this in circles".

1. `canvas/` and `packages/course/` move into the Syntax repository with their history.
2. Everything that is not course work is cut in big pieces. Page flow, themes and the like come back only when a course needs them, built inside the course system (this narrows N61).
3. Kept: Clerk sign-in, course pages as windows on the canvas, the AI's edits live, the room, history, people and publishing.
4. The data layer: one checked course document per course with an ordered change log, served through one endpoint to Canvas, the AI, the CLI, the MCP and Syntax. Frames are views written from it.
5. Getting in shows only the course cards; the chrome inside a course is redesigned in Syntax's look; the app is made fast.

Blueprint: `plan/design/monorepo.md`.

Rejected: pruning the fork in many small PRs (slow); a from-scratch editor of forms (loses the live windows); keeping course data inside frame HTML (three places to read one course).

## N63. Rewrite the course editor inside Syntax; the old Canvas leaves the repo (2026-12-11)

The owner, dictated, after opening a course in the preview: "the interface is not simplified at all, why is there HTML there; the AI button should just show the AI steps, not sending a message to it, because it will be an extension of MCP for AIs in the browser; layers massively simplified; I actually click on the stuff, the system needs to be reworked; the whole UI when you're in one still hasn't been reworked to look like Syntax". Then: "just rewrite it at this point with the original as reference, so we get only the features we want, actually properly, and that it looks good"; "so research completely"; "and Canvas will be in Syntax, so actually fix the codebase and remove it from Syntax, do this properly".

1. The course editor is written new, inside the Syntax website (`src/`), as part of the one app. It is not a separate app and not a fork.
2. Doop is a reference only. Its ideas are studied; its code is ported only where a piece is small, good and its licence allows it.
3. Only what a course needs is built: the course outline (lessons, then pages), page windows drawn by Syntax's own player pieces, selecting course things (a page, its prompt, a choice) and editing them in plain fields, live changes from people and AIs, undo from the change log, people and sharing, publishing. No HTML anywhere.
4. The AI button keeps its three icons and only shows the AI's steps, read-only. AIs make changes through MCP, including AIs in the browser.
5. It looks like Syntax: the website's tokens and components, with editor parts added to the same set.
6. The old `canvas/` folder leaves the repository now. It stays in git history and in the archived `syntax-canvas` fork for reference. The course data layer of N62 (one checked document per course and an ordered change log) carries into the rewrite.
7. Research comes first: five studies in `plan/research/editor/` (Doop's client, Doop's server and data, other products, technology, AI over MCP and Syntax's look). A plan with every screen is written from them before building.

Blueprint: `plan/design/editor-rewrite.md`.

Rejected: restyling and cutting the old Canvas (slow, and it stays an HTML design tool underneath); a separate editor app beside the website (two apps to keep in step).

## N64. The course editor's stack, and the questions the research left open (2026-12-11)

From the five studies in `plan/research/editor/` (N63). The owner is not asked; these are decided here and can be overturned.

1. **Server:** one small Node 26 service in `server/` at the repo root, written with Hono, Postgres through drizzle, PGlite in tests. It is Syntax's first server. It runs as a plain Node service (the preview runs it on the review machine); Hono keeps a later move to Workers a deployment change. No Durable Objects and no paid hosted service now.
2. **Data:** the N62 data layer carries over: `courses` (with link access and the published version), `course_changes` (with the inverse operations stored, so undo works after a reload and for anyone), `course_members`, `api_keys`. Our own change log over one websocket room per course; the server has the final say and the core may refuse a change with a fix. No CRDT.
3. **Auth:** Syntax's Clerk only. The server checks the Clerk token on every request, websocket and MCP call; Better Auth and the bridge are not carried over.
4. **AIs:** an MCP endpoint on the same server with the eight tools of `doop-server.md` and `ai-and-look.md`. WebMCP (`navigator.modelContext`) is registered too, only where the browser has it.
5. **Editor:** inside the website, a lazy `/edit/*` route with its code in its own folder; learners download none of it, checked in CI. A small custom viewport with CSS transforms; page windows are real React components drawn by the website's own player pieces, no iframes. Zustand for the editor's state. The page inspector builds its fields from the core's schemas.
6. **Look:** the website's tokens and `ui` parts, with the editor parts proposed in `ai-and-look.md` added to the same set. Publish is the one filled button.
7. **React 19** for the whole website first, as its own PR.
8. **Undo of an AI's run** after someone else edited the same page: allowed when the inverse still applies; otherwise refused with a plain reason. History only grows.
9. **No offline editing** for now.
10. **Licence:** only files Syntax wrote inside the fork (the course files, the Clerk token check) are ported. Everything else of Doop's is rewritten from the idea, never copied.
11. **Speed budget:** zero editor bytes on learner pages; under 150 KB compressed for the editor's course list; under 300 KB for a course open in the editor. A build check fails when one is broken.

## N65. The editor lives inside Syntax's account; course documents get a tab on Profile (2026-12-11)

**Rejected by the owner on 2026-12-11 at 22:26** with the plan it pointed to (see the note at the top of `plan/design/editor-rewrite.md`). Kept only as a record.

The owner, dictated, while the editor's screens were being planned: "we already have Clerk and the Profile in Syntax; there should be a new Documents tab in Profile for these settings, etc. It needs to be deeply planned and thought out how we are deeply integrating it, and we already have done a lot of research."

1. The editor adds no account or settings screens of its own. Sign-in is Syntax's Clerk as it is today; the server checks the same Clerk token.
2. The courses you author (the course documents), their people and roles, link access, publishing state, and the API keys that AIs and the CLI use, all live in a new Thick tab, "Your Documents", on Syntax's existing Profile page. The editor's Share and Publish dialogs show the same settings and link to it.
3. The plan's centre is how the editor meets the rest of Syntax: Profile, the course page (an Edit button for authors; learners see only the published release), the Library, Home, the header and AI button, Clerk ids, cloud sync and preferences, routing, Sema, notices and the phone. Each choice cites the plan or study it comes from.
4. Course documents never go into the Clerk metadata sync; only two small editor preferences join it.

Blueprint: `plan/design/editor-rewrite.md`, "How the editor lives inside Syntax" and section 2.9; mockup `plan/design/screens/editor-mockup.html`.

Rejected: an editor settings page of its own (a second place for account things); a row of tab buttons on Profile (Profile is a column of Thick tabs; "tab" is read as Thick tab, and only the frame changes if the owner meant otherwise).

## N66. Canvas is built apart and opened over Syntax, connected for real (2026-12-11)

The owner rejected the plan of N63 to N65 at 22:26 ("it did not listen to anything I said, it's so disconnected"; "the people using this don't know what an API is"; "remember this is integrated in Syntax, and you're missing the dozens of messages I sent"). All 31 of the owner's messages about Canvas were collected word for word and a new plan written from them, then checked by three critics.

1. Canvas is its own app in the monorepo (`canvas/`, written new, Doop as reference), with its own build outside Syntax's, served at `/canvas/`. It renders inside Syntax's own React tree with Syntax's one React, one Clerk, one router and one course core, shared through fixed files and an import map. This replaces N63 item 1 and N64 item 5 (an `/edit` route in the website's build), and the iframe layer of N56.
2. It opens over Syntax in the same window from "Make a Course" (Library, profile dropdown), shows "Loading Syntax Canvas", and the back arrow, the browser's Back or Escape return to Syntax exactly as it was.
3. Inside a course: the lessons and pages on the left, the course as Doop's canvas of page windows drawn exactly as learners see them, click through any page large, change things by clicking them, the AI's changes live, Share and Publish. No HTML, no layers, no agents panel, no on and off switches, a pancake menu.
4. Settings per course live in a new tab, Your Courses, in the Your Account window the profile dropdown opens, with the same settings reachable from Share inside a course. N65 stays rejected.
5. No technical words on any screen. AIs are connected like signing in, with Allow.
6. The foundation comes first, as the owner ranked it: the course core, the `.syntax` file, the server (#306), the command-line tool replacing the SDK repository, the codebase reorganised with one logger, and the player back to the approved Stable design, with one renderer shared by the player and Canvas's windows.

Blueprint: `plan/design/canvas-in-syntax.md`.

Rejected: an `/edit` area in the website's build; the iframe layer; two copies of React or Clerk; module federation; a three-column form editor.

## N67. The order of work after the owner's stop, and how courses get made (2026-12-12)

The owner stopped all building on 2026-12-12 and asked for one plan from every message sent so far. It exists and work follows its order: the lesson first, then every open item on the website, then making a course, then the command line tool. The assistant connection waits until the owner says the website is right, and mods come last.

1. **One lesson loop.** Every kind of page plugs into the same loop: one thing to do, Check, an answer with the reason, Continue, and a missed page comes back near the end. A kind supplies only how it is drawn and how it is judged. This is also how the system grows.
2. **Making a course is an area of the same website and account**, "Syntax Create", not a separate app. This replaces N66 items 1 and 2. A shared build, an import map and a window opened over the site are not needed.
3. *(Replaced for new courses by N71.)* **The main road needs no connection.** Syntax writes a message, the person pastes it into the AI they already use, and pastes its answer back. Most fourteen year olds cannot connect an app to their AI, because their school or their age does not allow it. Connecting is a later extra.
4. **Names.** A course is two to four plain words. A lesson is something you do or a question you can answer. Never "Quiz 1", "Introduction" or a list of topics.
5. **A course's picture is a small living pixel scene of its own**, in the same world as Sema. Eight are drawn and judged before the rest. Trading cards were tried and rejected by the owner as generic.
6. **Text.** Size, space and colour make the order, not weight: one large title a screen at 600, names at 500, everything else at 400.
7. **GitHub does the heavy checks.** The type check, the whole test suite and the build run on every pull request. A helper runs only the test file being changed.
8. **Real sample courses** are written as course files with the same tool an author gets, and each writer records where that tool got in the way.

Rejected: connecting an AI as the first step of making a course; trading cards; shared drawings for many courses.

## N68. A tab is where you are, not a step you took (2026-12-12)

Switching between Home, Library and Profile twice quickly and then pressing Back must show the page whose tab is lit (#261, #314). The address is the only source of which tab is lit.

## N69. Decisions made while landing Milestone A (2026-12-12)

One agent now does all the building (the helper swarm cost too much for what it gave). It decided these without asking, as it was told to, and wrote them here.

1. **Helper work is kept, not merged as is.** Every helper's unfinished work is on its own branch, `wip/<name>-2026-12-12`. Closed with a pointer to that branch: #327 (reworked on `wip/T13`), #310, #82, and #262 (Sema's face, "not now"). #324 (the landing page) stays open behind Milestone A; its fixes are on `wip/LAND`.
2. **Playing a finished lesson again grows its bar again from empty**, and the lesson still counts as finished. This replaces the earlier rule that a finished lesson opens with a full bar, which made a replay look broken.
3. **A lesson whose pages changed starts clean.** Saved answers from the old version are dropped, so no page opens already locked.
4. **Close leads back to where the lesson was opened**, the course page or the screen before it.
5. **Try Again keeps what was right.** Right match pairs stay joined and only the wrong ones come apart. The first miss says how many are right ("1 of 3 pairs are right").
6. **A course file decides its own look.** The format gains two optional fields, `colour` (one of 13 named hues) and `picture` (an art id). Real course files live in `courses/` at the top of the repo and are read through the course core when the site is built; a file the core refuses is logged and left out, never shown half broken.
7. **The message Syntax writes for an AI leaves out graph pages.** A graph is a designed picture an AI cannot write. It offers choose one, choose all, match, order, text, keypad and tiles, each as plain lines (`many:`, `match:`, `order:`).
8. **The trial bar for the message is 11 of 12 asks opening as a course.** It reached 12 of 12, with two different AIs, including a nonsense ask and one in Spanish.
9. **Update in Syntax Create replaces the Library copy** under the same id. Before, it only opened the old copy.

Rejected: merging the helper PRs as they were (each needed fixes the others' work exposed); asking the owner which way to go on each of these.

## N70. Decisions made in the data layer, the language and the courses (2026-12-12)

Made by the agent doing the work, as the owner's goal of 2026-12-12 asks.

1. **One shape for a course.** The site reads a course only as the course core's document. Name, picture, colour and facts are fields of the document, and Home, the Library and the course page are worked out from it. A record saved before this gets a document made from its names and lessons the first time it is read.
2. **An edited lesson keeps the place of every page that did not change.** This replaces N69 item 3, which dropped the whole lesson's place. A page is compared by what it asks; only a changed page is asked again.
3. **Undo is exact.** Every edit followed by its undo gives back the same file, and a problem is known by the lesson and page it is in, not by its position, so moving a page never looks like a new problem. Publishing waits its turn in the same queue as edits.
4. **Replacing a whole course is one edit**, `course.replace`, with its own undo. Saving a made course again uses it.
5. **Made courses live on the course server** for a person who is signed in, and on the device as well. The sign-in profile holds no courses. The server runs on the private preview machine until there is a public host.
6. **One plot kind.** Sliders, draggable points and curves are data an AI can write, with a goal. The checker refuses a plot whose goal is already met or cannot be reached, so no learner meets an impossible page. This replaces N69 item 7: the message now teaches plot pages. The designed `graph` kind served one pretend course and goes next.
7. **A pasted answer is never refused for one bad page.** The good pages open, the note names what was left out, and "Ask for It Again" writes the next message.
8. **Syntax's courses are for everyone.** The eight course files are on Add, in Search and in Welcome for every visitor, with no account and no demo. A new visitor's Home leads with a first lesson. The demo account shows the same courses with a made up place in each. The 35 pretend courses are gone.
9. **A course of Syntax's own always reads the current file**, even when it was added earlier, so a correction reaches everyone who has it.
10. **Four subjects for now**: Math, Computing, Data and Science. A subject holding one course is a worse filter than none.

Rejected: keeping the pretend courses behind the demo (they made the Library look fuller than it is); a separate kind for each sort of graph.

## N71. A course's lessons have four layouts, chosen in Settings; the Map is the default (2026-12-12)

The owner rejected the course page's swaying column of lesson tiles with the names beside it. A road, a zigzag and a wave were the same structure restyled, and restyling a structure the owner dislikes is not a change. Shown four different structures side by side, the owner kept all four:

1. **Four layouts:** the Map (round stops on one winding line, the names under them, the next lesson docked at the bottom, the original's structure), the Board (every lesson as a tile, like a level select), the Shelf (large cards in a row you slide through) and the Next Lesson (one large card with every lesson in a strip under it). `plan/design/in-course.md` section 3.2 says exactly how each looks.
2. **The learner chooses** in Settings, "Course Page Layout". It applies to every course and changes only the layout, never the lessons, the standing or the one button.
3. **The Map is the default.**
4. **Sema is not on the course page.** She stays on the lesson's end screen.
5. **The Map's line connects every stop to the card** and fades softly only around each name. It is never cut hard.
6. **The course card is always the last stop**, in every layout.
7. **The lesson pictures are placeholders.** Pixel art with motion and a hover effect replaces them as its own piece of work.

Rejected: one layout for everyone (the owner liked each, and each suits a different learner); a layout switch on the course page itself (the owner put it in Settings); keeping the swaying column with new tiles (rejected by the owner three times).

## N72. Home's board is back, and the in-course system comes first (owner, 2026-12-12 afternoon)

1. **Home is the board of tiles.** #329 replaced it with a bare Continue block that nobody had asked for. The board of 2026-12-11 is restored: Welcome, Continue and Your Progress side by side, every tile outlined.
2. **The board is simpler.** One row under it, Next Up, replaces two half-empty ones: what is under way first, then what is waiting, then Add a Course. The ring is larger, by subject. Counts that stood on Home twice live on Profile only. The whole board fits a desk screen without scrolling.
3. **A change that takes away a screen the owner approved is never merged** on the word of a helper, however tidy it looks.
4. **The lesson, the course page and the data under them come before more courses.** Codex gpt-6.3-astra builds, Claude Opus 5.5 plans and reviews.

Rejected: an older Home, and the first Home of the original app.

## N73. The journey is the owner's pick, and the repositories stay where their pages are (2026-12-12 evening)

1. **A column of stops swaying left and right is rejected**, as a road, a zigzag or a wave. Restyling that same structure is not a change. Four structurally different journeys were drawn (Shelf, Board, Next Lesson, Map), and the owner kept all four as a setting (N71).
2. **Lesson pictures are placeholders.** They become pixel art with motion and hover later, as their own large job. Only the eight course pictures stay in the site for now.
3. **The course page shows no Sema.**
4. **`next` became `main`** at the owner's word (#354). The old `main` is kept on `archive/main-before-next`. Version tags and release runs still need the owner.
5. **No repository is renamed**, because a rename breaks its GitHub Pages address. `syntax-beta`, `syntax-dev`, `syntax-community` and `syntax-official-extensions` stay.
6. **Repositories leave by transfer, never deletion.** `syntax-canvas` and `syntax-course` (the owner still needs them) and `syntax-infra` went to the owner's own account.
7. **READMEs use the 12-05 banners**: A on Syntax and the organisation profile, B on Beta and Community, C on Dev and Official Extensions, with plain black badges instead of hand-lettered buttons, which read worse.
8. **The rings, dock and levels leave the course page** with `LevelPath`. "Level" and "Lessons 1 to 4" are gone from it.

Rejected: picking the journey for the owner, as was done three times before; renaming repositories; deleting repositories.

## N74. Create shows how to connect an AI, and writes no message to paste (2026-12-12)

The owner, dictated after trying the Create pop-up: Syntax will not have a prompt, because the connection to the AI handles that, and what we are working on is helping people connect it. They had said it once already.

1. **Create is "How to Connect Your AI".** Choose ChatGPT, Gemini or Claude, then follow four steps in that company's own button names: copy Syntax's link, add it, sign in, ask for a course. This replaces N67 item 3 for new courses.
2. **The link is `VITE_SYNTAX_CONNECT_URL`.** The server already approves AIs (OAuth) but has no endpoint for them yet, so builds leave it out and the first step says the link is not switched on. Nobody is handed a dead link.
3. **Who may connect is shown beside each AI.** On 2026-12-12 the companies' own pages say: ChatGPT on Business, Enterprise and Edu accounts, on a computer; Gemini for people 18 or over in the US with a personal account; Claude on every plan, free included, and Claude itself is for people 18 or over. So a 14 year old with a free account of their own cannot connect any of the three today. That is still open.
4. **Courses already made by paste still open, and Ask for Changes still works by paste.** It goes when the connection can change a course.

Rejected: keeping the message inside a ChatGPT project, a Gem or a Claude project (still a message to carry); hiding the steps until the link works (the owner could not judge them).

## N75. Nothing in the top bar jumps (2026-12-12)

The owner, dictated: the Create button's opening was jerky and it glitched up and down when tabs changed; it should swish inside itself on hover instead of growing, with its own animation for a tap on a phone; the search should take less room and glitched when it opened; hovering down the profile menu was not smooth; going back to Library from a course was not smooth. Each movement was measured frame by frame in Chromium and Firefox before and after.

1. **The Create button never changes size, and is quiet.** At rest it is a small pill with the three AIs and the same plain outline as the search button: no plus and no lasting rainbow (owner: the rainbow was distracting, and "+ Create" read as "plus plus Create"). Pointing at it, a narrow rainbow streak sweeps across: each AI pops away as the streak reaches it, and "Create" rises letter by letter behind it. Each part moves on its own, timed by where it sits; nothing is carried inside a sliding cut-out, which is what made the word shimmer and shift. Every 35 to 55 seconds it does this by itself for a moment, while a rainbow ring ripples out once, and goes back; never while the page is hidden, the pointer is on it or the pop-up is open, and never with reduced motion. On a phone a tap plays the streak and the ripple, and the pop-up rises after it. The word is set in Bricolage Grotesque (SIL Open Font License, N10), loaded only with the button; the rest of the site keeps its own font.
2. **Search in the desk bar rests as a round button**, on every page and at every width, and opens leftwards over the empty room beside it. Where an open search would cover the tabs, they fade while it is open and come back where they were. Narrower windows say things shorter by the window's width alone: the back button drops its label under 1080 pixels, and under 830 the gaps shrink and the mark drops "Dev". This replaces N47 item 4's search that gave way and folded, which was measured from what the bar showed at that moment: in Firefox it went back and forth up to a hundred times a second, for as long as a course was open. The Ctrl K hint moves into the button's tooltip.
3. **The course tab slides.** Its outline, the pill and its name move on one clock, and it starts to leave on the press of Home or Library, not when the next page is ready.
4. **The profile menu has one light** that slides to the row under the pointer or the keyboard. The rows touch, so there is no gap to fall into. They are drawn apart from the two Semas, which used to redraw the whole menu on every row. Leave the Demo and Sign Out no longer flash red; a line above them belongs to the row.
5. **Only transform and opacity move** (N41), every movement turns round halfway, and reduced motion places things at once.

Rejected: animating widths (a layout on every frame, the cause of the old jerk); a search field that folds when the bar is full (the cause of the flicker); hiding motion to make it smooth (N45).

## N76. Work merged early comes back out, and what "finished" means before a merge (owner, 2026-12-12 night)

1. **#362 and #363 are reverted on `next`.** #363 was merged before its checks had finished and with known gaps. #362 was merged after a last change that nobody looked at. Their branches are kept and land again when finished.
2. **#344, #352, #353, #360, #361 and #365 stay.** Each was green before it was merged, and the owner asked for #344 by name.
3. **Before any merge:** checks green on the exact commit being merged; every screen it touches looked at in Chromium and Firefox, light and dark, desk and phone, after the last change; every button on those screens pressed; a second agent's review. "Finish quickly" is never a reason to skip one.
4. **Lessons further along a course are locked until the one before is finished.** This replaces "every lesson stays open to press" in `plan/design/in-course.md` section 1. A finished lesson can always be opened again.
5. **The lesson screen is built before more course page work is called done.** It was designed first and skipped.

Rejected: leaving the early merges in and fixing on top of them.

## N77. Home is the Stage, with the Board as the other choice (owner, 2026-12-12 night)

1. **Home has two layouts, chosen in Settings: the Stage (the whole screen in the course's colour) and the Board.** The owner liked both, the Stage more, and asked for both to be improved. The Stage is the default, which is our reading of that. The Desk is parked.
2. **Words on colour must read easily.** The first drafts were hard to read on their backgrounds. Small text is at least 4.5 to 1 against the pixels behind it.
3. **A drag on the Profile orbit moves only the ring that was grabbed, a little, and it settles.** The version that bent every ring "became like a slinky". Replaced by N80: nothing on the orbit is grabbed now.
4. **The Create button is still at rest and its edges are clean.** It was "a little bit too active".
5. **One part at a time.** Home first, then the Library from the same covers, then course cards.

Rejected: turning the whole orbit with a drag; choosing one Home and dropping the other.

## N78. Home is the Board, then the details, then a bug audit, then parts (owner, 2026-12-13)

The owner's message is kept in the planning folder (`OWNER-2026-12-13.md`). The owner called the lesson screen and the core UI "basically perfect", with text a little small.

1. **Home is the Board.** It replaces N77 item 1: the Stage is parked, "so buggy and doesn't fit the styling". The Board is built in the site, with Your Progress fixed (no gaps between segments, lessons finished by default, an interaction that shows all), a new row under the main card, a smaller and quicker Welcome Back, and a resume card with no Continue button that puts the progress first and glows on hover.
2. **Now only:** Home, the Library and the small details (the Create button, icon buttons, notices, the profile button, the Map's lesson buttons). Then the owner approves. Then an extensive bug audit.
3. **The course page shows only Map.** The other layouts are switched off in code and kept, with a learner's saved choice. One switch opens them again: `COURSE_LAYOUT_CHOICE_OPEN` in `src/site/course/courseLayout.ts`.
4. **Icon buttons across the site** stop bouncing, their circle is centred, and they take the round see-through glass of the top right menu button, whose animation is kept.
5. **Notifications** keep their look and the close X on the left. The owner narrowed the work to showing them in lessons, clear of every button. Reserve their space at once so the answers stay still while the notice appears. Further changes wait until after the audit ([open questions](design/open-questions.md), question 12).
6. **The Create button** plays quickly: a gradient sweeps across, the icon slides out behind it, the AI marks come back with a glimmer. Once started it finishes.
7. **The interactive pieces are called components, or course components; the pieces inside one are its parts** (AGENTS.md, Terminology; the owner's word, replacing "parts" for the whole). After the audit: components with more interaction and play, a trigonometry component first for the owner's test, then the connect pages (an AI's own space in Syntax once one is connected, with what Syntax supports), then the MCP.
8. Two helpers at most, both Opus High: one on Home and the Library, one on the details.

Rejected: building the Stage now; a setting to show unfinished lessons in Your Progress; "course pieces", "SDK" and "parts" as names for the whole.

## N79. Every icon button is one round piece of glass, and none of them bounce (owner, 2026-12-13)

The owner: icon buttons "bounce", and "the little circle around it is always completely misaligned". They liked the round, see-through menu button and want that glass "on all of those icons", ideally from a liquid glass library, without losing the menu's pancake animation.

1. **One button:** `IconButton` in `src/site/ui/action/` draws a 40 px circle in a 44 px box to press, in the site's one glass (`--sx-glass-*` in `tokens.css`, which the capsule's arrows already used). The menu, search, back, the course's three dots and the dialog, sheet and Sign In close buttons all use it. The lesson's own tools keep the key material (in-course.md 2.1).
2. **A press darkens the glass and moves nothing.** The old press helper scaled and dropped the button, which read as a bounce.
3. **The desk search circle is drawn whole at rest.** It used to be two half rings that met with a visible seam at the top and bottom. The two halves now show only while the field opens and closes.

Rejected: `liquid-glass-react` (MIT, 180 kB unpacked). Its bending of the light is an SVG filter that only Chromium applies, so Firefox and Safari would see plain blur. Its blur over scrolling content is what N41 forbids. On a 40 px button over an almost opaque bar, it would show next to nothing. A blur on the buttons was rejected for the same reason.

## N80. The Profile planets only turn, and pointing at one greys out nothing (owner, 2026-12-13)

The owner: "Just make the planet spin and remove any grabbing mechanic for now." In the Profile trial they also found the greying of the other planets, while one is pointed at, made the page worse.

1. **Nothing on the orbit is grabbed.** The drag on a planet or a ring's line, the lean it left, the keyboard ring handles and the hand cursor are deleted, not hidden. This replaces N77 item 3. The planets keep turning on their own, slow down while one is highlighted, and hold still with reduced motion.
2. **Pointing at a planet, or its subject in the ring, greys out nothing.** The highlighted planet grows a little and shows its name.
3. **A highlighted planet keeps its depth.** In front of Sema it is drawn over Sema. Behind Sema it stays behind, and Sema turns 80% see-through in a soft circle just where the planet is, so it reads as pulled forward without jumping in front.

Rejected: hiding the grab behind a switch (code nobody can reach still has to be read and kept working); drawing a highlighted planet over Sema wherever it is (it jumped through Sema, which the owner called out); fading the whole of Sema (it lost the face for one small planet).

## N81. The Create system: one machine for courses and classes, and only a person publishes (2026-12-13)

The owner called the system by which a person makes a class and its courses with their own AI "the most important thing of them all", with no progress yet. It is planned in [design/create-system.md](design/create-system.md) and ordered in [design/create-build-order.md](design/create-build-order.md), which merges the data layer, guide, command line and classes step lists into one.

1. **Publishing is only a person's press in Syntax.** The server refuses it from every AI and command line token. Today an AI connected for a course's owner can call the publish route; the first step closes that.
2. **A course and a class are one machine on the server:** a checked draft with a change log, and numbered releases that never change. Learners only ever get releases.
3. **Publish means listed on the community site, unofficial.** Everything starts Only You. Only the owner's list places a class under a school or grants the check mark.
4. **A class points at course releases by a short reference** (`syntax:<id>`, `course:<id>@<n>`). One press of Send Update releases the maker's own changed courses and moves the class's pins with them.
5. **Make It Your Own** copies a course or class into a new private one that says "Based on ... by ...", and progress comes with it by page.
6. **A run is one AI job across every document it touched.** Undo What Claude Did reverses it, all or nothing per document, never touching releases.
7. **One guide and one reply on every door, twelve tools.** Every reply has `next`, and `show` links the person clicks: watch, try, press Publish.
8. **The run's status line is set by the server from the guide,** so Syntax Create and the chat card always agree.
9. **Under 16, everything stays on the device.** Making and publishing need an account (16+), and every door to making says so first. A teacher with no AI can make a class by hand.
10. **Before anything is public:** a public check (no contact details, outside links or fake check marks), daily limits, Report a Problem and owner takedown.

Rejected: a queue of publish requests (a mark on the document is enough); classes in their own code path (two sets of code to test); the AI or the command line publishing with a flag (the owner's rule, and strangers under 18 will see it); a class that follows its courses' newest release by itself (it would change under a student).

## N82. A preview link on every pull request (2026-12-12)

The owner asked for a link to see a pull request, and StackBlitz could not load this repository. Each pull request into `next` is now built and served from GitHub Pages at `pr-<number>/`, with the link left as a comment.

Blueprint: `plan/blueprints/pr-preview.md`.

Rejected: StackBlitz, which hung while importing the repository; a hosting service that needs a new account or secret; the private preview server, whose address must not be written in this public repository.

## N83. Agents who design Syntax may look at the product study running (owner, 2026-12-13)

Refines N32 and N35, item 6. Both said that no agent of Syntax runs the study's viewer.

The owner had said of the classes mockup that its designer did not look at the study, "which is how you're supposed to". Told that a rule stopped it, the owner said: "Well change the rule."

So an agent designing Syntax's screens may open the study on this machine and use it, to learn how it is laid out, how it is organised, what stays on screen and how it moves.

What stays as it was:

- **Nothing of the other company's enters Syntax:** not its code, words, pictures, artwork, sounds, fonts or name.
- **The study's code is not read** until that piece has passed its origin check (N32).
- **Pictures of the running study stay on this machine.** They enter no repository and no pull request.
- **The raw capture** is opened only by the study's own agents.

Rejected: waiting for a study agent to take pictures, as N32 asked. No pictures were taken, so designers worked without the study at all.

## N85. A lesson draws with the site's own colours (2026-12-13)

The finish plan asks for one palette (step 4.6). The lesson parts kept their own copy of the site's colours in `src/site/lesson/parts/core/tokens.ts`, and the copy had drifted: its blue was #3f66fa where the site's is #1d55ee, its ink #0b0b0c where the site's is #111318, and its greens a shade apart. The file itself said its first block was meant to be "the set already used by Syntax's screens".

Decided, in the owner's place while the owner was asleep: ink, muted and subtle ink, the hairline, the accent and the colour on it, the focus ring and the right-answer green now read the site's tokens through `var()`, so they can no longer drift. The see-through steps stay, so a part works on any surface. The wrong-answer red stays the lesson's own: the site's "try again" is amber and the lesson frame already uses it, so whether a wrong row turns red or amber is the owner's to judge, and nothing about it changed here. N84 is taken by the classes design in draft #424.

Rejected: moving the site to the lesson's blue. The site's blue is on every other screen and on the lesson's own Check button already.

## N86. One page shape, one list of tabs, and Installed is part of the Library (owner, 2026-12-18)

The owner found the screens "extremely disappointing": each set its own widths, everything was the same raised card, and the stream layout with content on the side had been lost. Blueprint: [blueprints/page-layout.md](blueprints/page-layout.md).

1. Every screen of the website uses `Page` from `src/site/ui/page`: a title, a wide main column and one quiet side column. No screen sets its own widths.
2. One raised key per screen. Lists, filters, settings and posts are flat.
3. The desktop and phone bars draw one list of tabs from `frame/mainTabs.ts`: Home, each school by its whole name (the owner turned down letters such as "TSA" on 2026-12-18), Library. School is put away for now (N87), so the tabs are Home and Library.
4. Installed is the Library. Its old addresses open `/library`.
5. Settings no longer replaces the site's tabs; it has its own section list down the side.

Rejected: a side menu down the whole site (empty with two or three places, and it takes width from lessons); keeping Installed as a second capsule (two names for one page).

## N87. School and classes are put away for now; the core app comes first (owner, 2026-12-19)

The owner: "we're going to gate off the school stuff and classes. We're not going to add it yet because it's not core, and this is too much to get right, and it is causing all these problems." The core app is Home, the Library, Community, Profile, Settings, Create, sign-in and onboarding, and it is to be refined until it is excellent.

1. One switch, `schoolIsOn()` in `src/site/core/schoolSwitch.ts`, read from `VITE_SYNTAX_SCHOOL`. It is off unless a build or dev server is started with `VITE_SYNTAX_SCHOOL=1`.
2. With it off, everyone learns On My Own. The student store reads the saved mode as On My Own without rewriting it, so every saved school and class is kept and comes back when the switch is turned on.
3. With it off, nobody sees: the school tab, the With My School question in onboarding, School and How You Learn on Profile, the How You Learn row and the Classes tab in Settings, the school card and Due Soon on Home, the class page, Stream and Classwork, or the school states in the dev States panel. A school or class address goes Home and says so in the log; a school or class link opens the plain welcome.
4. Onboarding is three screens: a welcome of its own, a few lessons to start, and the end. The unit circle warm-up is gone (it reverses the owner's approval of it in AGREED R5, at the owner's word "why does the onboarding flow have the graph in it? It's supposed to be short").
5. The school code stays in `src/site/school/` and `src/site/v3/`, with its tests, which turn the switch on for themselves (`src/site/__tests__/schoolOn.ts`).

This reverses the rule that School comes first and is the recommended way to learn (the round of 2026-12-18 and FEEDBACK2 in the planning folder). Rejected: deleting the school code (the owner wants it back once the core is right, and saved classes must never be lost); hiding School behind a setting a learner can turn on (a half-finished feature offered to learners is what caused the problems).

## N88. Home is the Board again, the learner can rearrange it, and Community leaves the Library (owner, 2026-12-19)

The owner, on the one-column Home of N87's first day: "I like the old homepage better, but except I don't like the next up thing. It should just be the exact same thing, but it shows your library like we have it currently." On a new account: "it has empty statistics, empty whatever, and it'll fill up over time, and we'll have actually different states of the homepage." Then: "make it customizable ... with good drag, use best libraries", and "why is it squashed, we literally have the old code for this".

1. Home is the Board of N78 (commit 482c956f): Welcome, Your Progress with its ring, the lead, and a row across the bottom. The row is your lessons as the Library's covers, with Add a Lesson while there is room, in place of the Next Up tiles. The course picker at the top right is gone.
2. The Board keeps its shape at every window height: one unit is the window's height over 792, and every size on it is a number of units, as the old Board did. A low window makes the whole Board smaller, never one part flatter.
3. A new account sees the same Board: Start Here in the lead's place, Your Progress empty, and Your Lessons saying where lessons will wait, with Add a Lesson. No lessons to try sit on Home.
4. Edit Home (beside See All) lets the learner pick a card up and drop it on another to swap them, put Welcome or Your Progress away, and Reset. The layout is kept on the device (`syntax.home.layout.v1`); a layout that cannot be read starts from the default. The two small cards always share the column and the two wide ones always have a wide place, so all 16 layouts look right; until later the same day any card could take any place, and 20 of those 24 layouts cut a card's words off. Dragging is dnd-kit (`@dnd-kit/core` and `@dnd-kit/utilities`): it works by mouse, touch and keyboard and tells a screen reader what moved. A helper's research and a check of npm chose it over Atlassian's pragmatic drag and drop (keyboard and announcements left to us), framer-motion's Reorder (one list, no keyboard) and react-grid-layout and gridstack (resizing systems, more than needed).
5. Community is not a view of the Library. The Library is your lessons, with Browse All; Community lives in Settings, with Open Full Window for the community website. N89 says how.

(N95 adds resizing, at the owner's word, and moves Edit Home to the greeting.)

Rejected: the one-column Home of 2026-12-19 morning (the owner preferred the Board); free placement and resizing of cards (more to get wrong, and four cards need only swaps); a wobble while editing (the owner asked for simpler).

## N89. Community is a tab of Settings, with a full window of its own (owner, 2026-12-19)

(N94 replaces the full window of item 3 and the sheets of item 2 with a community site that has pages of its own.)

The owner: "I don't even think we should put community page in the library ... It should be browse all, then it opens it in settings, and then you can, like, a full window, like, opens up the actual true website. And there's one embedded in settings." Earlier the same day they asked that Community keep its filters rather than lose them.

1. The Library shows only the learner's lessons. Its one button is Browse All, and its empty state and its "nothing matches" state lead to the same place. The Yours and Community switch is gone.
2. Settings has a Community tab (`/settings/community`), after General and Courses. It is one browser (`CommunityBrowser`): search as you type, the subjects as a row of chips with their counts, Made By and Sort as menus, then Bundles, New to You and In Your Library, each opening its sheet with one Add button. Nothing matches: one message and Show Everything. A side list of filters is not brought back.
3. Open Full Window opens `#/community` in a new browser tab: the same browser, wider, with no site bar and a way back. The community website has no address yet, so this stands in for it, and when it has one only `openCommunityWindow` changes. A browser that refuses new tabs gets the full window in the same tab, with a log entry. On a phone the tab leaves out the button: the phone is already one window.
4. Home's Add a Lesson leads to Community too. Add a Course in the menu still opens Courses' Add screen, which also imports a file and adds tools. Joining the two is left for the codebase step (G).
5. An old link, `/library?view=community`, opens the Settings tab.

Rejected: Community kept as a second view of the Library (the owner asked for it out); Community as a top tab (the owner kept two tabs, N87); an embedded frame of an outside website (there is none yet, and a frame of our own pages gains nothing).

## N90. What's New opens once after each update (2026-12-19)

(N97 gives it its present look.)

The owner asked for "many Atsumaru features like the changelog pop-up" (GOAL-core-app.md, step D).

1. Syntax's changelog is one data file, `src/site/whatsNew/changes.ts`, newest first, each entry a date, a title and a few plain points.
2. It opens by itself on Home, about a second after Home settles, once for each new top entry, for someone who has used Syntax before. A device that has never had a lesson is marked as having seen it, quietly: a first visit has nothing to compare with. It never opens over a lesson, onboarding or another screen.
3. The menu has What's New, which opens it at any time. It is the shared sheet: a swipe down on a phone, Escape and the close button everywhere.
4. A device that cannot save "seen" logs it and may show it again; one that cannot read storage never shows it by itself.

Rejected: a dot or badge on the menu (more to look at, and the owner asked for less clutter); showing it to a brand new learner (it would be their first sight of Syntax).

## N91. Folders are named for what they hold, and dead code goes (2026-12-19)

The goal for the core app asked to "refine the code base for real": delete dead code, rename `v3/`, one way to do each thing.

1. `src/site/v3/` is `src/site/student/`: the learner's store, the school demo, the crest and avatar, the pixel cards and the glyphs (`V3Icons.tsx` is `Glyphs.tsx`). `installCourse.ts` moved to `src/site/courses/`, beside the rest of what puts a course on the device. `src/site/settings/v3/` is `src/site/settings/tabs/`, with `SettingsV3` now `SettingsPage`. The `v3-*.test.tsx` files are named for what they test. Saved keys with `v3` in them are kept as they are, so nothing saved is lost.
2. Deleted, because nothing in the product used them: the Library strip (`LibraryStrip.tsx`, replaced by the Filter button), `CourseTile.tsx` and its stylesheet, `CreateDoor.tsx`, `ModePreview.tsx` and its stylesheet, the pixel card catalogue, and the short names (`shortNames.ts`, rejected by the owner: "don't call it TSA"). The tests that only exercised them went with them.
3. Kept on purpose, though only tests reach them today: the drawing layer and the connect button in `src/site/canvas/` and the worked keypad, which belong to the lesson and are proved against the original there, not here.
4. (Replaced by N92.) Two ways to add a lesson remained, with a reason: Community (browse and add, N89) and Courses' Add screen, which also imports a file and adds tools. Home and the Library lead to Community; Add a Course in the menu leads to Add. Joining them is the next step once importing a file has a place in Community.

Rejected: renaming saved keys (it would lose saved progress); deleting the canvas (lesson work, out of this goal's reach).

## N92. One way to add a lesson: Community (2026-12-19)

Replaces item 4 of N91, which left two ways. Community is where lessons are found and added, from everywhere: Home, the Library, Courses' Browse Community, and Add's own line, "Looking for lessons? Browse Community". The Add screen lists tools only, and keeps adding a lesson or a tool from a file or a link, which Community has no place for. The menu row and the Courses button say what Add is: Add Tools or Files.

Rejected: moving tools and files into Community (Community is lessons people share; a tool is a change to Syntax, and a file is the learner's own).

## N93. Every pop-up closes with a swipe down on a phone (owner, 2026-12-19)

The owner: "make sure you add somewhere like agents.md or skill that all pop ups should be swipe downs on mobile".

1. On a phone every pop-up is the shared sheet: windows, menus, filter and sort lists, confirm boxes, What's New, Create. `Sheet`, `MenuPanel`, `Dialog` and `ConfirmDialog` in `src/site/ui/` already do it.
2. The rule is in `AGENTS.md` (Check every side), `REVIEW.md` and `src/site/ui/README.md`, and `popups-swipe.test.ts` fails when a file draws a pop-up of its own.

Rejected: a rule in words alone (it was forgotten three times before this).

## N94. Community is a site of its own inside Syntax, and every item has a page (owner, 2026-12-19; item 1 replaced by N99)

The owner: "there should be a dedicated community page ... not just like a full screen version. It's a sublink", and, on what opens when an item is pressed, "look at Modrinth". This replaces the full window and the sheets of N89.

1. `#/community` keeps Syntax's bar, with the name Syntax Community, a way back to where the learner was, and four places: Discover, Lessons, Bundles, Makers. Each has an address (`communityPath.ts`).
2. A lesson, a bundle and a maker each have a page: picture, name, maker, one main key (Add, then Start), Copy Link, what is inside, what a learner does in it, and more like it. An address for something that is not there says so, with the way back.
3. Settings keeps its Community tab, which is the same browser; Open Community goes to the site, and pressing an item there opens its page.
4. The code is in `src/site/community/`, out of the Library's folder.

Rejected: keeping the sheets beside the pages (two ways to see one thing); a new browser tab (it lost the way back, and a phone has no second window).

## N95. Home's cards can be resized, and Edit Home is on the greeting (owner, 2026-12-19)

The owner: "I should be able to resize it and it adjusts everything on the board to accommodate. And if I do move it, it shouldn't be blank spaces", "there must be a better spot for the edit button", and, on the phone's edit pill, that it looks weird.

1. The Board has three lines between its cards: the column's width, the bottom row's height, and the split of the two small cards. In Edit Home each can be pulled by mouse, finger or the arrow keys; Enter or a double press puts it back. Sizes are shares of the Board, kept with the layout, so they hold in any window.
2. Nothing is ever left blank: a line takes from one card what it gives the other, and a card put away gives its whole room to its neighbour. Each line stops where a card would be too small for its words (`LINE_LIMITS`, and the least sizes in `home.css`). The greeting and Sema grow with their card.
3. A dragged card is lifted off the Board and the others move out of the way while it is still held. Escape puts everything back.
4. Edit Home is a quiet pencil on the greeting, and a row in the menu. On a phone, while editing, the tab bar's place holds Reset, what to do, and Done. Phones have no lines: their cards are all as wide as the screen.
5. One exception to N41 (animate only `transform` and `opacity`): pulling a line changes the layout while it is pulled. It follows the hand and is not an animation.
6. `scripts/check-home-fits.mjs` opens every arrangement and every line at both its ends: 1176 views, no scrolling, no blank space, no words cut or covered.

Rejected: free placement and free sizes on a fine grid (gaps and overlaps become possible, which is what the owner asked never to see); corner handles on each card (four cards, twelve handles, and each would have to move its neighbours anyway).

## N96. Profile has a head, figures and a way to make it yours (owner, 2026-12-19)

The owner asked for "the same profile system" as Atsumaru's, and that the tabs of Profile and Settings be centred.

1. The head is on every tab: a banner with the orbit in it, the picture over its edge, the name, badges (Accolades, the subjects studied), and the keys Edit Profile and Account.
2. Edit Profile holds a line about yourself and the banner's colour, kept on the device (`syntax.profile.v1`). The name and picture stay the account's.
3. Overview has six figures, then Your Progress beside This Week, then the lessons finished. Statistics has the activity and its charts. No figure is said twice.
4. The tabs of Profile and Settings are centred, always. Settings says "Settings" at the top, on a desk and on a phone.
5. The idea of a banner, badges and figures is common to profile pages. The code, pictures and words are ours.

Rejected: followers, comments and public profiles (there is no one to follow until accounts are public, and an empty count is worse than none).

## N97. The menu, What's New, the Library's filters and Create's first page (owner, 2026-12-19)

1. The menu is in three named groups, two rows side by side (Go To, Manage, then Appearance, Sounds and Sema). On a phone it opens on the learner's own card. The colour choice that follows the device is called Auto, as in Settings.
2. What's New is one update at a time: its date, then short groups of points, each with a bold lead that links to the thing. See All Updates shows the older ones. This replaces the thin line and the Latest badge.
3. (Replaced by N100: progress is now a question in the Filter menu, and the sections show it.) The Library's progress choices (All, In Progress, Not Started, Finished) are always in view with their counts; subject and source are in one menu, and sort in another, each named for what it is set to. An empty Library shows no controls.
4. Create's first page no longer has a field. It reverses the mockup choice of the same day: the owner had asked for the pop-up as it was.

## N98. One tab library, and the lesson tab leaves by itself (owner, 2026-12-19)

The owner: tabs should be "an extremely good library to use, way less buggy", and on leaving a lesson "it shouldn't wait for you to click the X button. It should automatically just retract".

1. Every row of tabs in Syntax is `src/site/ui/tabs` ([tabs.md](blueprints/tabs.md)): one pill that is never measured at rest and moves on one clock. `CapsuleControl` is a pointer to it.
2. The lesson's tab in the bar slides shut by itself when the learner leaves the lesson. The X, the saved open lesson (`syntax.frame.open-lesson.v1`) and the phone's lesson bubble are gone.
3. Going straight from one course to another turns the tab into the new one, and every edge case is listed in the blueprint. `scripts/check-tabs.mjs` drives them in a browser.

Rejected: framer's shared layout (it measures on every change); a measured pill (it jumped on resize); CSS anchor positioning (not in every browser yet); keeping the bubble until it is closed (the owner asked for it to go by itself).

## N99. Community is a website of its own, and Syntax takes lessons from it with an arrival screen (owner, 2026-12-19)

The owner: "the dedicated open syntax community should be its own page ... It's not a sub UI that's hard to access. It's a separate whole page that when you click download ... it'll show like a cool animation, and it adds it to the account." This replaces N94 item 1 (`#/community` inside Syntax's bar).

1. One build makes two pages: Syntax (`index.html`) and Syntax Community (`community.html`), each finding the other beside it unless a build names their addresses ([community-website.md](blueprints/community-website.md)).
2. The website's main key is Add to Syntax. It opens Syntax in its own named tab at `#/get/lesson/<id>` (or a bundle), and Syntax adds it there, showing it drop into its place in the Library, then Start and See Your Library.
3. Inside Syntax, Community stays as the Community tab of Settings, adding straight to the Library, with Open Community. The menu's Community opens the website. Old `#/community` addresses open the tab.
4. The `syntax-community` repository will publish the website once the public Syntax has the arrival screen; until then Add would lead to a page the original app does not have.

Rejected: the website writing to the Library itself (it works only on a shared address and the account never hears of it); keeping Community inside Syntax's bar (the owner asked for a separate page).

## N100. The lesson button, and a Library that shows what you are doing (owner, 2026-12-19)

The owner: the cards "are for the accolades", lessons are "3D ... buttons with pixel icons" designed "with Next Up as base"; "it looked better before" (the picture in a window, the darker floor); "the library page shows them all the same no matter if you recently did it"; it "NEEDS REALLY GOOD INTERACTION animations ... with that gray part below"; "WHY IS THERE EVEN A CONTINUE BUTTON YOU CAN JUST CLICK ON IT"; and, after looking at the references, that the layout looked bad.

1. A lesson in the Library and on Community is the lesson button ([lesson-tile.md](blueprints/lesson-tile.md)): a raised key in its colour, its pixel picture in a window, the name and one line on the darker floor. The whole key is pressed; nothing inside it is another button. Collector cards are for Accolades only.
2. Under the pointer or the keyboard the picture comes forward and the floor's line rolls up to the next lesson.
3. The Library stands in sections (Continue, Not Started, Finished), the lessons you are doing two columns wide and first, on one set of columns edge to edge. On a phone Continue is a row you swipe along.
4. Progress is a question in the Filter menu; the bar is one row.

Rejected: collector cards in the Library; a Continue pill inside the key; the object on a wall with no window; rows of different sizes that do not line up.


## N101. One data layer, ready for the MCP (owner, 2026-12-19)

The owner: "re-architecture the code base, make it a lot better. Because we are almost ready for the MCP ... make the overall architecture of the code base much simpler", "using T3 code as the ultimate reference". The map of today's saved data is [arch/MAP.md](arch/MAP.md), the plan [arch/PLAN.md](arch/PLAN.md), the council [arch/COUNCIL.md](arch/COUNCIL.md).

1. The course server's actions are written once as data (`packages/course/src/actions.ts`, imported as `@syntax-platform/course/actions`): name, one line, the least role, the input schema, the answer shape, the error codes. `edit_course` takes the real list of edits from `listOps()`. The MCP's tools will be these actions.
2. The server runs every one of them through one door (`server/src/door.ts`), which checks the input and the caller's role and answers with a code from one short list beside today's sentence. The HTTP routes for them are one line each.
3. The website has one client for the course server (`src/site/core/server.ts`), typed by the same actions.
4. Every key Syntax saves in the browser is named once in `src/site/core/storage/saved.ts` with its group (learning, settings, screen, device). The demo and Delete Everything are worked out from it. A test fails on a key that is not in it. A learning key is never taken out of it.
5. Syntax's starter course is a course file like the others.

Why: the MCP needs a list of tools with schemas and clear errors, and today that list exists nowhere; the server's checks are split between routes and functions; two website clients describe the server's answers by hand; three lists of saved keys disagree and the demo leaves some of the person's data unprotected. This is T3 Code's idea of one package of contracts and one service per action that every transport calls, in Syntax's own code.

Rejected: a new contracts package (its own build and CI for one file); checking input inside each of the server's functions (no list for the MCP); generating every route from actions (the website-only routes gain nothing); storing a course only as its document (breaks a tab on the previous build, COUNCIL seat 7); a local database such as IndexedDB with Dexie (every key would move, with a one-way migration, for room not yet needed); moving progress from Clerk to the course server now (needs the server hosted first; next after hosting); folding the two copies of "last opened" and "finished" now (changes Home and Profile while their screens are being remade).

The council was five seats written by the lead, not five independent critics, because the owner limited the team to one Claude and Gemini Neon had no quota that day. An independent council on the revised plan is owed ([arch/BOARD.md](arch/BOARD.md)).

## N102. Community shows every lesson once, and Profile's switch sits in its head (owner, 2026-12-19)

N101 is kept for the data layer's plan, which another agent is writing.

The owner, on Community: "It's hard to see what you've already added. It's not easy to see all courses ... look at more references to simplify and improve the flow." On Profile: the tabs do not "fit in with the UI so much. Maybe we can just ... move it up into the row".

1. Discover is Featured, Bundles, then All Lessons: every lesson once, each with Added on its picture when it is in the Library. Inside Syntax a switch over the list, All, To Add and Added with their counts, shows what you have in one press, as app stores and Modrinth mark what is installed on every result. New and Makers left Discover (Newest First is a sort; Makers is its own place). On a phone the bundles on Discover are a row you swipe along.
2. Profile has one row under its head: the switch between Overview and Statistics on the left, Edit Profile and Account on the right (on a phone, only their signs, so the row fits). The row stays under the site bar while the page scrolls, as the tabs did. The owner turned down the first try, the switch tucked into the head under the keys.

Rejected: Lessons to Add and In Your Library as two sections (the same lesson in two or three places, and what you have at the very bottom); the switch inside the head, not sticking (the owner: it did not look its best, and the sticking must stay).

## N103. A wait looks like the page that is coming (owner, 2026-12-19)

The owner asked for loading that is massively better and super smooth. Every wait, from starting Syntax to a page loading its file, now shows the shape of the page that is coming at its real sizes, appears only after 120ms, carries one soft sweep, and the page then settles in: its parts rise into place one after another and on a phone the tab bar slides up, while the bar stays exactly still. A first try faded the start-up screen out above the page; the owner saw it snap, so it was replaced the same day. `plan/blueprints/loading.md`.

Rejected: a spinner or logo (says nothing about what is coming, and the page jumps); the old pulse on every block (reads as flicker, and its shapes no longer matched the pages).

## N104. On a phone your picture opens the one menu (owner, 2026-12-19)

The owner: merge the menu button and the profile button on a phone. The top bar keeps the mark, search and your picture; the picture opens the site menu's sheet, which now begins with you (or Sign In) and ends with Leave the Demo or Sign Out. Profile is one press further than before (the card at the top of the sheet), which the owner accepted for a freer bar and one place for everything. On a desk nothing changes: the menu button and the profile menu stay apart, and Settings is in the profile menu only. `plan/design/profile-menu.md`.

Rejected: keeping both buttons (two round buttons side by side that each open part of the same things); the picture going straight to Profile with the menu moved elsewhere (nowhere on the phone has room for it).

## N105. In the phone menu you come first and Create is a row (owner, 2026-12-19)

The owner: opening Profile from the phone menu must be prominent, and Create a little less so. The sheet now starts with a large card for you (a 60px picture, your name, your progress, and a round arrow) that opens Profile. Then the four place tiles, then one list that starts with Create, as an ordinary row with the three AIs small at its end, followed by Settings and the rest. Your preferences and Leave the Demo come last. Replaces the raised Create key of 2026-12-13 (`plan/blueprints/web-s1-frame.md`, "Create on a phone"). See N104.

Rejected: keeping the raised Create key under the card (two raised things at the top compete); Create as a fifth tile (the tiles are places to go, Create is something you do).

## N106. A course has one picture, its pixel picture, everywhere (owner, 2026-12-19)

The owner: Home showed courses with the old pictures while the Library had the pixel ones, which means two systems where there should be one. There were three: the pixel scenes (`pixelCards/`), three.js renders saved as files (`course/pictures.tsx`, `public/course-art/`), and drawn line icons inside `CourseCover`. Now there is one. Every place draws a course from `sceneForLesson` and `PixelSceneCanvas`, in three forms: `LessonTile` (the raised key: the Library, Community, and Home's Your Lessons), `LessonPicture` (the picture in its window: details, the course page's cover), and `LessonObject` (the object on nothing: Home's lead and first step, a class). `CourseCover` keeps its job, a flat picture with a tick and progress for rows and small places (Search, Settings, Due, Welcome), and now draws the same pixel picture. The renders, their files and the drawn icons are deleted. The course card at the end of a course shows the picture tall.

Home's Your Lessons are raised keys like the Library's, so the lead is no longer the only raised thing on Home; it is still the largest. Pictures on Home stand still, as the lead's object did (2026-12-13).

Rejected: keeping the renders for the larger places (two looks for one course); giving each place its own small picture component (the reason there were three systems).

## N107. On a phone Settings is its own gear in the bar (owner, 2026-12-19)

The owner: since the menu became your profile menu, Settings should be easier to reach: its own button, with a good animation like the old menu button's. The phone's top bar is now the mark, Search, a gear, and your picture. The gear opens Settings; in Settings the same gear stays in the same place on a plate of ink, with your picture still beside it, and pressing it goes back, as the menu button once turned into a cross. Crossing over, the gear turns a third of a circle into place and the plate grows in or falls away (transform and opacity only, still under reduced motion). Settings left the phone menu, which also dropped Home and Library (the tab bar has them), so its two tiles are Community and What's New, wide enough for their names. `src/site/frame/PhoneSettingsButton.tsx`, `plan/design/profile-menu.md`. Changes N104's phone menu.

Rejected: Settings only in the menu (two presses, and the owner asked for one); the gear going to the far right in Settings (it would jump, and read as a second button).

## N108. School and the drawing space are put away in `src/site/deprecated/` (owner, 2026-12-19)

The owner: put the old School and Canvas code in a deprecated folder, to clean up the code's organisation, since neither will be used for a while. `src/site/school/` mixed School with the Accolades, which are live, so the Accolades moved to `src/site/accolades/` and the rest to `src/site/deprecated/school/`. `src/site/canvas/` (the drawing space and Connect an AI, used by nothing else) moved to `src/site/deprecated/canvas/`, with their tests. `src/site/student/` stays: the Library, Community and Welcome read its demo teachers and its store. Live code may import from `deprecated/` only behind a switch that is off; the folder's README says so.

Rejected: deleting them (the owner expects them back); moving `student/` too (live screens would then depend on deprecated code).

## N110. One on/off control, in ink (2026-12-19)

The menu drew Sounds and Show Sema as On/Off capsules while Settings drew a blue switch: two looks for one job, and the blue switch broke RULES.md rule 1 (the accent is never a fill). Now there is one: the shared `Switch` (`ui/action`), on in ink, larger on a phone. In a menu the whole row is the button (`menuitemcheckbox`) and the switch inside only shows the state. N109 is left to the performance work.

Rejected: On/Off capsules everywhere (twice as wide, and a list of them reads as a form); keeping the blue (rule 1).


## N111. Your picture is your choice, Sema by default, decided in one place (owner, 2026-12-19)

The owner: "sema as a profile icon the code quality is bad because only demo uses it ... sema as a profile option should be a customization option on profile". Five places (the desk bar, the phone bar, the phone menu, Profile's head, the account window) each decided the picture themselves, with different rules: a photo always won, then Sema if Show Sema was on, then an initial. A signed-in account always has a photo from sign-in, so only the demo ever showed Sema.

Now `src/site/profile/profilePicture.ts` decides it for all five: your Sema, unless you chose Your Photo in Edit Profile and the account has one. The choice is a field of the saved profile card (`syntax.profile.v1`); a card saved before it reads as Sema. The initial letter is gone, and Show Sema no longer changes the picture: it is about Sema appearing as a companion on pages, not about who you are.

Also: in a round frame Sema is fitted by its shape's widest point, so a star's points no longer touch or cross the frame.

Rejected: the photo by default (every signed-in person would look different from the demo the owner judges, and Sema is Syntax's face); keeping the initial as a third choice (one more idea for nothing a photo or Sema does not already do).

## N109. Faster loading and calmer pages, with nothing looking different (owner, 2026-12-19)

The owner asked for the site to load and move far more smoothly, above all on a phone, with no compromise on how it looks. Measured on a production build at 390x844 with the CPU slowed 4x and a slow mobile network ([blueprints/performance.md](blueprints/performance.md)): the first screen is mostly bytes; every visit also downloaded Create's 1.8 MB maths engine in its first quiet moment; a page sitting still kept half the slowed main thread busy drawing canvases; and loading had three visible jumps. Changed: only the pages people open next are preloaded, and Create loads as its pop-up opens; the Home board uses the light motion component; a box in a pixel picture is no longer painted under its own nearer layers (every scene's pixels proven unchanged); a pixel picture never takes turns faster than the one being looked at; the Profile orbit stops off screen and while hidden; a visit that starts on Profile, Settings or a lesson fetches that page's file at once, and for Profile and Settings the start-up screen waits for it; the phone's start-up bar has the gear; Profile's first tab and the Library's first covers arrive once instead of twice; type checks are incremental. Extends N41.

Rejected: lowering Sema's or the pictures' frame rate when several are on screen (changes the tuned motion); loading the sheet and notice libraries on first open (touches every pop-up for 4% of the first download); turning off the build's compressed-size report (a third of a second); `content-visibility` on the Library's covers (guessed heights make the page jump). Left for its own blueprint: shipping each course's outline first and its pages with the lesson (46 KB of the first download, N101).

## N113. The Library's one tool row, Official Only, and raised keys in every empty state (owner, 2026-12-19)

N112 is kept for the Sema agent.

The owner: "Make like a little check mark button on library that only shows official. Make the official ones have the check mark like it's supposed to. Why is browse all kind of looks weird on library? ... Make it on the same line as the filter stuff. ... the empty or like error states ... aren't using the 3D buttons", and of the bar's search on the Library, "undo that ... why is it disappearing?"

1. The Library's search, filter, sort, Official Only and Browse All are one row. On a phone the four are round buttons. With no lessons the row is gone, so the empty state's Browse All is the only one.
2. Official Only is the "From Syntax" filter as a switch. It stays on while such lessons exist, even when they are all there is.
3. Every lesson Syntax made carries the check after its name, on Home, the Library, Community and Profile, from one `OfficialMark` (`src/site/components/OfficialMark.tsx`).
4. `StateBlock` draws raised keys only: the way forward in ink, a second one quiet. Its actions no longer name a look.
5. The bar's search stays on the Library (it was faded away there since the page has its own field).

Rejected: Official as a fourth group inside the filter menu only (the owner asked for one press); Browse All kept in the page's head (the owner found it out of place).

## N112. One look for your Sema everywhere, and a solid Sema whose eyes stay a pair (owner, 2026-12-19)

The owner: Sema's eyes "look weird" on Profile, Home "isn't using what I have configured in settings", and Sema "doesn't look as 3D or good" as the best learning products' characters. [design/sema.md](design/sema.md) has the whole account.

- **One source for the learner's look.** The shape, tail and resting face chosen in Settings ride one context (`src/site/sema/semaLook.tsx`), and `Sema` fills whatever a place does not give. Home and onboarding no longer draw their own round Sema, and the shape and face are no longer handed through the frame, the menus and Profile as props. A maker with no picture shows Syntax's own Sema.
- **The eyes share one perspective.** A turned head no longer draws its far eye narrower: on a pixel grid that made two different eyes. The expression's own shapes stay. After seeing it, the owner said the eyes' "white, then black in middle, and white" still looked "horrifying": each eye now has one shine at most, always surrounded by dark, and small eyes are solid dark.
- **Lit as one solid body.** The light leans halfway toward a ball's, with one shine; the rim and ground light are unbroken seams inside the edge instead of loose dots and a purple band; tiny faces have no blush; a whole Sema breathes.

Kept from N28 and N36, item 9: the six tones, true pixel art, nothing smoothed. The product study could not be watched (its machine had no model capacity during this work), so nothing comes from it; that comparison is still owed.

Rejected: a learner-chosen skin colour (Settings never offered one, and it is a new choice, not a fix); a Sema that always looks straight ahead (it loses the life of the glances); more tones for softer shading (the owner rejected it twice, N28); eyes forced identical (suspicious and curious need two different eyes); the 3D Sema of `feat/sema-3d` everywhere (a large download on every page for a look the owner has not chosen).

## N114. The official check sits on the quiet line, and small layout repairs (owner's bug sweep, 2026-12-19)

Extends N113. The check stood after a lesson's name and took the name's room, so names were cut on Home, Profile and Community. It now leads the quiet line under the name, everywhere a lesson or a bundle is drawn, and a lesson with the check no longer also says "by Syntax". Only what Syntax made has it: a bundle by anybody else never does. In Settings, Open Community moved from a row of its own into the search's row. On a phone a raised key among round buttons is round. Add Tools or Files has one way back on a phone, the bar's arrow, and it leads to Your Courses. The line "Auto follows your device" is gone.

Rejected: a smaller check after the name (it still pushes a long name to a third line); dropping the check on small tiles (the owner asked for it on the official ones).

## N118. Sema's face goes back to the engine's turning face (owner, 2026-12-19)

A remade face (one fixed layout of eyes, mouth and cheeks stamped on the head, at about 24 art pixels at every size) was merged and shown to the owner, who judged it worse: "terrible buggy and cursed it got worse doesnt follow cursor on profile streching mouth looks werid", and asked that the work follow the original bloub library Sema is built on. Side by side on Profile the cause was plain: the stamped face no longer turned with the head toward the pointer, because the remake had deleted the engine's eye fitting and its 3D face. Sema's code is back to N112 with the one shine fix. Any change to Sema's face from here keeps the bloub way: eyes and mouth are shapes on the head's sphere, placed by the engine's gaze each frame, never a stamp.

Rejected: keeping the stamp and moving it with the gaze (that is a second face model beside the engine's).

## N116. The data layer's second pass: dead shapes gone, small answers for an AI (orchestrator, for the owner, 2026-12-19)

Extends N101. The owner: "massively improve, fix like a lot of dead code we shouldn't have supported, getting this ready because it's almost time for the MCP", and "why do we need to have old code in the codebase at all". The whole account, with what was measured, is [blueprints/data-second-pass.md](blueprints/data-second-pass.md); the MCP that follows is [arch/MCP.md](arch/MCP.md).

1. **An older saved shape is read only if a build people opened wrote it** (the live sites, a pull request preview, the owner's link), checked with `git log -S`. Those readers stay, each loaded by `olderShapes.test.ts`; shapes no served build wrote go.
2. **When a course was last opened lives in its progress only**, not also in Home's record. The diary of finished days has one reader. Which lessons are finished (progress) and on which days (the diary) stay two facts, because the diary is cut short to fit the account's 8 KB.
3. **A course file is read only by the course core.** The original's extension format, which no build of the rebuild wrote, is refused like any other file that is not a Syntax course (the owner: "just refuse it ... like any other unsupported file"). Syntax's own course is one record however it is added, and reads the current file.
4. **What an AI reads is small.** `list_kinds` is a line each (3 KB instead of 82 KB) and `read_kind` gives one kind whole; a change answers its version and the change, not the whole course; a course that leaves out `schemaVersion` and `kind` is read as meaning them, with a note; "the course changed" names the action to read it again.

Rejected: moving every older-shape reader into one file (lines move, no idea goes; the test keeps them together instead); one home for "finished" (the account's 8 KB cannot hold every finished day); shipping course outlines first now (every screen is promised a whole course at once, so it is its own change, designed in the blueprint); a `detail` flag on `list_kinds` instead of `read_kind` (one action with two answer shapes); wiring Home's roll after a finished lesson, which has not played since 2026-12-07 (a change a person sees, so it is the owner's).

## N119. Sema to the touch: still at rest, one mood while carried, and a page that scrolls past it (owner, 2026-12-19)

The owner asked for Sema to feel right to touch and drag: cute, never cursed, never jittery. Filmed frame by frame, seven causes were found and fixed ([design/sema-touch.md](design/sema-touch.md) has each one): the body's sub-pixel float flipped single pixels at rest; the look was aimed 25 times a second, so the eyes surged; a press showed nothing; the face changed mood with distance and time while dragged, ending angry; a pull smeared the mouth; every Sema blocked a phone's scrolling; and a finger was stared at after it lifted. Now a press squishes at once, a drag is one delighted mood, a release bounces back happy, the eyes are aimed every frame as bloub aims them, and a swipe that starts on Sema scrolls the page unless the finger rested or moved sideways first. The face is still the engine's turning face (N118); nothing here draws the face differently.

Rejected: keeping the drag moods and only slowing their changes (the owner asked for cute, and angry at being held is not); blocking scroll on interactive Semas only (Home, Profile and Settings all put an interactive Sema in a scrolling page); a long press to grab (it makes every drag wait half a second); removing the gaze cells' return lock (it is what stops eye flicker on small heads, and a steady sweep showed no harm from it).

## N120. Agentation is removed (owner, 2026-12-19)

The owner: "remove agentation completely, that's my decision, it's messing up the bottom tab nav". The feedback toolbar stood beside the phone's tabs on Dev, Beta and local builds, so the bar kept a fixed 56px gap for it, whether or not it was there, and Home and every page kept spare room for it on a desk. The package, its overlay, the gap and the spare room are gone, so those builds are laid out exactly as the public site is, and the tabs take the full width to the page's gutters. Ends N44.

What Dev still needs has its own way in. The States panel opens from a States row in the menu, beside Logs, and with Ctrl and the full stop where there is no menu (sign-in, onboarding, a lesson). Report a Problem and Logs were in the menu already.

Rejected: keeping it on a desk only (the owner said completely); another floating button for States (nothing floats over a page).

## N121. The phone's tabs answer the finger, and keep their look (owner, 2026-12-19)

The owner turned down a smaller raised bar ("doesn't use up the full space, the old one looks better"), then: "the tab nav is already good, just massively improve the micro stuff, make the tab switch much better, more dynamic and less buggy". So nothing about how the bar looks at rest has changed. Filmed frame by frame, the old switch had four faults: the pill stood still until the new page was built, the page sliding in made the whole screen wider so the bar stretched and snapped back, an empty page flashed between two tabs, and the tab's picture jumped. Now the pill sets off as the finger lands and can be dragged along the bar, stretches on its way, the pictures melt, and the page slides in already half seen ([blueprints/tabs.md](blueprints/tabs.md)). The page's fade and slide stay, as N45 asks: the slide is longer, 28px.

Extensions have a place beside the tabs (`frame.phone-nav.end@1`), and the tabs make room for it by themselves. The lesson's keypad shared the class `sx-slot` with every place an extension can add to, and its box leaked onto them once a lesson had been opened; the keypad's is now `sx-keypad-slot`.

The owner named Atsumaru as a reference and asked that its code be looked at. It was studied running and read: a bar across nearly the whole width, equal shares, the tab you are on told by a solid, brighter picture, and tabs that come and go with who is signed in. Nothing of it is copied. Its bar does not animate a switch; that part is Syntax's own.

Rejected: a small centred capsule; showing both pages at once for a cross-fade (two full pages of live pictures drawn together on an old phone); see-through blur (N41).

## N117. A page that fits stays still, and Home gives way before it scrolls (owner, 2026-12-19)

The owner: "on library there's no lessons yet, but for some reason I can scroll the page, and home page is supposed to fit on the screen". In iPhone Safari on the iPhone XR simulator, with real touches, Home for a new account and the empty Library were measured: neither can scroll (0 px), but a finger dragging up pulled the whole screen 110 px, the top bar and the tabs with it, and let it spring back. That is Safari's pull at the end of a page, and it happens even on a page with nothing to scroll. Now a page that fits is marked (`data-fits`, `useStillPage.ts`) and the pull is off there only (`overscroll-behavior-y: none`); under the same drag nothing moves. A long page keeps its scroll, Safari's bars still tuck away, and pulling down from its top still reloads it. All three were checked in the simulator.

Home cut words on an iPhone XR (the big card's "Lesson 3 of 4" and its steps, and a small card's second line), and between 640 and 959px wide its Your Lessons row was squashed until the plus ran into the words above it. The owner: "resize to a point until it just scrolls to prevent clipping". So Home now gives way down to the least its cards can stand in, the pictures first, and below that it scrolls. This refines N87 ("it's not supposed to scroll"): it still does not scroll on an XR with Safari's bars showing, nor on any desk `scripts/check-home-fits.mjs` opens. The check now looks inside every card for anything cut and also opens low windows, where scrolling is allowed and cutting is not ([blueprints/home-board.md](blueprints/home-board.md)). The desk's own measure, `--u`, from 960px, is unchanged, apart from the small pictures giving way to 48px (they cut their names by 3px with the bottom row pulled to its least).

Rejected: shrinking the words or clamping names to fewer lines (words are what a card is for); turning the pull off on every page (it would take pull to refresh away from long pages); stopping touches with script (it would fight Safari and the sheets' swipe down).

The decisions that still bind, each in a few lines, with its number. A new decision goes at the bottom with the date, what was decided, why, and what was rejected. When one replaces another, both say so.

The full text of every decision up to N115, with the owner's words, the reasons and what was rejected, is in the git history of this file and in the planning folder (`../syntax-next-planning/plan-archive-2026-12-19/DECISIONS.md`). A number missing below was replaced or finished; the list at the end says by what.

## How we work

- **N1. `next` is a rebuild** that began at the tag `baseline-original`. `main` and the live sites are left alone until `next` replaces them.
- **N2. The four earlier extension systems are evidence only**, never a starting point.
- **N3, N22. Understand, design, prove, build**, inside each piece of work, with a throwaway trial early (`trial/` branches never enter `next`). The owner sees a real thing early and often, and what runs is judged before what is written. Councils have a size and a stop: about twenty seats for what is costly to undo, five otherwise, two rounds at most, a finding is serious only if it shows its case. PROCESS.md has the method.
- **N4. The plan lives in `plan/`.** Private material, raw owner messages and working notes live in the planning folder beside the checkout.
- **N5. Private material never enters a repository.** The owner's captures guide layout, hierarchy, spacing and states only.
- **N6, N35, N36 item 8, N38.** The owner sets how many agents run at once (STATE.md gives today's). One model plans and writes kept code; a faster one does research, ideas and testing, and a second agent checks its reports.
- **N9. The repository's public face** (READMEs, issue pages, agent instructions) uses a slot only when the core work is waiting.
- **N16, N19, N23, N24, N25. Every ready pull request into `next` is reviewed** by the review service on the owner's always-on machine, against `REVIEW.md` read from `next`. Only pull requests from this repository, posting as a read-only account, at most two reviews per pull request, a probe of the sealed reviewer before each review, and no stored token. No bought stars. `plan/blueprints/review-service.md` has the design.
- **N17. VISION.md is the shared picture** and wins over a single remark. The owner's words are read for what they were after.
- **N18, N20. Every line is planned, reviewed and proved.** Every part of all code (product, scripts, services, workflows) has a blueprint. A part others build on has it merged first; a leaf part has it in the same pull request.
- **N21. One instruction file for agents**, `AGENTS.md`, loaded by `CLAUDE.md`. Skills point at PROCESS.md and REVIEW.md and never restate them.
- **N26. A look counts only if it could see.** A judgement of how something looks names its pictures and comes from a tool that proved in the same call that it saw them (PROCESS.md section 7).
- **N30. The orchestrator writes no tooling** and does no analysis an agent can be briefed to do. Research the next step depends on always has an agent.
- **N36 item 18. Agents write for the owner** in plain words: what a person would see, no inside names.
- **N76. Before any merge:** checks green on the exact commit; every screen it touches looked at in Chromium and Firefox, light and dark, desk and phone; every button pressed; a second agent's review. Lessons further along a course stay locked until the one before is finished.
- **N72 item 3. A change that takes away a screen the owner approved** is never merged on a helper's word.

## What ships

- **N10. Only our own work or openly licensed work ships**, with its notice kept (THIRD-PARTY-NOTICES.md). The original's fonts, catalogue, captured lesson text, sounds and animations do not carry forward.
- **N11, N32, N36 item 12, N83. The product study** is a private comparative study of one leading learning product. Its findings, in our own words, may shape Syntax. A piece of its own rebuilt code may be a first draft only after its origin check, with the study's commit, its code origin list entry and the checking agent's thread in the blueprint. The other company's code, stylesheets, text, pictures, sounds, fonts and name never come in. Agents designing Syntax may open the study and look at it running, never read its code.
- **N31, N36 item 4.** The product study is the bar for the lesson page, its components and a course's own page. The website's own screens are judged against the rules of the look.
- **N12, N13, N36 item 5. Nothing the owner tuned may get worse**, proved against the original side by side. The code is written fresh. The lesson page is the exception: it is rebuilt to a higher bar, keeping only the graph with its slider.
- **N39, N42.** The original's app and its leftover documents are not on `next`; they stay on `main` and at `baseline-original`.
- **N43.** Issue forms live in the organisation's `.github` repository; security problems go through private vulnerability reporting.
- **N115. The website, docs and addresses.** The landing page and changelog are a small Astro app in `website/` and the docs are blume from `docs/`, both adapted from T3 Code's MIT website code. The changelog is the app's What's New list. One setting, `ADDRESS` in `address.ts`, decides every address: a path keeps the app in `<path>app/`, a bare domain puts it on `app.<domain>`. When a domain comes, the old address keeps serving and hands saved progress over (docs/running/addresses.md). Rejected: a landing page inside the React app; setting the custom domain on this repository's Pages.

## Speed and motion

- **N41. Smooth before fast.** Animate only `transform` and `opacity`; nothing loops off screen; no backdrop blur over scrolling content; no layout reads in scroll handlers or animation loops; a change to a page shows a scroll trace at 4x CPU slowdown.
- **N45. Speed never removes motion the owner can see.** A speed change that stops, shortens or removes visible motion needs the owner's yes first.
- **N44.** Agentation keeps feedback per page.
- **N103. A wait looks like the page that is coming**, appears only after 120ms, and the page settles in.
- **N109. Faster loading with nothing looking different** (`plan/blueprints/performance.md`).

## The course system

- **N55. The lesson is the graph that was designed**, with its slider. Replaces N49 to N54.
- **N56.** The course page and the lesson screen follow the original's, driven by course data, under Syntax's names; the original's content does not come back.
- **N57, N60, N101. One course core** (`packages/course`): the course document, one store, named checked edits and a registry of views. Every change to a course, from any door, is one of those edits. The server's actions are written once (`packages/course/src/actions.ts`), run through one door (`server/src/door.ts`), and the app calls them with one client (`src/site/core/server.ts`). The MCP's tools are those actions. Progress lives in its own store, never in the course document.
- **N58. A course file ends in `.syntax`**; `.syntaxcourse` and `.json` still open.
- **N61, N62.** Course work only: a feature stays if it can serve authors or learners once reshaped, the rest is cut. The course core lives in this repository.
- **N64. The server** is one small Node service in `server/`: Hono, Postgres through drizzle, PGlite in tests, Syntax's Clerk only. Learners download none of the editor's code. Doop's code is never copied, only its ideas (`plan/research/editor/doop-server.md`).
- **N67. One lesson loop.** Every kind of page plugs into the same loop: one thing to do, Check, the answer with the reason, Continue, and a missed page comes back near the end. A kind supplies only how it is drawn and how it is judged.
- **N70.** The site reads a course only as the course core's document. An edited lesson keeps the place of every page that did not change.
- **N71, N73, N78 item 3.** A course's lessons have four layouts; only the Map is switched on today (`COURSE_LAYOUT_CHOICE_OPEN`), and a learner's saved choice is kept. A column of stops swaying side to side is rejected. Lesson pictures are placeholders for pixel art. The course page shows no Sema.
- **N74. Create shows how to connect an AI** and writes no message to paste. The connect link is `VITE_SYNTAX_CONNECT_URL`; with none set, the step says it is not switched on.
- **N81. Only a person publishes.** The server refuses publishing from every AI and command line token. Learners only get numbered releases.
- **N82. A preview link on every pull request**, from GitHub Pages at `pr-<number>/` (`plan/blueprints/pr-preview.md`).

## The website's screens

- **N46, N47, N48. Signing in.** Sign In lives on Profile, prominent, and in the Sign In window (Sign In and Sign Up tabs with Clerk's form inside, and Demo on the Dev site). Signed out, the profile button is a grey outline with an accent dot.
- **N68. A tab is where you are.** The address alone decides which tab is lit.
- **N75. Nothing in the top bar jumps.** The Create button never changes size; search rests as a round button.
- **N77 item 2. Words on colour read easily**: small text at least 4.5 to 1.
- **N78, N88, N95. Home is the Board**, the same for a new account, kept in shape at every window height, and the learner can move, resize and put away its cards (`syntax.home.layout.v1`). Nothing is ever left blank.
- **N79. Every icon button is one round piece of glass** (`IconButton`), and a press moves nothing.
- **N80. The Profile planets only turn.** Nothing on the orbit is grabbed; pointing at a planet greys out nothing.
- **N85. A lesson draws with the site's own colours**, read from the site's tokens.
- **N86. One page shape:** every screen uses `Page` from `src/site/ui/page` (`plan/blueprints/page-layout.md`). One raised key per screen.
- **N87, N108. School and classes are put away.** One switch, `schoolIsOn()` (`VITE_SYNTAX_SCHOOL=1`); saved schools and classes are never rewritten. The code is in `src/site/deprecated/`. Onboarding is three screens.
- **N89, N92, N94, N99, N102. Community** is a website of its own (`community.html`) that adds lessons to Syntax through an arrival screen (`#/get/lesson/<id>`), and a tab of Settings inside Syntax. It is the one way to add a lesson. Every lesson shows once, marked Added when it is in the Library.
- **N90, N97. What's New** opens once on Home after each update, one update at a time; its list is `src/site/whatsNew/changes.ts`.
- **N91. Folders are named for what they hold**, and code nothing uses is deleted.
- **N93. Every pop-up closes with a swipe down on a phone**: use `Sheet`, `MenuPanel`, `Dialog` or `ConfirmDialog`. `popups-swipe.test.ts` fails otherwise.
- **N96. Profile** has a head on every tab (banner with the orbit, picture, name, badges), Edit Profile kept on the device (`syntax.profile.v1`), and no figure said twice.
- **N98. One tab library** (`src/site/ui/tabs`, `plan/blueprints/tabs.md`); the lesson's tab leaves by itself.
- **N100, N113, N114. A lesson is a raised button** with its pixel picture. The Library stands in sections (Continue, Not Started, Finished) with one tool row and Official Only. The official check leads the quiet line under a name.
- **N104, N105, N107. On a phone** your picture opens the one menu, which starts with a large card for you; Create is a row; Settings is its own gear in the bar.
- **N106. A course has one picture**, its pixel picture, everywhere.
- **N110. One on/off control**, the shared `Switch`, on in ink.
- **N111. Your picture is your choice, Sema by default**, decided in `src/site/profile/profilePicture.ts`.

## Sema

- **N28, N36 item 9, N112. Sema** is kept and polished, as true pixel art, cute and reading as a semicolon. One source for the learner's look (`semaLook.tsx`); the eyes stay a pair; lit as one solid body. Each new version is compared blind with the one it replaces. `plan/design/sema.md` has the account.

## Replaced or finished

N7, N8: by N18 and N22. N14, N15: by N17 and N36. N27, N34: by N28 and N36. N29, N49 to N54: by N55 and N67. N33, N37: by N35, N36 and N38. N40: the extension system's design waits in the archive until that work starts. N59, N63, N65, N66: by N62 and N67 (the old Canvas left the repository; making a course is part of the website). N69: work records of one day. N72 items 1 and 2, N77 item 1: by N78. N84 was never used.
