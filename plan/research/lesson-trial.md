# What the lesson trial taught

Written 2026-12-06. [ROADMAP.md](../ROADMAP.md) asked for this before milestone 7 starts (the row T1 under "The roadmaps before this one"), and [PROCESS.md](../PROCESS.md), section 5, says what a trial taught is written here. The decisions behind it are [DECISIONS.md](../DECISIONS.md) N29 and N36, items 5 and 6.

A word first. The two shapes were called "blocks" and "components". Those are names for two ways to write a lesson's code. Neither is the plan's word "component", which means one thing a learner does in a lesson.

## In short

- One real lesson of the original, "Slopes & Lines", was rebuilt twice in throwaway code in December 2026. Each rebuild wrote a new player and a new lesson file around the parts the owner tuned, which were imported unchanged.
- The first shape, blocks, was compared with the reference build by an agent that did not write it. The pages matched: positions within 0.6 of a pixel, and 53 of 53 typed answers and 15 of 15 options graded the same.
- The same comparison found a fault that the builder's own check had passed. A builder's passing check is not proof of a match.
- The second shape, components, passed its own check and was never compared by a second agent. What this document says about it is its builder's word, except what is counted from its branch.
- The clearest difference between the shapes: a lesson written as data was checked by a program with no browser. A lesson written as free code had to be drawn in a browser first.
- The trial did not rewrite the graph or the grader. It shows that a new player can sit around them as they are. It does not show that they can be rebuilt to match.
- The owner then rejected the lesson page that both shapes reproduce. The page's measured behaviour is no longer a target. What carries is how to compare, and what each shape made easy or hard.
- Both trial branches are kept privately, and this document quotes none of the lesson's text. A later audit found that the lesson's text and the parts the trial imported are not cleared for kept code. See section 5 and "Where the evidence is".

## 1. What was built, and what was measured

**The lesson.** The first lesson of the original math course: five lesson pages and three checks, 406 lines of lesson data (`src/mpm2d/data/unit2Level1.ts`, lines 7 to 412). It uses five of the original's eight kinds of page.

**Written new in each shape.** The lesson as an author would write it. The player: the footer with its single button, the count of tries, keyboard play, going back to earlier pages, picking up after a reload, a plain end screen. The contract between the player and the things on a page. And one page the original cannot express, where the learner answers by dragging a point on the figure.

**Imported unchanged from the original in each shape.** The graph, the grader, the text renderer, the option list, the answer box, the exploration on the first page and the stylesheets. No font, sound or image file of the original was loaded. Neither branch changes a file outside its own `trial/` folder (counted from both branches).

| | Blocks | Components |
|---|---|---|
| The idea | A page is a list of blocks. The lesson is data. The player holds all the state. | A page is a function the author writes as ordinary interface code, made from pieces Syntax provides. A piece that can be answered joins the player through one hook, a function the piece calls. |
| Branch and last commit | `trial/lesson-builders`, `673bb04` | `trial/lesson-components`, `3931171` |
| Size | 30 files, 3,731 lines | 30 files, 3,570 lines |
| The lesson file | `trial/course/slopes.ts`, 313 lines | `trial/course/slopesAndLines.tsx`, 373 lines |
| Its own check, `trial/check.mjs` | 19 lines, all passing at a desk size and a phone size | 53 passing lines across the same two sizes, none failing |
| Compared with the reference build by a second agent | Yes, at commit `5699fed`, before its fixes | No |

A third shape, the closest to the original, was planned and never built. Its branch has no commit of its own.

**How closely blocks matched, by its evaluator's check.** The evaluator used its own scripts, not the builder's: eight scripted walks, 114 pairs of screenshots, and 147 looks at pictures, each proved by the seeing tool (PROCESS.md, section 7).

- Words and states: the same at every matched step, apart from the differences listed in section 4 and the parts the trial left out.
- Positions: within 0.6 of a pixel on 15 matched pages at each size. Type: every measured size, weight, spacing and colour the same. Only the typeface differs, which was left out on purpose.
- Timing: the same animation with the same numbers. The footer settled up to 60 milliseconds sooner than the reference's.
- Grading: 53 of 53 typed answers gave the same result and message. 15 of 15 option hints were the same.
- Figures: 18 compared part by part. 14 were identical, one differed in an internal id, and three differed in how a new line arrives.
- Keyboard alone, a reload in the middle of typing, 30 fast presses of Enter, dark mode and reduced motion: the same in both.
- Of the thirteen behaviours the trial was asked to match: ten the same, two the same with a difference noted (how a solved line arrives, and what "Why?" opens), and one not the same.
- Read the grading and figure lines with the import list in mind. The grader and the graph were the original's own files, so these lines show that the new code feeds them and reports them correctly. They do not show a rebuilt grader or graph.

