---
name: fixing-the-writing
description: Cut what tells the learner nothing, and make every sentence plain. Use after writing each lesson.
metadata:
  given: look-back
---

# Fixing the writing

Read every line as a learner who only wants to know what happens. Delete selling lines, praise, announcements, reminders, "simply", and task lines that would fit any page. Then make what is left short and plain: about a dozen words a sentence, one thing each, joined with "because" or "so". One line starting "Note:" may name a trap.

## Bad and good

**Bad.** From a Java course Claude made in Syntax: "Loops repeat a block of code. They save time, reduce errors and make code more readable."
**Good.** "A loop runs the same lines again and again. This one prints 0, then 1, then 2."

**Bad.** The same course: "Loops and if/else work great together."
**Good.** "A loop can check each number. If it is even, print it."

**Bad.** From a Java course ChatGPT made in Syntax: every reading page says "Understand the idea", and every question "Choose the best answer".
**Good.** "What does this loop print?" The task names this page.

**The page to study.** W3Schools, on the while loop (java_while_loop.asp): "Note: Do not forget to increase the variable used in the condition (i++), otherwise the loop will never end!" One line names the mistake and what happens if you make it.
**Good, in our own words.** "Note: if `left` never goes down, the loop never stops."

**The page to study.** W3Schools, on if and else (java_conditions.asp): "Think of it like real life: If it rains, take an umbrella. Otherwise, do nothing." One everyday case, in eleven words.
**Good, in our own words.** "If the number is even, print it. Otherwise, skip it."

## Delete

- selling: "They save time, reduce errors and make code more readable", "fast, flexible and powerful"
- praise: "Great job!", "You've got it!"
- announcements: "Let's explore", "In this lesson", "Here's the key insight"
- reminders: "Remember that", "Keep in mind", "It's important to note"
- "simply", "just", "easily", "of course": if it is easy, they will see; if it isn't, these words make them feel slow
- task lines that fit any page: "Understand the idea", "Choose the best answer", "Read this"
- a last sentence that says the one before it again in a catchier way

## Rewrite

Every line on the left is from a course an AI made in Syntax.

| Before | After |
| --- | --- |
| A `for` loop is convenient when you know the counter pattern. | Use a `for` loop when you know how many times the lines should run. |
| `continue` skips the rest of the current iteration and moves to the next check/update. | `continue` skips the rest of this turn, and the loop goes on with the next one. |
| i is the usual name for a counter (short for index or iterator). | `i` counts the turns: 0, then 1, then 2. |
| A do/while loop runs the body FIRST, then checks the condition. | A `do while` loop runs its lines once before it checks the test, so they always run at least once. |
| Note the semicolon after while (condition), with a long dash before "it's required here". | Note: a `do while` loop ends with a semicolon after the test. |
| Real-life: loops with decisions | Loops That Make Decisions |
| Fix `dropRate` so dividing `drops` (`7`) by `tries` (`2`) keeps the `.5` and prints `3.5` instead of `3.0`. | This prints 3.0. Make it print 3.5. |

- No slashes for "or": "check/update" is two words that need an "or".
- No capitals for stress: if FIRST matters, say why it matters.
- No long dashes. Use a full stop or a joining word.
- "Involves", "plays a role", "allows" and "enables" name no happening. Say what happens.

## A whole page

Before, the first page of a loops lesson ChatGPT made in Syntax:

> A loop repeats a block of code. Without loops, printing many numbers or checking every item would require repeated statements. A loop needs a stopping condition. Common bugs include a condition that never becomes false or a counter that moves in the wrong direction. Before running a loop, identify its starting value, its condition, and how the value changes. Trace the first few iterations by hand to understand why the loop includes or excludes its final value.

Six ideas, instructions they can't follow yet, and no loop. After:

> A `while` loop runs the same lines again and again, as long as a test is true. This one counts down from 3.
>
> ```
> left = 3
> while left > 0:
>     print(left)
>     left = left - 1
> print("Go")
> ```
>
> What does it print?
>
> Note: if the test never becomes false, the loop never stops.

The other five ideas wait for pages of their own.

## Then read the whole lesson

- If several reasons or replies begin the same way, change some of them.
- Use one name for one thing on every page.
- If you changed a reply to a wrong answer, check that it still describes that answer.
- Never copy a sentence from W3Schools or any other site. Write your own in the same plain shape.
