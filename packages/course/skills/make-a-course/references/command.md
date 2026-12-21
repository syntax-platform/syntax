# Without Syntax's tools: the syntax-course command

The course is one JSON file named `<id>.syntax`. Run the command with `npx -y @syntax-platform/course <command>`, or as `syntax-course <command>` if it is installed. It never asks a question, so it is safe to run without a person.

1. `syntax-course kinds` lists the page kinds; `syntax-course kinds <kind>` shows one whole.
2. `syntax-course new <id> "<Name>"` makes `<id>.syntax` with one lesson. Write the lessons into it; each page is `{ "id", "kind", "input" }`.
3. `syntax-course work <file>` if the course has keypad or build-from-tiles pages. It works out their answers into the file.
4. `syntax-course check <file>` lists every problem with where it is and what to write instead. Fix them all and check again until it says "no problems".
5. `syntax-course play <file> <lesson-id> <save-file>` plays a lesson as a learner. Send it lines on stdin, then read what it says. A choice is answered with its id as JSON (`"five"`), then `check`, then `continue`. A keypad, plot or tiles page lists the actions that answer it as ready JSON lines, such as `{"action":"write","text":"9"}`. Answer wrong on purpose once per question to read the feedback the learner gets, then right. Every reply ends with `Next:`.
6. For a small change, write a list of edits to a file and run `syntax-course apply <file> <edits.json>`; `syntax-course ops` gives their arguments. All are made or none, and the answer prints how to undo them.

Exit 0 is done, 1 means the course has problems or the work failed, 2 means the command was written wrong and the message says how to write it. Add `--json` to any command for JSON. When the check passes, tell the person where the file is: they try it in Syntax with Add from a file.

Every step of the skill still holds: plan first, one lesson at a time, review each lesson on the six points of `review`, and stop after three to ask the person. A planned lesson is `{ "id", "name", "idea", "pages": [] }`; the check accepts it and Syntax does not play it until it has pages.
