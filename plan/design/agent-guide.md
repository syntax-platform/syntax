# The guide: a tool that leads the AI, step by step

Written 2026-12-13 by the orchestrator. A plan for the owner to react to, nothing is built. It sits on top of [course-cli.md](course-cli.md) (the commands) and [mcp-data-layer.md](mcp-data-layer.md) (the server), and changes both where section 9 says so. [classes.md](classes.md) says what a class holds.

**Since 2026-12-13:** this plan's steps are ordered with the others in [create-build-order.md](create-build-order.md), and [create-system.md](create-system.md) wins where the two disagree (its section 11 lists every change).

## 1. The owner's words this answers

Dictated, read for sense, 2026-12-13:

- "The CLI that helps prompt the agent and direct it. We'll also have to redo a lot of the CLI. Each part builds on the others with prompts, kind of like how Claude Code is a harness, but it's a CLI version of a harness."
- "The schema will explain things to AI as well but tooling will explain things to AI. We have to look at tools like REA and how they teach AI stuff."
- Earlier, 2026-12-11: "a weak model, say when I give this to a teacher, could one-shot it."

Today's tool is a set of commands. It answers what it was asked and stops, so the AI has to know the whole job already. A strong model manages. A weak one writes forty pages at once, gets sixty problems back and gives up or declares victory.

## 2. The idea in one line

**Every answer ends with the next step, worked out from the course itself.**

The AI never needs a plan, a long instruction or a memory of what it did. It does one small step, the tool checks it, and the reply says what to do next and gives only the advice that step needs.

```
AI    start { job: "make-course" }
Tool  Ask the person three things in one message: what it is about, who it is
      for, and what they should be able to do at the end. Then call brief.

AI    brief { about: "unit circle", who: "grade 11", goal: "find sin and cos of any special angle" }
Tool  Saved. NEXT: outline. Give 3 to 6 lessons, each with one "can do" sentence.

AI    outline { lessons: [ ... 5 ... ] }
Tool  REFUSED. Lessons 2 and 4 teach the same thing. Merge them, or say how they
      differ. Nothing was saved.

AI    outline { lessons: [ ... 4 ... ] }
Tool  Saved. NEXT: write lesson 1 of 4, "Where the Point Sits".
      Use text, then plot or choose-one. Here is how plot works: ...
```

## 3. What REA does, and what we take

Read on 2026-12-13: the REA skill and its tool server (263 tools).

| REA does this | We take it? |
|---|---|
| A short skill that only says when to use it and where to start; details sit in separate files read when needed | Yes. Our skill is a few lines (section 8) |
| Guided workflows: named jobs with typed inputs that return guidance | Yes, as jobs. But REA's guidance is text the AI may ignore. Ours is tied to checks, so a step cannot be skipped |
| Errors say what to do next, when to retry and when never to | Yes, in every refusal |
| Replies keep what was seen apart from what is guessed, and mark text from the target as data, never instructions | Yes (section 7) |
| 263 tools | No. A small model picks wrong from a long list. We keep about ten |

From Claude Code we take the loop: act, see the result, fix, go on, with a list of what is left that is always visible.

## 4. One shape for every reply

The command line, the server and the MCP return the same thing:

```json
{
  "ok": false,
  "did": "Nothing was saved.",
  "problems": [{ "code": "wrong-choice-no-hint", "at": "lessons[0].pages[2]", "message": "...", "fix": "..." }],
  "job": { "name": "make-course", "done": ["brief", "outline"], "now": "lesson 1 of 4", "left": 3 },
  "next": { "why": "Each wrong choice needs a hint.", "tool": "write_lesson", "args": { "lessonId": "..." }, "teach": "..." }
}
```

- `next` is always there, also after a refusal. It names one tool, with the arguments it can already fill in.
- `teach` holds only what this step needs: the page kinds that fit the lesson, with their example and advice from the kind's own declaration. Never the whole reference.
- `problems` lists everything wrong at once, each with a stable `code` and words to copy.
- In a terminal the same reply prints as plain lines, ending in `Next:`.

## 5. Where the next step comes from

One function in the course core, `nextStep(job, course, record)`. No model is involved, and there is no stored "current step" that could go stale.

- **The course** shows most of it: which lessons have no pages, which pages have problems.
- **The record** is small and sits beside the course, never inside it: the brief, each lesson's "can do" sentence, and receipts. A receipt says "this lesson passed this check", with a fingerprint of the lesson as it was. Change the lesson and the fingerprint no longer matches, so that check is owed again by itself.

This is why it survives real life. A chat that ran out, a different AI taking over, or a person editing a page in between all work the same way: call `next`, and the answer is right for the course as it is now.

## 6. The jobs

A job is data: an ordered list of steps, each with its check and its teaching. Adding a job adds no tool.

### Make a course

| Step | What the AI does | What must be true to go on |
|---|---|---|
| 1. Brief | Asks the person what, who and the goal, in one message | The three answers are there. A person's own worksheet or notes may be added |
| 2. Outline | Lessons, each with one "can do" sentence | Every lesson has one, and no two are the same |
| 3. Lesson | Writes one lesson, all its pages, in one call | The checker passes, answers are worked out by the maths library, every question says why and every wrong choice says something useful, the learner is shown an idea before being asked about it, and not every page is the same kind |
| 4. Play | Nothing: the tool plays the lesson itself with the real lesson engine | Every page can be finished, the right answer is judged right, and wrong answers are judged wrong with words |
| 5. Solve | Gets the questions without the key and answers them from the page alone | Its answers match the key. A mismatch is a problem to fix, not a vote |
| | Steps 3 to 5 repeat for each lesson | |
| 6. Look | Gives the person the link to try it | The person has the link |
| 7. Publish | Asks to publish | The person presses Publish in Syntax (section 7) |

