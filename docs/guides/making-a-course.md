---
title: Making a Course
description: One course file, checked before anyone sees it.
---

A course is one file: `<course-id>.syntax`, plain JSON. It has lessons, each lesson has pages, and each page is one kind of question with its own input. Every part has an id that never changes, so progress stays with the right page when you edit.

Syntax's own courses live in the [official course repository](https://github.com/syntax-platform/syntax-official-extensions/tree/main/courses), and `npm ci` puts a copy in the `courses/` folder. Read one beside this page.

## Start One

The `syntax-course` command is on npm as `@syntax-platform/course`. Install it once with `npm install -g @syntax-platform/course`, or write `npx @syntax-platform/course` wherever this page writes `syntax-course`.

To have an AI make the course, [connect it to Syntax](../../packages/mcp/README.md) and describe what you want to learn. Include the class outline if you have it. Syntax gives the AI the next writing step and keeps the plan between chats. What it tells the AI is in [these files](../../packages/mcp/guidance/README.md).

A connected AI settles the type of course first. For now it can only make maths, computer science and SNC2D science courses; the other types open one by one when their lessons are good enough. A course's `subject` is its type, such as `Math`, or its subtype, such as `Algebra`, when one truly fits. A course with only a type shows its subtype as Unknown.

```sh
syntax-course new my-course "My Course"
syntax-course check my-course.syntax
```

`new` writes a course with one lesson and one page. `check` answers `no problems` or lists every problem at once, each with where it is and what to write instead. It also warns where a course would teach little:

- two pages of reading in a row, a long or listed reading page, or a lesson that is mostly reading
- a wrong choice or a pair with no `hint`, or a hint that says the answer
- a question with no reason, about what the course said, or about something that is not on the page
- a lesson of four or more questions that are all `choose-one`
- a lesson of code or of a language in which the learner only picks and never writes
- a special word that no page has explained

You may leave a warning. An AI connected to Syntax may not: its page is refused until it is fixed.

## The Lesson Types

Choose one where the learner has to work the answer out first, on paper or in their head, and then write it. These can be passed by trying until they turn green, so nobody works on them any more and an AI connected to Syntax does not make them: `choose-many`, `choose-points`, `move-shape`, `match-pairs`, `fill-gaps`, `take-hold`, `change-and-see`, `solve-clues`, `build-from-tiles`, and `plot` with sliders. A course file that uses them still opens.

| Kind | The learner |
|---|---|
| `text` | Reads a short page |
| `passage` | Reads a long text a page at a time, and can open it again from every question after it |
| `choose-one` | Picks one answer |
| `choose-many` | Picks every answer that fits |
| `choose-points` | Presses the point on a graph that fits, or every one that does |
| `logic-gates` | Finishes a circuit of gates, and then watches the signal run through it |
| `drive-rover` | Finishes a small Python program, and then watches a rover drive the roads of a planet just as it says |
| `move-shape` | Says how a shape slides, turns, folds or grows, and then watches it do so |
| `match-pairs` | Matches each item with its partner |
| `fill-gaps` | Fills the gaps in a line of code or a sentence with tiles. Code runs once it is checked |
| `put-in-order` | Puts items in order. Lines of code run once they are checked |
| `plot` | Moves points, lines, curves and shapes on a graph |
| `maths-simulation`, `science-simulation` | Works out what to change, changes it in a real PhET simulation, and has it checked |
| `take-hold` | Pulls or taps a drawing until it is as the question asks. The drawing is written as data, and the picture answers the check |
| `change-and-see` | Changes switches, numbers or choices, sees what follows, and reaches a goal. Can be a real circuit, or a chance to try out |
| `solve-clues` | Works out from clues where each thing goes |
| `keypad` | Types a number or an expression, or works out a rounded one with sine, cosine, tangent and π |
| `build-from-tiles` | Fills the spaces in a line of maths with tiles |
| `run-code` | Shows a short Python program. The learner types what it prints, or fills a hole in it, and then watches it run line by line |
| `write-code` | Writes real Python, JavaScript or TypeScript, or a web page, and passes tests. A Python program that asks can be played once it is right. |

