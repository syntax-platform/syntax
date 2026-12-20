# The command line tool

`syntax-course` in `packages/course`. It is made first for an AI: the vision's last step is "the kit offered to any AI, so a weak model ... can make a good course in one go and play it to check it". The person comes second, through the AI: when a course passes, the AI is told the one line to give the person so they can play it themselves, drawn and moving. The owner's words: "this is ai agentic first and user is a different thing, I don't mind this if an AI can expose this to the user to try". It is not a second way to edit a course: every change goes through the course core's checked edits. A leaf part: nothing is built on it.

## The idea, learned from T3 Code

T3 Code (MIT) has one command line for a person and an agent, beside its MCP. Reading its `cli/thread.ts` shows the thought: the command line is not its own API. Each command signs in as a short-lived MCP client and calls the same tool an outside agent calls (`t3 thread send` calls `t3_thread_send`). By default it prints a short line ("Queued."); `--json` prints the tool's own answer; the exit code says the state (1 failed, 2 waiting for an answer); nothing prompts unless a person is at a terminal (`up.ts`). Its docs give one table of commands, and a skill teaches an agent the rest.

Syntax takes the thought, not the code. The course server's actions in `actions.ts` are the one list of what can be done to a course, and the MCP is those actions. Each command that does the same job names its action in the help (`check` is `check_course`, `apply` is `edit_course`, `kinds` is `list_kinds` and `read_kind`), and `--json` prints that action's answer, so an AI that learned one door knows the other. The command line works on a file with no server, because an AI writing a course should not need an account; sending the file to the server is `create_course`.

## Rules an AI can rely on

- Nothing asks a question unless a person is at a terminal. `isPerson` (`src/cli/terminal.ts`) decides once: a terminal on both ends, no `CI`, and none of the names AI apps set (`CLAUDECODE`, `CODEX_SANDBOX`, `CURSOR_AGENT`, `GEMINI_CLI`, and the shared `AGENT` and `AI_AGENT`). `--plain` and `--json` turn drawing off by hand.
- Exit 0 means done, 1 means the course has problems or the work failed, 2 means the command was written wrong.
- Every refusal says what to write instead: a wrong command gets "Did you mean", a missing argument gets the whole command, a wrong kind lists the kinds.
- Plain output ends with the next step. `play` in lines never shows a hint, an answer or a reason before it is earned, so an AI plays a lesson as a learner would.
- The help is the guide: the order that works, the exit codes and a piped `play` example.

The agent-first rules follow the common advice for command lines that agents use: no blocking prompts, structured output on request, stable exit codes, errors that say the fix ([Speakeasy](https://www.speakeasy.com/blog/engineering-agent-friendly-cli)); the names agents set are the ones collected by [agent-cli-detector](https://github.com/expo/agent-cli-detector).

## Files

- `src/cli.ts`: the commands, one entry each with what it takes and does (the help and the "Write: ..." refusals come from it), and reading and writing files.
- `src/cli/terminal.ts`: colours, measuring and wrapping, `Screen` (a part of the terminal drawn again in place), keys, `pick` and `ask`.
- `src/cli/report.ts`: what `check` and `work` say, drawn and in lines, from one `Report`.
- `src/cli/play.ts`: a lesson drawn, and the same lesson in lines.
- `src/cli/answers.ts`: how each question kind is answered with keys. It never knows what is right; `LessonEngine` judges.
- `src/cli/chart.ts`: a plot in braille dots.
- `src/cli/words.ts`: rich text and maths as a terminal can show them.

## Motion

A key ends any motion at once, so nobody waits for it. A frame is drawn only when it differs, and the terminal is asked to show it whole, so nothing flickers. A page arrives from the right, a wrong answer shakes, a right one fills its piece of the top bar, a finished lesson throws confetti. `check` ticks pages off in half a second whatever the size. `work`'s bar is real progress.

## Edge cases

Ctrl+C and Esc always give the terminal back. Lines are cut, never wrapped, so a narrow window cannot break the redraw; a lesson taller than the window keeps its top bar and its end, and its plot gets shorter. `NO_COLOR` is honoured. Colours are from the 256 that read on dark and light. `new` writes the file itself and refuses to write over one (it used to print it, and a forgotten `>` lost it).

## Other ways

- **A prompt library.** Good for questions, but the lesson, the chart and the ticking check need a redrawn screen anyway, so it would be a second way to draw.
- **A framework that draws components in a terminal.** Brings a renderer and its dependencies into the package the website and server also install.
- **Two commands, one for AIs.** Two things to keep the same; one switch is simpler.
- **The command line as a client of the server, as T3 Code's is.** T3 Code's server runs on the same machine; Syntax's is on the web and needs an account. Working on a file keeps an AI's first course free of sign-in. A `send` command that calls `create_course` can come later, as the same action.
- **JSON by default.** Plain lines are shorter for a model to read and say the next step; `--json` is there when a program reads it.

T3 Code's command line was read for its thought and its manner. No code of it is used, so no notice is needed.

## Tested by

`test/cli.test.ts` runs the built command as a pipe does (new, check, apply, kinds, play with a save, `--json` in each action's shape, the exit codes, every refusal) and tests the drawing pieces. The drawn side is looked at in a real terminal recording.
