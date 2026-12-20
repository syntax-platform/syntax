---
title: Making a Course
description: One course file, checked before anyone sees it.
---

A course is one file: `<course-id>.syntax`, plain JSON. It has lessons, each lesson has pages, and each page is one kind of question with its own input. Every part has an id that never changes, so progress stays with the right page when you edit.

Syntax's own courses live in the [official course repository](https://github.com/syntax-platform/syntax-official-extensions/tree/main/courses), and `npm ci` puts a copy in the `courses/` folder. Read one beside this page.

## Start One

The `syntax-course` command is on npm as `@syntax-platform/course`. Install it once with `npm install -g @syntax-platform/course`, or write `npx @syntax-platform/course` wherever this page writes `syntax-course`.

To have an AI make the course, give it the skill that comes with the command, [make-a-syntax-course](https://github.com/syntax-platform/syntax/blob/next/packages/course/skills/make-a-syntax-course/SKILL.md). It is also in the installed package, in `skills/`.

```sh
syntax-course new my-course "My Course"
syntax-course check my-course.syntax
```

`new` writes a course with one lesson and one page. `check` answers `no problems` or lists every problem at once, each with where it is and what to write instead.

## The Page Kinds

| Kind | The learner |
|---|---|
| `text` | Reads a short page |
| `choose-one` | Picks one answer |
| `choose-many` | Picks every answer that fits |
| `match-pairs` | Matches each item with its partner |
| `put-in-order` | Puts items in order |
| `plot` | Moves a point or line on a graph |
| `keypad` | Types a number or an expression |
| `build-from-tiles` | Fills the spaces in a line of maths with tiles |

`syntax-course kinds` lists the kinds, and `syntax-course kinds plot` shows one whole, with an example and advice. `syntax-course schema` prints the JSON Schema for a whole course.

## Say Why a Wrong Answer is Wrong

This is what makes a Syntax lesson. A question page can name the mistakes a learner is likely to make and say what to tell them for each, and say why the right answer is right. A keypad page from the clocks course (`courses/sample-modular-clocks.syntax`), before it is worked out:

```json
{
  "prompt": "It is 9. After 5 hours the hand has gone past 12. What number does the clock show?",
  "sameAs": "9 + 5 - 12",
  "form": "number",
  "mistakes": [
    { "entry": "14", "say": "9 plus 5 is 14, and the clock has no 14. Count how many hours past 12 that is." },
    { "entry": "4", "say": "That mixes the hours instead of adding them. Add 5 to 9, then see how far past 12 you are." }
  ],
  "whyRight": "$9 + 5 = 14$, and $14 - 12 = 2$, so the clock shows 2."
}
```

A typed answer meets a named mistake when it is written the same way or has the same value. The checker warns when a question page gives no reason.

## Keypad and Tiles Answers Are Worked Out, not Typed

For `keypad` and `build-from-tiles` pages you write the maths the answer must equal, never the answer itself. Then run:

```sh
syntax-course work my-course.syntax
```

`work` works out every such page and stores the result in it. A page that was never worked out is refused by `check`, which names the command to run.

## Try It as a Learner

```sh
syntax-course play my-course.syntax
```

`play` runs a lesson the way a learner meets it, one line at a time, so you or your AI can check what each answer gets back. Send an answer as JSON (a choice's id, such as `"five"`), then `check`, `try-again`, `show-answer`, `continue`, `restart` or `quit`. A keypad, plot or tiles page lists the actions that answer it as ready JSON lines. Add a lesson id and a file name (`play my-course.syntax first-lesson progress.json`) to keep your place between runs. Every command takes `--json` for an answer a program can read, in the same shape the course server's actions give. To see the course as a learner does, open it in Syntax with **Add from a file**.

## Edit with Named Steps

`syntax-course ops` lists every edit, such as `lesson.add`, `page.move` and `page.set`. Put a list of them in a file and apply it:

```sh
syntax-course apply my-course.syntax edits.json
```

Each edit is checked, and an edit that would add a problem is refused. This is how an AI changes a course safely.

## Share It

Send the `.syntax` file. The learner adds it with **Add from a file** (see [Learning With Syntax](../guides/learning.md)).
