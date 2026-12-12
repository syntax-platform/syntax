# How the work is done

This is the method for the rebuild. Four earlier attempts did not fail for lack of plans or critics: each had both. They were built in the wrong order, checked by their own builders, and shown to the owner late. Every first look ended in a rejection. So this method puts two things ahead of everything else: the owner sees a real thing early and often, and what is real is judged before what is written.

Usage is unlimited, so depth is never cut to save effort. Only one thing is limited: how many agents run at the same moment. The owner sets that count and has raised it more than once (DECISIONS N36, item 8, and N37, item 1), and `STATE.md` gives today's. The rest wait in a queue. The queue is kept long and the slots are kept full. Depth is spent on things that run, not on documents about them.

## 0. The owner sees it first

In four attempts the only verdict that held was the owner's, looking at a running thing. So:

- **The reference build.** The original app, unchanged, runs at a private address the owner can open on a desk and on a phone. Every new piece is compared with it side by side. It stays up until the owner has accepted its replacement. It is private because the original holds material that cannot ship (DECISIONS N10).
- **Something new to open, every day the work runs.** A link, the one thing to look at, and what changed since the last one. A thing that can run inside the conversation the owner is reading is shown there as well as by link, both from the same commit, which the label names (DECISIONS N34). Every milestone in ROADMAP.md names what the owner opens when it is done (DECISIONS N35). Research and design are not exempt: while they run, the new thing is a built screen, a rebuilt component, a Sema preview, or one behaviour of the original shown beside what will replace it. Two days without is the first stop sign in section 10. The first lines of `STATE.md` give the date of the last new thing the owner could open and what it was. This repository is public, so private addresses are never written in it: they are in `LINKS.md` in the planning folder, and the owner is sent them directly.
- **Shown, not asked.** No reply is needed for work to continue. A reaction from the owner is recorded with its date and link, and it outranks any critic.
- **Only real things.** The reference, real lessons from the real course, real screens with real content, Sema, and side-by-side comparisons, each labelled with what is finished and what is not. Never a toy, never a link that needs setup, never a report in place of a link. Work is shown inside the conversation as soon as it can be looked at, labelled as not yet judged and with what is known to be unfinished. Its evaluation follows, and the owner is sent the verdict. Anything called finished has been compared with the reference by an evaluator and looked at by the orchestrator first (N34; N36, item 18).
- **Written so the owner can follow.** The owner reads the agents' own threads and writes to agents directly. An agent's updates say what a person would see, in plain words, with no inside names, and a term is explained in half a sentence the first time. An agent the owner writes to answers them first, does what they ask, and passes their words to the orchestrator (DECISIONS N36, item 18).

## The principle

Nothing important is decided by one mind in one pass. Every important decision is researched, attempted several ways by independent designers, attacked by a council of critics, proved by experiment, and only then recorded and built. The orchestrator reads everything, checks the claims that matter, and makes the call.

## 1. Research

One agent, one focused question, one report with sources.

- Primary sources only where they exist: official documentation, source code, and the maintainers' own writing. Versions and project status are checked as of today, not from memory.
- Every claim carries a link that was opened or a file and line. Anything unchecked is marked "Unverified".
- A second agent checks the report by re-opening the sources behind the claims a decision is about to rest on, and reports which hold. This runs when a decision is about to depend on the report, not before.
- The orchestrator reads the report and the check before using either.
- Research is pulled by need. Each question names the trial, slice or decision that needs it. What the next one depends on comes first, and the rest fills spare slots. While research that the next trial or design depends on is outstanding, at least one slot is on it (DECISIONS N30, N36). A report from the fast model is quick reading: a second agent re-opens its sources before a decision rests on it (DECISIONS N36, item 8).

## 2. Many plans

For any decision that shapes the system or the product, independent designers each write a plan without seeing the others. Each is given a different starting stance, so the plans really differ. Stances include: the fewest possible concepts; the most capable possible; closest to the original app; what a small AI model would find easiest; what a learner would never notice; the most boring proven technology; what a named real system would do.

