# How the work is done

Four earlier attempts had plans and critics. They failed because they were built in the wrong order, checked by their own builders and shown to the owner late. So the owner sees a real thing early and often, and what runs is judged before what is written. Usage is unlimited, so depth is never cut to save effort; the owner sets how many agents run at once (STATE.md). The section numbers are cited elsewhere, so they stay.

## 0. The owner sees it first

- **The reference build.** The original runs at a private address (`LINKS.md` in the planning folder). Every new piece is compared with it side by side. Private addresses are never written in this public repository.
- **Something new to open every day the work runs**: a link, the one thing to look at, and what changed. Never a toy, a link that needs setup, or a report in place of a link.
- **Shown, not asked.** Work is shown as soon as it can be looked at, labelled as not yet judged. A reaction from the owner is recorded and outranks any critic.
- **Written so the owner can follow**: what a person would see, in plain words. An agent the owner writes to answers them first (DECISIONS N36 item 18).

## 1. Research

One agent, one question, one report with sources. Primary sources, checked as of today. Every claim carries a link or a file and line; anything unchecked says "Unverified". Before a decision rests on a report, a second agent re-opens its sources. Research is pulled by need: what the next step depends on comes first, and it always has an agent (DECISIONS N30).

## 2. Many plans

A decision that shapes the system gets independent plans from different stances (the fewest ideas, the most capable, closest to the original, easiest for a small AI, the most boring proven technology). About fifty one-page sketches for the shape of the codebase, five to twelve for other major decisions. A screen is planned as a plain-English text file first: what it is for, who arrives wanting what, the page top to bottom on desk and phone, every state, the exact words.

## 3. Councils

Independent critics, each attacking from one seat, none seeing another's verdict. The seats: a learner on a phone; a first-time author; a small cheap AI; a large AI at speed; a second extension's author; the maintainer a year on; reliability; simplicity; capability; compatibility; performance on a mid-range phone; accessibility; UI craft (against the product study's standard for the lesson, the rules of the look for the website's screens, DECISIONS N31 and N36 item 4); teaching quality; testing; naming; the vision; earlier failures; a sceptic; a newcomer reading only the documents.

About twenty seats for what is costly to undo: how extensions load and are kept from breaking the core, the component contract, the format of saved data, the codebase's layering, the main lesson screen. Five seats otherwise. Each critic returns a verdict (keep, change, reject), the most serious problem, the rest ranked, and evidence. One critic with evidence outweighs twenty without.

## 4. Break it, then stop

- **A finding is serious only if it shows its case**: the failing steps, the simpler version written out, or the clearer name. The rest is recorded and not acted on.
- **Two rounds at most** on one decision. After the second, what remains is written down as accepted.
- **Count the ideas** an author must learn, before and after. If the count went up without fixing a failing case, the revision is undone.

## 5. Prove it

A trial of the whole path comes early. Trial code lives on `trial/<name>` branches, is never merged and is never copied into kept code; kept code is written fresh from its blueprint. Every assumption a design rests on gets a small experiment. Small AI models are given the proposed tools; where they struggle, the design changes, not the instructions.

## 6. Every line is planned, reviewed and proved before it is kept

Nothing is merged because it works. It is merged when it has been shown to be the simplest, best organised way to write it.

**A trial may come first**, a few hours at most, on a trial branch. The blueprint is written from what it taught.

**Each part, before any kept code.** A part is a module, a component, a control, a function family, a script, a service or a workflow. Its blueprint is one file, `plan/blueprints/<part>.md`, covering all code (DECISIONS N20). It states: what the part is for and not for; every file and why; each file's exports with signatures; the order inside each file; the key lines, data shapes and edge cases; what it depends on and what may depend on it; how it is tested; at least two other ways and why this one is simpler; what behaviour of the original it must match and how that is proved; and anything taken from the product study, with the study's commit, the code origin list entry and the checking agent's thread (DECISIONS N32). A long blueprint means the part is too big. It holds no code. The `write-a-blueprint` skill walks through it.

**Blueprint review.** Five seats: simplicity, naming, the maintainer a year on, a small AI that must use it, correctness at the edges. The full council for a part that carries a decision costly to undo. A part others build on has its blueprint reviewed and merged before its code; a leaf part has it in the same pull request, read first.