**How closely components matched, by its builder's own comparison only.** Against the original set in the same typeface: 52 measured differences over 46 steps, at a tolerance of 0.05 of a pixel. By the builder's report all 52 follow from things left out or added on purpose: the length of the progress fill, one word missing from the small line above the page, and the plain end screen. It made 159 proved looks. It did not look at dark mode or reduced motion.

**What the orchestrator repeated.** It ran both shapes' own checks again, and they passed. It walked both shapes itself, 33 steps at each size, and saw no page error and only the known differences.

## 2. What the rebuild can rely on

1. **The behaviour around the tuned parts can be written again and match.** Tries, the footer's states, the keyboard, moving between pages and picking up after a reload were all new code in blocks, and its evaluator found them the same. This does not cover the tuned parts themselves, which were not rewritten. So "the original's behaviour can be matched in new code" (N36, item 6) is shown for the player. For the graph and the grader it is still to be shown.
2. **The course's content survives a change of format.** Every prompt, option, hint, answer and message of the eight pages was carried into two different formats. For blocks, the evaluator found nothing missing from the pages themselves. For components this is its builder's word. The content is what carries forward (DECISIONS N36, item 5), once its origin is settled (section 5).
3. **A page answered on the figure fits without a change to the player.** In blocks the commit that adds it, `2e36042`, touches three course files and no file of the player, and the evaluator confirmed that. Two later commits did change the player, for other reasons. The evaluator judged the grading fair: all five right grid points were accepted and all nine points one step away were rejected. The page works by mouse, by touch and by keyboard. The components builder reports the same result. The branch's history cannot show it there, because its player and its lesson arrived in one commit (`d761cb0`).
4. **A lesson held as data can be checked before a learner sees it.** On `trial/lesson-builders`, `trial/check-lesson.mjs` runs from the command line with no browser. On a copy of the lesson with mistakes planted in it (`trial/course/broken.ts`) it reports 24 problems and 2 notes, each naming the page and what to change. The writer of this document ran it again at `673bb04` and got the builder's saved output, line for line. This is the "checker for lesson files" that N36, item 6, says the trial leaves. It is trial code. A kept one is written fresh from its blueprint.
5. **Holding a dragged point's place in the player cost nothing that could be measured.** 15.3 to 15.8 milliseconds of work per grid step, whether the place was held inside the figure or in the player. This is the blocks builder's measurement alone, on one machine.
6. **State the player holds comes back after a reload.** In blocks the worked page keeps its step. The original loses it. The evaluator saw both.

## 3. What it showed about the two shapes

| | Blocks | Components | Whose evidence |
|---|---|---|---|
| Writing a lesson | Shorter. The page bodies were 208 lines against 368 for the same eight pages, before N29 added four methods. An answer is written once, the way a learner types it. A figure becomes a small program of helper functions. | Not shorter: about 7,300 characters against about 7,100, like for like. Figures are written as in the original. | Each builder's own count. The lesson files' line counts were repeated from the branches. |
| Writing a new kind of piece | 234 lines for the drag page's block: the shape of its data, its grading, its own checks and its view. The figure and the question had to be one block, because one block cannot make another draggable. | 65 lines and two hook calls (54 lines and one call before N29). But the piece reaches into the graph's own markup to hand the keyboard to the point, so it breaks when that markup changes. | Line counts from the branches. The rest is each builder's. |
| Reading a lesson | No markup. Text, options and answers read well. Explanations repeat their figures. | Reads top to bottom as ordinary code. Three things look right and are wrong: text with a value in it, options wrapped in a group, and an ordinary state variable where Syntax's own is needed. | Each builder's. |
| Checking a lesson | From the command line, with no browser. | Every page must be drawn in a browser. Only a page's first state is seen, and only the answers a piece volunteers. It found 13 problems of the 9 kinds planted. | Blocks: its builder, repeated by this document's writer. Components: its builder only. |
| Taking a changed rule (N29) | 12 files and 162 added lines (`552744d`). All five of its fixes together: 15 files and 210 added lines, leaving out the check script. One new name for an author and one for a block's writer. | 16 files and 324 added lines, leaving out the check script (`b679af2`, which also holds two small fixes). One new name for an author and six for a piece's writer. Every piece that draws a figure had to take part. | File and line counts from the branches. The names are each builder's. |
| Two questions on one page | Answerable by mouse, and bad: both boxes turn amber when one is wrong, number keys type into the box, the cursor starts in the last box, and Tab then Enter skips the page. | The builder chose a rule and built it: right answers lock, and the keyboard goes to the first answer not yet solved. Tries still belong to the page. | Blocks: the evaluator saw it. Components: its builder only. |
| Saved progress | Nothing for a block's writer to do. The player holds the state. | Nothing to do for an answer. For anything else the author must use Syntax's hook. With an ordinary state variable the learner's place is lost and nothing warns anyone. | Each builder's. The evaluator confirmed the reload in blocks. |
| What an author must learn | 58 names, in its builder's own list. | 80 names, counted by a script. The same script gives the original 75. | Not comparable. The two used different counting rules, and neither count was repeated. |

