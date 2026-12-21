# Step 2: Plan

## The plan

One line per lesson: a plain name and what the learner does in it.

> 1. **Variables Hold Values:** store a number, change it, and say what it holds after each line.
> 2. **Choosing with If:** read a condition and say which branch runs.
> 3. **Counting with Loops:** say how many times a loop runs, and fix one that runs once too often.

Lessons build in order: each uses the one before. Post the plan to the person, then save it with `create_course`, writing the first lesson in the same call.

## A lesson

6 to 10 pages that alternate teach and do:

| Part | Pages | What happens |
|---|---|---|
| Start | 1 to 2 | A small puzzle the learner can try from common sense, or one short teach page with one example. |
| Use it | 3 to 6 | Each teach page is followed by pages that use the idea, from spotting it to doing it. |
| Combine | 1 | A last page that uses this idea with one from before, or a real edge case (zero, a negative, one past the end). |

- A **teach page** is one idea in 2 to 4 sentences (under 60 words), with its example in a figure. Never two in a row.
- **Ask "what happens"** over a small example with one real trap. A good question is one a learner can get wrong for a reason.
- **Vary the kind** by what the learner does: at least two kinds in a lesson, never three choose-one pages in a row.
- **Bring back** something from an earlier lesson in each new one.
- **Harder as it goes:** spot it, then build it, then work it out with no help (a keypad, a trace).

## What makes a page good

The best lessons read like a patient teacher beside you:

| Don't | Do |
|---|---|
| A page explaining three things | One idea, then a question on it |
| "Which of these is a loop?" | "This loop starts at 0 and stops before 4. How many times does it print?" |
| Wrong choices nobody would pick | Each wrong choice is a mistake people make: off by one, `=` for `==`, the run for the rise |
| "Not quite, try again." | "`i < 4` stops at 3, so it prints four times, not five." |
| Code typed into the question | Code in a figure above it |