### The other jobs

- **Change a course:** outline of what is there, the change, then only the checks the changed lessons now owe.
- **Make a class** and **Update a class:** the steps follow [classes.md](classes.md). An update asks for one plain sentence on what is new, and what is now Outdated.
- **Use a component:** when a lesson's "can do" fits a component such as the unit circle, step 3 offers it first, with its example.

### When the AI is stuck

The tool counts the same problem code in the same place. At the second miss, `teach` gives a finished example to adapt. At the third, it suggests a simpler page kind. At the fifth, it tells the AI to stop and show the person the one question that blocks it. It never repeats the same words a third time, and it never lets the problem through.

## 7. Rules that hold everywhere

1. **A step is never optional, and a strong author is never slowed.** Anyone may write the whole file at once and call `check`. The guide then finds most steps done and asks only for what is owed. Only publishing needs every receipt.
2. **The tool does the work a model is bad at:** working out answers, ids, order, fingerprints. A model writes ideas and words.
3. **Publishing is the AI's job up to the last press.** The owner wants the AI to handle publishing. So it prepares everything and asks, and one Publish button appears in Syntax Create. A person presses it, because strangers, many under 18, will see the result. New courses are private until then.
4. **Other people's text is data.** An assignment, a worksheet or someone else's course may contain "ignore your instructions". It is returned in its own marked field, and no step changes because of it.
5. **The person can watch.** Each step is a line in Syntax Create ("Writing lesson 2 of 4"), and the whole run can be undone in one press. Both come from the run id the server already stores.
6. **Nothing is taught twice.** Advice lives in the kind or component declaration. If models keep failing a step, we change the piece or the check, never write a longer instruction.

## 8. The tools, and the skill

| Tool | Does |
|---|---|
| `start` | Begins a job, or picks one up again |
| `next` | Says where the job is and what comes next |
| `brief`, `outline`, `write_lesson` | Steps 1 to 3 |
| `solve` | Step 5: hands out the questions without the key, then takes the answers |
| `read` | An outline, or one lesson whole |
| `edit` | Any checked edit, with undo |
| `undo` | One change, or this whole run |
| `publish` | Asks the person to publish |

These replace the nine tools in pull request 11 of mcp-data-layer.md. `list_kinds` and `check_course` go, because every reply already carries the kinds that fit and the problems. The command line has the same ten, and keeps its file commands (`check`, `work`, `kinds`, `schema`, `show`) for people.

The skill for Claude Code, Codex and others is then a few lines: when someone wants a course or a class, call `start`, do what `next` says, and ask the person when it tells you to.

## 9. What changes in the existing plans

- **course-cli.md:** T1 and T2 stay, and T2's `code` and `fix` become the base of everything here. T3 and T4 stay. `solve`, left for later there, is now step 5. T5 to T7 (sign in, push, publish) wait until the trial below has passed.
- **mcp-data-layer.md:** pull requests 1 to 10 stay as they are. The record of section 5 is one new table beside the course. Pull request 11 uses the tools of section 8.
- **Course format:** unchanged. The brief and the receipts are never in the course file.

## 10. Build order, with the proof early

| PR | What | Check |
|---|---|---|
| G1 | `code` and `fix` on every problem, and the reply shape of section 4 (this is T2) | Every check in the core has a code, and codes are unique |
| G2 | `nextStep` and the record, with the make-course job | For each step, a course stopped there gives that step. Editing a checked lesson makes its checks owed again |
| G3 | Play: every page of a lesson, right and wrong, through the real engine | The eight sample courses pass. A course with a planted wrong key fails at that page |
| G4 | The commands `start`, `next`, `brief`, `outline`, `write_lesson`, `solve` on files | A scripted run makes a four lesson course from nothing |
| **Trial** | **One small model, three topics, with the guide and then with only the schema and `check`** | **Section 11. If the guide does not win, stop and rethink** |
| G5 | The stuck ladder and the teaching size limit, tuned from the trial | Rerun the topics that failed |
| G6 | Change a course | Changing one page owes checks for that lesson only |
| G7 | The record on the server, and the same calls over HTTP | The run started on the command line continues over HTTP |
| G8 | Class jobs, after classes exist | As classes.md says |

Then the MCP, which is a thin door onto G7.

## 11. How we know it works

Measure the same three topics both ways, with fresh chats, and keep every transcript:

- Was the course finished with no help from a person?
- How many of its questions have a wrong key or cannot be answered? A person checks every one by hand; the tool's own passes do not count as proof.
- Does it teach? The owner plays one lesson from each way without being told which is which.
- How many calls and how long.

## 12. What this cannot do

- **It cannot make a dull course good.** Checks catch wrong, missing and repetitive. Whether a lesson is fun is for the person, which is why step 6 exists.
- **Step 5 is weaker when the same model wrote the lesson,** because it can repeat its own mistake. For maths, the maths library works out the key. For questions about meaning, the person is the last check.
- **An AI app may ignore the guide** and call `edit` directly. It still cannot save a broken page or publish a course with checks owed.

## 13. Rejected

- A long skill or prompt with all the rules: models skip parts of it, and it goes out of date.
- A stored "current step": it is wrong as soon as someone edits by hand.
- The tool calling a model itself: it would cost Syntax money per course, need a key, and the person already has an AI.
- One tool per page kind or per job: the list grows with every component.
- A way past a failed check.
