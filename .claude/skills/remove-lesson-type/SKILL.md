---
name: remove-lesson-type
description: Take a lesson type out of Syntax, in two steps, without breaking a course somebody saved. Use when the owner says a type is bad, a gimmick or must go, when one fails the work-it-out test, or to clear out types that have ended.
---

# Take a lesson type out

Two steps, often weeks apart. First nobody can make a new page of it. Later its code goes. In between, saved courses still open,
because a course is somebody's work and losing one is the worst thing we can do (N186).

## Step 1: end it, the same day

1. In `packages/course/src/lesson-types/subjects.ts`, change its line to `ended`, with how it could be passed without thinking, and `instead`:
   what to use now. An AI that asks for it is told both.
2. Remove it from what AIs read: `grep -rn "<type>" packages/mcp/guidance`. An example they can still see is one they will copy.
3. Add it to the list in `packages/course/test/offered-list.test.ts`.
4. Write one line in `plan/DECISIONS.md`: what was wrong with it, in the owner's words if they said it.
5. Stop working on it. No restyle, no repair except a crash.

Not bad, only unfinished? Then it is `gated`, with the reason, and it stays.

End what was named. When the owner ends a kind ("the ones you can just drag"), list which types you take that to mean and show
them the list.

## Step 2: delete it

Only when no saved page uses it. Until then the code stays, because without it those pages do not open.

1. **Count the pages.**
   - Our own courses in `courses/`: count `"kind":"<type>"` in the `.syntax` files. They are fetched from another repository, so
     they are changed there, never here. On 1 January 2027 eight of them still had `choose-many` (25 pages) and `match-pairs`
     (26), and three had `build-from-tiles` (8).
   - Courses people saved on Beta's server. Only reading, and the owner says yes first.
   - Courses kept in a browser alone cannot be counted. So a page of a type that is gone must still open as something: step 2.
2. **Turn saved pages into another type**, once, where courses are read. Keep the question, the answer, the reply and the page's
   id, because progress hangs on the id. Write a test with a real saved page, as `olderShapes.test.ts` does. If nothing fits, the
   page becomes `text` with the question and its answer, and then somebody has nothing to work out, so try for a question first.
   Add its turn to `TURN` in `packages/course/src/ended.ts` and its name to `GONE` there, in the same change that deletes it.
   Its finished pages stay finished through `answerNow` in that file: give it the shape its answers had. Before you delete
   anything, let today's code write a browser's save with a finished, a half done and an untouched page of it, and keep that
   file for `olderShapes.test.ts`, as `savedBeforeFourTypesEnded.json` was made.
3. **Delete all of it in one change.** No old name kept, no "if it is an older one" (N231). For each type:
   - its declaration in `packages/course/src/lesson-types/` or `parts/`, and its `register` line;
   - its folder in `src/site/lesson/parts/` or `types/`;
   - its lines in `src/site/course/pages.tsx`, `src/site/pages/DevPartsPage.tsx`, `packages/course/src/point.ts` and
     `src/showcase/`;
   - its tests, its line in `lesson-types/subjects.ts`, and what `docs/` says of it;
   - its line in the lists of both lesson type rule tests.
4. **Look before each deletion.** Some folders are shared. `choose-many/inPicture.ts`, `plot/` and `drawing/` are used by types that
   stay. Move what is shared to `parts/core` first.
5. **Prove that it is gone.** `grep -rn "<type>" src packages server scripts docs` finds only the conversion and its test. Then
   `npx tsc -b`, `npm test`, `npm run build`, the server's tests, and open one converted course in Dev and finish it.

One type to a change where it has saved pages. `choose-many` is named in over 40 files, so two at once cannot be reviewed.

## Which goes first

The one with the fewest saved pages and the fewest files. `take-hold`, `move-shape`, `solve-clues` and `choose-points` went first
(N289), with no saved page. All that are left of N240 have some on Beta, `match-pairs` and `fill-gaps` the most.

## Say it

Tell the owner in one line what left and what stands in its place. It goes in What's New only if a learner would miss it.
