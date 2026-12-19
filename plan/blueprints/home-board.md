# Blueprint: Home as the Board

## Purpose

Home at `/` laid out as the Board the owner chose (DECISIONS N78, item 1): the welcome and Your Progress on the left, the lesson to do next as one large card in its course's colour beside them, and the learner's other courses in one row below.

It is not for the Library, the course page, the lesson, or the top bar and its icon buttons, which another helper owns. It replaces the layout parts of `web-s2-home.md` and `web-f2-home-dashboard.md`. Their data, states, logs and slots still hold.

## What the person sees

- **Welcome.** Sema, "Welcome Back, Ada" at the site's display size, one quiet line. It is the right size from the start and does not move (the owner: it "takes too long to get smaller").
- **The lead.** The whole card is one link to the next lesson. There is no button. Its course's colour fills it: a wall lit behind the course's object, the course's pattern faint on the right only, a floor below. Top left: the verb ("Continue", "Start", "Try Again") and the course's name. Under it the lesson's name, large. At the bottom, the progress, now the second loudest thing: "Lesson 3 of 4" and one step for each lesson, 12px tall. The card is a `PressFace` that leans (`feel="lean"`, [press-face.md](press-face.md)): under the mouse it goes in a little toward the pointer, held down it sinks and tips toward the finger, and its title, a `PressName`, is underlined and caught by the glint. The object moves with the card, never by itself, and nothing glows (owner, 2026-12-13). The object is the course's pixel picture standing on nothing (`LessonObject`), the same picture its Library key shows, still.
- **Your Progress.** The Profile's own ring (`ProgressDonut`), lessons finished by subject, with its even gaps, hover, focus and pinned readouts. Pressing the middle of the ring shows every lesson in the Library: each subject's finished part, then the part still to do, pale. Pressing again goes back. The legend then reads "3/12". On the desktop Board each subject is one line, its name and its number, so the six a person can have at most stand beside the ring; the word "lessons" is left out there, because the card and the ring already say it. A screen reader still hears it. A "Profile" pill button opens Profile.
- **Your Lessons** (N88). Along the bottom, up to five of the learner's lessons as the Library's raised pixel keys (`LessonTile`, N106), each with its steps, with "Lesson 3 of 4" or "4 Lessons", and See All to the Library. With fewer than five, the row ends in an Add a Lesson tile; with none, the tile is followed by four empty places that fade, and a line says lessons will wait there. Both lead to Community in Settings (N89). On a phone the row slides sideways.
- **A new account** (N88). The same Board: the lead says Start Here and opens the first lesson to add, Your Progress is an empty ring that fills in, and Your Lessons is the empty card above. Nothing else is suggested.
- **Edit Home** (N88, N95). A pencil on the greeting, or Edit Home in the menu. Every card gets an outline and can be picked up anywhere on it, by mouse, finger or keyboard (Space, the arrows, Space). It lifts off the Board; its place is dashed, and the others move out of the way while it is held. Escape puts it back. Between the cards are three lines to pull (`HomeLineHandle.tsx`): the column's width, the bottom row's height, and the split of the two small cards; the arrow keys move them, Enter or a double press puts one back. Welcome and Your Progress have a Minus to put them away, and the bar has Show for each, Reset and Done. On a phone that bar takes the tab bar's place and there are no lines. The layout and sizes are kept in `syntax.home.layout.v1`; what cannot be read starts from the default, and what cannot be saved is logged (`home.layout_not_kept`).
- **Sizes.** A size is a share of the Board, held inside `LINE_LIMITS`, and the cards' least sizes are in `home.css` (`--home-column-least`, `--home-welcome-least`, `--home-progress-least`). The bottom row gives way first in a low window. Each card shapes itself to its own place with container queries: the ring stands over its subjects in a tall card, the Profile button is its arrow in a narrow one, Your Lessons shows three covers beside the column, and the greeting and Sema grow when they are given more than their words need (`welcomeFills`).
- **One screen.** From 1024px wide the whole Board is measured in one length, `--u`, which follows the window's height, so Home fits without scrolling and scrolls only below its least size. [home-fit.md](../design/screens/home-fit.md), section 1, has the sizes.
- **Gives way, then scrolls** (N117). Under 960px wide the Board is at least as tall as its cards' words and their smallest pictures, and takes the rest of the window above that; below it, Home scrolls instead of cutting anything. On a phone the cards are as tall as their words, and the spare height goes to the pictures (the big one down to 56px, the small ones to 48px). Between 640 and 959px the Board is never lower than 40rem and Your Lessons never lower than 15.5rem. An iPhone XR with Safari's bars showing (414 by 714) fits with no scroll, with lessons and for a new account.
- Desk, 960px and wider: columns `max(18rem, 360 --u)` and the rest, rows `auto`, the rest and `360 --u`. The grid comes from the saved layout (`gridOf` in `homeLayout.ts`). The two small cards (Welcome, Your Progress) always share the column and a wide card (Your Next Lesson, Your Lessons) never stands in it, because there it is squashed; what can change is which small card is on top, which wide card is beside them, the column's side and which row is first. That is 16 layouts, and `scripts/check-home-fits.mjs` opens every one, and low windows where Home may scroll, and fails on any word, icon or step bar a card cuts. It, with none, either or both small cards put away. A card put away gives its room to the one beside it. Under 640px the cards stand in one column in reading order (`sequenceOf`), Your Progress left out, and any two trade places exactly (`swapOnPhone`).