- The shape of the new codebase gets about 50 plans. Each is a sketch of about a page: the packages and layers, where a lesson, a component and an extension live, and what an author writes. A sketch is enough to tell families apart, and fifty complete designs could only be compared by reading, which is the test all four earlier designs passed. Similar sketches are grouped into families, the best three families go to trial (section 5), and a full written design is produced only for the family that wins.
- Other major decisions get 5 to 12.
- A screen is planned as a text file before it is built (DECISIONS N36, item 2). The file says, in plain English: what the screen is for, who arrives and wanting what, what the eye lands on, the page from top to bottom on a desk and on a phone, every state, the exact words, and what is deliberately left off. Three writers draft it alone, each from a different stance, and an agent that wrote none of them merges the three. Twelve reviewers attack it, each from one of the sixteen seats listed with the screens' method in the planning folder (the screens' own seats, not the council's), and every finding is answered under the rule in section 4. Twelve fresh reviewers attack the revision, and there is no third round. The second round always seats the four the first left out. A builder given only the finished file, the rules of the look and the map of every screen builds the page. An agent that built none of it judges it, and the owner is shown it. Their reaction changes the file and the page together. Every writer and reviewer is given the original and the latest Dev site. The files go in `plan/design/screens/`. A draft page may be shown before its file exists, under section 0. Only the page built from the finished file counts toward a milestone's check. The lesson page is exempt from this method: its design is taken from the bar the product study sets, judged against the study's standard and put before a full council (section 3). A course's own page is not exempt.

## 3. Councils

A council is a set of independent critics judging one idea or one finalist. Each critic has a different seat and attacks from that seat only. No critic sees another's verdict.

The seats:

1. A learner on a phone who knows nothing about extensions.
2. A first-time author who has never seen Syntax.
3. A small, cheap AI model asked to build a course with this.
4. A large AI agent doing the same, at speed.
5. The author of a second extension that must work beside the first.
6. The maintainer who must change the core a year from now without breaking anyone. How the code is organised is judged against the product study's code-structure standard, once it is written (DECISIONS N31).
7. Reliability: what breaks, and what the person sees when it does.
8. Simplicity: what can be deleted, and which concept is one too many.
9. Capability: what an extension still cannot do, and whether that matters.
10. Compatibility across versions and between extensions.
11. Performance on a mid-range phone.
12. Accessibility: keyboard, screen reader, reduced motion.
13. UI craft. The lesson page, its components and a course's own page are judged against the product study's UI standard, which is the bar to match and exceed (DECISIONS N31). The website's own screens are judged against the rules of the look (DECISIONS N36, item 4). The verdict names which of the two it judged against. Until a standard is written, the seat judges against the study's other findings, or the draft rules, and says so. The notes kept with the owner's private captures are used too. No agent can see the captures today, and the verdict says that too (DECISIONS N26).
14. Teaching quality: does this produce lessons that actually teach.
15. Testing: can every part be checked automatically.
16. Naming: is every name clear, short and hard to confuse.
17. The vision and the owner's requirements: what does this break.
18. Earlier failures: which mistake from the four attempts does this repeat.
19. A sceptic who argues that we should do nothing, or far less.
20. A newcomer who reads only the documents and reports what they could not follow.

A full council of about twenty is for decisions that are costly to undo: how extensions are loaded and kept from breaking the core, the component contract and what an author writes for a lesson, the format of saved data, the layering of the codebase, and the main lesson screen. Other decisions get five seats, chosen for the decision.

Each critic returns the same form: a verdict (keep, change, or reject), the single most serious problem, every other problem ranked, and the evidence for each. The orchestrator tallies the verdicts, reads every serious problem, and decides. A problem raised by one critic with good evidence outweighs twenty verdicts without any.

## 4. Break it, then stop

The chosen design is revised to answer the council, then attacked once more by fresh critics who have not seen it before.

