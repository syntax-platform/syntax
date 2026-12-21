---
name: write-pages
description: Writes valid, sharp Syntax course pages with the right page kind, code figures, misconception hints, and clean schemas. Use before every call to create_course, edit_course, or check_course, and before editing any .syntax file. Covers picking the page kind, Don't/Do rules for every kind, attaching code or bar figures in before, and fixing check errors.
---

# Writing Syntax pages

**Read `start-here` first.** If `start-here` has not been read in this conversation, invoke it before writing or editing pages, since it sets when to start with a short 3-lesson course and when a request is out of scope.

Apply `course-voice` to every learner-facing string as you write it: prompts, `text` bodies, choice labels, wrong-answer hints, `mistakes.say`, `why`, and `whyRight`.

## How Syntax pages work

- **Read every kind you use.** Call `list_kinds` first, then `read_kind` for each kind you plan to use (or `syntax-course kinds <kind>` on the CLI). Copy the exact field names from its example. Every kind uses strict validation, so one unknown field fails the whole check.
- **One page is `{ "id", "kind", "input" }`, with optional `before` and `task`.**
  - `id`: lowercase words joined by hyphens (`loop-count`, `trace-if`), unique inside its lesson, max 64 chars.
  - `task`: optional short instruction line (max 60 chars). Leave it out to use the kind's default.
  - `before`: optional array of content blocks shown above the question: `{ "text": "..." }`, `{ "figure": { "type": "code", "code": "..." } }`, `{ "figure": { "type": "bars", "title": "...", "unit": "...", "bars": [{ "label": "...", "value": 4 }] } }`, or `{ "plot": { ... } }` (without a `goal`).
- **Code goes in `before`, never inside `prompt`.** Never paste multi-line code or triple backticks inside `prompt`. Put code in `page.before`:
  `before: [{ "figure": { "type": "code", "code": "int x = 3;\nx = x + 2;\nSystem.out.println(x);" } }]`
- **Every question explains why.** Always fill `why` (or `whyRight` on `keypad` and `build-from-tiles`) with 1 or 2 crisp sentences stating why the right answer is true.
- **Every wrong answer teaches.** Name real learner mistakes in per-choice `hint` fields (`choose-one`, `choose-many`) or `mistakes` (`keypad`, `build-from-tiles`). Never write "Try again", "Incorrect", or "Not quite".
- **Maths uses `$...$` in prose.** Inline code uses single backticks (`` `i < 3` ``).
- **Never write `worked` by hand.** For `keypad` and `build-from-tiles`, the server works out `worked` automatically on `check_course`, `create_course`, and `edit_course` (on the CLI, run `syntax-course work <file>`).

## Choosing the kind

Pick the kind that makes the learner do the actual thinking for that step. Vary kinds inside every lesson so no lesson becomes a flat multiple-choice quiz.

| What the learner should do | Kind | Use when |
|---|---|---|
| Read one new rule or definition | `text` | At most 1 short `text` page per lesson, followed right away by an interactive page |
| Pick one right answer from 2 to 5 options | `choose-one` | Conceptual distinctions, predicting code output when options capture real bugs, spotting a misconception |
| Select every option that fits (3 to 6 options, never all right) | `choose-many` | Classifying examples, checking which cases satisfy a rule, spotting multiple bugs |
| Pair 3 to 5 items across two columns | `match-pairs` | Connecting terms, syntax, expressions, or inputs to their exact meanings or outputs |
| Arrange 3 to 6 steps in sequence | `put-in-order` | Tracing execution order, building a procedure, ordering code lines or algorithm steps |
| Type an exact number or math expression | `keypad` | Working out a numeric result, code trace output number, fraction, or simplified expression |
| Fill 1 to 6 blanks in an equation from tiles | `build-from-tiles` | Constructing a valid equation or algebraic identity from parts and decoy tiles |
| Move sliders or drag points on a graph | `plot` | Seeing how parameters change a curve or function, or matching a target condition visually |

## Rules by page kind

### `text`

Limits: `title` max 80 chars (optional), `body` 1 to 1200 chars (target 40 to 90 words, 2 to 4 sentences).

