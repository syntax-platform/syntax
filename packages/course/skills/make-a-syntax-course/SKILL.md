---
name: make-a-syntax-course
description: Make, check, fix and play a Syntax course: a .syntax file of short interactive lessons (questions with choices, keypads, sliders, tiles to put in order). Use when asked to make a course or lesson for Syntax, to fix a .syntax file, or to try one.
---

# Make a Syntax course

A Syntax course is one JSON file named `<id>.syntax`. It holds lessons, and each lesson holds pages. A page is something the learner does: picks an answer, types one on a keypad, moves a slider, puts tiles in order. Every wrong answer can say exactly why it is wrong.

The command is `syntax-course`. Run it with `npx -y @syntax-platform/course <command>`, or as `syntax-course <command>` if it is installed. It never asks a question, so it is safe to run without a person.

## The order that works

1. `syntax-course kinds` lists the page kinds, a line each. Choose the ones the lesson needs.
2. `syntax-course kinds <kind>` shows one kind whole: what its input takes, and an example that passes. Copy the example's shape. Read every kind you use; do not guess fields.
3. `syntax-course new <id> "<Name>"` makes `<id>.syntax` with one lesson.
4. Write the lessons into the file. Each page is `{ "id", "kind", "input" }`.
5. `syntax-course work <file>` if the course has keypad or build-from-tiles pages. It works out their answers into the file.
6. `syntax-course check <file>` lists every problem with where it is and what to write instead. Fix them all and check again until it says "no problems".
7. `syntax-course play <file> <lesson-id> <save-file>` plays a lesson as a learner. Send it lines on stdin, then read what it says. A choice is answered with its id as JSON (`"five"`), then `check`, then `continue`. A keypad, plot or tiles page lists the actions that answer it as ready JSON lines, such as `{"action":"write","text":"9"}`. Answer wrong on purpose once per question to read the feedback the learner gets, then right. Every reply ends with `Next:`. It keeps the place in the save file between runs.

## What makes a good lesson

- One idea per lesson, mostly things to do rather than to read.
- Name the mistakes a learner is likely to make and say what to tell them for each, not just "try again". The fields for this differ by kind (a choice's `hint`, a keypad's `mistakes`); `kinds <kind>` shows them.
- Say why the right answer is right, in one or two sentences. The check warns when a question gives no reason.
- Short words. Maths goes in `$...$`.

## Reading the answers

- Exit 0: done. Exit 1: the course has problems, or the work failed. Exit 2: the command was written wrong; the message says how to write it.
- Add `--json` to any command to get JSON on stdout. `check --json` gives `{ "ok", "problems", "warnings", "notes" }`, the same as the Syntax server's `check_course`. A refusal with `--json` is `{ "code", "error" }`.
- Plain answers end with the next step to take.

## Hand it to the person

When the check passes, tell the person where the file is. They try it in Syntax with Add from a file, which opens the course as a learner sees it.

## Changing a course that exists

For a small change, write a list of edits to a file and run `syntax-course apply <file> <edits.json>`. `syntax-course kinds` lists the edits and `syntax-course ops` gives their arguments. All the edits are made or none, and the answer prints how to undo them. For a large change, edit the file and check it again.
