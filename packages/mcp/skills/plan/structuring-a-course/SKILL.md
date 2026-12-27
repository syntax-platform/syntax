---
name: structuring-a-course
description: Decide which lessons a course has and their order, working back from the goal. Use when planning or adding lessons.
metadata:
  given: plan
---

# Structuring a course

Work back from the goal until you reach what they can already do. Keep **5 lessons** unless they asked for another number. Lesson 1 opens the course: what the subject is, what this course will teach, then a first try. That try is already a small version of the goal. Each later lesson adds one new thing. Help falls away, so the last lesson is the goal alone.

## Bad and good

**Bad.** From a Java course Claude made in Syntax: 27 lessons and 229 pages, from "Getting Started with Java" to "Exceptions". It covers the whole language and has no goal, so nothing is built and no lesson is aimed at anything.

**Bad.** From a Java course Gemini made in Syntax: 17 lessons, and every one is a single page where they write a program. Nothing is shown before they try, and lesson 17 gives as much help as lesson 1.

**Bad.** A plan for a percentages course:

1. Introduction to Percentages
2. Percentages and Fractions
3. Percentages and Decimals
4. Discounts, Tax and Interest
5. Review

Lessons 2 and 3 could swap places, so neither prepares for the next. Lesson 4 teaches three things. They use a percentage for something real only near the end, and lesson 5 has no goal of its own.

**Good.** Five lessons towards a quiz in Python. Lesson 1 opens the course with what Python is and a first print. Lesson 2 stores a word and prints it. Then asking the player, checking the answer with if, and a whole quiz of their own, alone. Take one lesson out and the next one breaks.

## What makes the order good

1. **Start from the end.** Write what they do alone in the last lesson first, then ask what they need just before it. Anything the goal doesn't need goes in `later`, because each extra lesson is time spent on something the goal never uses.
2. **The whole thing, made small, is the opening's try.** Lesson 1 already does a tiny but real version of the goal: a receipt with one easy discount, a program that prints a greeting. They see from the start what it is all for, and every lesson practises the whole task, not a piece they can't yet place.
3. **One step at a time.** Each lesson is one step past what they can already do. Not something they can do already, because that bores them, and not two new things, because then they can't tell which one went wrong.
4. **Each lesson stands on the one before.** A later lesson uses the earlier skills as parts, so they get practised without a review lesson. If two lessons could swap places, one isn't building on the other.
5. **Help falls away.** In lesson 1 they see one done before they try (`showing-a-worked-example`). In the middle lessons they get a start and finish it. The last lesson gives only the task. If the last lesson helps as much as the first, they never learn to do it alone.
6. **Each lesson proves its step before the next one starts.** Its last page asks for its `can` with no help. A gap left in lesson 2 makes lessons 3, 4 and 5 harder, because they stand on it.
7. **Look-alike ideas come apart.** Two ideas that look alike are muddled when taught side by side (`keeping-look-alike-ideas-apart`).
8. **The end mixes.** The last lesson mixes every kind of question and doesn't say which method each one needs, because choosing the method is part of doing it alone (`ending-a-lesson`).

## A whole plan

[example-plan.md](example-plan.md) is a whole plan for a percentages course. Lesson 1 is the opening, and its try already checks a receipt with one easy discount. Each lesson after it makes the receipt harder by one thing: any percentage, paying what is left, a second discount. Lesson 5 is the goal, alone. Finding the original price is in `later`, because checking a receipt never needs it.

## What each field is for

- `can`: what they do by the end of this lesson, as a verb you could watch.
- `by`: the lesson type of the main page, then what they do on it. Choose one where the learner makes the idea happen (`choosing-lesson-types`). On a program, `by` is `read-code` or `run-code`. `write-code` is the last page.
- `asks`: the question the lesson answers. The learner should be wondering it by page 3.
- `teach`: the answer to `asks`, as you will say it on the text page.
- `trap`: the mistake the lesson is built to catch (`predicting-learner-mistakes`).
- `words`: each new word and what it means (`explaining-new-words`).
- `later`: what the goal doesn't need, for another part.

## More than six lessons

Split the course into parts of four to six lessons, each with a goal of its own. End each part with a lesson that teaches nothing new and mixes the part so far. The next part starts by using the last part's goal, so nothing is left behind.

## Check it

- Take out one lesson. If the next one still works, the lesson isn't needed or is in the wrong place.
- Look at what is new in each lesson. If there are two things, make two lessons.
- Does lesson 1's try already do a small version of the goal? If the goal first appears in lesson 4, start it in lesson 1.
- Does the help get less from lesson to lesson?
- What the person asked about comes in lesson 1 or 2, not at the end.
- In maths, at least half the lessons have a main page where something moves: `take-hold`, or `plot` where the topic is drawn. Syntax refuses the plan otherwise.
- Each lesson after the first brings back something from an earlier one (`bringing-back-earlier-lessons`).
