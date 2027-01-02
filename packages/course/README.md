# Syntax Course

The course core for [Syntax](https://github.com/syntax-platform/syntax): one shared understanding of what a course is. Syntax, Syntax Canvas, this CLI and the Syntax MCP all read and change courses through it, so a course looks and behaves the same everywhere.

The course package has these parts.

| Piece | What it is |
|---|---|
| **The player** (`LessonEngine`) | Read the current page and button, send an action and save a versioned snapshot. |
| **The document** (`Course`) | Plain JSON: a course has lessons, a lesson has pages, a page is one component of a declared lesson type with its own input. Every part has a stable id. `level` says who it is for (`src/level.ts`, Elementary to Professional, or Beginner to Advanced). It travels beside the course and not inside, because an older Syntax refuses a field it does not know. The levels of the course path are another thing: the lessons in groups of `levelSize` (4). A course may carry up to three facts, plain sentences for the back of its card. A page may carry a `task` line of at most 60 characters, and a question after a passage a `mark`: words copied from it, which are shown marked. |
| **The checker** (`checkCourse`) | Returns every problem at once, each with where it is and what to write instead. It also returns warnings. A question page with no "why" still opens, and the checker warns to add one. |
| **The craft check** (`craftProblems`, `src/craft.ts`) | What would teach little: too much reading, wrong choices with no reply, hints that give the answer away. The server refuses an AI's course for these. A person gets them as warnings from the CLI and is never refused. |
| **The plan** (`src/plan.ts`) | `checkPlan` checks the current unit and `lessonProblems` checks each lesson. The MCP writes teaching guidance. The server stores the plan, later units and drafts. |
| **Subjects and lesson types** (`src/lesson-types/subjects.ts`) | The one list. `SUBJECTS` says what each subject is called, its topics, and which of them a course can be about. `LESSON_TYPES` says of each type which subject it stands under, its topic, its level and grades, whether an AI can add it, and what it is for in each subject it serves. Saved courses still open every type. |
| **The edits** (`applyOp`, `listOps`) | Every change is a named operation (`lesson.add`, `lesson.move`, `page.move`, `page.set`, `course.describe`, ...). Each checks its arguments, returns the call that undoes it, and is refused if it would add a problem. `course.describe` sets the description, the facts, or both. `course.set` changes the level (who it is for), colour, picture, subject, author or level size. Omit a field to keep it. Use null to clear any but the last. |

Lesson types are declared once (`LessonTypes`): its name, input schema, one example, a usual task line, advice to the author, and the rules of its answer with the few words said about it (`question`). The app adds one drawing for it in `src/site/course/pages.tsx`, and nothing else names it. The core's own lesson types are `text`, `passage` (a long text, read a page at a time), `choose-one`, `choose-many`, `match-pairs`, `put-in-order`, `fill-gaps` (tiles put into the gaps of a line of code or a sentence), `plot`, `read-code` (code with notes inside it), and two in which Syntax works out the answer: `change-and-see` (controls, results given as short formulas, and a goal; every setting is tried) and `solve-clues` (things in their right places and clues; every order is tried). The question parts `keypad` (type an answer), `build-from-tiles` and `write-code` (write and run real code) come from `@syntax-platform/course/parts`, which has no maths library; `courseLessonTypes()` gives them all. `taskOf(page, lesson types)` returns the page's own task line, or the lesson type's usual one ("Choose the right answer", "Choose all that apply", "Match the pairs", "Put these in order", "Make it happen", "Work it out from the clues", "Type the number", "Build the expression"). `match-pairs`, `put-in-order` and `choose-many` each export a pure `judge`. `put-in-order` also exports `shuffled(input, seed)`, which never returns the right order.

An AI makes new pages only of the lesson types that are offered. `LESSON_TYPES` (`src/lesson-types/subjects.ts`) has one line for each type: offered, gated until it is finished, or ended because it can be passed without working anything out (N240). The last two say what to use instead, and a test fails for a type with no line, or with no subject, topic, level or grades. Maths and science have a grade and coding has none. Only `src/offered.ts` reads the list for an AI. The same line says what the type is for in maths, science and coding, and `typesFor('maths')` is what an AI is told for that subject. A subject with no words of its own gets the types that serve "any". An offered type may have one unfinished half, such as `plot` with sliders. `offeredOf` is the one way to read what an AI is told, without that half; `gateOf` says why a page is not made yet. Everything an AI is told, shown and refused follows from the list. A person's course file or link opens whatever it uses. `wordsFor` takes a sentence out that names a lesson type which is not offered, so words about a lesson type need no second place to be changed. A page of any other lesson type still opens and can still be changed. Where a page cannot be played (a card a chat has kept, or a lesson type from later), `standInFor` puts its words in its place, and no page is left out without a word.

An author never types the answer to a keypad or tiles question. They write the maths the answer must equal, or a line with spaces and tiles, and `work` (`@syntax-platform/course/work`, the only entry that loads the maths library; a server calls `work/apart`, which does it beside the server in threads) works the answer out and stores it in the page as `worked`. A page that was never worked out is refused by the checker, with the command to run. A `write-code` page is proved the same way: `work` runs the author's `solution` against the `tests` in an engine of its own ([how a proof is held in](#how-a-proof-is-held-in)) and refuses one that does not pass, one with a test nobody could pass, and one whose starting code already passes. The learner's browser and `work` run the same harness (`parts/code/harness.ts`), so a test means the same in both places.

A note on code points at it by quoting it (`"on": "total += n"`) or by line number, never by counting characters. `placeNotes` finds the place, and the checker says when a quote is missing or appears more than once. The same notes work on a code figure and in a `write-code` page.

The JSON Schema (`courseJsonSchema`) and the short and whole lesson types (`listLessonTypes`, `readLessonType`) come from those declarations.

## Languages

A `workspace` page is a small program of up to six files, in a real language. Every language it can be written in is one entry in [src/languages](src/languages/index.ts). The entry says what an author may write, what a program may bring in, how a mistake is said in plain words, how long a run may take, and holds one example lesson and a shorter `sample`, which is what an AI is shown when it writes one. The schema, the checker, the guide for an AI, the editor and the words on screen all read it. An AI picks a language and libraries from there. One it makes up is refused by name, with the list. A workspace is a whole lesson, so it stands alone in one (`ALONE` in [offered.ts](src/offered.ts)).

To add one: write its entry, add it to `index.ts`, and give it an engine in two places, where a page runs it (`src/site/lesson/parts/code/engine/`) and where a proof runs it (`src/work/`). `test/languages.test.ts` proves its example on the real engine.

| | What runs | What it can bring in |
| --- | --- | --- |
| Python | MicroPython 1.29, a small Python 3, 190 KB | its own files, `math`, `random` |
| Python with a large library | CPython 3.14 (Pyodide 314), 6 MB to fetch, and 9 to 23 MB with its libraries, kept by the browser after the first time | the same, and `numpy`, `pandas`, `matplotlib` |
| Java | javac of OpenJDK 25 and TeaVM 0.17, 7.5 MB, kept by the browser after the first time | its own files, `java.util` and the rest TeaVM has of `java.*` |

Java here is real Java with TeaVM's own library under it. Threads take turns, `Thread.sleep` does not wait, and a number with a half may round differently in `String.format`. A program that asks uses a `Scanner` of ours.

A program that brings in a library marked `large` is run by the whole language (`full` in its entry), and every other one by the small one: `engineOf` and `largeLibraries` say which. [python-full/files.json](python-full/files.json) names its files and their SHA-256, and `scripts/python-full.mjs` puts them there. Its author's solution runs in the sealed process ([src/work/sealed.ts](src/work/sealed.ts)).

A saved page says which version it was proved on (`worked.on`). Moving a language to a new version means proving its pages again.

### How a proof is held in

A course's code is a stranger's, and it is run on the server before the course is saved. What holds it in, for every language:

- **A thread of its own** ([program.ts](src/work/program.ts)), ended from outside when it is late. A server asks through [apart.ts](src/work/apart.ts), so it goes on answering while two courses are worked out, one of them at most in Java or full Python. The others wait in line, the first to ask first. Every call has its answer within 45 seconds, since an AI app hangs up after 60, and whoever hangs up leaves the line. When what proves a page breaks, or there is no time for it, the page is refused as `work-not-checked`, and its author is asked to send it again.
- **Time.** 400 ms of work for a program and its tests, 3 seconds by the clock, and 250 ms more to stop by itself. Java has 3 seconds by the clock once it is made, and 40 seconds to be made. On a server a whole course has 4 seconds of work, and 12 by the clock. What was proved is remembered, so a course sent again proves only what is new. The command line has no limit for a whole course.
- **Memory.** 8 MB for JavaScript, and 128 MB for the thread. Java and full Python each run in a sealed process of their own ([sealed.ts](src/work/sealed.ts), started by [seal.ts](src/work/seal.ts), where their ceilings are). A server has one such process at a time, and the next starts when the last one is gone. Where memory still ran out, Linux is asked to end that process first, which was never seen happening. `scripts/prove-image-memory.mjs` measures it all on GitHub, in the released image with 1 GB.
- **Files and network.** None. JavaScript and Python run in WebAssembly that is given no way to either. The sealed process has no Node in reach of a program, and cannot read other files, write, start anything or use the network. Java's compiler is shown no class that leads to JavaScript ([library.py](java/library.py)), and what it makes is handed only what a plain program needs ([engine.ts](src/languages/java/engine.ts)).

It is not a wall between two computers: it is as strong as WebAssembly in Node. A language that cannot be held in this way does not belong here, but on a runner of its own.

## Playing a lesson

Create `new LessonEngine(lesson.pages, courseLessonTypes(), { saved })`. Read with
`read()`, send `{ type: 'answer', value }` or `{ type: 'act', call }` with
`send()`, then send `check`, `try-again`, `show-answer`, `continue` or
`restart` as the type. Use `save()` to take a JSON snapshot. The host
supplies a clock in milliseconds and can pass `drawable` to skip missing views.
Each kind's `question` gives its answer schema and rules. Omit it for reading.

Put optional content in `before`, for example
`[{"text":"Read the **rise** at $x=2$."},{"figure":{"type":"code","code":"x = 2"}}]`.

A figure can answer. `question.says` gives what a checked answer says ("7 degrees" says 7, several choices a list, an
order `{ inTurn }`), and the figure above draws it, so a wrong answer shows why. The first is `number-line`
(`src/figures/number-line.ts`). It asks one thing: a length (`hop`), a place (`spot`, also one `between` two others) or a
built sum (`sum`). Asking none, it marks the places that the answers name. With `upright` it stands, for heights and depths. `craftProblems` refuses a line on which the
right answer falls elsewhere, or that knows only some of the answers. Where the author wrote no hint, `pictureReply`
says what the figure shows of a wrong answer, and never the right one.
AIs are not told of it yet, and the server keeps it from tools whose card cannot draw it.
A figure can be a `drawing`: one picture written as data (`src/drawing/schema.ts`), with named values that its places,
sizes and words may hang on through formulas. On a `take-hold` page the same drawing is the question: the learner pulls
or taps it, `goal` is a test on its values, and everything that meets the goal is right. `drawingFaults` tries the whole
picture and refuses a goal that nothing meets, a handle that moves nothing, and marks that are not there. An AI is told
of it by `drawingInWords`, read from the same schema. A later page can send `"like": 0` and only what changes; it is kept
whole (`withPicturesLike`).

A page can go on with the page before it: `"goesOn": true` takes that page's program or graph with its right answer in
it, and the author writes only what is new. In a program `change` is a list of `{ line, to }` and `add` is lines at its
end. On a graph `add` has `curves`, `points` and `shapes`. What is kept is a whole page without these three
(`src/goes-on.ts`), and on the screen the same picture stays where it is while the rest changes
(`src/site/lesson/screen/stays.ts`).

A `text` page has a `body`, or two or three `parts` (`{ say, on?, nth? }`) that light what they speak of in the figure
above. They come one after another with the lesson's own button; a last one without `on` comes with the one before it.
A figure that can be lit has a line in `PARTS` (`src/figures/parts.ts`) with the names it has and how often each
stands there, and its drawing is given `lit`. There are two. `program` is a small Python
program that Syntax runs: beside words it stands as it does once it has run, with its values and its screen, and above a
question it waits, and Check runs it, whatever the answer. In a `drawing`, `on` is words copied from it, or a value, which lights all that hangs on it.
`work` runs the program of a `run-code` page. Without a hole it keeps the one line it prints as the answer, so an author
never writes it. With holes it runs every answer that is offered: each must run to its end, and a mistake must print
something else than the right answer.

A robot reads out a page that asks nothing, an `introduction` or a `text`, just as it stands. There is no script beside a
page: its own words have to be good enough to say. Over a question it is quiet. A word that guesses what the learner knows or
how hard it is ("you know this already", "easy", "simply", "as always") is a fault wherever a page speaks
([judged.ts](src/judged.ts)).

A question may have `help`, the next small step for somebody who cannot begin. Nobody asks an AI for it.

```json
"help": { "step": "Count the songs between the brackets.", "point": "line 2" }
```

`point` is what the robot points at meanwhile: words of the page, `line 3`, `(2, 5)`, `graph`, `table` or `picture`.
`pointsTo(page, point)` says what that names, and the checker and the lesson both ask it ([point.ts](src/point.ts)). The Hint
button opens the help, and so does a press on the robot after a wrong answer. Without `pick`, the robot also says it by itself
after a second wrong answer that was no guess (`isStuck`). Hints that a lesson type works out, or steps to a long task
(`hints`), come after it. A page from before has a `hint` in its input, which the same button shows.

`pick` in place of `point` lets the learner answer on the picture:

```json
"help": { "step": "Press the line that goes up by two each step.",
  "pick": [{ "on": "blue line" }, { "on": "x axis", "say": "That one never goes up." }] }
```

Two to four parts light up and one is pressed. The right one is the one without a `say`. It is never marked, counted or saved. A
part is a line of a program, a place on a graph, or a name from `partsOn(page)`. A graph's names come from `planeNames`
([plot.ts](src/lesson-types/plot.ts)), and what draws a part says its name in `data-part`. What does not fit is left out, with a
word on what stands there instead: it is never worth a lesson ([help.ts](src/help.ts)).

While a page is read, the robot points at what its words name. On a graph that is read from the page, and no author writes it:
"where the two lines meet" is their crossing, and there are the vertex, a root, where a line meets the y-axis, a point by its
letter, an axis, and a line by its colour or its equation ([graph-words.ts](src/graph-words.ts)). What is there twice is not
pointed at. In a program, a sentence that says "line 2" or "the last line" is shown in that line.

`pageAloud(page)` (`@syntax-platform/course/aloud`) is what is read when a page opens, and nothing on a question. `saidAt(moment, page, { reply, turn,
stuck })` (`.../moments`) is what is said to an answer and at the end: a few words of Syntax's, then the page's own reply when it
is 20 words or fewer. `momentOfAnswer(right, soFar)` says which of the `MOMENTS` an answer is ([moments.ts](src/moments.ts)).
`allAloud` is every sentence a page can lead to, and the server makes exactly those ahead. Each sentence holds what is seen,
what is said and the quiet after it (`rest`).

An entry can also hold a goal-free `plot`, or an HTTPS `picture` with `alt`.
Use `[[rise|change in height]]` to define a word.

## The CLI

On npm as `@syntax-platform/course`: `npm install -g @syntax-platform/course`, or `npx @syntax-platform/course` in place of `syntax-course`. What an AI is told about teaching is in [packages/mcp/guidance](../mcp/guidance/README.md).

```sh
syntax-course help                            # every command, and the order that works
syntax-course new slope "Slope of a Line"     # makes slope.syntax
syntax-course check slope.syntax
syntax-course play slope.syntax               # every lesson; add a lesson id for one
syntax-course play slope.syntax first-lesson progress.json   # keeps your place in a file
syntax-course work slope.syntax               # work out keypad and tiles pages, run code solutions
syntax-course apply slope.syntax edits.json   # a JSON list of {"op", "args"}
syntax-course types                           # the lesson types and the edits, a line each
syntax-course types plot                      # one type whole, with an example
syntax-course ops | schema                    # JSON Schema of the edits, and of a course
```

The tool is made for an AI. It never asks a question, and every answer is plain lines that end with the next step. Each command that does what one of the course server's actions does names it in `syntax-course help`, and `--json` prints that action's answer: `check --json` gives `{ ok, problems, warnings, notes }` as `check_course` does. It leaves with 0 when done, 1 when the course has problems and 2 when the command was written wrong. A person tries the course in Syntax, with Add from a file.

A course file is named `<course-id>.syntax`: the course document as JSON. Syntax's Add from a file offers `.syntax` first and still opens `.syntaxcourse` and `.json`.

`check` and `apply` also open Syntax's first export format, and say what they upgraded.

## Working on it

```sh
npm install
npm run check   # types and tests
```

The reasons are decisions N56 and N57 in the Syntax repository.

## Licence

Apache-2.0, in `LICENSE`.
