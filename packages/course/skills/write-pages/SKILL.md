---
name: write-pages
description: How to write Syntax pages that teach: picking the page kind, its fields, code and pictures above the question, wrong answers that name the mistake, and the words a learner reads. Read it before writing or changing any page, then the file for each kind you use.
---

# Write pages

## A page

`{ "kind", "input", "before"?, "task"?, "id"? }`

- **kind** and **input**: the kind's file (read it with `read_skill`, file `kinds/<kind>`) gives its fields, limits and an example. Copy the example's shape; an unknown field is refused.
- **before**: what the learner looks at above the question, a list of at most one or two:
  - `{ "figure": { "type": "code", "code": "int x = 3;\nx = x + 2;" } }`: code, 3 to 12 lines, never in the question's words.
  - `{ "figure": { "type": "bars", "title": "Rain", "unit": "mm", "bars": [{ "label": "Mon", "value": 4 }] } }`: 2 to 8 bars, labels of 12 characters at most.
  - `{ "text": "..." }`, `{ "picture": "https://...", "alt": "..." }`, or `{ "plot": { ... } }` with no goal.
- **task**: one line over the page, at most 60 characters. Leave it out for the kind's usual line.
- **id**: leave it out. It is made for you and the answer names it.

Maths goes in `$...$`; code words in single backticks.

## Choosing the kind

Choose by what the learner must do in their head.

| The learner | Kind |
|---|---|
| Reads one idea | `text` (never two in a row) |
| Picks the one right answer | `choose-one` |
| Picks every answer that fits | `choose-many` |
| Pairs things that belong together | `match-pairs` |
| Puts steps, lines or events in order | `put-in-order` |
| Works out a number or expression | `keypad` |
| Builds an equation from tiles | `build-from-tiles` |
| Moves a slider or point to see a change | `plot` |

## Every question

- **One real mistake per wrong answer.** Each wrong choice is something a learner would pick for a reason. Its `hint` names that reason without giving the answer: "Four is the run. Divide the rise by it."
- **Say why.** `why` (or `whyRight`) says in one or two sentences why the right answer is right, so a lucky guess still teaches.
- **No giveaways.** Wrong and right answers alike in length and form; the right one in a different place each time.
- **Check it yourself.** Work out every answer, run every trace in your head, before you send it.
- **One question per page.** If you wrote "and", it may be two pages.

## The words

Read the file `course-voice` once before you write a lesson. In short: talk to the learner as "you", one idea per sentence, the exact thing named. No dashes as punctuation, no "simply" or "just", no "Great job!", no filler.

## When a change is refused

The answer lists each problem with the page and field, and what to write. Fix every one and send once. A page refused for its fields comes with its kind's example: copy that shape. After two tries at the same page, tell the person in one plain line what is wrong and ask.

## Kinds

`text`, `choose-one`, `choose-many`, `match-pairs`, `put-in-order`, `keypad`, `build-from-tiles`, `plot`. Read the file of each one you use: `kinds/choose-one` and so on.
