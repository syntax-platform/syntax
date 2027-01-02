# Pages with code

Everything a learner reads, runs or writes as code. The rules for what a course may say are in `packages/course/src/parts/{code,write-code,workspace}`; this folder is what is on the screen.

## Rules

- **Code that the learner writes is on the left, on a computer.** What it does (output, picture, tests) is on the right. Code that is only shown, or has holes, stands on the right of its question, with its output under it. On a phone the code has its own part at the foot, or its own tab.
- **Windows, not one card.** Each part is a panel of its own, with a gap between them. The gap is what you drag ([Divider.tsx](workspace/Divider.tsx), our own, with the mouse, a finger or the arrow keys).
- **Nothing is waited for that could have been ready.** The page before a coding lesson starts its language, and a large one starts beside the lesson's screen, not after it ([useCodeAhead.ts](useCodeAhead.ts)). Nothing is made plainer to be faster.
- **A mistake is said once, in plain words, beside its line.** The language's own message is there to unfold.
- **A program never freezes the page.** It runs in a worker that is stopped from outside, and Stop always answers.

## The workspace

[Workspace.tsx](workspace/Workspace.tsx) lays out the windows and knows what is running. [WorkEditor.tsx](workspace/WorkEditor.tsx) is the editor, [Results.tsx](workspace/Results.tsx) the output and the tests, [Teach.tsx](workspace/Teach.tsx) the words and the task. [kept.ts](workspace/kept.ts) keeps the learner's files.

Its buttons are in a bar that lies over the foot of the code ([FootBar.tsx](../../screen/FootBar.tsx)): one glass across the whole width, solid behind the buttons and thinner away from them, never gone. On a phone it is solid. The page asks for it with `foot: 'over'` in [course/pages.tsx](../../../course/pages.tsx) and gives it a place through `onFoot`. The bar says how high it is in `--bar`, and whatever scrolls under it leaves that much room at its end.

## A program that is shown, or finished

[Console.tsx](Console.tsx) draws both: the program on paper, and nothing else until it has run. Then its output slides out from under it ([console.css](console.css)).

[RunCode.tsx](RunCode.tsx) is an ordinary page: the question on the left with what is typed ([TypedLine.tsx](TypedLine.tsx)) or the answers for the open hole, the program on the right, and on a phone one under the other, where the output takes the place of the answers. What is asked starts level with the program, so a long output moves nothing. A typed answer that is wrong runs nothing, because the run would say the right one. A loop that prints less often than it runs has a table of what each run left.

[WriteCode.tsx](WriteCode.tsx) is the same page, written on: the paper is an editor ([CodeEditor.tsx](CodeEditor.tsx)), with a light ground behind the lines that may be changed where the rest is fixed. Its letters are as large as the longest line of the finished program allows, and at least 16, because Safari moves the page for less. Once it has run, the output says what it printed and what came of everything it was tried with ([Output.tsx](Output.tsx)). A web page that is written is drawn beside it instead. The large editor, with files and windows, is the [workspace](workspace). What happens while somebody writes is the same in both ([writing.ts](writing.ts)).

## Running a program

[runner.ts](runner.ts) sends a program to its engine in [engine/](engine) and hands back a `RawRun`. Every engine works in a worker inside a sealed frame: no network, no files but the lesson's, no way to the page. The languages are one table, in [packages/course](../../../../../packages/course/README.md#languages).

Python is ready before it is needed. A lesson that brings in numpy, pandas or matplotlib runs in full Python ([pythonFull.ts](engine/pythonFull.ts)): its files are fetched during the lesson before, it starts when its own lesson opens, and one is kept for run after run. What a program draws with `plt.show()` stands in the output. Java is 7.5 MB, so it is `large` in the table: fetched only when a lesson written in it opens, and never ahead of one, with its real progress on screen, and the browser keeps it afterwards (`LANGUAGE_CACHE` in [swGenerator.ts](../../../core/offline/swGenerator.ts)). It needs a browser of 2024 or later, Safari 18.2 on a phone, and says so where it cannot run.
