---
name: writing-answer-choices
description: Write the choices and tiles on a page. Use for every page with a list to pick from.
metadata:
  given: write
---

# Writing answer choices

Each wrong choice is the answer a real mistake gives: make the mistake and use what you get. Three choices are enough, alike in form and length.

## Bad and good

**Bad.** From a Java course ChatGPT made in Syntax: "Skip one negative value but keep checking later values. Which statement fits?" The right choice is "Skip this iteration and continue the loop", which says the question again in other words.

**Good.** Show the loop with a `___` where `continue` or `break` goes, and ask what it prints with each. The choices are three outputs, and only somebody who knows the difference can pick.

## An example

A £50 shirt is 20% off. What do you pay?

| Choice | Who picks it |
| --- | --- |
| £40 | the right answer |
| £30 | somebody who takes off £20 |
| £10 | somebody who stops at the discount |

£37 would be a wasted choice, because no way of thinking leads there. "£1,000,000" is only a joke.

## How a choice gives itself away

- **It is the longest.** People add details to the right answer to make it exact. Shorten it, or make the others as exact.
- **It repeats a word from the question.**
- **The others can't be true.** "Python crashes", "nothing happens" and "it prints 10" leave one to pick.
- **Two mean the same.** Then neither can be right.
- **It is "all of the above".** Use `choose-many`.

Cover the question and try to answer from the choices alone. If you can, change them.

## Tiles

Next to the right tile, put what somebody would confuse it with: `<` and `>=` for `>`, or `at` and `on`. A tile that doesn't fit the grammar of the gap isn't a real choice, because they can rule it out without the idea.

## Then

Give every wrong choice a reply about its mistake (`replying-to-wrong-answers`).

If the page is the main idea of the lesson, ask whether they could make the answer instead of picking it (`choosing-lesson-types`). A list lets somebody who doesn't know get it right by luck.