**Writing.** The code follows the blueprint. Where writing shows the blueprint was wrong, the blueprint is corrected in the same pull request and the change is named. A piece of the product study's own code may be a first draft, under DECISIONS N32.

**Machines hold the layout.** Layering and naming rules are lint rules and tests. Reviewers do not check by eye what a machine can.

**Line review.** Every pull request is read line by line against its blueprint by someone who did not write it: is this line needed, in the right place, well named, and is there a simpler way. A line nobody can justify goes. A file with no place in a blueprint is not added.

**The competing attempt.** For a part others build on, two implementers write it from the same blueprint, and the simpler one that passes is kept. If one starts from a study piece, the other is written from the blueprint alone.

**The record.** The blueprint stays as the reason the code is the way it is, and changes with it.

## 7. Review stages

The builder never judges its own work. Tooling passes stages 2, 3 and 5; documents pass stage 3 and the automatic review.

1. **Done is agreed before code**: what the owner will open, do and notice, and the evaluator's checks.
2. **Blueprint review**, for code (section 6).
3. **Self-check**: the implementer runs the checks and shows the output.
4. **Evaluation.** An agent that did not write it uses the running build on desk and phone, light and dark, with the keyboard, beside the reference build. If something the owner tuned is worse, the change is reverted, not patched. The lesson page is the exception, apart from its graph (DECISIONS N36 item 5).
5. **Line review**, for code. Two rounds at most. "Simpler" shows the simpler version; "this could fail" shows the failing case.
6. **The owner is sent the link.**

Once per milestone: a full correctness sweep with a failing test for each bug, and a fresh-eyes read by an agent with no context.

Every ready pull request into `next` is also reviewed by the review service, and one from a fork by hand (DECISIONS N23). That review counts toward the two rounds: after the second, what remains is answered in the pull request as fixed or accepted with the reason. The service stops at two reviews of one pull request by itself (DECISIONS N24).

**A look must be able to see.** An agent that opens an image file may receive nothing, with no error. A judgement of how something looks counts only when it names the pictures and was made with a tool that proved, in the same call, that it could see: it adds a picture whose content nobody could know beforehand and counts the answer only if that content is read back, then prints a proof line that the report quotes. A measurement supports only what it measures. The tool is `tools/see.py` in the planning folder until it moves here. A finding made by sight is serious only when a measurement or a second call agrees (DECISIONS N26).

## 8. The two tracks

- **Core track**: the product's research, design, proof and build. It always has first claim on the agents.
- **Polish track**: the repository's public face. It uses an agent only when the core track is waiting.

## 9. Keeping state

Agents save notes as they work. The live queue is in the planning folder; `plan/STATE.md` holds the summary. Decisions go into `plan/DECISIONS.md` when they are made. A lesson learned is relied on only once it is a check that can fail: a lint rule, a test, a step in the slice check.

## 10. Time budgets and stop signs

Each piece of work gets a budget in days and agent runs before it starts. When it runs out, the orchestrator writes one page (done, cut, learned) and narrows the scope or changes the approach. The comparison with the reference build is never cut.

Stop signs. On any of these, new design and review work stops, half a page is written (expected, happened, which assumption failed), the owner is sent the current state, and one thing changes: the scope or the approach.

1. Two days with nothing new for the owner to open.
2. The owner asks what there is to see, or repeats a correction.
3. Something is marked done and the owner has not been sent it.
4. A third review or council round on the same thing.
5. What an author must learn went up after a review without fixing a failing case.
6. A budget is extended a second time.
7. Something the owner tuned is worse beside the reference build (the lesson page excepted, apart from its graph).
8. A second way of doing the same thing appears in the code.
9. A week with more plan lines than product lines.
10. The next thing the owner will open has no agent on it, or the research the next step depends on has none.
11. The orchestrator agrees with the owner without stating the strongest fact against.

## 11. Slices

A slice is something a learner or an author does from start to finish in the real app, at an address the owner can open. A slice with no screen is not a slice. It fits in a day or two; if not, its scope is cut, never its quality.
