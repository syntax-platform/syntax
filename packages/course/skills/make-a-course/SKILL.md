---
name: make-a-course
description: Make, check, fix and change a Syntax course, a set of short interactive lessons (choices, keypads, sliders, tiles to put in order), with Syntax's tools or the syntax-course command. Use when asked to make a course or lesson for Syntax, to change one, or to fix a .syntax file.
---

# Make a Syntax course

A Syntax course holds lessons, and each lesson holds pages. A page is something the learner does: picks an answer, types one on a keypad, moves a slider, puts tiles in order. Every wrong answer can say exactly why it is wrong. The learner learns by doing, so a course is mostly pages to do, not pages to read.

## Plan it first

1. Ask yourself what the learner can do at the end that they could not do before. That is the course.
2. Split it into lessons of one idea each, in the order they build on each other. Three to eight lessons is usual; a lesson is about five to twelve pages.
3. In each lesson: at most one short page to read, then pages that make the learner use the idea, from easy to harder. End with one that combines it with what came before.
4. Pick the page kind that makes the learner do the thinking: a slider or graph for how things change, tiles for an order or a build, a keypad for a number they must work out, write-code for real code, choices when the wrong options are the mistakes people really make.

## Write it well

- Name the mistakes a learner is likely to make and say what to tell them for each, not just "try again". The fields differ by kind (a choice's `hint`, a keypad's `mistakes`); read_kind shows them.
- Say why the right answer is right, in one or two sentences. The check warns when a question gives no reason.
- Short words and short sentences. One question per page. Maths goes in `$...$`.
- Code goes in a code figure above the question, not in the question's words. Explain it with the figure's `notes`: each quotes a piece of the code and opens under it. Never explain code in a paragraph below it.
- To teach coding, pair the kinds: `read-code` walks through a finished example, then `write-code` asks for a small piece of the same shape, which really runs.
- No email addresses or phone numbers: a course with them cannot be published. Addresses of sites are fine as plain words; a learner cannot press them.
- Read every kind you use; do not guess fields. Copy the shape of its example.

## With Syntax's tools (an AI app connected to Syntax)

1. list_kinds, then read_kind for each kind you will use.
2. check_course with the whole course until it has no problems, then create_course. Send `asked`: what the person asked for, in one sentence.
3. To change it: read_outline, then read_lesson for the lesson you change, then edit_course with `baseVersion` and a one-line `summary`. Send `asked` with the first change of each new request.
4. The person may change words while you work. If an edit is refused with stale_version, read again and resend your change on top of theirs; never write theirs over.
5. undo takes back your last change; undo_run takes back everything you did in this chat.
6. Only the person decides to publish. When the course is ready, tell them to press Publish in the card under your answer (or in Syntax Create when there is no card). When they allow it, you are handed the steps: describe the course, pick its subject and cover, then publish_course. read_session shows what happened since.

## With the syntax-course command (no connection)

The course is one JSON file named `<id>.syntax`. Run the command with `npx -y @syntax-platform/course <command>`, or as `syntax-course <command>` if it is installed. It never asks a question, so it is safe to run without a person.

1. `syntax-course kinds` lists the page kinds; `syntax-course kinds <kind>` shows one whole.
2. `syntax-course new <id> "<Name>"` makes `<id>.syntax` with one lesson. Write the lessons into it; each page is `{ "id", "kind", "input" }`.
3. `syntax-course work <file>` if the course has keypad, build-from-tiles or write-code pages. It works out the answers, and runs each code solution against its tests, into the file.
4. `syntax-course check <file>` lists every problem with where it is and what to write instead. Fix them all and check again until it says "no problems".
5. `syntax-course play <file> <lesson-id> <save-file>` plays a lesson as a learner. Send it lines on stdin, then read what it says. A choice is answered with its id as JSON (`"five"`), then `check`, then `continue`. A keypad, plot, tiles or write-code page lists the actions that answer it as ready JSON lines, such as `{"action":"write","text":"9"}`. Answer wrong on purpose once per question to read the feedback the learner gets, then right. Every reply ends with `Next:`.
6. For a small change, write a list of edits to a file and run `syntax-course apply <file> <edits.json>`; `syntax-course ops` gives their arguments. All are made or none, and the answer prints how to undo them.

Exit 0 is done, 1 means the course has problems or the work failed, 2 means the command was written wrong and the message says how to write it. Add `--json` to any command for JSON. When the check passes, tell the person where the file is: they try it in Syntax with Add from a file.
