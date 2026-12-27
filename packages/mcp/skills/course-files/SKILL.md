---
name: course-files
description: Make, check and play a Syntax course as a .syntax file with the syntax-course command, when no Syntax connection is available. Use in a terminal or coding agent, or when asked to fix a .syntax file.
---

# Courses as files

Write the course as `make-a-course` says. Only the tools differ. The course is one JSON file, `<id>.syntax`. Run `npx -y @syntax-platform/course <command>`, or `syntax-course <command>` if it is installed. It never asks a question.

1. `syntax-course types` lists the lesson types. `syntax-course types <type>` shows one whole.
2. `syntax-course new <id> "<Name>"` makes the file with one lesson. Write the lessons into it. A page is `{ "id", "kind", "input" }`, and may have `before`.
3. `syntax-course work <file>` when it has keypad, build-from-tiles, run-code, write-code or workspace pages. It works out the answers and runs your code solutions against their tests.
4. `syntax-course check <file>` lists every problem, and what would make it teach better. Fix both.
5. `syntax-course play <file> <lesson-id> <save-file>` plays a lesson. Send one line at a time. A choice is its id as JSON (`"five"`), then `check`, then `continue`. Other kinds list their actions as lines you can copy. Answer wrong once on each question and read the reply.
6. `syntax-course apply <file> <edits.json>` makes a list of edits, all or none, and prints how to undo them. `syntax-course ops` gives their arguments.

It exits 0 when done, 1 when the course has problems, and 2 when the command was written wrong. `--json` gives JSON. When it passes, tell the person where the file is and to open it in Syntax with Add from a file.
