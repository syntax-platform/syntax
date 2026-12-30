# Learning science that decides lesson types

Read on 30 December 2026.

## Worked examples, then problems, then less help

[IES practice guide, Organizing Instruction and Study (Pashler et al. 2007)](https://ies.ed.gov/ncee/wwc/practiceguide/1):
1. Space learning over time (moderate evidence).
2. Interleave worked examples with problem solving (moderate).
3. Combine graphics with verbal description (moderate).
4. Connect abstract and concrete representations (moderate).
5. Quizzing to re-expose key content (strong); pre-questions (minimal).
7. Ask deep explanatory questions: why, how, what if (strong).

- **Syntax:** every new method starts with a worked example the learner can follow, followed at once by a problem of the same kind. Later lessons bring earlier ideas back (Review). An explanation question ("which line made the total 13?") is a real page, not a decoration.

[Reisslein, Atkinson, Seeling, Reisslein (2006)](https://faculty.engineering.asu.edu/mre/wp-content/uploads/sites/31/2020/02/Exp_Rev_LI06.pdf): backward fading removes the last step first, then the last two. Low prior knowledge learners did best with example-then-problem pairs; high prior knowledge learners did better with problem-then-example (the **expertise reversal effect**).

- **Syntax:** for a beginner, explain before asking. For a learner who already knows the pieces, a problem may come first and the explanation after. The plan's level decides which.

## Subgoal labels

[Margulieux, Morrison, Decker (2020)](https://link.springer.com/content/pdf/10.1186/s40594-020-00222-7.pdf): short labels naming the purpose of a group of steps in a worked example ("Set up the counter", "Check the condition", "Change the counter"). Students with subgoal-labelled examples were half as likely to withdraw or fail (25% vs 44% at risk).

- **Syntax:** worked examples in code and maths label each chunk by its purpose. This is cheap for a model to write and easy for the server to see.

## PRIMM for programming

[Sentance, Waite, Kallia (2019)](https://primmportal.com/wp-content/uploads/2020/10/teaching-computer-programming-with-primm-a-sociocultural-perspective.pdf), 493 learners aged 11 to 14 in 13 schools: Predict, Run, Investigate, Modify, Make.

- **Syntax:** the programming progression is exactly the lesson-type ladder: read and predict working code (Explain), change one line and watch (Try), finish a partly written program (Guided), write the rule for a new case (Practise), build a whole small program (Project).

## Parsons problems

[Haynes-Magyar and Ericson (ICER 2022)](https://web.eecs.umich.edu/~xwanghci/papers/ICER22.pdf) summarising earlier work: students solve Parsons problems "significantly faster than either the equivalent write-code or fix-code problems" with similar learning gains; visually paired distractors make them easier.

- **Syntax:** put-in-order of code lines is a good Guided step between reading and writing, when each line truly depends on the one before.

## Multimedia principles

[Mayer, Research-based principles for multimedia instruction](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-research-based-principles-for-designing-multimedia-instruction-mayer.pdf): coherence (cut interesting but irrelevant material, d = 0.86), signaling (d = 0.70), spatial contiguity (label next to the thing, d = 0.82), segmenting (d = 0.67), pre-training (names of key parts first, d = 0.78), personalization (conversational style, d = 1.00).

- **Syntax:** the reason sits beside the line or label it explains, on the same page. No storyline. A short conversational sentence beats a formal one. Name the parts (the normal, the counter) before the lesson relies on them.

## Feedback

[Shute (2008)](https://andymatuschak.org/files/papers/Shute%20-%202008%20-%20Focus%20on%20Formative%20Feedback.pdf): see 03-writing.md. For difficult tasks and novices, immediate, specific, directive feedback.

## Misconceptions decide the practice

- Programming: `score = score - 1` read as an equation; an `if` thought to keep checking; off-by-one at a boundary ([Raspberry Pi Foundation, misconception-sensitive teaching](https://teachcomputing.org/blog/make-your-teaching-misconception-sensitive), pointing to Sorva's catalogue).
- Optics: measuring the angle from the mirror instead of the normal (pilot case C; the repo's optics notes).
- Linear systems: reading the intersection's cost as its number of visits (pilot case B).

[Learning Commons maths guidance](https://github.com/learning-commons-org/agent-skills/blob/main/skills/k12-lesson-plan-creation/references/math.md): list every structural case from easiest to hardest; pick the exit ticket "so a student holding the main misconception gets it wrong"; "a set of all-hard problems fails coverage exactly as a set of all-easy ones does".
[Learning Commons science guidance](https://github.com/learning-commons-org/agent-skills/blob/main/skills/k12-lesson-plan-creation/references/science.md): models must show mechanism; at grades 9 to 12, "students must explain what each variable represents".

- **Syntax:** every Practise and Check lesson names its trap, and its final question is one where the trap gives a tempting wrong answer the server can see (25° vs 65°; 3 vs 12; 15 vs 13). That is checkable: the wrong answer must be one of the options or a reply with its own feedback.

## Explore first, or explain first?

Brilliant ([how Brilliant teaches](https://blog.brilliant.org/hand-crafted-machine-made/)) builds intuition by doing and learning from failure, with "mastery through variation". The worked-example research says novices learn a new procedure faster from an example. These agree once they are placed: exploration fits when the learner can see the effect of a change without knowing the rule (a slider, a ray, a running program). It fails when the learner has no way to tell what they are looking at.

- **Syntax:** an Explore lesson appears only where the page itself shows the consequence of each change, and it always ends with the rule said in words and one prediction.
