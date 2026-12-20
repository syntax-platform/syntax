# The command line tool

`syntax-course` in `packages/course`, on npm as `@syntax-platform/course` (`publish-course.md`). It is made for an AI: the vision's last step is "the kit offered to any AI, so a weak model ... can make a good course in one go and play it to check it". A person tries the course in Syntax itself, with Add from a file. The owner: "this is ai agentic first and user is a different thing", and later, of the drawn terminal view: "as a user prob wont be using that ... remove it to FOCUS on making the core tool as good, focused, and best high quality as possible". It is not a second way to edit a course: every change goes through the course core's checked edits. A leaf part: nothing is built on it.

## The idea, learned from T3 Code

T3 Code (MIT) has one command line beside its MCP. Reading its `cli/thread.ts` shows the thought: the command line is not its own API. Each command signs in as a short-lived MCP client and calls the same tool an outside agent calls (`t3 thread send` calls `t3_thread_send`). By default it prints a short line ("Queued."); `--json` prints the tool's own answer; the exit code says the state; nothing prompts in a script. Its docs give one table of commands, and a skill teaches an agent the rest.

Syntax takes the thought, not the code. The course server's actions in `actions.ts` are the one list of what can be done to a course, and the MCP is those actions. Each command that does the same job names its action in the help (`check` is `check_course`, `apply` is `edit_course`, `kinds` is `list_kinds` and `read_kind`), and `--json` prints that action's answer, so an AI that learned one door knows the other. The command line works on a file with no server, because an AI writing a course should not need an account; sending the file to the server is `create_course`.

## Rules an AI can rely on

- Nothing ever asks a question. There is one option, `--json`; any other is refused.
- Exit 0 means done, 1 means the course has problems or the work failed, 2 means the command was written wrong.
- Every refusal says what to write instead: a wrong command gets "Did you mean", a missing argument gets the whole command, a wrong kind lists the kinds. With `--json` a refusal is `{ code, error }` on stdout, the server's refusal shape.
- Plain output ends with the next step.
- `play` never shows a hint, an answer or a reason before it is earned, so an AI plays a lesson as a learner would. A page answered with actions (keypad, plot, tiles) lists each action once as a JSON line that can be sent as it is. A line that changes nothing says so and gives the next step, instead of printing the page again.
- The help is the guide: the order that works, the exit codes and a piped `play` example. The skill in `skills/make-a-syntax-course/SKILL.md` says the same at more length, with what makes a good lesson, and ships in the package so it always matches the version.

The rules follow the common advice for command lines agents use: no blocking prompts, structured output on request, stable exit codes, errors that say the fix ([Speakeasy](https://www.speakeasy.com/blog/engineering-agent-friendly-cli), [Agentic CLI Design](https://dev.to/tumf/agentic-cli-design-7-principles-for-designing-cli-as-a-protocol-for-ai-agents-2c10)).

## Files

- `src/cli.ts`: the commands, one entry each with what it takes, what it does and its action (the help and the "Write: ..." refusals come from it), and reading and writing files.
- `src/cli/report.ts`: what `check` and `work` say.
- `src/cli/play.ts`: a lesson a line at a time, on the same `LessonEngine` a learner's lesson runs on.

## Edge cases

`new` writes the file itself and refuses to write over one. `apply` makes every edit or none. `work` writes nothing when a page cannot be worked out. A save file from another course or lesson is refused by name. A course with problems is not played; its problems are listed.

## Other ways

- **A drawn view for a person in the terminal.** Built, then put away at the owner's word: a person tries a course in Syntax, which is the real lesson. It is on the branch `put-away/terminal-view` (commit `866e5f5e`): colours, a full-screen lesson with motion, a braille plot, a ticking check.
- **Two commands, one for AIs.** Two things to keep the same.
- **The command line as a client of the server, as T3 Code's is.** T3 Code's server runs on the same machine; Syntax's is on the web and needs an account. A `send` command that calls `create_course` can come later, as the same action.
- **JSON by default.** Plain lines are shorter for a model to read and say the next step; `--json` is there when a program reads it.

## Tested by

`test/cli.test.ts` runs the built command as an AI does: new, check, apply, kinds, play with a save and a line that changes nothing, `--json` in each action's shape, the exit codes and every refusal. A whole course was also made, worked out, checked and played wrong then right through the tool alone.
