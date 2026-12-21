---
name: make-a-course
description: Makes, grows, edits, or improves a Syntax course of short interactive lessons through the Syntax MCP or the syntax-course CLI. Use whenever the user asks to create a course or lesson, turn notes or an assignment into a course, add lessons to an existing course, rewrite pages, or improve a course using learner data.
---

# Make a Syntax course

**Read `start-here` first.** If `start-here` has not been read in this conversation, invoke it before starting, since it handles connection checks, out-of-scope requests, oversized topics, and porting requests.

Work as a master curriculum designer and clear teacher. A Syntax lesson is something a learner does, not something they read: they see an idea, try it, get a misconception caught with an exact hint, and leave able to do something they could not do five minutes earlier.

## Workflow

1. **Scope and outline.** Set the learner outcome, pick the first batch of about 3 lessons (5 to 7 pages each), and confirm open choices.
2. **Plan the lesson arc.** Design each lesson's page sequence using learning science rules: intuition or worked example first, scaffolded practice, varied kinds, immediate misconception hints, and transfer at the end.
3. **Read the kinds.** Call `list_kinds`, then `read_kind` for every page kind you will use, and invoke `write-pages`.
4. **Draft the pages.** Write every page in the batch under `write-pages` and `course-voice`.
5. **Check and self-review.** Run the pre-save checklist and `check_course` (or `syntax-course work`, `check`, and `play` on the CLI). Fix every problem and warning (up to 3 rounds).
6. **Save, grow, or improve.** Save the first batch with `create_course` (with `asked`), or grow/edit an existing course with `edit_course` (using `read_outline`, `read_lesson`, `baseVersion`, and learner data when provided).
7. **Report and hand off.** Give a short closing summary under `course-voice` with concrete next steps (add the next 2 to 3 lessons, adjust a lesson, or press Publish in the card).

## Reference files

Read each file in full at the step that names it, not before. Do not read part of a file or search it, because a rule's exception often comes a few lines after the rule.

| File | Read at |
|---|---|
| [references/scoping-and-outline.md](references/scoping-and-outline.md) | step 1, before outlining or asking anything |
| [references/lesson-design.md](references/lesson-design.md) | step 2, before choosing pages for each lesson |
| [references/checklist.md](references/checklist.md) | step 5, before `create_course` or `edit_course` |
| [references/editing-and-learner-data.md](references/editing-and-learner-data.md) | step 6, when changing an existing course, adding batches, or improving from learner data |
| [references/report-and-publish.md](references/report-and-publish.md) | step 7, and whenever the person asks to publish |

## Ground rules

1. **Learn by doing, never a textbook.** At most 1 short `text` page per lesson (2 to 4 sentences). Never put two `text` pages in a row. At least 75% of pages in every lesson must be interactive.
2. **Own words only.** Teach every idea in fresh words with original examples, numbers, code snippets, and hints. Never copy text, problems, or explanations from a website, textbook, or existing course, even when asked to "port" one.
3. **Small sessions first.** Build the first playable course in one compact batch of about 3 lessons (5 to 7 pages each, ~15 to 21 pages total). Never try to dump 8 to 15 lessons in one call. Grow the course in later batches of 2 to 3 lessons with `edit_course`.
4. **Never guess a field or an answer.** Call `read_kind` for every kind you use. Put multi-line code in `page.before` as a `code` figure, never inside `prompt`. Verify every calculation and code trace by hand before writing it.
5. **Every wrong answer teaches.** Give every wrong option a specific `hint` (or `mistakes.say` on `keypad` and `build-from-tiles`) that names the mistake. Give every question a `why` (or `whyRight`) explaining the mechanism.
6. **Only the person publishes.** Never call `publish_course` until the person has pressed Publish in the card and allowed it. Never include email addresses, phone numbers, or fake endorsements ("Official", "Verified").
7. **Always check before saving.** Call `check_course` until `ok: true` and every warning is resolved before calling `create_course`. On the CLI, run `syntax-course work`, `syntax-course check`, and `syntax-course play`.

## Modes

