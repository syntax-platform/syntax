---
name: answer-mistakes
description: Write the wrong answers of a Syntax question and what the learner is told for each. Use for every question, and when hints say only "not quite", repeat each other or give the answer away.
---

# Answer their mistakes

A learner who is wrong is thinking something. The reply shows you know what.

1. **Start from the mistake, then write the choice.** Ask what a person would have to believe to get this wrong. The choice is what they would then answer. A choice nobody would pick is a wasted line.
2. **Reply to that belief,** in one sentence, two at most:
   - what they did: "That counts the 5 too."
   - where to look: "Check `<` against `<=`."
3. **Never say the answer,** or leave only one choice standing. They get another try, and finding it is the point.
4. **Each wrong choice gets its own reply.** If two replies could be swapped, both are too vague.
5. **Kind and plain.** No "Oops", no "Not quite", no scolding.

Where replies go: a choice's `hint`. A keypad's or tiles' `mistakes`, for the one or two likeliest. A write-code test's `hint`. The page's `hint` is one nudge for match-pairs and put-in-order when read_kind shows it.

Question: `for (int i = 0; i < 5; i++)` prints `i`. What is the last number?

| Choice | Weak | Good |
|---|---|---|
| 5 | Wrong, it is 4. | At 5 the test `i < 5` is already false. Does the body still run? |
| 6 | Try again! | The loop stops before `i` gets past 5. Follow `i` for the last two rounds. |

Wrong choices are close: what was just taught, mixed up. Nothing silly, and nothing that is wrong by its tone alone ("always", "never", "nobody"). Make the choices about the same length. The right one is often the longest, and learners notice. Write the choices in any order; Syntax mixes them.
