# Learner-view audit: Java benchmark

This is a review of the saved handwritten benchmark, not a Gemini result. It checks the opening, a middle concept, and the final lesson against the same four questions: what the learner can see, what they have already learned, what they must notice, and what they do next.

## Opening: Print Lines of Text

**Visible:** The page places a complete Java statement beside a separate output block. A later example puts two statements beside two output lines. The quote marks are visible in the code but absent from the output.

**Already learned:** The opening lesson has shown a runnable Java program and the learner has seen `println` in context. This page names what is between the parentheses and what the quote marks do.

**Notice:** The quoted characters become the printed text; the quote marks delimit that text in Java source and are not themselves printed. Each `println` then moves to a new output line.

**Next action:** The learner orders statements to match a displayed three-line result, then writes a program. They must use the relation the page just showed, not guess what Java prints.

**Review:** This is a good code-reading pattern because the output is evidence, not an unstated result. Keep the source and output visually separate and explicitly name marks that change roles across them. Do not make the learner infer whether punctuation belongs to the program or to its output.

## Middle: Find Characters in Text

**Visible:** The question shows a string assignment and a `charAt` call. The page before it defines positions with a short indexed example; the feedback names the characters at positions 0, 1 and 2.

**Already learned:** The learner has seen strings, variables, output and zero-based positions in the same lesson before answering.

**Notice:** The argument to `charAt` is a position, and the returned character comes from that position. Counting starts at zero.

**Next action:** The learner predicts the printed character, then reads a missing-position case and sees the runtime exception. The later task asks them to use the method themselves.

**Review:** The example and feedback share the same values, so the learner can trace the position to the returned character. This is the right structure to preserve for method arguments: show where a value is supplied and where it is received, then trace its effect. The benchmark does not include a method-parameter lesson, so it cannot prove that case by itself.

## Finish: Chapter Check: Launch Decision

**Visible:** The page shows one complete `if` / `else if` / `else` chain, a concrete speed value and the three possible printed words.

**Already learned:** The prior lessons have taught comparisons and conditional branches. The course order puts this mixed check after those lessons.

**Notice:** Java checks conditions in order and runs the first matching branch. With the shown speed, the first condition fails and the second succeeds.

**Next action:** The learner predicts the output and then writes a small program that combines decisions with earlier printing and arithmetic.

**Review:** The final check makes the whole chain visible before asking for its result. Its explanations should name the tested values and branch, not just repeat the selected word. The last coding task is a reasonable step toward independent use because it combines taught operations in a new program.

## What the audit changes in Syntax

These are transferable checks, not templates for Gemini to imitate:

- Keep the evidence and its result side by side, and distinguish source text from rendered output.
- Trace one value through the exact operation that matters to the question.
- Ask only about a distinction already made visible on this page or taught earlier.
- Reduce help by changing the case or removing the worked trace after the learner has practised the decision.
- Preserve prerequisite and outcome records across units and resumed chats; a plausible page can still be out of order.

The full Java examples stay in the benchmark and this review file. The runtime authoring directions state the principles without including these examples, to lower the chance that Gemini copies their topic or wording.

## Reference boundary

freeCodeCamp is being used here for course structure and the changing work expected of a learner: concept, guided change, independent practice, review and check. Its repository does not provide a Java course matching this benchmark. Its curriculum files are copyrighted, so their lesson text and projects are not copied into Syntax. The full source-study notes and links are in [research/17-freecodecamp-and-railway.md](../research/17-freecodecamp-and-railway.md).
