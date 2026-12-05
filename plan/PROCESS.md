# How the work is done

This is the method for the rebuild. Four earlier attempts did not fail for lack of plans or critics: each had both. They were built in the wrong order, checked by their own builders, and shown to the owner late. Every first look ended in a rejection. So this method puts two things ahead of everything else: the owner sees a real thing early and often, and what is real is judged before what is written.

Usage is unlimited, so depth is never cut to save effort. Only one thing is limited: at most three agents run at the same moment, so the rest wait in a queue. The queue is kept long and the three slots are kept full. Depth is spent on things that run, not on documents about them.

## 0. The owner sees it first

In four attempts the only verdict that held was the owner's, looking at a running thing. So:

- **The reference build.** The original app, unchanged, runs at a private address the owner can open on a desk and on a phone. Every new piece is compared with it side by side. It stays up until the owner has accepted its replacement. It is private because the original holds material that cannot ship (DECISIONS N10).
- **Something new to open, every day the work runs.** A link, the one thing to look at, and what changed since the last one. Research and design are not exempt. The first lines of `STATE.md` give the date of the last new thing the owner could open and what it was. This repository is public, so private addresses are never written in it: they are in `LINKS.md` in the planning folder, and the owner is sent them directly.
- **Shown, not asked.** No reply is needed for work to continue. A reaction from the owner is recorded with its date and link, and it outranks any critic.
- **Only real things.** The reference, real lessons from the real course, real screens, and side-by-side comparisons, each labelled with what is finished and what is not. Never a toy, never a link that needs setup, never a report in place of a link.
- **Two days with nothing new for the owner to open is a stop sign** (section 10).

## The principle

Nothing important is decided by one mind in one pass. Every important decision is researched, attempted several ways by independent designers, attacked by a council of critics, proved by experiment, and only then recorded and built. The orchestrator reads everything, checks the claims that matter, and makes the call.

## 1. Research

One agent, one focused question, one report with sources.

- Primary sources only where they exist: official documentation, source code, and the maintainers' own writing. Versions and project status are checked as of today, not from memory.
- Every claim carries a link that was opened or a file and line. Anything unchecked is marked "Unverified".
- A second agent checks the report by re-opening the sources behind the claims a decision is about to rest on, and reports which hold. This runs when a decision is about to depend on the report, not before.
- The orchestrator reads the report and the check before using either.
- Each research question names the trial, slice or decision that needs it. Those the next one depends on come first. The rest fill spare slots.

## 2. Many plans

For any decision that shapes the system or the product, independent designers each write a complete plan without seeing the others. Each is given a different starting stance, so the plans really differ. Stances include: the fewest possible concepts; the most capable possible; closest to the original app; what a small AI model would find easiest; what a learner would never notice; the most boring proven technology; what a named real system would do.

- The shape of the new codebase gets about 50 plans. Each is a sketch of about a page: the packages and layers, where a lesson, a block and an extension live, and what an author writes. A sketch is enough to tell families apart, and fifty complete designs could only be compared by reading, which is the test all four earlier designs passed.
- Other major decisions get 5 to 12.
- Similar plans are grouped into families. The best three families go to trial (section 5). A full written design is produced only for the family that wins.
- For a screen, the plans are rough working versions that can be opened. The owner sees two or three of them before a council sits.

## 3. Councils

A council is about 20 independent critics judging one idea or one finalist. Each critic has a different seat and attacks from that seat only. No critic sees another's verdict.

The seats:

1. A learner on a phone who knows nothing about extensions.
2. A first-time author who has never seen Syntax.
3. A small, cheap AI model asked to build a course with this.
4. A large AI agent doing the same, at speed.
5. The author of a second extension that must work beside the first.
6. The maintainer who must change the core a year from now without breaking anyone.
7. Reliability: what breaks, and what the person sees when it does.
8. Simplicity: what can be deleted, and which concept is one too many.
9. Capability: what an extension still cannot do, and whether that matters.
10. Compatibility across versions and between extensions.
11. Performance on a mid-range phone.
12. Accessibility: keyboard, screen reader, reduced motion.
13. UI craft, judged against the owner's private captures and the written findings of the reference study.
14. Teaching quality: does this produce lessons that actually teach.
15. Testing: can every part be checked automatically.
16. Naming: is every name clear, short and hard to confuse.
17. The vision and the owner's requirements: what does this break.
18. Earlier failures: which mistake from the four attempts does this repeat.
19. A sceptic who argues that we should do nothing, or far less.
20. A newcomer who reads only the documents and reports what they could not follow.

