# Track P: The Course Page and Player, Brought Back From Stable

Status: plan for review, 2026-12-11. Nothing here is built yet. Screenshots: [screens/reviews/player-stable/](screens/reviews/player-stable/).

## 1. What the owner asked

On 2026-12-11 the owner said that clicking into a course on `next` "looks immediately bad", worse than the "Syntax Learning" site on Stable that they approved, and that the player, the lesson pieces, the buttons and the text naming the lesson are "THE WORST part", with many bugs. They asked to take the in-course code from the old site and drive it from the schema format. [canvas-in-syntax.md](canvas-in-syntax.md) section 2 item 6 adds that Canvas's page windows draw a page with the same renderer as the player.

Reading kept (the owner dictates): "Duolingo-style course instead of these circles" is read as "Stable has a proper winding path with clear lesson stops; `next` shows small circles with weak hierarchy". "It shows the top of the course" is read as "opening a course lands on a big header card instead of on the path and the next lesson".

## 2. Where the approved design lives

| What | Where | Size |
|---|---|---|
| Live Stable site | https://syntax-platform.github.io/syntax/ (built from `origin/main`) | |
| Course path control | `syntax-platform/syntax-sdks` (archived), `packages/ui/src/core/CoursePath.tsx` | 389 lines |
| Lesson frame (header, progress, Check, Skip, keys) | same repo, `packages/ui/src/core/LessonShell.tsx` | 486 lines |
| Choice grid | same repo, `packages/ui/src/core/ChoiceGroup.tsx` | 260 lines |
| Analytic Geometry course screen | `syntax-platform/syntax-official-extensions`, `plugins/analytic-geometry-mpm2d/src/mpm2d/GeometryCourse.tsx` | 134 lines |
| Its player and page kinds (worked, choice, multi-choice, math-input, multi-step, plan-order, explore) | same folder, `GeoLessonPlayer.tsx`, `LessonPlayer.tsx`, `components/*` | about 4,600 lines with CSS |
| Sounds | same folder, `services/lessonSounds` (cues: correct, incorrect, hint, continue) | |

There is no separate "Syntax Learning" repository: `gh repo list syntax-platform` shows none. Stable's course screen is the Analytic Geometry extension running inside the Stable shell.

Licences: none of the three repositories declares a licence (the GitHub API returns none; only `packages/ui/LICENSE.bloub` exists, for Sema). All are the owner's own work, so the licence is not the blocker. Origin is: see finding 3.

## 3. What Stable shows (approved), in screenshots

- `stable-desk-light-2-course.png`: left, a course card (picture, name, one line, "16 Lessons", "107 Exercises", upcoming dates); right, the level card ("Level 1, Core Tools") with Filter, a winding path of large white medallions with a glyph each and the lesson name under it, a round percent chip, and a dock at the bottom: "Level 1 · Lesson 1", the lesson name, one big Start.
- Course tabs in the header: Unit 2, Conference, Playbook.
- `stable-phone-light-1-home.png`: on a phone the course is a stack: picture, name, level, then a card listing lessons with a 3D stop and a state dot, and Start.
- `stable-desk-light-4-lesson.png`, `...-5-step0-after.png`: the lesson sits in one rounded card. Header: Close, Back, a long progress bar with dots for the remaining pieces, then Sema, Hint, Notes, Pen. The page: a small caps line ("Level 1 · Lesson"), the question with math set inline, a large centred graph, a 2 by 2 grid of answer tiles, then Check (greyed until a choice) and Skip.
- `stable-desk-dark-5-step1-picked.png`: a chosen tile gets a blue fill and ring; Check lights up.
- Every page ends on one wide dark button (Continue) centred under the content.

## 4. What `next` shows today, and every difference the owner's words point at

Screenshots `next-*.png`, sample course "Curves in Motion" (`VITE_SYNTAX_SAMPLES=1`).

