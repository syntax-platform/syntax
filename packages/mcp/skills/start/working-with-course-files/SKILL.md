---
name: working-with-course-files
description: Make a course as a .syntax file from the command line. Use in a terminal or code editor.
---

# Working with course files

A `.syntax` file is one course written as JSON. Plan and write it as `making-a-course` says; only the tools differ. Run `npx -y @syntax-platform/course <command>`, and the file is ready when `check` finds nothing.

## Bad and good

**Bad.** Writing the whole file and handing it over without running `check`, so the person opens it and finds pages Syntax refuses.

**Good.** `check` after every lesson, then `play` one lesson and answer each question wrong once, to read the replies a learner will see.

## The steps

1. `types` lists the lesson types, and `types <type>` shows one whole, with a page you can start from.
2. `new <id> "<Name>"` makes `<id>.syntax` with one lesson. Write the lessons into it. A page is `{ "id", "kind", "input" }`, and may have `before`, the picture above the question.
3. `work <file>` works out the answers to `keypad`, `build-from-tiles`, `run-code`, `write-code` and `workspace` pages, and runs your code against its tests.
4. `check <file>` lists every problem, and what would make it teach better. Fix both.
5. `play <file> <lesson-id> <save-file>` plays a lesson. Send one line at a time: a choice is its id as JSON (`"five"`), then `check`, then `continue`. Other lesson types list their actions as lines you can copy. Answer each question wrong once and read the reply.
6. `apply <file> <edits.json>` makes a list of edits, all or none, and prints how to undo them. `ops` gives their arguments.

Each command exits 0 when it is done, 1 when the course has problems, and 2 when the command was written wrong. Add `--json` for JSON.

## When it is ready

Tell the person where the file is, and that they can open it in Syntax with Add from a file.
