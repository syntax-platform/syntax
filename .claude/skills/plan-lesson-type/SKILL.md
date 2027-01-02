---
name: plan-lesson-type
description: Decide whether a lesson type should exist, and where it belongs (subject, topic, level, grade), before any code is written. Use when somebody asks for a new lesson type, a new way to answer, a new simulation or "something for" a school topic.
---

# Plan a lesson type

This takes half an hour, not a day. Write the answer to each step in a line or two, and show them with something real on a
phone. Types made as they came to mind are how we got nine that had to be ended.

## 1. Must they work it out first?

Write down the question, and what the learner does between reading it and answering it.

- **Make it** when they must calculate, reason or write before they can answer: a length from two angles, the line where a
  program goes wrong, where a vertex lands.
- **Do not make it** when a person who knows nothing can pass by dragging, tapping or trying until it turns green. Play it
  that way for one minute. If you get through, it is over (N240).

A control may give the answer. It may not be how the answer is found: "the line goes up 2 for each 1 across, put B at x = 3" is
right, "move it until it fits" is not.

## 2. Does one we have do it?

Open `packages/course/src/lesson-types/subjects.ts`. It is the one list, with what each type is for in each subject.

- The same answer with another picture is **not a new type**. Give the page a figure.
- A new topic for a graph is a page of `plot`. A new simulation is one file (see
  [build-lesson-type](../build-lesson-type/SKILL.md)).
- Nearly right? Improve that one. It repairs every course that uses it.

Only when the learner would do something that none of them lets them do is it new.

## 3. Who made it already?

Read [find-a-library](../find-a-library/SKILL.md) and do it now, before you think about what ours would look like. What is found
decides the rest: what can be set, what can be read, and so what can be asked. Nothing found? Write where you looked.

## 4. Which part of the course needs it?

Name the course and the expectation, in the curriculum's own words: for example MPM2D, "solve systems of two linear equations".
Read it in Ontario's own document, not from memory. No expectation, no type.
List the other units of that course beside it, and what answers each: the owner wants to see the whole set and its gaps, and the
largest gap is made first. On their computer that list is `~/syntax-work/lesson-types/HIGH-SCHOOL.md`.

Then find two more topics that would use it. One that serves a single question is a figure, not a type.

For coding, name the track (beginner, intermediate, advanced) and the real thing people do at a keyboard that it teaches.

## 5. Where does it go?

| | Say | Today |
| --- | --- | --- |
| Subject | `core` if every subject uses it, else the folder of its subject | the folder, in both trees |
| Topic | the part of the subject: algebra, optics, loops | a folder inside, once there is more than one |
| Level | high school; or beginner, intermediate, advanced for coding | `levels` on its line in `lesson-types/subjects.ts` |
| Grade | 9 to 12 and the course code, for school | the same line |

The two trees are `packages/course/src/lesson-types/<subject>/<type>/` for its rules and
`src/site/lesson/types/<subject>/<type>/` for how it is drawn. A test fails for a new folder anywhere else. Copy the
simulations: shared parts in `core/simulation/`, each subject's own in `maths/simulation/` and `science/simulation/`.

All four are on the type's one line in `lesson-types/subjects.ts`, and a test fails when one is missing.

## 6. How do the best do it?

Every time, before you design. Not after the owner says ours is worse.

- On the owner's computer, `~/reference/brilliant/AGENTS.md` has the rules: read the **code and the lesson text**, never
  screenshots. `readable/` has the types, `capture/content/` the lessons. For code, look at how boot.dev sets a task.
- Write three lines in your own words: what it makes the learner do, why that works, and what ours will do.
- Then close it and build ours. No code, sentence, number, colour or drawing of theirs goes into the repository, a prompt or an
  example.

## What you show before building

Six lines and one picture:

1. the question, in 4 to 12 words;
2. what they work out, and how they give it;
3. what a wrong answer most often is, and what the reply says about it;
4. the expectation, and two other topics;
5. why no type we have can do it;
6. whose work it is made from, and its licence.

The picture is the real library on a phone screen, 414 by 714, with real numbers in it; a rough only where nothing was found. If it is crowded there, the idea holds two
moves. Split it.

## Left out on purpose

- Stories with people in them. A number from a lab, a building or a program does the same job.
- Types below high school.