| # | Owner's words | Stable | `next` today | Shot |
|---|---|---|---|---|
| 1 | "circles that show your progress, and they're small" | Big white medallions, glyph per lesson, quiet grey track | Small blue checked circles, all the same, bright blue track | `next-desk-light-2-course.png` |
| 2 | "the hierarchy is pretty bad" | Level card, then stops, then lesson names clear of the track | Lesson names sit on top of the track line ("Distance over time" is crossed by it); level card says "Lessons 1 to 4", not a name | same |
| 3 | "it shows the top of the course" | Phone: the next lesson and Start are on the first screen | Phone: a full-screen course card fills the first screen; the path starts below it and the dock covers the medallion under it | `next-phone-dark-2-course.png` |
| 4 | "why does it highlight a border every time I click" | No ring on press; a ring only for the keyboard | A ring and halo appear on the pressed stop. The CSS already uses `:focus-visible` (`coursePath.css` line 233), so the cause is the chosen-stop style or focus moved by script; P1 finds which | `next-desk-light-3b-lesson-chosen.png` |
| 5 | "the buttons text for which lesson" | Dock: "Level 1 · Lesson 1", "Slopes & Lines", Start | Dock: "Level 1 · Lesson 4", "Turning points" (sentence case), "Continue"; the first click on the card opened "Remove from Library" by surprise | same |
| 6 | "the player is not good" | Lesson card with Back, Sema, Hint, Notes, Pen | Close, a short progress bar and a menu only; no Back, no Hint | `next-desk-light-4-lesson.png` |
| 7 | "the lesson pieces we made already are bad" | Question, centred large graph, answer tiles, Check and Skip | A title and a small graph pushed to the left with nothing to do; the first page's button already says "Finish" | same |
| 8 | (hierarchy) | Small caps label in the body font | The label "Level 1 · Interactive Lab" is in a monospace font in purple | same |
| 9 | "bugs, so many" | | A sample course opens on lesson 4 of 8 but the path shows lessons 1 to 3 done and 4 in progress while the lesson shows one page then Finish | `next-*-4-lesson.png` |
| 10 | (Stable has it) | Sounds on correct, wrong, hint, continue; mute in the header | No lesson sounds | |

Not captured: Stable's wrong-answer, hint and end-of-lesson screens (the scripted walk chose the first tile, which was right, and stopped after two pages); Stable phone course page with the dock (the phone walk stayed on Home, where Stable shows the course stack). The next build's first PR captures those by hand before any code moves.

## 5. What is brought back

Screens: the course page (desk: course card left, path right; phone: next lesson first, path under it), the lesson card, the end-of-lesson screen.

Parts: the medallion with its glyph and states (locked, ready, active, in progress, done), the level card, the percent chip, the dock, the lesson header (Close, Back, segmented progress, Sema, Hint, Notes, Pen), the answer tile grid, Check and Skip, the wide Continue, the explanation sheet after a wrong answer.

Motion: the dock rising when a stop is chosen, the path scrolling the chosen stop into the middle, tile press, the progress bar filling, the correct and wrong sheet rising. All `transform` and `opacity` only (N41); reduced motion turns each into a fade.

Sounds: the four cues (correct, incorrect, hint, continue), behind the existing sound setting. Each sound file passes the origin check before it comes in (AGENTS.md, "only our own work ships").

## 6. Which code is reused, and the gate in front of it

1. **Origin check first.** Several Stable components are named after the studied product (`BrilliantChoice.tsx`, `BrilliantMathInput.tsx`, `BrilliantPlanBuilder.tsx`, `BrilliantWorkedCard.tsx`, `BrilliantNodeMedallion` in `DivergingLevelPath.tsx`). Under N32 nothing from them comes in until an origin check has passed, file by file, and the blueprint names the commit and the check. PR P0 does that check. Files that fail are rebuilt from the screenshots and measured values, not copied.
2. **Taken nearly as is, after the check:** `CoursePath.tsx` (path layout and medallion), `LessonShell.tsx` (header, progress, Check and Skip, keyboard shortcuts), `ChoiceGroup.tsx` (tile grid, keys 1 to 4), the four sounds.
3. **Taken as reference, rewritten:** `GeoLessonPlayer.tsx` (1,901 lines, one component that knows every kind). Its rules for tries, hints and the explanation sheet are kept; its shape is not. On `next` each kind keeps its own renderer (below).
4. **Removed from `next`:** `src/site/course/LevelPath.tsx` and `coursePath.css` (1,240 lines) once the new path matches Stable side by side; the lesson-name glyph guess in `glyphFor` (the glyph comes from the page data instead).

