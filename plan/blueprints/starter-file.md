# The starter course is a course file

Step 5 of [arch/PLAN.md](../arch/PLAN.md), decision N101. A leaf part.

## What it is for

The Unit Circle, the starter course offered in onboarding and on a friend's link, was 110 lines of course written inside `src/site/courses/installCourse.ts`. It is now `courses/starters/unit-circle.syntax`, read and checked through the course core like Syntax's other course files, so the command line tool (`syntax-course check`) and an AI can open and check it. It is not added to Syntax's own courses in the Library: it lives in `courses/starters/` so the Library's list (`courses/*.syntax`) stays as it is.

## Files

- `courses/starters/unit-circle.syntax`: the course, written out from the old object. The checker gives back the same course, with three fields in another order.
- `src/site/courses/realCourses.ts`: `starterCourses()` reads `courses/starters/*.syntax` the way `realCourses()` reads `courses/*.syntax` (one `readFiles`, a refused file left out and logged), so no file in `src/site/` imports from outside it (`clean-slate.test.tsx`).
- `src/site/courses/installCourse.ts`: `UNIT_CIRCLE_STARTER_DOC` is `starterCourses().get('sample-unit-circle')`. A missing or refused file throws when the module loads: it is our own file, and the test below stops a broken one before it ships.
- `src/site/courses/starterFile.test.ts`: the file passes, its id and lesson ids are the ones progress was saved against, and the site course is made from it.

## Saved progress

The id `sample-unit-circle` and the four lesson ids are unchanged, so progress, places and finishes saved against them still count.

## Other ways it could have been written

- **Put it in `courses/` with the others.** It would be offered in the Library and listed twice on Community.
- **Keep it in code.** A course an AI and the CLI cannot open, and the one course written a second way.