**Where blocks gave way.** A page gets one verdict but holds many blocks, and on real pages the blocks need to know about one another. Whenever that came up, the contract answered with something weak: a bag of untyped values shared between blocks (`Shared` in `trial/syntax/contract.ts`), a new rule in the player, or two blocks merged into one.

**Where components gave way.** A page says nothing about itself until it is drawn, and a piece is code with no limits. That is why checking needs a browser, and why a mistake can be silent.

**Reasoned by both builders, and tried by neither.** A piece from another extension must run in the same place as the player in both shapes, so it could not sit in a frame of its own. A page solved in several steps, with tries for each step, needs a change to the contract in both.

**The orchestrator's reading, never tested.** Blocks is ahead where a program must check a lesson. Components is ahead where a new kind of page is real code the player never names. Whether one design gets both is the question the trial left open.

## 4. The faults

**Found by the evaluator in blocks, at `5699fed`.** The first three had to change before the owner was sent it.

| Fault | Fixed in |
|---|---|
| 1. With one try left, "Why?" showed the answer on four pages. The trial's own brief asked for two behaviours that conflict, and the builder built both. DECISIONS N29 records the correction. | `552744d` |
| 2. On the worked page, with the solution graph showing, the note under it still described the figure it had replaced. | `c97d1b3` |
| 3. Out of tries on the drag page, the learner's line and the answer line were both dashed and looked alike. | `e3f6115` |
| 4. The solved line drew itself in on the choice page and in the worked solution, where the original shows it at once. | `c3dbc67` |
| 5. With "Why?" open, Enter closed it and the next Enter opened it again, and Tab left the panel. | `673bb04` |

The check lines that hold these were written before the fixes (`30c8b85`). By the builder's report they give 14 passes and 5 failures on the build before the fixes, and 19 of 19 on the last build. The orchestrator ran the 19 again and looked at fixes 1 to 3. The evaluator did not see the fixed build ([STATE.md](../STATE.md), in the history at its foot).

**Found in blocks and left.** Out of tries on the drag page, the last hint still sits under the answer. A saved place that cannot be read is never repaired, so progress is not saved again. The original has the same weakness and says nothing. Labels collide on the drag page's graph. The pages with two questions are as the table above describes.

**Found by the components builder in its own work, and fixed by it.** A square focus box over a point's label. A hint that described a line the learner could not see. Three hints on the drag page that named the answer. No second agent looked at any of these.

**Faults of the original that the shapes carried over,** because they reproduce it. On a phone, the last option of the first question is hidden behind the footer until the learner scrolls. Once an answer is checked, a line on the graph is drawn across the beginning of its own label. Both were seen by the evaluator, the orchestrator and the second builder. A third was seen by the evaluator: out of tries on a typed page, the note under the box still asks for another try.

**Not settled.** On a phone size with touch imitated by the browser, a tap on Check straight after a quick drag was lost five times in six, in the reference build and in blocks alike. It was never tried on a real phone.

**Suspected and never confirmed.** On a phone, out of tries on the drag page of blocks, a note sits against the bar that holds the buttons. The orchestrator saw it in one look after the fixes. No measurement of it is recorded.

## 5. What the trial did not test, and how far its findings carry

Not tested by anyone:

- A small AI model writing a lesson in either shape. Both builders argue about it and neither tried. It moved to milestone 7.
- The lesson loaded as an extension, and a broken copy of it proved harmless. It moved to milestone 10.
- The second shape, by a second agent. The third shape, at all.
- A real phone, a second browser engine, or a screen reader. For components, also dark mode and reduced motion.
- The three kinds of page this lesson does not use, among them the page solved in several steps.
- The header's tools, the drawing space, the video walkthrough, Sema, sounds, the end screen's animation and the course page. Neither shape built them.
- Rewriting any tuned part. The graph, the grader, the option list and the answer box were the original's own files.