Every taken file gets a blueprint (`write-a-blueprint`) saying why it comes in and what changed: React 18 to 19, `@syntax/ui` tokens to `src/site/ui`, Title Case labels.

## 7. Driven by the course core

The path and the player read only `packages/course`:

- The course: `CourseDoc` from `packages/course/src/doc.ts`. Levels come from the course itself (a level has a name, "Core Tools"), replacing `LESSONS_PER_LEVEL = 4` in `LevelPath.tsx`. If the schema has no level name yet, P2 adds it to `schema.ts` with an `upgrade.ts` step, so old courses still open.
- A lesson stop's glyph: a field on the lesson in the schema, with a default, replacing the guess from the lesson's name.
- Progress: `LessonProgress` from `store.ts`. The percent chip, stop states and the dock read it; nothing on the screen keeps its own copy.
- A page: each kind in `kinds.ts` (choose-one, keypad, build-from-tiles, worked, graph) has one renderer registered with `ViewRegistry.registerPage`. The player asks the registry; it never switches on kind names.
- Check, tries and feedback: one player part, shared by every kind, as on Stable's `LessonShell`: the kind says "an answer is ready" and "this answer is right, or here is why not"; the player owns Check, Skip, tries, hint, sheet and sound.

## 8. One renderer for the player and Canvas's page windows

A page is drawn by one function: `renderPage(page, state)`, the registry's renderer for that kind, inside a `PageFrame` that gives the card, the small caps label and the content width. Both hosts call the same thing:

- **The player** wraps `PageFrame` in the lesson header and the Check bar.
- **Canvas's page window** renders the same `PageFrame` at the same content width, scaled to the window with a CSS `transform` (never a second layout), with the Check bar shown inert. Editing changes the page data; the frame redraws.

The proof is a test that renders every kind's example both ways and compares the page box pixel for pixel, and a screen at `#/dev/pages` showing each kind as the player and as a Canvas window side by side. Shared code lives in `src/site/lesson/parts/` (exported for Canvas through the `/shared/` import map, canvas-in-syntax.md section 3 item 2).

## 9. Build order, each PR ending in something to click

| PR | What | Something to click |
|---|---|---|
| P0 | Origin check of every Stable file named above; hand capture of the missing Stable states (wrong answer, hint, end, phone dock) | A page of every Stable state, desk and phone, light and dark |
| P1 | Find and remove the ring shown on press, and the surprise menu on first click | Click a stop: no border; Tab: a ring |
| P2 | Level names and lesson glyphs in the schema, with upgrade | `#/dev/pages`: the sample course's levels named |
| P3 | The Stable path and medallions replace `LevelPath` | The course page beside Stable, desk and phone |
| P4 | The dock and the phone layout (next lesson first) | A phone: open a course, Start is on the first screen |
| P5 | The lesson header and card from `LessonShell` | Open a lesson: Close, Back, segmented progress, Hint |
| P6 | One player part: Check, Skip, tries, sheet; choose-one on the tile grid | Answer wrong, read why, answer right |
| P7 | The other kinds on the shared renderer, one PR each (keypad, build-from-tiles, worked, graph) | Each kind playable at `#/dev/pages` |
| P8 | Sounds, behind the sound setting | Hear the four cues; mute works |
| P9 | End-of-lesson screen | Finish a lesson |
| P10 | Canvas page windows use `PageFrame` | A page in Canvas and in the player, side by side, the same |

Each PR is compared with Stable side by side at 1440 by 900 and 390 by 844, light and dark, and walked with the keyboard alone.

## 10. Check every side

- Learner: the whole of this plan. Author: levels and glyphs are two optional fields with defaults. Builder: one renderer per kind, no kind names in the player.
- Against the original: Stable screenshots are the bar.
- Input: Stable's keys (1 to 4 to choose, Enter to check) are kept.
- Unusual situations: a page whose kind has no renderer shows "This page cannot be shown yet" with Skip, and logs the kind.
- Saved progress: the schema change ships with an upgrade step.
- Not checked: performance traces, real phones, the Stable states listed as not captured.
