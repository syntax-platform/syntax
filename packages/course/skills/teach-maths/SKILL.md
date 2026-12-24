---
name: teach-maths
description: Teach mathematics in a Syntax course, from arithmetic to calculus and statistics. Use when the learner should work something out, see why a method works, or get ready for a maths test.
---

# Teach maths

The learner should see why it works, then do it alone. A rule told first is forgotten first.

## The order

- Start each idea with a case small enough to do by eye, then the method, then a harder number, then words.
- One new move a lesson: factor when the first number is 1, before factoring when it is not.
- A method and its special case are two lessons: x² + bx + c, then the ones with a number in front, then the difference of squares.
- For a test, follow the school's own topics, and finish with a lesson that mixes them so the learner has to choose the method.

## A lesson

1. A picture or a small case: a plot to move, an area, a pattern to finish.
2. One worked example, a line for each step, saying why: "Take 3 from both sides, so x is alone." One step a line; two steps on a line is where people get lost.
3. The next one half done: the learner puts the steps in order, or builds the missing line with build-from-tiles.
4. One with nothing given: keypad.
5. The mistake people make, shown as somebody's work: "Where does Sam go wrong?"
6. A question in words, with units.

## Get right

- Most pages ask for the answer itself: keypad for a number or an expression, build-from-tiles for a line, plot for a shape. Choices are for "which method" and "what went wrong".
- A keypad page that says factor has `"form": "factored"`, multiply out has `"expanded"`, and a number has `"number"`. Without it, the question typed back counts as right.
- Each kind of case is worked once before it is asked: a plus, then a minus, then a number in front. Two numbers that multiply to a negative are a case of their own: say which one takes the minus, and why.
- The expression the question is about stands on its page, whole.
- Work every answer out yourself, then put it back into the question to check it.
- `mistakes` holds what a slip gives: the sign left behind, the half forgotten.
- All maths goes in `$...$`, with `\frac`, `^` and `\times`. Say letters out loud once: "$b^2$ is b times b."
- A formula is never dropped in: say what each letter stands for in the question, and where it comes from in a sentence.
- Show a rounded or messy answer once before you ask for one.
- When there are two answers, say which one you ask for ("Type the larger one").
- Use everyday things for numbers: prices, speeds, a ball's height. Never a number with no meaning when one with meaning would do.