- **A finding is serious only if it shows its case.** For a fault, the failing case: the steps a learner, an author or a small AI would take and what goes wrong, or an experiment that fails. For something that could be simpler, the simpler version written out. For a name, the clearer name. Serious findings are fixed, or shown wrong by experiment. The rest are recorded and not acted on.
- **Two rounds at most** on one decision: the finalists, then the revised choice. A critic asked for problems always finds some, and fixing every one adds parts. After the second round, what remains is written down as accepted and the decision is made.
- **Count the ideas.** Each decision records how many things an author must learn, before and after the council. If the number went up, the revision is undone unless it fixed a failing case.

## 5. Prove it

**A trial of the whole path comes early.** The first was one real lesson from the math course in new code, beside the reference build, in two shapes. It is over (DECISIONS N36, item 6). The three families from the fifty sketches of the codebase are tried the same way, each on real screens (milestone 4 of ROADMAP.md). A later trial loads a real lesson as an extension through the thinnest possible seam (milestone 10). What a trial taught goes into the design.

**Where trial code lives.** Trial and experiment code lives on branches named `trial/<name>`. A trial branch is never merged into `next`, and nothing is copied from it into kept code: kept code is written fresh from its blueprint. A trial may import tuned parts of the original unchanged, such as the graph and the grader, because its question is the shape around them. It uses no font, sound, image or animation file of the original until the provenance audit has cleared it. The branch stays as the record, and what the trial taught is written in `plan/research/`.

Every assumption the design depends on gets a small experiment before the design is accepted. Its code stays on its trial branch and its output is recorded. Small AI models are given the proposed tools and asked to build a lesson; where they struggle, the design changes, not the instructions. A small or weak model is the kind a person gets free in a browser chat, and each such test reports the steps a course took beside its score (DECISIONS N37, item 3).

## 6. Every line is planned, reviewed and proved before it is kept

This is a rule of the codebase, not a preference. Nothing is merged because it works. It is merged when it has been shown to be the most organised, simplest and best way to write it. Unlimited help is what makes this affordable, so it is not skipped to save effort.

**The codebase.** Its packages, folders, layers, what may import what, and the naming rules are chosen through sections 2 to 5 and written in `plan/design/` before the first product commit. That folder does not exist until the milestones in ROADMAP.md produce it: the map of every screen and each screen's file come first, in milestones 1 to 3, and the organisation of the codebase in milestone 4.

**A trial may come first.** Before a blueprint is written, the implementer may write a throwaway trial of the part, a few hours at most, on a trial branch (section 5). A blueprint that has met real code is a better plan than a guess. The blueprint is written from what the trial taught, and the kept code is written fresh from the blueprint.

**Each part, before any kept code.** A part is one small unit: a module, a component, a control, a function family, a script, a service or a workflow. Before its code is kept, it gets a blueprint, and the blueprint is reviewed. "Blueprint review" below says when it must also be merged first. A blueprint is one Markdown file at `plan/blueprints/<part>.md`, where `<part>` is the part's own name in lower case with hyphens, for example `plan/blueprints/review-service.md`. Until the organisation of the codebase is written in `plan/design/` (milestone 4 of ROADMAP.md), a blueprint may only cover tooling, and it says so in its first line. This applies to all code, tooling included (DECISIONS N20). A blueprint states:

- What the part is for, in one sentence, and what it is not for.
- Every file it adds and why that file exists.
- What each file exports: names, types and signatures.
- The order of things inside each file.
- The key lines: the algorithm in plain steps, the data shapes, the edge cases and what happens in each.
- What it depends on, and what may depend on it.
- How it is tested, and the cases.
- At least two other ways it could have been written, and why this one is simpler or better. Simpler means fewer ideas to hold, not fewer characters.
- What behaviour of the original it must match, and how that will be proved.
- What it takes from the private product study, if anything: the piece, the study's commit, the path of the piece's entry in the study's code origin list, and the thread of the agent that checked it (DECISIONS N32).

A blueprint is small: if it is long, the part is too big and is split. It is concrete: real names, real signatures, real cases. It does not contain the code, because a reviewer must be able to judge the plan without it.