| Don't | Do |
|---|---|
| Put two ideas or three paragraphs on one `text` page | Teach one idea in 2 to 4 crisp sentences, then make the next page interactive |
| Put two `text` pages back to back | Follow every `text` page with a question page that uses the idea |
| Open with "Welcome to this lesson! Variables are a crucial pillar..." | Open with the concrete rule and one example: "A variable stores a value under a name. In Java, write the type first: `int lives = 3;`." |
| Put a long code sample inside `body` with triple backticks | Put the code in `page.before: [{ "figure": { "type": "code", "code": "..." } }]` and explain it in `body` |

### `choose-one`

Limits: `prompt` max 400 chars, 2 to 5 `choices` (`id`, `label` max 120 chars, `hint` max 200 chars), `answer` (a choice `id`), `why` max 400 chars, optional fallback `hint` max 200 chars.

| Don't | Do |
|---|---|
| Make the right choice twice as long and more detailed than every wrong choice | Keep all choice labels similar in length, tone, and grammatical form |
| Put the right answer in the same position on every page | Vary which position holds the right choice across pages in a lesson |
| Write joke or absurd distractors ("It prints a banana") | Make every wrong choice a mistake a real beginner makes (off-by-one, `=` vs `==`, forgetting reassignment) |
| Leave `hint` off wrong choices, or write `"hint": "Not quite, try again."` | Give every wrong choice a `hint` explaining that exact mistake ("`i < 4` stops at `3`, so the loop runs 4 times, not 3.") |
| Put the choice's `label` text in `answer` instead of its `id` | Set `"answer"` to the exact `"id"` of the right choice |
| Paste multi-line code inside `prompt` | Put the code in `page.before` as a `code` figure, and ask one crisp question in `prompt` |

### `choose-many`

Limits: `prompt` max 400 chars, 3 to 6 `choices` (`id`, `label` max 60 chars, `hint` max 200 chars), `answers` (array of 1 to `choices.length - 1` choice ids), `why` max 400 chars.

| Don't | Do |
|---|---|
| Put all choices in `answers` (fails checker: `choose-many-all-right`) | Include at least 1 plausible wrong choice and at least 2 right choices when possible |
| Write choice labels over 60 characters (fails checker) | Keep each label concise and self-contained, under 60 characters |
| Omit `hint` on wrong choices | Add a specific `hint` on each wrong choice so picking it teaches why it does not fit |
| Make the wrong choices obviously different in style from the right ones | Keep right and wrong choices parallel in wording and length |

### `match-pairs`

Limits: `prompt` max 400 chars, 3 to 5 `pairs` (`id`, `left` max 60 chars, `right` max 60 chars), `why` max 400 chars.

| Don't | Do |
|---|---|
| Give two pairs identical `left` or identical `right` text (ambiguous and fails checker) | Make every `left` unique and every `right` unique, with one unambiguous match per pair |
| Write long sentences in `left` or `right` (max 60 chars) | Use crisp labels: code snippet or expression on `left`, result or meaning on `right` |
| Pair trivia or definitions the learner has not seen | Pair concrete examples from the current lesson with their exact outputs or roles |

### `put-in-order`

Limits: `prompt` max 400 chars, 3 to 6 `items` (`id`, `label` max 60 chars), `why` max 400 chars.

| Don't | Do |
|---|---|
| Pre-shuffle `items` in the JSON | List `items` in the **right order**; Syntax shuffles them automatically when playing |
| Make two items swap places with no change in meaning ("Set a = 1", "Set b = 2") | Ensure every step strictly depends on the step before it so only one order is right |
| Write labels over 60 chars or vague labels ("Step 1: Do the thing") | Make each item a concrete step or code line a learner can read on its own, without numbering it |

### `keypad`

Limits: `prompt` max 400 chars, `sameAs` (LaTeX expression the answer must equal, max 120 chars), `form` (`"any"`, `"number"`, `"fraction"`, `"decimal"`, `"expanded"`), optional `pad` (`"numbers"` or `"expressions"`), optional `before` / `after` (LaTeX strings beside the answer slot, NOT page figures), optional `mistakes` (`[{ entry, say }]`, max 8), `whyRight` max 300 chars, optional `figure`.