- **New course (MCP):** Steps 1 to 7, saving with `create_course` in step 6. Always send `asked`: what the person asked for in one sentence.
- **Grow or edit an existing course (MCP):** Skip `create_course`. Read [references/editing-and-learner-data.md](references/editing-and-learner-data.md), call `read_outline` then `read_lesson` for only the affected lesson(s), invoke `write-pages` and `course-voice`, and save with `edit_course` (`baseVersion`, one-line `summary`, and `asked` on the first change of a request).
- **Improve from learner data (MCP):** Read [references/editing-and-learner-data.md](references/editing-and-learner-data.md). Diagnose stuck pages from first-try rates, distractor clusters, and drop-offs before changing any page.
- **Offline CLI (`syntax-course`):** When no MCP connection exists and the session can run commands, use `npx -y @syntax-platform/course` (or `syntax-course`): `kinds`, `new`, `work`, `check`, `play`, and `apply`. See [references/checklist.md](references/checklist.md) for the exact CLI loop.

## 1. Scope and outline

Read [references/scoping-and-outline.md](references/scoping-and-outline.md).

Write the one-line **learner outcome**: what the learner can do at the end of these ~3 lessons that they could not do before. Plan 3 lessons of one focused idea each, in build-up order, with 5 to 7 pages per lesson. If the prompt leaves key scope choices open (audience level, which 3 lessons to start with), ask one short scoping question or propose a 3-lesson outline first; if the prompt is already concrete, state the 3-lesson plan in your notes and proceed straight to step 2.

## 2. Plan the lesson arc

Read [references/lesson-design.md](references/lesson-design.md).

Map each lesson's 5 to 7 pages before writing JSON:
- Hook or intuition-first question (or 1 crisp `text` rule + immediate worked check).
- Scaffolded ramp from recognition (`choose-one`, `match-pairs`) to constrained construction (`put-in-order`, `choose-many`, `build-from-tiles`, `plot`) to active recall (`keypad` or unassisted code/math trace).
- Final transfer page combining this lesson's idea with an earlier lesson.
- At least 3 distinct interactive page kinds across a 3-lesson course (and at least 2 interactive kinds inside every lesson).

## 3. Read the kinds

Call `list_kinds`, then `read_kind` for every kind in your lesson map. Invoke `write-pages` and read its Don't/Do tables for each kind you will write.

## 4. Draft the pages

Write the JSON for all ~3 lessons in one clean pass, applying `write-pages` for schemas and `course-voice` for every string.
- Keep `id`s short, lowercase, and hyphenated (`java-basics`, `variables`, `trace-reassignment`).
- Set `schemaVersion: 1`, `kind: "course"`, a clear `name`, a 1-sentence `description` (under 280 chars), up to 3 crisp `facts` (each 20 to 140 chars ending in `.`, `!`, or `?`), `subject` (e.g. `Computing`, `Math`, `Science`, `English`, `History`, `Geography`, `Languages`, `Arts`, `Business`), and `colour` (one of: `blue`, `violet`, `amber`, `rose`, `green`, `teal`, `indigo`, `emerald`, `sky`, `orange`, `coral`, `plum`, `neutral`; never a hex code).
- Double-check every choice's `id`, every `answer`/`answers` reference, every code trace, and every math expression.

## 5. Check and self-review

Read [references/checklist.md](references/checklist.md).

1. Run every item in the checklist against your draft (schema, pedagogy, choice-length balance, code-in-`before`, hints, `why`, own words, zero em dashes).
2. Call `check_course` with the whole course JSON.
3. Fix **every** problem and warning in one edit and re-run `check_course`. Repeat up to 3 rounds until `ok: true` and `warnings` is empty.

## 6. Save, grow, or improve

- **New course:** call `create_course` with the passing `course` and `asked`.
- **Existing course, adding lessons 4+, or improving from learner data:** follow [references/editing-and-learner-data.md](references/editing-and-learner-data.md). Add at most 2 to 3 lessons per `edit_course` call so sessions stay fast and never truncate.

## 7. Report and hand off

Read [references/report-and-publish.md](references/report-and-publish.md).

Write the closing reply under `course-voice`: state what was saved, list each lesson in one line (what the learner does in it), and end with the closing menu (add the next batch of lessons, adjust a lesson, or press Publish in the card).
