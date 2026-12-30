# How a course's lessons open

T'jae asked to open every lesson of a course at once, so the three voices of the first Java lesson can be compared side by side. Then they asked for it to be thought through as part of the schema and the writing guidance, not bolted on. This is that design. Steps 1 to 3 are built (see Built so far at the end); the Library row and the intake question are not yet.

## What is there today

- The course file has `freeOrder: true`, which opens every lesson. The voices course and the benchmark course now use it.
- A person cannot set it anywhere in the app. The AI author is told it is not theirs to set (`FILLED_IN` in `packages/course/src/actions.ts`).
- Nothing that writes or checks lessons knows about it. The brief for the next lesson still says "taught so far" across every earlier lesson, and the asked-before-taught warning counts every earlier lesson as taught.

## Why a plain "unlock everything" flag is not enough

Two different courses want every lesson open, and they need different writing:

1. **A course still meant to be taken in order**, where the learner may skip ahead: someone who already knows printing jumps to variables. Lesson 5 may still build on lesson 2.
2. **A set of lessons that each stand alone**: the three voices of one lesson, or separate practice drills. Here lesson 2 must not lean on lesson 1, because the learner may open it first.

A single flag can't tell these apart. With only a flag, Syntax would tell the AI writing the Friendly voice that the learner has already been taught `println` by the Plain voice, and the warning would stay quiet when the Friendly voice used something it never explained. That is how a quick flag lowers quality somewhere else.

## The setting

One course setting, **How lessons open** (`order` in the file), with three values:

| Value | What the learner sees | What changes in the writing | What "taught so far" counts |
|---|---|---|---|
| `in-order` (the default) | Each lesson opens after the one before it, as today. | Nothing. | Every earlier lesson, as today. |
| `open` | Every lesson is open. The course still reads as one path, and the next lesson is marked. | Each chapter introduction says what it builds on, so a learner who skips knows what to read first. | Every earlier lesson, because the course is still written in order. |
| `standalone` | Every lesson is open. Each one is complete in itself. | The brief tells the AI that the learner may start with this lesson, and gives it an empty "taught so far". | Only earlier pages of the same lesson. |

The old `freeOrder: true` keeps working and reads as `open`. No saved course changes.

## Who decides

The person decides, never the AI on its own, because it changes what the learner can do.

- **In the app:** the course's menu in the Library gets a "How lessons open" row with the three choices, each with one line of what it means. It saves into the course like its name.
- **When a course is made:** the intake asks only when the request points to it (comparing versions, a set of drills, review for people who already know the basics). Otherwise the course is `in-order` and nobody is asked.
- **The AI:** may suggest a value in its Ask step, with the reason, and the person's answer sets it. A course file brought in from a link keeps the value it carries.

## What the AI is told

These lines go into the guidance, so the writing follows the setting:

- **The blueprint reply** names the setting and what it means for this course, in one line: "Lessons open in order." / "Every lesson is open, and the course is still one path: say in each chapter's introduction what it builds on." / "Every lesson stands alone: a learner may start with any of them."
- **The lesson brief** in a `standalone` course says "Taught so far: nothing. This lesson stands alone." in place of the record of earlier lessons.
- **The writing foundation** (`packages/mcp/directions/writing.md`) gets a new rule that holds in every course, from T'jae's complaint about the Plain voice: **show it before you ask about it.** A question may ask only about a behaviour a page before it showed: the output, the error, the rule. Weak: asking "What happens when you run this line?" about a line with no quotes, when no page has shown what Java does then. Strong: a page shows the line, Java's error and what it means, and only then a question asks about it.

## The schema and the code

- `packages/course/src/doc.ts`: `order: z.enum(['in-order', 'open', 'standalone']).optional()` beside `freeOrder`, which stays readable. One helper, `lessonsOpen(course)`, answers "may this lesson open now?", and the five places that read `freeOrder` today use it: `progression.ts`, `server/src/locks.ts`, `src/site/course/courseReading.ts`, `ops.ts` (the list of course keys) and the showcase.
- `lessonOrder(course)` reads `freeOrder: true` as `order: "open"` and writes nothing back, so an old file stays as it is. No upgrade step is needed.
- The asked-before-taught check (`packages/course/src/teaching/`) takes the setting and, for `standalone`, counts only the pages before the question in the same lesson.
- `server/src/plans.ts` puts the setting's line in the blueprint reply and the empty record in a `standalone` brief.
- The Library's course menu gets the row. The intake (`INTAKE-AND-UI.md`) gets the one conditional question.

## Tests

- Progression: each value opens the right lessons; `freeOrder: true` behaves as `open`.
- The warning: a `standalone` lesson that uses `int` without explaining it is warned even when an earlier lesson explained it; an `in-order` one is not.
- The brief: a `standalone` course's lesson brief has the empty record; the blueprint reply carries the setting's line.
- The app: the row saves, and the Library shows every lesson open for `open` and `standalone`.

## What stays out

Question-first, hints and other per-page choices stay on the page, where they are today. A course setting is only for what changes the whole course for the learner. Adding more settings now, without a course that needs them, would be guessing.

## Order of work

1. The schema, the helper and the upgrade, with their tests.
2. The checker and the briefs, with their tests.
3. The writing rule in `writing.md`.
4. The Library row, then the intake question.
5. The voices course moves from `freeOrder: true` to `order: "standalone"`.

## Built so far (30 Dec)

```
                    file / AI says              Syntax does
                    ──────────────              ───────────
course file         "order": "standalone"   ─►  every lesson open (app, server, offline)
older course file   "freeOrder": true       ─►  read as "open", file unchanged
blueprint_course    order: "standalone"     ─►  reply: "Every lesson stands alone..."
                                               each brief: "Taught so far: nothing."
write_lesson        a question on `int`     ─►  noted unless THIS lesson explained it
                    explained only in an
                    earlier lesson
older Syntax app    reads the course        ─►  never sees "order": it travels beside
                                               the course, like level and chapters
```

- Schema and helper: `order` in `doc.ts`; `LESSON_ORDERS`, `lessonOrder()` and `lessonsOpen()` in `progression.ts`, used by the app, the server's locks and the course's own progression.
- It travels beside the course (`besideCourse` / `withLevel` in `level.ts`), so an app from before it is never handed a course it would refuse. `read_course` returns it only to a caller that asks with `knows=level,chapters,order`. `course.replace` keeps it, as it keeps level and chapters. `course.set` can change it.
- Checks: `askedBeforeTaught` takes `order`; in `standalone` it counts only what the learner knew coming in and the pages before the question in the same lesson.
- Briefs and replies: the blueprint reply carries one line for the setting (`ORDER_LINES` in `blueprint.ts`). A `standalone` brief says "Taught so far: nothing. This lesson stands alone" and drops the record, "Shown, for later" and "Use again". `orderOf(plan, course)` prefers the course's own setting, which the person can change, over what the blueprint said.
- The AI can send only `open` or `standalone` in `blueprint_course` (left out means in order), because the tool list has a size budget the server tests hold to 7,400 characters; the person changes it back in Create.
- Guidance: `writing.md` has the new rule **Show it before you ask about it**, with a weak and a strong example for code, maths and science. `asking.md` tells the AI to ask when a person wants lessons opened in any order, and to send their answer as `order`. The blueprint text stays under its length budget.
- Tests: progression (each value, `freeOrder` as open), the warning's scope in each order, the brief in each order, and a server test that writes a standalone course end to end and checks that an older caller never sees `order`.

Built since: "How Lessons Open" in a course's menu in Create (not the Library, where a course you only play shows just Remove), and both sample courses now use `order`. Still to build: the intake question in the app.
