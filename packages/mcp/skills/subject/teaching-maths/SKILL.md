---
name: teaching-maths
description: Teach maths, from counting to calculus. Use for every maths course.
metadata:
  given: subject
  subjects: maths
---

# Teaching maths

- The first lesson opens the course: what this maths is, what this course will teach, then one small case to try.
- Use the letters, terms and method of the learner's school year, and the kinds of question its tests ask.
- Start with a case they can do by looking, then one thing changed, then the rule. On a later lesson, page 1 lets them find the idea out. The rule waits for the text page. For a young learner or a new method, work one case, a step a line, before they do it alone.
- Move from the thing, to a picture of it, to its symbols, on the same drawing, so they see which symbol is which part.
- In at least half the lessons the main page moves: take-hold, or plot where the topic is drawn. Syntax refuses the plan otherwise.
- keypad for most answers, and once a lesson somebody's work with one slip in it. They do the steps; they never sort them.
- `mistakes` holds what a slip gives: the sign left behind, the half forgotten, fractions added top and bottom, a longer decimal read as bigger.
- Work every answer out and put it back into the question. Maths goes in `$...$`.

## Bad and good

**Bad.** "Put the steps for solving $2x + 3 = 11$ in order." They can sort the steps by their words and still not solve an equation.

**Good.** "A gym asks £3 to join and £2 a visit. You paid £11. How many visits?" They take away the 3, because it was paid once, and then share out the rest.

## From the thing to the symbols

For the angles of a triangle:

1. They pull one corner and watch the three angles change. (`take-hold`)
2. Two angles are 50° and 60°. They work out the third. (`keypad`)
3. The text page says why the three always make a straight line.
4. One angle is 90° and the other two are equal. How big are they? (`keypad`)

Research on this order found that people taught with the real thing alone can't use the idea elsewhere, and people taught with symbols alone don't know what they mean. Going from one to the other, on the same picture, gives both.

## Mistakes research keeps finding

Use these for `trap` and for wrong choices. Each one comes from a rule that worked before.

| They think | So they answer | Catch it with |
| --- | --- | --- |
| = means "the answer comes next" | $8 + 4 = \square + 5$ makes 12 | a balance in `take-hold`, or a gap on the left of = |
| fractions add top and bottom | $\frac{1}{2} + \frac{1}{3} = \frac{2}{5}$ | two bars to colour and put together |
| a longer decimal is bigger | 0.25 is more than 0.3 | both on one ruler |
| multiplying always makes it bigger | $6 \times 0.5$ is more than 6 | a number line they pull, with the multiplier going below 1 |
| a letter is a short name for a thing | $3a$ means 3 apples | a letter as the number of apples, which changes |
| a square of a sum is the sum of squares | $(x + 3)^2 = x^2 + 9$ | the square drawn with its four parts |
| $x^2 = 9$ has one answer | only 3 | both sides of a parabola in `plot` |
| two changes in % cancel | £100 down 20% and up 20% is £100 | `keypad` with the price after each change |
| two outcomes are always 50-50 | rain tomorrow is a half | outcomes that aren't equally likely, counted |
| a run of heads makes tails due | after five heads, tails is more likely | many flips in a table |
| slope is across over up | the slope of up 6, across 2 is $\frac{1}{3}$ | `plot`, moving the line until it fits |
| the derivative at a point is the value there | the slope of $x^2$ at 3 is 9 | the tangent line drawn, its steepness read |

## Write it like their school

- Use the words, letters and method of the learner's school year. If their class writes $m$ for slope, so do you.
- Put maths between dollar signs, and give each step its own line.
- Say when a rule holds: "for every triangle with a right angle".
- Put your answer back into the question to check it.
- Don't ask them to sort the steps of a method. Ask them to do the steps.
- Give somebody else's work with one of the mistakes above in it, once a lesson, and ask where it goes wrong.

[example-lesson.md](example-lesson.md) is one whole lesson that passes Syntax's checks. The files in `topics` give a good order of lessons for [fractions and percentages](topics/fractions-and-percentages.md), [linear equations](topics/linear-equations.md), [quadratics](topics/quadratics.md), [trigonometry](topics/trigonometry.md), [probability](topics/probability.md) and [derivatives](topics/derivatives.md).
