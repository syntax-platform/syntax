# Lesson design rules

Step 2 of `make-a-course` turns each lesson in the outline into a 5 to 7 page sequence. These rules combine what works in Brilliant, Duolingo, and ChatGPT Study Mode with proven learning science: retrieval practice, worked examples, immediate formative feedback, desirable difficulty, and productive failure.

## Core pedagogical rules

1. **Intuition or concrete hook before formal rule (Brilliant + productive failure).**
   Start a lesson either with a low-stakes concrete puzzle the learner can reason about from everyday intuition (page 1 `choose-one` or exploratory `plot`), OR a tiny 2-to-3-sentence worked example (`text`) followed immediately by a guided question. Never open with a wall of abstract theory.
2. **One idea per page, low load when introducing (Cognitive Load Theory).**
   When introducing a new concept, reduce friction: show one clear worked example or one short `text` page (at most 1 `text` page per lesson, 2 to 4 sentences). Never introduce two unrelated concepts on the same page.
3. **Shift difficulty up across the lesson (Duolingo ramp + desirable difficulty).**
   Once the learner sees the idea, effortful retrieval is what makes it stick. Ramp cognitive demand across pages:
   - **Recognition (early):** `choose-one` or `match-pairs` with clear concrete cases.
   - **Constrained construction (middle):** `put-in-order`, `choose-many`, `build-from-tiles`, or a `plot` with a goal.
   - **Free / exact recall (late):** `keypad` (type the exact number or expression) or a trickier edge-case `choose-one` tracing multi-step code.
4. **Immediate, misconception-specific feedback on every wrong answer (formative feedback).**
   Every wrong choice and likely wrong keypad/tile entry must explain *why* that exact answer fails and point to the mechanism, without revealing the answer. Never write generic praise or generic "Try again".
5. **Explain the mechanism on every right answer (`why` / `whyRight`).**
   After the learner gets it right, 1 or 2 sentences state the exact rule or calculation so a lucky guess still turns into understanding.
6. **End every lesson on a synthesis or transfer page.**
   The final page combines the lesson's idea with an earlier idea (or tests a realistic edge case like `0`, negative numbers, or an off-by-one loop bound) and leaves the learner feeling capable.
7. **Interleave and retrieve earlier lessons.**
   In Lesson 2, include at least one page that quietly uses Lesson 1's skill. In Lesson 3, include at least one page that combines Lessons 1, 2, and 3.

## Standard 6-page lesson arc

Use this default template for each lesson (adjust between 5 and 7 pages to fit the concept):

| Page | Role | Recommended kind | What happens |
|---|---|---|---|
| 1 | **Hook or intuition probe** | `choose-one` or `plot` (or `text` if the syntax must be shown first) | Concrete scenario or tiny example; activates intuition before formal rules |
| 2 | **Rule + worked example** | `text` (only if page 1 was a probe) OR first guided `choose-one` | Names the rule plainly in 2 to 4 sentences with one worked example |
| 3 | **Guided recognition** | `match-pairs` or `choose-one` | Learner applies the rule to clean cases with immediate misconception hints |
| 4 | **Constrained practice** | `put-in-order`, `choose-many`, `build-from-tiles`, or `plot` (with goal) | Learner builds, orders, classifies, or adjusts parameters to meet a goal |
| 5 | **Active recall / bug spot** | `keypad` (when numeric/math) or code-trace `choose-one` with `before` figure | Learner computes an exact result or catches a real-world bug |
| 6 | **Transfer / combine** | `choose-one`, `keypad`, `choose-many`, or `plot` | Combines this lesson with an edge case or an earlier lesson; ends on a clear win |

## Hard variety and pacing caps

- **At most 1 `text` page per lesson** (0 is fine when a hook + `why` carries the rule).
- **Never 2 `text` pages in a row.**
- **At least 2 different interactive kinds in every lesson**, and **at least 3 different interactive kinds across the 3-lesson course.**
- **Never more than 2 `choose-one` pages in a row.** Break up choices with `match-pairs`, `put-in-order`, `choose-many`, `keypad`, `build-from-tiles`, or `plot`.
- **Match the kind to the subject:**
  - **Programming (Java, Python, JS):** use `before: [{ figure: { type: "code", code: "..." } }]` on `choose-one`, `choose-many`, `keypad` (for numeric outputs), and use `put-in-order` for execution traces or code-line ordering and `match-pairs` for expression-to-value or type-to-example matching.
  - **Maths / Physics / Economics:** lean heavily on `plot` (interactive sliders/curves), `keypad` (exact numbers/expressions), and `build-from-tiles` (equation assembly), paired with `choose-one` for conceptual traps.
  - **Humanities / Languages / Concepts:** mix `choose-one`, `choose-many`, `match-pairs`, and `put-in-order` (chronology, cause-and-effect, argument structure), plus `before` bar charts when data illustrates the idea.