## Files

| File | Why |
|---|---|
| `src/site/home/HomePage.tsx` | The lead's new markup and the course list. Everything else is unchanged: data, states, logs, slots, the loading skeleton. |
| `src/site/home/homeLayout.ts` (N88) | The saved layout, `readLayout`, `gridOf`, `linesOf`, `welcomeFills`, `sequenceOf`, `swap`, `swapOnPhone` and `useHomeLayout`. |
| `src/site/home/HomeBoard.tsx` (N88) | The Board grid and Edit Home: dnd-kit's `DndContext`, one droppable and draggable place per card, the edit bar. |
| `src/site/home/HomeWelcome.tsx`, `HomeLineHandle.tsx`, `homeEditing.ts` (N95) | The greeting, which grows with its card; a line that can be pulled; whether Home is being edited, so the menu can start it. |
| `src/site/home/HomeMore.tsx` (N88) | Your Lessons: the Library's lesson keys, the Add a Lesson tile and the empty card. |
| `src/site/home/HomeProgress.tsx` (new) | The Your Progress tile: heading, one line, the Profile button, and `ProgressDonut` with `everything`. |
| `src/site/home/HomeDecor.tsx` | `courseColorVars(hue)`, `CourseGround({ courseId })`, and `LessonSteps`, which now takes its colour from the tile around it. |
| `src/site/home/HomePage.tsx` and `home.css`, for the press | The lead, the course cards and Add a Course are `PressFace` links; `home.css` gives them only their colours (`--press-face`, `--press-side`, `--press-lit`, `--press-name-*`), size and insides. A loading card is `sx-home-up-waiting`, a plain place with no press. |
| `src/site/home/home.css` | The ground, the lead, the course list, the tile, the Board grid, the phone order, reduced motion. Leftover styles for the old lanes and cards are deleted. |
| `home.css`, `HomeSema.tsx`, `SiteFrame.tsx` and `frame.css`, for the fit | `--u` and everything measured in it. Sema is drawn at 64 in a window under 800px high, because pixel art has no sizes in between. Home's `main` has its own class, `sx-site-main-home`, so `--u` can count the space above and below the Board, and `frame.css` reads the space below from `--sx-main-bottom`. |
| `src/site/components/ProgressDonut.tsx` | The optional `everything` prop and the button in the ring's middle. `LearningStatsIsland` is deleted: nothing uses it any more. |
| `src/site/components/progressDonut.css` | Pale "still to do" segments and the middle button. The unused stats grid styles are deleted. |
| `src/site/courses/stats.ts` | `subjects: SubjectProgress[]` on `LearningStatsSummary`. |
| `src/site/course/coursePattern.ts` (new) | Each course's pattern, worked out from its subject, as a CSS image. |
| `src/site/pixelCards/LessonTile.tsx` | `LessonObject`: a course's pixel picture with nothing behind it (N106). The three.js renders that were here are deleted. |
| `courses/sample-charts-that-tell-truth.syntax` | Its colour goes from rose to plum, so Charts and Counting no longer share one colour. |

