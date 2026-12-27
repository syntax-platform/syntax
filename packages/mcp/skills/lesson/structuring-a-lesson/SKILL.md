---
name: structuring-a-lesson
description: Lay out the pages of one lesson. Use before writing any lesson.
metadata:
  given: write
---

# Structuring a lesson

Lesson 1 has 3 to 6 pages: what the subject is, what this course will teach, then a first try. Later lessons have 7 to 9 pages about one thing:

1. **Meet it.** Page 1 is a try. On a code lesson they may press each line first.
2. **Try it.** One thing changed, not only the numbers.
3. **Say why.** One text page.
4. **Use it.** Change what they do, not only the numbers.
5. **Prove it.** The usual mistake looks right. The question does not name it.

## Bad and good

**Bad.** From a Java course ChatGPT made in Syntax, the lesson on loops: text, text, text, a pick, text, text, a pick, putting steps in order. Five of eight pages are reading, and the explaining comes before anything is tried.

**Good.** Page 1: "A `for` loop runs the same lines a set number of times. This one says hello three times." They press each line. Page 2: change 3 to 5 and say what prints. Page 3: one text page, why `range(3)` never gives 3. Then three harder questions, and a last one where counting from 1 gives the tempting answer.

## One lesson, page by page

"Raising and Lowering Prices", from the course on discounts:

| Page | Lesson type | What happens |
| --- | --- | --- |
| 1 | `choose-one` | "When a price changes twice, the second change is worked out from the new price." £100 goes down 20%, then up 20%. Is it £100 again? Most still say yes. |
| 2 | `keypad` | The price is £80 after 20% off. They work out 20% of £80, and see it is only £16. |
| 3 | `keypad` | The price is £60. How much is 20% of it? |
| 4 | `text` | The rise is taken from £80, the price now, so it is smaller than the fall. |
| 5 | `keypad` | £50 goes up 10% and then down 10%. What is it now? |
| 6 | `keypad` | A price goes down by half. By how many per cent must it rise to come back? |
| 7 | `choose-one` | Somebody says that up first and then down is better for the buyer. What went wrong? |
| 8 | `keypad` | £200 goes down 30%, then up 30%. What is it now? |

Page 1 says what the lesson is about and makes them commit to an answer, and page 2 shows them what the sentence meant. Page 3 gives them the same kind of number with a new price, so page 4 can be short. Pages 5 to 7 each change one thing: the order, the direction, somebody else's thinking. On page 8, £200 is the tempting answer and £182 is right.

`starting-a-lesson`, `making-questions-harder` and `ending-a-lesson` go through the parts one at a time.

## When to show first

For `elementary` and `beginner` learners, and for a method with several steps, part 2 changes: show the whole thing done once, then let them do the last step, then all of it (`showing-a-worked-example`). The other parts stay the same.

## Lessons after the first

The first question of lesson 3 can use what lesson 2 taught, so they remember it while they start something new. One question in the middle can come from an older lesson. `bringing-back-earlier-lessons` says how.

## Limits Syntax holds you to

- 750 words in the whole lesson, counting everything on every page.
- At most half the questions are choices from a list (`choose-one`, `choose-many`). Syntax refuses more.
- A second text page is fine if there are questions between the two.
- A `workspace` is a whole lesson on its own.