**What the owner's rejection changes.** The owner looked at the page both shapes reproduce and judged it short of the best (DECISIONS N36, item 5). So:

- **No longer a target:** the thirteen behaviours as a match to the original, the page's positions and timings, and "Why?" with N29's rule for it. Matching them proved the method. It does not make them the bar. One of them may return because the new bar asks for it too, as finishing a lesson by keyboard alone does, and not because the original did it.
- **Measured, and worth keeping as a number:** the owner named buttons that move from their place as a fault of this page. In the reference build the evaluator measured the footer coming in from 12 pixels low at a desk size and 81 on a phone, and the page jumping by up to 38 pixels when a hint appears. Blocks matched both. Whether these are the movements the owner meant is not recorded.
- **Still holds,** because it is not about that page's design: how to compare two builds, and how each shape took a new kind of page, a changed rule, two questions, saved progress and a check before a learner arrives.
- **The graph is still kept as it was.** Milestone 7 asks that it behave the same as in the reference build or better. What the trial says about it is narrow. Unchanged, inside a new player, it drew 18 figures the same and its points dragged the same. Points are dragged on two pages of the trial lesson. If the slider the owner means is another control, the trial did not exercise it. Kept code is never built on the original's files (the root `AGENTS.md`), so the graph's own rebuild is new ground.

**What the provenance audit changes.** The audit of the original (DECISIONS N10) reported on 2026-12-06, after the trial ended: this lesson's problems are not all shown to be our own work, and the parts both shapes imported are not cleared. What the trial proved about behaviour stands, because it does not rest on the lesson's words. Neither those words nor the imported parts go into kept code: kept code is written fresh (DECISIONS N12), and each of the lesson's problems is rewritten as our own or cleared by the owner first.

## 6. What the next lesson work should take from it

1. **Put the page in front of the owner before spending care on how closely it matches anything.** The first shape matched to 0.6 of a pixel. The owner's verdict, when they opened the second, was about the page itself. A faithful match had also carried over three faults of the original.
2. **Do not take one builder's numbers as proof.** In blocks, 13 of 13 passed while "Why?" gave the answer away, because two rules were tested one at a time and the builder's walk never opened the two windows where the builds differed most. Have a second agent compare with its own scripts. Write each check before its fix, and show that it fails on the old build. Count what an author must learn with one script for every candidate: 58 against 80 came from two counting rules.
3. **Keep what a lesson says where a program can read it without drawing the page:** its answers, hints and explanations. Milestone 7's small model is proved by a script, and a script cannot prove what it must first draw.
4. **Keep every value that must survive a reload where the player can save it.** Do not leave it to an author's care. The one silent way to lose a learner's place in the trial was an ordinary line of code.
5. **Decide what two questions on one page do before the component contract is fixed:** a verdict for each answer, whose the tries are, and which answer has the keyboard. Both shapes met this late, on test pages.
6. **Give the graph real controls for a piece to use:** make a point draggable, read where it is, hand it the keyboard. Avoid untyped values passed between pieces, and avoid reaching into another piece's markup. Where the graph must be "the same or better", do not copy the label that its own line runs through.
7. **Do not rely on free text to hold the answer back.** Neither shape could make "the answer is not shown early" true. Each could only search hints and methods for the answer as written, and one builder found three of its own hints that named it. Answers are now worked out from what a question gives (DECISIONS N37, item 4), so what must not be shown early can be worked out the same way.

## Where the evidence is

- **The code.** Blocks is the branch `trial/lesson-builders`: evaluated at `5699fed`, last commit `673bb04`. Components is `trial/lesson-components`, last commit `3931171`. PROCESS.md, section 5, keeps a trial branch as the record. Both are kept privately and are not in the public repository, so the commits named here cannot be opened from it.
- **The reports.** Each builder's report, the evaluator's report and the orchestrator's notes are in the planning folder beside the repository, which is never committed ([README.md](../README.md), "What stays out of the repo").
- **Counted for this document from the branches:** file and line counts, what each commit touches, and the output of the lesson check.
- **Not run for this document:** either `trial/check.mjs`. Unless told otherwise, each looks for its browser driver in the planning folder, so it does not run from the branch alone.