**Blueprint review.** Five seats: simplicity (what can be deleted), naming, the maintainer a year from now, a small AI that must use or change it, and correctness at the edges. The blueprint of a part that carries one of the decisions listed in section 3 as costly to undo gets the full council. Two rounds at most, under the rule in section 4 for what counts as serious. The seats sit when the pull request holding the blueprint is opened, so for a leaf part they see the blueprint and the code together. A part that others build on is one that another part imports, calls or reads the output of: its blueprint is reviewed and merged before the kept code. A leaf part is one that nothing else depends on (one screen, one lesson, one script, one service, one workflow): its blueprint is in the same pull request as its code and is read first.

**Writing.** The code follows the blueprint. Where writing it shows the blueprint was wrong, the blueprint is corrected in the same pull request and the change is named in the description, so the two never drift apart. A piece of the product study's own code may be the first draft, under DECISIONS N32.

**Machines hold the layout.** The layering and naming rules are written as lint rules and tests that fail the build. Reviewers do not check by eye what a machine can check.

**Line review.** Every pull request is read line by line against its blueprint by reviewers who did not write it. For each line the question is the same: is this needed, is it in the right place, is it named well, and is there a simpler way to say it. A line nobody can justify is removed. A file with no place in a blueprint is not added.

**The competing attempt.** For a part that others build on, two implementers write it from the same blueprint, independently. Where one attempt starts from a piece of the product study's own code (DECISIONS N32), the other is written from the blueprint alone by an implementer who has not read that piece. The simpler one that passes the same checks is kept, or the best of both. Reading a plan cannot prove a part is the simplest way to write it. Comparing two real versions can.

**The record.** The blueprint stays in the repository as the reason the code is the way it is. When the code changes, the blueprint changes with it.

## 7. Review stages

Every slice passes these in order. The builder never judges its own work. Work with no screen passes fewer: tooling and other code pass stages 2, 3 and 5. Documents pass stage 3, and the automatic review below is their read by someone who did not write them.

1. **Done is agreed before code.** Half a page: the screen the owner will open, what they will do there, what they should notice, and the checks an evaluator will run.
2. **Blueprint review**, for code (section 6).
3. **Self-check.** The implementer runs the checks and shows the output.
4. **Evaluation.** An agent that did not write the code uses the running preview as a learner would, on a desk and a phone-sized screen, in light and dark, with the keyboard, and compares it with the reference build side by side. If something the owner tuned looks or behaves worse, the change is reverted, not patched. The lesson page is the exception, apart from its graph: it is rebuilt to a higher bar (DECISIONS N36, item 5).
5. **Line review**, for code. Every line read against the blueprint: needed, in the right place, named well, and as simple as it can be. Two rounds at most. A finding that says "simpler" shows the simpler version. A finding that says "this could fail" shows the failing case.
6. **The owner is sent the link.**

Once per milestone, not once per piece: a full correctness sweep with a failing test for each bug found, and a fresh-eyes read by an agent with no context.

On top of these, every pull request into `next` is reviewed by an AI reviewer once it is ready for review and whenever it is pushed to after that, so no change goes unread even if a stage is missed. One from a fork is reviewed by hand (DECISIONS N23). A pull request does not merge without that review. It counts toward the two rounds: after the second, what remains is answered in the pull request as fixed or as accepted with the reason, and the pull request merges or is closed. A push that only answers the second round is not reviewed again. The review service does this by itself: it stops at two reviews of one pull request (DECISIONS N24).

**A look must be able to see.** An agent that opens an image file may receive no picture at all, with no error, and not know it. So a judgement of how something looks counts only when it names the pictures and was made with a tool that proved, in that same call, that it could see. The tool adds a picture whose content nobody could know beforehand, and its answer counts only if that content is read back. The tool then prints a proof line, and the report quotes it beside the pictures that call covered. A measurement supports only what it measures: a frame test shows that the eyes hold still, not that the face looks right. This binds everyone who makes such a claim. The seeing tool is `tools/see.py` in the planning folder until it moves into this repository. It prints nothing when the proof fails. It describes, and it can be wrong, so a finding made by sight is serious (section 4) only when a measurement agrees with it, or a second call does, on the same picture or another. DECISIONS N26 has the reasons, and says what stands in for the owner's private captures while no agent can see them.

