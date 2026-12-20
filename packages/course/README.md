# Syntax Course

The course core for [Syntax](https://github.com/syntax-platform/syntax): one shared understanding of what a course is. Syntax, Syntax Canvas, this CLI and the coming Syntax MCP all read and change courses through it, so a course looks and behaves the same everywhere.

The course package has these parts.

| Piece | What it is |
|---|---|
| **The player** (`LessonEngine`) | Read the current page and button, send an action and save a versioned snapshot. |
| **The document** (`Course`) | Plain JSON: a course has lessons, a lesson has pages, a page is one component of a declared kind with its own input. Every part has a stable id. Levels are the lessons in groups of `levelSize` (4). A course may carry up to three facts, plain sentences for the back of its card. A page may carry a `task` line of at most 60 characters. |
| **The checker** (`checkCourse`) | Returns every problem at once, each with where it is and what to write instead. It also returns warnings. A question page with no "why" still opens, and the checker warns to add one. |
| **The edits** (`applyOp`, `listOps`) | Every change is a named operation (`lesson.add`, `lesson.move`, `page.move`, `page.set`, `course.describe`, ...). Each checks its arguments, returns the call that undoes it, and is refused if it would add a problem. `course.describe` sets the description, the facts, or both. `course.set` changes colour, picture, subject, author or level size. Omit a field to keep it. Use null to clear any of the first four. |
| **The store and views** (`CourseStore`, `ViewRegistry`) | One storage interface for every host, progress kept apart from the course, and a registry of views (course path, lesson player, outline) and page renderers. |

Page kinds are declared once (`KindRegistry`): input schema, one example, a usual task line, and advice to the author. The core's own kinds are `text`, `choose-one`, `choose-many`, `match-pairs`, `put-in-order` and `plot`. The question parts `keypad` (type an answer) and `build-from-tiles` come from `@syntax-platform/course/parts`, which has no maths library; `courseKinds()` gives all eight. `taskOf(page, kinds)` returns the page's own task line, or the kind's usual one ("Choose the right answer", "Choose all that apply", "Match the pairs", "Put these in order", "Type the number", "Build the expression"). `match-pairs`, `put-in-order` and `choose-many` each export a pure `judge`. `put-in-order` also exports `shuffled(input, seed)`, which never returns the right order.

An author never types the answer to a keypad or tiles question. They write the maths the answer must equal, or a line with spaces and tiles, and `work` (`@syntax-platform/course/work`, the only entry that loads the maths library) works the answer out and stores it in the page as `worked`. A page that was never worked out is refused by the checker, with the command to run. The JSON Schema (`courseJsonSchema`) and the short and whole kinds (`listKinds`, `readKind`) come from those declarations. Courses and extensions are separate systems: a mod adds a kind by declaring it and registering its renderer.

## Playing a lesson

Create `new LessonEngine(lesson.pages, courseKinds(), { saved })`. Read with
`read()`, send `{ type: 'answer', value }` or `{ type: 'act', call }` with
`send()`, then send `check`, `try-again`, `show-answer`, `continue` or
`restart` as the type. Use `save()` to take a JSON snapshot. The host
supplies a clock in milliseconds and can pass `drawable` to skip missing views.
Each kind's `question` gives its answer schema and rules. Omit it for reading.

Put optional content in `before`, for example
`[{"text":"Read the **rise** at $x=2$."},{"figure":{"type":"code","code":"x = 2"}}]`.
An entry can also hold a goal-free `plot`, or an HTTPS `picture` with `alt`.
Use `[[rise|change in height]]` to define a word.

## The CLI

On npm as `@syntax-platform/course`: `npm install -g @syntax-platform/course`, or `npx @syntax-platform/course` in place of `syntax-course`. An AI learns it from the skill in `skills/make-a-syntax-course/SKILL.md`, which ships in the package.

```sh
syntax-course                                 # choose a course file here, or make one
syntax-course new slope "Slope of a Line"     # makes slope.syntax
syntax-course check slope.syntax
syntax-course play slope.syntax               # every lesson; add a lesson id for one
syntax-course play slope.syntax first-lesson progress.json   # keeps your place in a file
syntax-course work slope.syntax               # work out every keypad and tiles page
syntax-course apply slope.syntax edits.json   # a JSON list of {"op", "args"}
syntax-course kinds                           # the page kinds and the edits, a line each
syntax-course kinds plot                      # one kind whole, with an example
syntax-course ops | schema                    # JSON Schema of the edits, and of a course
```

The tool is made first for an AI. Through a pipe, in CI or when an AI app runs it, every answer is plain lines that end with the next step, with no questions and no colours (`--plain` asks for that by hand). Each command that does what one of the course server's actions does names it in `syntax-course help`, and `--json` prints that action's answer: `check --json` gives `{ ok, problems, warnings, notes }` as `check_course` does. It leaves with 0 when done, 1 when the course has problems and 2 when the command was written wrong.

A person at a terminal gets the same commands drawn: a check ticks each page off, and a lesson plays with the arrow keys. When a course passes its check, the plain answer ends with the line an AI can give the person to try it themselves.

A course file is named `<course-id>.syntax`: the course document as JSON. Syntax's Add from a file offers `.syntax` first and still opens `.syntaxcourse` and `.json`.

`check` and `apply` also open Syntax's first export format, and say what they upgraded.

## Working on it

```sh
npm install
npm run check   # types and tests
```

Plan and reasons: `plan/design/course-core-and-canvas.md` and decisions N56 and N57 in the Syntax repository. This repository replaces `syntax-sdks`.

## Licence

Not chosen yet. The Syntax owner picks one licence for the public repositories.