| Don't | Do |
|---|---|
| Use `keypad` for text answers like `"Hello"` or `"boolean"` | Use `keypad` only for numbers or math expressions (numeric code traces like `"What value does x hold?"` work great with `form: "number"`) |
| Write `worked` in the JSON by hand | Omit `worked`; let the server or `syntax-course work` compute and verify it |
| Confuse `input.before` (LaTeX like `"y ="`) with `page.before` (array of figures) | Put code blocks in `page.before: [{ "figure": { "type": "code", "code": "..." } }]` (or `input.figure`); use `input.before` only for short LaTeX beside the slot |
| Set `form: "integer"` (not a valid enum value) | Use one of `"any"`, `"number"`, `"fraction"`, `"decimal"`, `"expanded"` |
| Put the right answer inside `mistakes` (fails checker) | List 1 to 3 likely wrong numeric entries in `mistakes`, each with a concrete `say` explaining the slip |
| Leave `whyRight` empty | Write 1 or 2 crisp sentences in `whyRight` showing the calculation or trace |

### `build-from-tiles`

Limits: `prompt` max 400 chars, `line` (equation with one `=` and 1 to 6 `?` spaces), `tiles` (array of tile strings), `copies` (`"one"` or `"any"`), optional `mistakes` (`[{ tiles, say }]`), `whyRight` max 300 chars.

| Don't | Do |
|---|---|
| Add an `"answer"` field or hand-write `"worked"` | Omit both; the solver tests every placing against `=` and refuses lines with no valid solution |
| Split a multi-digit number into digit tiles (`"1"`, `"2"` for `12`) | Make `"12"` one tile; adjacent number tiles are refused |
| Put `?` inside a fraction, power, or root | Keep the equation flat using `\div`, `+`, `-`, `\times`, and parentheses |
| Use `build-from-tiles` for non-math code or words | Use `put-in-order` or `choose-one` for code or prose; keep `build-from-tiles` strictly for mathematical equations |

### `plot`

Limits: `prompt` max 400 chars, `x` and `y` (`{ min, max, label? }`), up to 3 `curves` (`{ name, formula, label? }`), `sliders` (`{ name, min, max, step, start, label? }`), `points` (`{ name, x, y, drag?, step?, label? }`), optional `goal` (`{ say, all: [{ value, equals, within? }] }`), `why` max 400 chars, optional `hint` max 200 chars.

| Don't | Do |
|---|---|
| Set a `goal` value that does not land on any slider `step` (checker refuses unreachable goals) | Verify `(equals - min) / step` is reachable, or set a clean `within` tolerance matching the grid |
| Start sliders already meeting the `goal` | Set `start` to a clearly different value so the learner must move the slider and watch the curve respond |
| Use `plot` as decoration when a static question would do | Use `plot` when seeing a curve move teaches the relationship (slope, intercepts, waves, gravity, compounding) |
| Put a `goal` on a `plot` inside `page.before` (refused by checker) | Put interactive goals only on a `kind: "plot"` page; `before` plots are read-only visuals |

### `before` figures (code and bars)

| Don't | Do |
|---|---|
| Put triple-backtick code blocks inside `prompt` | Attach `before: [{ "figure": { "type": "code", "code": "..." } }]` on the page (max 1200 chars; keep snippets 3 to 15 lines) |
| Cram a 40-line class into a code figure | Show only the 3 to 12 lines the learner needs to trace for this single question |
| Give a bar chart 1 bar, 10 bars, or labels over 12 chars | Use 2 to 8 bars, each `label` 12 chars or fewer, with a short `title` and optional `unit` |

## When a check or edit fails

- **Read every problem returned by `check_course`, `create_course`, or `edit_course`.** Each problem gives `at` (exact path), `code`, `message`, and `fix`.
- **Fix all problems and warnings in one batch** instead of fixing one per turn.
- **On `stale_version` from `edit_course`:** the person edited the course while you worked. Call `read_outline` (and `read_lesson` for the lesson you are changing), merge your change on top of their words without overwriting theirs, and resend with the new `baseVersion`.
- **On `id_taken` from `create_course`:** use the free `id` suggested in the error message.
- **On `public-email` or `public-phone` from `publish_course`:** replace any example email or phone-like digit pattern (`555-1234`) with plain non-contact text (e.g. a name or plain id), then call `publish_course` again.
- **Stop after 3 failed repair rounds.** If a page still fails after 3 check-and-fix rounds, tell the person the exact `at` and `message` in one plain line and ask how they want to change it.