## 8. The two tracks

- **Core track.** Research, design, proof and build of the product: the numbered milestones in ROADMAP.md. It always has first claim on the slots. One agent owns the screens (milestones 1 to 4), and a screen's writers and reviewers join it when a file is ready for them. One agent is always rebuilding the lesson's components (milestones 5 to 8), and that slot is never given to anything else. Sema has one (milestone 9). The research and the trials of the extension system (milestones 10 to 12) hold slots while those milestones wait to be built. N30's two floors are counted inside this track: the review system's one tooling slot is taken from its share while it has work, and research that the next step depends on has an agent (DECISIONS N36, item 8). Standing testers and their lead check what the system makes, in a loop the owner asked for (DECISIONS N37, item 2). STATE.md says how many. They are counted against milestone 11, and the loop is looked at each day of running: a day with no number moved and no fault found narrows it. A second orchestrator is tooling: it keeps the board and routes findings, decides no direction, starts no agent and does not write to the owner.
- **Polish track.** The jobs ROADMAP.md lists as alongside: the repository's public face. Readable, attractive READMEs; the issues page with clear, colourful pinned rules and labels; instruction files and skills for AI agents, written after studying how well-run projects write theirs. The public beta address is no longer here: it is part of milestone 4. This track uses a slot only when the core track is waiting: when nothing that the next trial, slice or decision depends on needs one.

## 9. Keeping state

- Agents save notes to disk as they work, so an interruption costs little.
- The live queue, with what is running, done and next, is kept in the planning folder beside the repository because it changes every few minutes. `plan/STATE.md` holds the summary.
- Decisions go into `plan/DECISIONS.md` when they are made.
- Every lesson learned becomes a check that can fail (a lint rule, a test, a step in the slice check). Until it does, it is not relied on. The rules in this file are not enforced by any machine yet: they hold only as far as the orchestrator and the reviewers follow them, and milestone 4 of ROADMAP.md turns the ones about code into checks.

## 10. Time budgets and stop signs

Without a time limit there is always a better version. So each milestone gets a budget before it starts, in days of running and in agent runs, written in ROADMAP.md. The jobs that run alongside have none: they use spare slots only. When the budget runs out, the milestone does not get more by default. The orchestrator writes one page (what is done, what is cut, what was learned) and either narrows the scope or changes the approach. Scope is cut. The comparison with the reference build is never cut.

Stop signs. On any of these, new design and review work stops. Half a page is written (what was expected, what happened, which assumption failed), the owner is sent the current state as a link, and one thing changes: the scope, or the approach.

1. Two days with nothing new for the owner to open.
2. The owner asks what there is to see, sends a "do not stop" message, or repeats a correction.
3. A slice or milestone is marked done and the owner has not been sent it.
4. A third review or council round on the same thing.
5. The number of things an author must learn went up after a review, without fixing a failing case.
6. A budget is extended a second time.
7. Something the owner tuned is worse beside the reference build. The lesson page is the exception, apart from its graph (DECISIONS N36, item 5).
8. A second way of doing the same thing appears in the code.
9. After the first slice, a week with more plan lines than product lines.
10. The next thing the owner will open has no agent working on it, or the research the next trial or design depends on has none.
11. The orchestrator agrees with the owner without stating the strongest fact against.

## 11. Slices

A slice is something a learner or an author does from start to finish in the real app, at a private address the owner can open. A slice with no screen is not a slice. It fits in a day or two of running; if it does not, it is split or its scope is cut, never its quality. The real course is in every slice. The first slices are the website's own screens (milestone 4 of ROADMAP.md), then one real lesson (milestone 7), which a later slice loads as an extension (milestone 10). The slices of a milestone that builds kept code are listed in ROADMAP.md under it before it starts.