A `text` page holds 120 words. When a longer one is sent, Syntax makes it a `passage` and says so. Shorten or split it to keep text pages. In a lesson an AI writes, a text page that explains holds 90, outside its maths and code. A question after a passage can point at words in it with `"mark"`, copied exactly.

How a lesson is built, and how its words may be written, is in [Lesson Structure](./lesson-structure.md). A text page may use markdown, including a fenced program.

`syntax-course types` lists the lesson types, and `syntax-course types plot` shows one whole, with an example and advice. `syntax-course schema` prints the JSON Schema for a whole course.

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

## Code Pages

A note on code quotes the piece it explains, and opens under it. You never count characters. If the quote appears more than once, add `"nth": 2` or quote a longer piece. A line number works too.

```json
{ "on": "total += n", "say": "This adds `n` to what is already there." }
```

Give a note a `try` and the learner can switch a change on and off: `"try": { "put": "total = n", "see": "Now each number replaces the total." }`. The same notes work on a code figure above any question, and inside a `write-code` page.

A `write-code` page has the starting `code`, the finished `solution` and `tests`:

```json
{
  "prompt": "`double(4)` should give back 8 and `double(0)` should give back 0, twice the number each time. Write the one line inside `double` that does it.",
  "language": "javascript",
  "code": "function double(n) {\n  // Write one line here\n}",
  "solution": "function double(n) {\n  return n * 2\n}",
  "tests": [
    { "run": "double(4)", "gives": 8 },
    { "run": "double(0)", "gives": 0, "hint": "Multiply by 2 instead of adding 2." }
  ],
  "hints": ["A function sends a value back with `return`, as in `return 5`."],
  "why": "`return n * 2` sends back `n` times 2, so `double(4)` gives 8 and `double(0)` gives 0."
}
```

Use `prints` instead of `gives` to test what is printed. Put code the learner should not change in `above` or `below`. A program that decides needs a test for each case: put its values in `above`, such as `let age = 8`, and let a test change them with `"when": { "age": 30 }`. `syntax-course work` runs the solution against the tests, and refuses a page whose own answer does not pass. Learners may run and check as often as they like; the answer is shown only when they ask for it. Python, JavaScript, TypeScript and web pages work today; use `read-code` to show any other language. For a Python program that asks with `input()`, each test says what the player types: `{ "types": ["Ana"], "prints": "Hi, Ana!" }`. The questions and the typed lines are seen and are not part of `prints`. It is a small Python: `math` and `random`, no files and no other imports.

For a web page give `"language": "html"`, with any CSS in a `<style>`. The learner sees the page as they type. Its tests look at the page: `{ "find": "h1", "text": "Daily Bread" }`, `{ "find": "ul li", "count": 3 }`, `{ "find": "a", "has": { "href": "menu.html" } }` or `{ "find": "h1", "style": { "color": "brown" } }`. A tag, quote or bracket left open is shown on its line. Scripts do not run.

## Try It as a Learner

```sh
syntax-course play my-course.syntax
```

`play` runs a lesson the way a learner meets it, one line at a time, so you or your AI can check what each answer gets back. Send an answer as JSON (a choice's id, such as `"five"`), then `check`, `try-again`, `show-answer`, `continue`, `restart` or `quit`. A keypad, plot, tiles or write-code page lists the actions that answer it as ready JSON lines. Add a lesson id and a file name (`play my-course.syntax first-lesson progress.json`) to keep your place between runs. Every command takes `--json` for an answer a program can read, in the same shape the course server's actions give. To see the course as a learner does, open it in Syntax with **Add a Course**, then **Choose a File**.

## Edit with Named Steps

`syntax-course ops` lists every edit, such as `lesson.add`, `page.move` and `page.set`. Put a list of them in a file and apply it:

```sh
syntax-course apply my-course.syntax edits.json
```

Each edit is checked, and an edit that would add a problem is refused. This is how an AI changes a course safely.

## Share It

Send the `.syntax` file. The learner adds it with **Add a Course**, then **Choose a File** (see [Learning With Syntax](../guides/learning.md)).
