---
name: showing-a-worked-example
description: Show a problem solved, then take the help away step by step. Use for young learners and beginners.
metadata:
  given: write
  levels: elementary, beginner, middle-school
---

# Showing a worked example

For a young learner or a complete beginner, show one problem solved first, with the reason for each step. Then a twin with the last step left to them, then one alone.

## Bad and good

**Bad.** From a Java course Claude made in Syntax, a text page shows a whole while loop with its output written under it, `// 0 1 2 3 4`, and no reason for any line. They can see what it does, not why, so the next program surprises them again.

**Good.** The same program with a note on each line: "`i` starts at 0", "the test runs before every turn", "`i++` adds 1, so the test fails after 4". Then a twin program with the last line missing.

## Four pages

The method is solving a two-step equation. The same kind of problem comes three times, with new numbers each time.

**1. All of it done.** Put it in Lesson 1's opening pages. On a later lesson, open on a try first (`starting-a-lesson`), and put this worked example on the lesson's one text page after the first tries. Each step gets its reason:

```json
{
  "kind": "text",
  "body": "A gym asks £20 to join and £5 a visit. Sam paid £45. How many visits was that?\n\nThe £20 was paid once, before the first visit, so take it away first:\n$45 - 20 = 25$\n\nThe other £25 paid for visits at £5 each, so share it into fives:\n$25 \\div 5 = 5$\n\nSam went 5 times."
}
```

**2. Why one step is there.** Asking why a step was done makes them read the example instead of skimming it:

```json
{
  "kind": "choose-one",
  "prompt": "Why was the £20 taken away before sharing the money into fives?",
  "why": "Only the money for visits comes in fives. The £20 was paid once, so it has to come off before the rest is shared out.",
  "choices": [
    { "label": "It was paid once, not every visit", "right": true },
    { "label": "Taking away always comes first", "hint": "Sometimes you share first. Here the £20 isn't part of any visit, and that decides it." },
    { "label": "20 is bigger than 5", "hint": "The size of the numbers doesn't decide it. Ask which money was paid for visits." }
  ]
}
```

**3. The first step done, the last one theirs:**

```json
{
  "kind": "keypad",
  "prompt": "A gym asks £15 to join and £8 a visit. Ana paid £63, so £48 went on visits. How many visits was that?",
  "sameAs": "48 \\div 8",
  "form": "number",
  "mistakes": [
    { "entry": "8", "say": "You shared out all £63. £15 of it was paid once, to join, so it isn't part of the visits." },
    { "entry": "48", "say": "£48 is what the visits cost. Each visit is £8, so how many eights is that?" }
  ],
  "why": "The £15 to join is already taken off, so all £48 paid for visits. At £8 each:\n$48 \\div 8 = 6$"
}
```

**4. Alone.** No step is given:

```json
{
  "kind": "keypad",
  "prompt": "A gym asks £10 to join and £6 a visit. Leo paid £52. How many visits was that?",
  "sameAs": "(52 - 10) \\div 6",
  "form": "number",
  "mistakes": [
    { "entry": "42", "say": "£42 is what the visits cost, after the £10 to join. Each visit is £6." }
  ],
  "why": "Take off the £10 that was paid once, and share what is left into sixes:\n$52 - 10 = 42$\n$42 \\div 6 = 7$"
}
```

Then the lesson goes on to harder questions (`making-questions-harder`). Don't add a second text page.

## In code

The same three steps work with programs:

1. `read-code`: a whole program with a note on each line saying why it is there.
2. `fill-gaps` or `run-code`: a twin program with one line missing, the last one.
3. `write-code`: they write the new line. Earlier lines stand in `code`, except on the first print.

`put-in-order` fits between 1 and 2 for a beginner: they put the lines of the program in order before they write any of them.

## Make it work

- Keep the twins alike. Change the numbers and the names, never the method, until the last page.
- Take the help away from the end: first the last step is theirs, then the last two. The first step is the one they saw most often.
- Give a reason for every step of the example, in the words of the situation: "paid once, before the first visit". A step with no reason is copied, not learned.
- Show the whole example on one page. Split over several pages, it has to be held in memory.
