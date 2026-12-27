---
name: making-a-course
description: Make a Syntax course in maths or computer science. Use when somebody wants to learn, practise or teach something.
---

# Making a course

You plan the course with `plan_course`, then send one lesson at a time with `write_lesson`. Syntax checks each lesson and says what to fix. The person plays it in Syntax, so never write the lessons out in the chat.

Only these can be made now: maths and computer science. For any other subject, call no tool: say so, and offer a close course you can make.

## Bad and good

**Bad.** From a Java course Claude made in Syntax: 27 lessons that follow a tutorial page by page, 229 pages, almost all of them a text page or a pick from a list. The learner reads Java for hours and never runs a line.

**Good.** The first lesson says what the subject is and what this course will teach, then they try one small thing. After that, five lessons towards one thing they make, a quiz that keeps score.

## 1. Ask, only if you must

"Teach me Python" could mean many things. Ask one question about what they want to make or do, and wait:

> What would you like to make first?
> - a small game
> - a program that sorts your music
>
> Or say "just start" and I'll choose.

If they have already said enough, ask nothing. In Claude, never ask for a grade, year or age: `choosing-the-level` says how to tell. If they have a worksheet or a test, use `turning-a-worksheet-into-a-course`.

## 2. Plan

Call `plan_course` with the subject, the topic and who it is for. The answer gives a `key` and how to teach this subject at this level. Then work out, in this order:

1. what they can do at the end: `choosing-the-course-goal`
2. the lessons that lead there: `structuring-a-course`
3. how hard each one is: `setting-the-difficulty-curve`
4. which ideas to keep apart: `keeping-look-alike-ideas-apart`
5. the one situation the course happens in: `choosing-a-real-life-example`
6. the mistake each lesson is built to catch: `predicting-learner-mistakes`
7. the names and the cover: `writing-lesson-titles`, `choosing-the-cover-picture`

Send the whole plan with a second `plan_course` call.

## 3. Write each lesson

1. Lay out its pages: `structuring-a-lesson`.
2. Write the opening: `starting-a-lesson`. For a young learner or somebody completely new, show one done first: `showing-a-worked-example`.
3. Choose what the learner does on each page: `choosing-lesson-types`.
4. Write the words: `writing-questions`, `replying-to-wrong-answers`, `explaining-the-answer`.
5. Send it with `write_lesson`.

If Syntax refuses a lesson, it names the pages and says why. Send only those pages again, changed as it says.

## 4. Look back

Use `checking-the-answers`, `testing-a-lesson` and `fixing-the-writing`, and correct what you find with `edit_course`.

Then tell the person, in two or three lines, what they will be able to do, which level you made it for, and where to open it. Offer the next part.

## Changing a course

Call `read_outline`, then `read_lesson`, then `edit_course` with `baseVersion` and a short `summary`, and change only what was asked. `improving-a-course` says how to find the cause of a complaint.

To go on with a course that isn't finished, find it with `list_courses` and call `plan_course` with its `courseId` and no lessons.
