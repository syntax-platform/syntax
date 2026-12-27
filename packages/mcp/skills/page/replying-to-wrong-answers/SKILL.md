---
name: replying-to-wrong-answers
description: Write what the learner reads after a wrong answer. Use for every likely mistake.
metadata:
  given: write
---

# Replying to wrong answers

Say what their answer did or would mean, then the fact they missed, in one or two sentences: "You took £20 off. 20% means 20 out of every £100, and this shirt costs £50." Never give the right answer, and never "oops" or "good try".

## Bad and good

**Bad.** From a Java course ChatGPT made in Syntax: the wrong choices for what `for (int i=0; i<4; i++)` prints had no reply at all, so a learner who picked 0 to 4 was only told it was wrong.

**Bad.** From a Java course Claude made in Syntax: "What makes i reach 3?" It only asks another question.

**Good.** "0 to 4 would mean 4 is printed too. The test `i < 4` runs before each print, and 4 < 4 is false."

## Three parts

A good reply has up to three parts, in this order. Two are often enough.

1. **What their answer did or would mean.** "£30 would mean the shirt was 40% off."
2. **Where it parts from the question.** "20% is £20 only when the price is £100."
3. **What to look at.** "What is 20% of £50?" Only when the first two don't already point there.

Saying what the answer would mean works because the learner can check it against what they know, and see the wrong idea fail for themselves. "That's wrong, the answer is £40" leaves the wrong idea in place.

## Replies that don't help

| Reply to 30 | What is wrong with it |
| --- | --- |
| Remember how percentages work! | It doesn't say what they did. |
| Not quite, try again. | It says only that it is wrong, which they know. |
| 20% of £50 is £10, so you pay £40. | It does the question for them. |
| You subtracted incorrectly. | They subtracted correctly. They took away the wrong amount. |

## More examples

**Multiply out $3(x + 4)$.** They answer $3x + 4$.
> The $x$ was multiplied by 3, but the 4 wasn't. There are three whole brackets, so there are three 4s too.

**What is `items[1]` in `["pen", "cup", "key"]`?** They answer pen.
> That is `items[0]`. Python starts counting at 0.

**Make the program print 3, 2, 1.** They make it subtract 2 each time.
> It printed 3 and then 1. Subtracting 2 jumped over the 2.

**How many posts does a 10 m fence need, with one every 2 m?** They answer 5.
> There are 5 gaps between the posts. The fence also needs a post where it begins.

**The slope through (1, 2) and (3, 8).** They answer $\frac{1}{3}$.
> That is how far it goes across for each step up. Slope is the other way round.

Make the mistake yourself before you write the reply. If you don't get the answer you are replying to, the reply is wrong.

## Where it goes

| Lesson type | Field |
| --- | --- |
| `choose-one`, `choose-many`, `choose-points` | `hint`, on the wrong choice or point |
| `match-pairs` | `hint`, on the pair |
| `keypad` | `mistakes`: the wrong answer in `entry`, the reply in `say` |
| `fill-gaps` | `mistakes`: the wrong tile in `put`, the reply in `say` |
| `build-from-tiles` | `mistakes`: the wrong tiles in `tiles`, the reply in `say` |
| `run-code` | `others`, on the gap: `put` and `say` |
| `take-hold` | `wrong`: the reply in `say`, and in `if` the answers it is for |
| `write-code`, `workspace` | `hint`, on the test that finds the mistake |

In `match-pairs` they see the reply whichever wrong partner they chose, so write about the left side of the pair.
