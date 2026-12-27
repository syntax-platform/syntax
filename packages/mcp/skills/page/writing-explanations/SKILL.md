---
name: writing-explanations
description: Write the text page that explains what the learner just tried. Use for every text page.
metadata:
  given: write
---

# Writing explanations

Write the text page the way a good reference page explains: short sentences of about a dozen words, each saying one thing. Start from the example they just used, say what each part of it did and why, and put a rule or a general shape on a line of its own. If there is a trap, give it one line that starts "Note:". About 35 words, never more than 60.

## Bad and good

**Bad.** From a Java course ChatGPT made in Syntax: "A `for` loop is convenient when you know the counter pattern. Its header has three parts: initialization runs once; the condition is checked before each iteration; and the update runs after each iteration." 80 words in all, in words they don't know yet, with no example beside them.

**Good.** After they saw one `print` make 30 lines: "`range(30)` hands out 30 numbers, one at a time. The line under `for` runs once for each, so one `print` makes 30 lines."

**Bad.** "Python lists are versatile and powerful data structures that play a key role in many programs." Every word could be about anything.

**Good.** "A list keeps many values in one name. `prices[0]` is the first one, because counting starts at 0.

Note: `prices[3]` is the fourth price, not the third."

## What makes it clear

- **One sentence, one thing.** About a dozen words each. Break a sentence that has a semicolon or three commas.
- **Say what each part did.** Name the part, then its job: "`i < 5` is checked before every turn. When it is false, the loop stops."
- **The general shape on its own line.** After the example, if it has one: `for name in list:` or $a^2 + b^2 = c^2$, with what each part stands for.
- **One "Note:" for the trap.** The one thing that catches people: "Note: the count starts at 0, so `range(3)` never gives 3."
- **An everyday comparison, if it helps.** One line, and only one: "A list is like a row of numbered boxes, starting at box 0."
- **Say how it joins up.** If it builds on an earlier lesson, say so in a few words: "Like the `for` loop, but it keeps going until the test is false."
- **Plain words for everything else.** Only the one word this lesson teaches is new.

## More examples

They counted the tiles on the three sides of a triangle, 9, 16 and 25:

> The two smaller squares have 9 and 16 tiles. Together that is 25, the same as the largest square.
>
> This is true for every triangle with a right angle:
>
> $a^2 + b^2 = c^2$

They saw £100 go down 20%, up 20%, and end at £96:

> The price fell by 20% of £100, which is £20. It rose by 20% of £80, because £80 was the price by then. That is only £16.
>
> Note: a second change is always worked out from the new price.

## Words and pictures together

If the explanation is about a picture, show the picture on the same page and use the names that are written on it. Words and the part they describe should sit side by side, so the eye doesn't travel.

Don't read the picture out. "The graph shows a line going up" tells them what they can see. Say what it means: "It goes up 3 for every 1 across."

## Check it

- Write down the question the learner has at this moment. Does the page answer it?
- Read only the lesson's first page and its text pages. Together they should explain the whole idea to somebody who skips the questions, so the lesson can be read again later.
- Take out what they have just worked out themselves.
- If there are two ideas, move one to a page after the next questions.
- Leave an empty line between paragraphs, and give a formula its own line.
