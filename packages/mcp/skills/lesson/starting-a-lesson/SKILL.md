---
name: starting-a-lesson
description: Write the first page of a lesson, with what it is, the smallest example and something to do. Use for every lesson.
metadata:
  given: write
---

# Starting a lesson

Start the way a good reference page does. The first sentence says what they are learning and what it does, in about a dozen plain words: "A `for` loop runs the same lines a set number of times." On the same page comes the smallest example and something to do with it at once: say what it prints, change one number, or press a line to see its job. No welcome, and no list of what the lesson covers.

## Bad and good

**Bad.** From a Java course Claude made in Syntax, the lesson on while loops opens: "Loops repeat a block of code. They save time, reduce errors and make code more readable." The first sentence is the right kind. The second sells three things they can't see, and no example follows, so there is nothing to look at or do.

**Good.** "A `while` loop runs the same lines again and again, as long as a test is true. This one counts down from 3." Beside it, four lines of code. They press each line to see its job, then say how many numbers it prints.

**Bad.** "Welcome! Today we will explore percentages and why they matter." Nothing is said, and nothing is done.

**Good.** "A percentage is a number out of every 100. A shop takes 30% off a £100 coat. How much comes off?"

## The first sentence

| It is | Say | Like |
| --- | --- | --- |
| something that keeps a value | what it keeps, and why | A variable keeps a value under a name, so you can use it later. |
| something that does a job | the job | A `for` loop runs the same lines a set number of times. |
| one of two ways | when to use this one | When lines should run until something changes, use a `while` loop. |
| a maths idea | what it means | A percentage is a number out of every 100. |
| a rule | what it is true for | In every triangle, the three angles add up to 180°. |

- About a dozen words. One idea, and the name of it.
- It has to be true and usable. "A variable is an important part of programming" is true and says nothing they can use.
- It uses only words they know. If it needs a new one, it is the wrong sentence (`explaining-new-words`).

## The example beside it

- The smallest one that shows the whole idea: three or four lines of code, or one shop, one price, one discount.
- Say in a few words what this example does before they look: "This one counts down from 3." They know what to watch for.
- Then something to do with it straight away. Reading it is not enough.

For code, the first page is often a `read-code`: the sentence and what the example does in `body`, a note on each line, and one `try` that changes a line so they see what it does.

```json
{
  "kind": "read-code",
  "title": "Repeating Code",
  "body": "A `for` loop runs the same lines a set number of times. This one says hello three times.",
  "language": "python",
  "code": "for i in range(3):\n    print(\"Hello\")\nprint(\"Done\")",
  "notes": [
    { "on": "for i in range(3):", "say": "`range(3)` counts 0, 1 and 2, so the loop has three turns.", "try": { "put": "for i in range(5):", "see": "Now there are five turns, so Hello prints five times." } },
    { "on": "print(\"Hello\")", "say": "This line is pushed in under `for`, so it runs once on every turn." },
    { "on": "print(\"Done\")", "say": "This line is not pushed in, so it runs once, after the last turn." }
  ]
}
```

For maths, the sentence leads the first question:

```json
{
  "kind": "choose-one",
  "prompt": "A percentage is a number out of every 100. A shop takes 30% off a £100 coat. How much comes off?",
  "why": "30% means 30 out of every 100. The coat costs exactly 100 pounds, so 30 of them come off: £30.",
  "choices": [
    { "label": "£30", "right": true },
    { "label": "£70", "hint": "£70 is what is left to pay. The question asks how much comes off." },
    { "label": "£3", "hint": "That would be 3 out of every 100, which is 3%." }
  ]
}
```

## The second and third page

Stay with the same example and change one thing each time: five turns in place of three, or 30% of £50 in place of £100. Each page says in its first words what changed. Then the text page explains why it came out that way (`writing-explanations`).

## For a young child, or a method with several steps

Show it done once before they do anything (`showing-a-worked-example`), and ask them to predict on the second page instead.