A full council of about twenty is for decisions that are costly to undo: how extensions are loaded and kept from breaking the core, the lesson and block contract, the format of saved data, the layering of the codebase, and the main lesson screen. Other decisions get five seats, chosen for the decision.

Each critic returns the same form: a verdict (keep, change, or reject), the single most serious problem, every other problem ranked, and the evidence for each. The orchestrator tallies the verdicts, reads every serious problem, and decides. A problem raised by one critic with good evidence outweighs twenty verdicts without any.

## 4. Break it until it stops breaking

The chosen design is revised to answer the council, then attacked once more by fresh critics who have not seen it before.

- **A finding is serious only if it comes with a failing case:** the steps a learner, an author or a small AI would take and what goes wrong, or an experiment that fails. Serious findings are fixed, or shown wrong by experiment. The rest are recorded and not acted on.
- **Two rounds at most** on one decision: the finalists, then the revised choice. A critic asked for problems always finds some, and fixing every one adds parts. After the second round, what remains is written down as accepted and the decision is made.
- **Count the ideas.** Each decision records how many things an author must learn, before and after the council. If the number went up, the revision is undone unless it fixed a failing case.

## 5. Prove it

**The first experiment is a trial of the whole path.** One real lesson from the math course, with its graph and a graded answer, runs in new code at a private address beside the reference build. It starts as soon as the research it depends on is in, and does not wait for every report. Up to three candidate shapes are tried this way by different agents, about a day each. A second trial loads the same lesson as an extension through the thinnest possible seam. Trial code is labelled as a trial and thrown away. What it taught goes into the design.

Every assumption the design depends on gets a small experiment before the design is accepted. The experiment's code and output are kept. Small AI models are given the proposed tools and asked to build a lesson; where they struggle, the design changes, not the instructions.

## 6. Every line is planned, reviewed and proved before it is kept

This is a rule of the codebase, not a preference. Nothing is merged because it works. It is merged when it has been shown to be the most organised, simplest and best way to write it. Unlimited help is what makes this affordable, so it is not skipped to save effort.

**The codebase.** Its packages, folders, layers, what may import what, and the naming rules are chosen through sections 2 to 5 and written in `plan/design/` before the first product commit. That folder does not exist until the design milestones produce it.

**A trial may come first.** Before a blueprint is written, the implementer may write a throwaway trial of the part, a few hours at most. A blueprint that has met real code is a better plan than a guess. The trial is deleted, and the blueprint is written from what it taught.

**Each part, before any kept code.** A part is one small unit: a module, a component, a function family, a script, a service or a workflow. Before its code is kept, it gets a blueprint, and the blueprint is reviewed. "Blueprint review" below says when it must also be merged first. A blueprint is one Markdown file at `plan/blueprints/<part>.md`, where `<part>` is the part's own name in lower case with hyphens, for example `plan/blueprints/review-service.md`. Until `plan/design/` exists, a blueprint may only cover tooling, and it says so in its first line. This applies to all code, tooling included (DECISIONS N20). A blueprint states:

- What the part is for, in one sentence, and what it is not for.
- Every file it adds and why that file exists.
- What each file exports: names, types and signatures.
- The order of things inside each file.
- The key lines: the algorithm in plain steps, the data shapes, the edge cases and what happens in each.
- What it depends on, and what may depend on it.
- How it is tested, and the cases.
- At least two other ways it could have been written, and why this one is simpler or better. Simpler means fewer ideas to hold, not fewer characters.
- What behaviour of the original it must match, and how that will be proved.

A blueprint is small: if it is long, the part is too big and is split. It is concrete: real names, real signatures, real cases. It does not contain the code, because a reviewer must be able to judge the plan without it.

**Blueprint review.** Five seats: simplicity (what can be deleted), naming, the maintainer a year from now, a small AI that must use or change it, and correctness at the edges. Two rounds at most, under the rule in section 4 for what counts as serious. For a part that others build on, the blueprint is reviewed and merged before the kept code. For a leaf part (one screen, one block, one script) the blueprint is the first commit of the same pull request and is read first.

**Writing.** The code follows the blueprint. Where writing it shows the blueprint was wrong, the blueprint is corrected in the same pull request and the change is named in the description, so the two never drift apart.

**Machines hold the layout.** The layering and naming rules are written as lint rules and tests that fail the build. Reviewers do not check by eye what a machine can check.

