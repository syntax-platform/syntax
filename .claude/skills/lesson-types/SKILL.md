---
name: lesson-types
description: Read before you make, change, restyle or judge anything a learner sees or handles in a lesson, or write lesson words, examples or a guide for the AIs that write lessons. Says which kind of lesson type Syntax makes and which it has ended, how a new one is made cleanly, and when one is good enough to ship.
---

# Lesson types: work it out, then write it

The owner, on 31 December 2026, asked for the types in two kinds, "more gimmigy" and those that "ctually help you learn", and
ended the first: "we WILL KILL AND NOT mAKE LESSON tyPES LIEK THOSE Anymroe". A lesson needs "a paper to do it", with the
philosophy of boot.dev and not of Brilliant, "to actually learn" (N240).

**The test, before anything is built:** can it be passed by dragging, tapping or trying until it turns green? Then do not make
it. Must the learner work the answer out first, on paper or in their head, and then write it? Then make it as good as the
coding workspace, which is the standard.

| Way to answer | What it is | Types today |
| --- | --- | --- |
| Work out a change, then make it | PhET's own simulation, set up for the question, and Check | `maths-simulation`, `science-simulation` |
| Write a program | write it, run it, see what it does | `workspace`, `write-code`, `drive-rover` |
| Say what a program prints | follow it on paper, type the line it prints, and watch it run with each value beside its line | `run-code` |
| Write the answer | a number, a formula, a side or an angle that was worked out on paper | `keypad` |
| Put it where it goes | a point or a line whose place was worked out, a circuit, an order in which each needs the one before | `plot`, `logic-gates`, `put-in-order` |
| Predict or judge | what will happen, or where the mistake is | `choose-one` |

What is offered, to which subject and what for is one list, `packages/course/src/offered.ts`, and nowhere else. Types that have
ended go on opening in saved courses and are not worked on. A new way to answer is offered only when it is done.

## Making or remaking a type: two rooms

One person looks at theirs running, as a learner would, and writes down what it does in our own words: no code, picture, colour
or sentence of theirs. Another, who has not seen their code and does not open theirs, builds ours from that page. On the owner's
computer the plan, the pages and the order are in `~/syntax-work/mcp/rooms/README.md`.

## Before you write a lesson, an example or a guide

1. **Look at how the best teach that idea. Every time.** On the owner's computer:
   `python3 ~/reference/look.py "the idea"`, and `~/reference/README.md` for the rest. Look at eight screens near yours, not one.
   Without that folder, say so and ask for pictures; do not work from memory.
2. **Write three lines first:** what theirs does that ours does not, why it works on a learner, what we will do.
3. **Learn the reason, never take the thing.** No shape, colour, picture, word or line of code of theirs, in the
   repository, a prompt, an example or a message.

## What makes one good

- It cannot be guessed. The learner has to stop, think and work, and there is room to do it.
- The question and the place to answer fill the screen. Small things in a lot of empty space are what the owner called "small bad".
- A figure in the question is drawn on a real scale with its numbers on it. Not a row of meters with captions.
- A right answer is never marked wrong. When Syntax cannot tell, it says nothing.
- It is large, quiet and exact: thin even lines, one accent, nothing drawn only to fill.
- The reply is one sentence about what was just written, and shows where the reasoning breaks.
- Words name what happened and because of what; they never retell the sum just done.

## Good enough to ship

Put it beside the nearest of theirs, on a phone (414x896) and a computer (1440x900), light and dark, empty and half answered. Ship
only when you would let the owner choose between the two without knowing which is ours. "Better than before" is not a reason.
Then a whole lesson of it by keyboard alone, by touch, in Safari's engine, with reduced motion.

Not there yet? It stays unshipped, and you say what is still worse.
