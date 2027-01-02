---
name: build-lesson-type
description: Build or change the code of a lesson type with the parts Syntax already has, and register it everywhere it must be known. Use when writing a lesson type, a control in a lesson, something that is dragged, a graph, a simulation, a reply or a hint.
---

# Build a lesson type

Planned already? If not, [plan-lesson-type](../plan-lesson-type/SKILL.md) comes first. A picture, a simulation or a text starts from
somebody else's: [find-a-library](../find-a-library/SKILL.md).

## Use the part that exists

A second one of anything here is a fault, however good it is. Paths are under `src/site/lesson/`.

| For | Use | The mistake made before |
| --- | --- | --- |
| anything dragged | `parts/core/Handle.tsx` with `useHold.ts` | three handles at once, one of them a square with two lines |
| a value on a line | `parts/core/Slider.tsx` | a browser's own slider, restyled |
| a tile or row that is carried whole | `parts/core/useTiles.tsx` | tiles that lost the finger at the edge |
| the question | `parts/core/Question.tsx` | a heading with a size of its own |
| answers to choose from | `parts/core/AnswerTile.tsx`, `LongAnswers.tsx` | answers larger than the question |
| a graph | `parts/plot` | a new graph for each type, each worse |
| lines and numbers in a figure | `parts/figures/hand.css` | thick lines, tiny numbers |
| a program and what it prints | `parts/code/Console.tsx`, output under it | half the screen for an empty output |
| code the learner types | `parts/code/workspace/` | the standard all others are held to |
| maths keys | `parts/maths/MathsPad.tsx` | a calculator of keys the question did not need |
| working on paper | `parts/solution/PaperSolution.tsx` | plan, pens and help all open at once |
| lesson words | `parts/core/Rich.tsx`, `LessonWords.tsx` | a block of plain text |
| the bar and its button | `screen/FootBar.tsx` | a floating island |
| a reply | `screen/Note.tsx` | thrown to the side of the page |
| help that is pressed on the picture | `parts/help/PickPart.tsx` | a longer explanation |
| a pop-up | `Sheet`, `Dialog` in `src/site/ui` | one that could not be swiped down |

Something is missing? Add it to the shared part, so that every type gets it.

## How it must feel

- **It snaps.** It stays on a step, then goes to the next at once, with a click, after about a third of the way
  (`stepping.ts`). A smooth glide was tried and refused the same day.
- **The right value is easy to land on.** Whole steps unless the question needs decimals, and then it can be typed too.
- **Nothing moves that was not touched.** Checking, typing and choosing never shift the question or the picture. Room for the
  reply is kept from the start by `screen/fit.ts`.
- **Only `transform` and `opacity` move.** A celebration of its own goes in `wins/`.
- **Nothing is made plainer to be faster.** Load it ahead instead, as `parts/simulation/ahead.ts` does.

## How it answers

- Continue is not reachable until the answer was checked. Cannot tell if it is right? Say so, and never mark it wrong.
- A wrong reply says where the thinking went off, with the learner's own value in it. It never gives the answer.
- Plan, hint and reference are closed at the start.
- A question worked out in full opens on paper, and one button turns to typing (N249).

## Register it

1. **The rules:** `packages/course/src/lesson-types/<subject>/<type>/`, a `LessonType` (`lesson-types.ts` says what each
   field is). Its first line says subject, topic, level and grade.
2. **Its name:** `register` it in `courseLessonTypes`, `packages/course/src/parts/index.ts`.
3. **Whether it is offered:** a line in `lesson-types/subjects.ts`. While you work it is `gated`, with the reason. It becomes `offered` when
   [judge-lesson-type](../judge-lesson-type/SKILL.md) has nothing left.
4. **How it is drawn:** `src/site/lesson/types/<subject>/<type>/`, and a line in `DRAWINGS`, `src/site/course/pages.tsx`.
5. **On show in Dev:** an entry in `src/site/pages/DevPartsPage.tsx` with a right and a wrong answer, so it opens at
   `/dev/parts?lesson=<id>`.
6. **What the robot can point at:** put `data-picture` on the picture, and teach `packages/course/src/point.ts` the names of
   its parts. Its voice never reads the page out (N263).
7. **Tests:** one right answer said three ways, the common wrong one and its reply, and the keyboard alone.

## The example is copied

An AI copies the `example` before it reads a rule. So it is the best page you can write: a question of 4 to 12 words at high
school level, or real code, with a reply that gives the reason. `keypad` still counts pencils in boxes, and AIs write like it.

## A simulation

PhET's own, wrapped in one file in `<subject>/simulation/<topic>/`: [find-a-library](../find-a-library/SKILL.md), step 4, says
what stands in it. `<subject>/simulation/index.ts` names it. It opens set for the question. Ask for something that is not
written on the screen, or it is dragged until the number is right. Then run `node scripts/simulations.mjs` and
`node scripts/try-simulations.mjs <folder> <name>`. Add one at a time.

## Before you hand over

`npm run test:changed`, `npx tsc -b`, the two tests in [lesson-types](../lesson-types/SKILL.md), then
[judge-lesson-type](../judge-lesson-type/SKILL.md).
