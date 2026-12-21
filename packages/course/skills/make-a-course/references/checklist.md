# Pre-save checklist and CLI verification

Step 5 of `make-a-course` runs this checklist before calling `create_course` or `edit_course`. Fix every failed item before saving.

## 1. Structure and small-session checks

- [ ] **Top-level fields present:** `schemaVersion: 1`, `kind: "course"`, lowercase hyphenated `id`, `name`, 1-sentence `description` (<= 280 chars), `subject`, `colour` (one of `blue`, `violet`, `amber`, `rose`, `green`, `teal`, `indigo`, `emerald`, `sky`, `orange`, `coral`, `plum`, `neutral`, never a hex code), and 1 to 3 `facts` (each 20 to 140 chars ending in `.`, `!`, or `?`).
- [ ] **Right batch size:** ~3 lessons on initial creation (5 to 7 pages each), or 1 to 3 lessons per `edit_course` batch.
- [ ] **Unique ids:** every lesson `id` is unique in the course; every page `id` is unique in its lesson; every choice/item/pair `id` is unique in its page.
- [ ] **No hand-written `worked`:** omitted from every `keypad` and `build-from-tiles` page so the server or `syntax-course work` generates it.

## 2. Pedagogy and kind-variety checks

- [ ] **Learn by doing:** at most 1 `text` page per lesson, and zero consecutive `text` pages.
- [ ] **Kind variety:** at least 2 interactive kinds in every lesson, at least 3 interactive kinds across the course, and never more than 2 `choose-one` pages in a row.
- [ ] **Code in `before`:** zero multi-line code blocks or triple backticks inside any `prompt` or `text.body`; all code snippets live in `page.before: [{ "figure": { "type": "code", "code": "..." } }]`.
- [ ] **Every question has `why` / `whyRight`:** 1 to 2 sentences explaining the exact mechanism or calculation.
- [ ] **Every wrong answer teaches:** every wrong choice in `choose-one` and `choose-many` has a specific `hint`, and every `keypad` / `build-from-tiles` page has at least 1 named entry in `mistakes`. Zero generic hints ("Try again", "Incorrect", "Not quite").
- [ ] **No choice-length giveaway:** on every `choose-one` page, the right choice is roughly the same length and detail as the wrong choices, and the right choice's position varies across pages.
- [ ] **Every answer verified by hand:** traced every code snippet line by line, computed every math expression, checked every `put-in-order` is stored in the **right** order, and checked every `plot` goal is reachable on the slider step grid.

## 3. Voice, own words, and publishing safety

- [ ] **Zero em dashes (U+2014) or en dashes (U+2013)** anywhere in prose.
- [ ] **Zero AI-slop tells:** no "delve", "crucial", "serves as", "not just X, but Y", "simply", "just", "obviously", "let's dive in", or decorative emoji.
- [ ] **Own words only:** zero copied sentences, problem stems, or code examples from any site, textbook, or other course.
- [ ] **Safe to publish later:** zero email addresses, phone-like digit patterns (`555-1234`), checkmarks, or "Official"/"Verified" in course titles or author fields.

## 4. Machine check (MCP)

1. Call `check_course` with the full course object.
2. Read every entry in `problems` and `warnings`.
3. Fix all of them in one pass and call `check_course` again.
4. Proceed to `create_course` only when `ok: true` and `warnings` is empty (stop and report if 3 repair rounds still leave a problem).

## 5. Offline CLI loop (`syntax-course`)

When working on a local `.syntax` file without an MCP connection, run `npx -y @syntax-platform/course` (or `syntax-course`):

1. `syntax-course kinds` and `syntax-course kinds <kind>` for each kind you use.
2. `syntax-course new <id> "<Name>"`, then write your lessons into `<id>.syntax`.
3. `syntax-course work <id>.syntax` if the course contains `keypad` or `build-from-tiles` pages.
4. `syntax-course check <id>.syntax` until it reports no problems and no warnings.
5. `syntax-course play <id>.syntax <lesson-id> /tmp/play-save.json` for at least one lesson:
   - Send answers on stdin as JSON (e.g. a choice id `"two"`, then `check`, then `continue`, or the printed JSON action line for `keypad`, `plot`, or `build-from-tiles`).
   - Answer **wrong on purpose once per question** to verify the learner actually reads a helpful hint, then answer right to verify `why`.
6. Tell the user the exact path to `<id>.syntax` so they can open it in Syntax via Add from a file.
