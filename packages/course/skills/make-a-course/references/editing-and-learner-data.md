# Growing, editing, and improving from learner data

Read this file at step 6 when changing an existing course, adding the next batch of lessons, or improving pages using learner telemetry from the MCP.

## Reading without blowing context

- **Never call `read_course` on a multi-lesson course** when you only need to add or fix one lesson.
- Call `read_outline` first to see the course `version`, lesson ids, page ids, kinds, tasks, and any `warnings`.
- Call `read_lesson` only for the specific lesson(s) you will inspect or edit.
- Remember the `version` returned by `read_outline` or `read_lesson` and pass it as `baseVersion` to `edit_course`.

## Making clean edits with `edit_course`

- **Batch size:** add at most 2 to 3 new lessons per `edit_course` call (`lesson.add` + `page.add`, or `lesson.add` with its pages) so calls stay fast and never truncate.
- **Required metadata:** send a crisp one-line `summary` (e.g. "Add lessons 4 and 5 on methods and return values") and send `asked` (the user's request in one sentence) on the first change of a new request.
- **Use targeted ops:**
  - `lesson.add`, `lesson.rename`, `lesson.move`, `lesson.remove`
  - `page.add`, `page.set`, `page.move`, `page.remove`
  - `course.rename`, `course.describe`, `course.set`
- **Handle `stale_version` safely:** if `edit_course` fails with `stale_version`, the person edited the course directly in the card. Call `read_outline` and `read_lesson` again, keep every change the person made, re-apply only your change on top, and resend with the new `baseVersion`. Never overwrite the person's edits.
- **Undo cleanly:** `undo` reverses your latest change (or a named version); `undo_run` reverses everything you changed in this chat.

## Improving a course from learner data

When the MCP provides learner data for a course (such as per-page `attempts`, `firstTryRate`, wrong-choice counts or common wrong keypad entries, `hintUseRate`, `dropOffRate`, and median time on page), diagnose **before** editing.

Ignore pages with too few attempts (fewer than ~10 learners) unless the user specifically asked to inspect them, and say in one line if sample size is small.

### Diagnosis and fix table

| What the learner data shows | Root cause | Exact edit to make |
|---|---|---|
| **Low first-try rate (< 45%) AND wrong answers cluster on one wrong choice or keypad entry** | A real, widespread misconception | Read that lesson (`read_lesson`). Sharpen that choice's `hint` (or add a `mistakes` entry for that keypad value) so it directly addresses the misconception. If the jump is too steep, insert 1 worked-example or guided `choose-one` page right before it (`page.add`). |
| **Low first-try rate (< 45%) AND wrong answers spread evenly across all choices** | Ambiguous prompt, missing context, or sudden difficulty jump | Rewrite `prompt` to name concrete values and remove ambiguity (`page.set`), or split the question into two smaller steps (`page.add`). |
| **Very high first-try rate (> 92%) on a late practice or transfer page** | Too easy, or a giveaway (right choice is longer, or decoys are absurd) | Balance choice lengths, replace obvious decoys with real beginner mistakes, or upgrade the kind (e.g., `choose-one` -> `keypad`, `put-in-order`, or `choose-many`). |
| **One wrong choice picked by < 5% of wrong attempts** | Dead decoy that teaches nothing | Replace that distractor with a real mistake learners actually make (use the most common wrong `keypad` entries or real off-by-one / sign errors), and write a targeted `hint` for it. |
| **High drop-off or long dwell time on a `text` page** | Wall of text or cognitive overload | Cut the `text` page down to 2 to 3 crisp sentences (`page.set`), or turn half of it into a guided `choose-one` check (`page.add`). |
| **High drop-off or repeated retries on a `plot` or `build-from-tiles` page** | Unclear goal, awkward step size, or missing intermediate hint | Tighten `prompt` and `hint`, check that the goal is easy to hit on the slider grid, or add a warm-up page right before it. |

### Rules for data-driven edits

1. **Fix the top 2 to 4 highest-impact pages per pass** rather than rewriting the whole course blindly.
2. **State the data signal in your `summary` and closing report** using only numbers the tool actually returned (never invent percentages). Example: `"Lesson 2, page 4 had a 32% first-try rate with 68% of misses picking choice B; sharpened choice B's hint and added a warm-up trace page before it."`
3. **Run `write-pages` and `course-voice` on every edited page** before calling `edit_course`.