**Line review.** Every pull request is read line by line against its blueprint by reviewers who did not write it. For each line the question is the same: is this needed, is it in the right place, is it named well, and is there a simpler way to say it. A line nobody can justify is removed. A file with no place in a blueprint is not added.

**The competing attempt.** For a part that others build on, two implementers write it from the same blueprint, independently. The simpler one that passes the same checks is kept, or the best of both. Reading a plan cannot prove a part is the simplest way to write it. Comparing two real versions can.

**The record.** The blueprint stays in the repository as the reason the code is the way it is. When the code changes, the blueprint changes with it.

## 7. Review stages

Every slice passes these in order. The builder never judges its own work.

1. **Done is agreed before code.** Half a page: the screen the owner will open, what they will do there, what they should notice, and the checks an evaluator will run.
2. **Blueprint review**, for code (section 6).
3. **Self-check.** The implementer runs the checks and shows the output.
4. **Evaluation.** An agent that did not write the code uses the running preview as a learner would, on a desk and a phone-sized screen, in light and dark, with the keyboard, and compares it with the reference build side by side. If something the owner tuned looks or behaves worse, the change is reverted, not patched.
5. **Line review**, for code. Every line read against the blueprint: needed, in the right place, named well, and as simple as it can be. Two rounds at most. A finding that says "simpler" shows the simpler version. A finding that says "this could fail" shows the failing case.
6. **The owner is sent the link.**

Once per milestone, not once per piece: a full correctness sweep with a failing test for each bug found, and a fresh-eyes read by an agent with no context.

Every pull request into `next` from a branch in this repository is also reviewed by an AI reviewer once it is ready for review and whenever it is pushed to, so no change goes unread. A pull request does not merge within minutes of opening or without that review.

## 8. The two tracks

- **Core track.** Research, design, proof and build of the product. It always has first claim on the three slots.
- **Polish track.** The repository's public face: readable, attractive READMEs; the issues page with clear, colourful pinned rules and labels; instruction files and skills for AI agents, written after studying how well-run projects write theirs. It uses a slot only when no core work is waiting, queued research included. Tooling for the process itself counts as this track, not as core.

## 9. Keeping state

- Agents save notes to disk as they work, so an interruption costs little.
- The live queue, with what is running, done and next, is kept in the planning folder beside the repository because it changes every few minutes. `plan/STATE.md` holds the summary.
- Decisions go into `plan/DECISIONS.md` when they are made.
- Every lesson learned becomes a check that can fail (a lint rule, a test, a step in the slice check), or is marked "not enforced". A rule that lives only in a document is not relied on.

## 10. Time budgets and stop signs

Without a time limit there is always a better version. So each milestone gets a budget before it starts, in days of running and in agent runs, written in ROADMAP.md. When the budget runs out, the milestone does not get more by default. The orchestrator writes one page (what is done, what is cut, what was learned) and either narrows the scope or changes the approach. Scope is cut. The comparison with the reference build is never cut.

Stop signs. On any of these, new design and review work stops. Half a page is written (what was expected, what happened, which assumption failed), the owner is sent the current state as a link, and one thing changes: the scope, or the approach.

1. Two days with nothing new for the owner to open.
2. The owner asks what there is to see, sends a "do not stop" message, or repeats a correction.
3. A slice or milestone is marked done and the owner has not been sent it.
4. A third review or council round on the same thing.
5. The number of things an author must learn went up after a review.
6. A budget is extended a second time.
7. A slice has no screen.
8. Something the owner tuned is worse beside the reference build.
9. A second way of doing the same thing appears in the code.
10. After the first slice, a week with more plan lines than product lines.
11. Slots go to process tooling or the public face while product work waits.
12. More than three agents are running, or an agent starts helpers.
13. The orchestrator agrees with the owner without stating the strongest fact against.

## 11. The order of slices

A slice is something a learner or an author does from start to finish in the real app, at a private address the owner can open. A slice with no screen is not a slice. It fits in a day or two of running; if it does not, scope is cut, never quality. The real course is in every slice, and the extension seam is in by the second. The design may reorder what follows, within those two rules.

0. The reference build: the unchanged original at a private address.
1. One real lesson of the math course, with its graph and a graded answer, in new code, beside the reference.
2. The same lesson, loaded as an extension through the thinnest possible seam.
3. One unit, with progress saved and picked up where the learner left off.
4. A deliberately broken extension is added, and Syntax carries on.
5. The whole math course, at least as good as the original on a desk and on a phone.
6. A small AI builds a second course in another subject with the tools.
7. Home, Library and managing extensions. Then authoring tools. Then sharing.