## Exports

- `HomeProgress({ stats: LearningStatsSummary, state: ProgressStatsState, onRetry?, onOpenProfile? })`.
- `ProgressDonut` gains `everything?: readonly SubjectProgress[]`. Without it, the ring is exactly what Profile has today.
- `interface SubjectProgress { id; label; done; total; color: ThemeColorPair }`.
- `courseColorVars(hue: CourseCoverHue): CSSProperties` sets `--course-l` and `--course-d`, the course page's names.
- `CourseGround({ courseId })`, `LessonObject({ lesson, className? })`, `coursePatternUrl(courseId): string | null`.
- `LessonSteps({ total, done, animate? })`. The `hue` prop is gone.

## Key lines

- **Subjects, one order and one set of colours.** `groupBySubject` groups every enabled course with lessons by subject, adding `done` and `total`. Subjects with something finished come first, most first. The rest follow, largest first. Each subject takes the colour of its courses that count most, by lessons finished or, with none finished, by lessons in all. Past six, the smallest are joined into "Other". The donut's subject slices are the subjects with `done > 0`, so Home and Profile can never disagree on a subject's colour.
- **Every lesson.** With `everything` given, the middle button toggles `showAll`. The ring's segments are then each subject's `done` and its remainder (`id + ':left'`, drawn pale), built by the same `buildDonutSegments`, so gaps and corners are identical in both views. Hover and pins work on whole subjects: `sliceOf` strips `:left`. With nothing finished, the empty ring keeps the button, so a new learner can still see what is ahead.
- **The ground.** `--ground` is the course colour 92% with black. Dark mode: 52% with the dark page. `--ground-lit` lightens it behind the object, `--ground-floor` darkens the band at the bottom. The pattern sits on the wall only and fades out over the left half, where the words are.
- **Steps.** `--step-ink` and `--step-rest` come from the tile: white on the lead, the course's own colour in the list.

## Edge cases

- A notice strip under the bar, or an island an extension adds, makes Home scroll by its own height.
- A course with no picture drawn for it: the one its cover's kind stands for, or the building blocks (`sceneForLesson`).
- No pattern: a plain ground.
- Offline course: the card is dimmed and does nothing. "Needs a connection" replaces the course name.
- A course that did not load: "Try Again" as the verb, "Your progress in it is safe." as the line, no steps.
- Long names: the lead's title wraps and is balanced. The list clips its name and line with an ellipsis, on one line each.
- More than 14 lessons: one continuous bar instead of steps (unchanged).
- Reduced motion: no lean, lift or tip, an instant press, no fades on the ring's middle or segments. The ring and list still change at once.

## Tests

`home.test.tsx`, `f2-home-dashboard.test.tsx`, `ua3-home-audit.test.tsx`, `account-states.test.tsx` and `profile-v2.test.tsx` cover the states and wording. They were updated where they checked the old layout: the twelve-column grid, the cover outline on hover, the sideways lane, and the meta line "Circuits That Decide, lesson 3 of 4". These now check the Board grid, the press (the key's focus ring and the name's underline in `pressFace.css`, no glow, no picture moving on its own), the one-column phone list, the course list's hover, and "Lesson 3 of 4".

## Other ways

1. **A ring of Home's own with no gaps.** Tried first: each colour drawn from its start to the top, so every edge lies over the colour before it. It looked like stacked shapes and its pale parts looked like holes. The owner asked for the Profile's ring, gaps and all, and for it to respond to the pointer. One ring for both screens is simpler.
2. **The old 5, 3 and 4 grid with a white lead card and a blue button.** That is what the owner called flat. The Board puts the lesson first, in colour.
3. **Patterns as image files.** Eight more files, with no way to recolour or tune them. Code that draws each one is smaller and stays sharp at any size.

## Against the original

Not compared side by side: N78 builds Home to the owner's own design, and the owner judges it. What must not get worse from today's Home: one press reaches the next lesson, the keyboard order (welcome, lead, Your Progress, Next Up) is kept, and every state keeps its words.

## From the product study

Nothing. The press is the owner's request, written from their description and tuned with them on the trial.
