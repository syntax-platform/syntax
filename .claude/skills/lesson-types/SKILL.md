---
name: lesson-types
description: Start here before you make, change, restyle or judge anything a learner sees or handles in a lesson. Gives what a good lesson type is, the rules broken most often, and which of the six other lesson skills to read for the job in hand.
---

# Lesson types: start here

A lesson type is one way to answer: type a number, write a program, put a point on a graph. A good one makes the learner work
something out on paper or in their head, and then say what they got. Few and perfect: the owner has asked for that since the
first day, and nine types made in two days were all ended within the week.

## Which skill is next

| You are going to | Read |
| --- | --- |
| make anything for a school subject | [find-a-library](../find-a-library/SKILL.md), first |
| add a type, or decide whether an idea should be one | [plan-lesson-type](../plan-lesson-type/SKILL.md) |
| write or change its code | [build-lesson-type](../build-lesson-type/SKILL.md) |
| place or size anything on the page | [lay-out-lesson](../lay-out-lesson/SKILL.md) |
| say it is finished, or look at one we have | [judge-lesson-type](../judge-lesson-type/SKILL.md) |
| take one out | [remove-lesson-type](../remove-lesson-type/SKILL.md) |

What a page says is taught to AIs in `packages/mcp/guidance`. Change the wording rules there, never here.

## Broken most often, worst first

Each of these was said by the owner many times over. Check your change against all ten before you show it.

1. **The learner can follow it.** Read the page as somebody who missed the lesson. If you need a fact that is not on this page
   or an earlier one, it fails. A page can be easy to read and still not say what it means.
2. **Learn from the code of the best lessons, never from pictures of them.** A picture shows one moment, and copying it gave us
   the surface and none of the reasons. How: [plan-lesson-type](../plan-lesson-type/SKILL.md).
3. **It does not look generated.** No diagram with captions, no label that says what is plainly seen, no colour that means
   nothing, no box round everything. Take away whatever the learner does not need to answer.
4. **Improve one before you add one.** A half-good type costs every course that uses it.
5. **The whole phone is used, with room between things.** Two small answers over half an empty screen is the usual fault.
6. **The question is the largest writing on the page**, larger than its answers, on every screen.
7. **What the page is about is big.** On a computer, at least half the height between the bar and the button.
8. **One handle for everything that is dragged**: `src/site/lesson/parts/core/Handle.tsx`. By 1 January 2027 there were
   three, and the owner saw "weird blue squares".
9. **Things line up with what they belong to.** An answer field stands under its question, and a credit at the bottom left.
10. **Movement has weight.** It starts from something, lands and ends. Nothing pops in, nothing slides under the finger
    without a step.

## Where an older rule says otherwise

The owner changed their mind about these. What holds now:

- **Dragging is a way to give an answer, never to find it.** Moving a point to a place that was worked out is right. Pulling a
  picture until it turns green has ended (N240).
- **Two models, for two things.** boot.dev for what is asked: real work. Brilliant for how a page is built: one short
  question, one move, the reason in the reply.
- **The first Syntax is a model for its snap, its click and its pen workspace.** Never for how it looks.
- **Output stands under a program**, and beside it only where the learner types the code.
- **A lesson has a Check button.** Forms elsewhere in the app check by themselves.
- **School maths is flat.** 3D is for the rover.

## Who it is for

High school, by the Ontario curriculum, and coding, which is a track of its own and counts as much. Nothing below that: no
sweets to share, no friends running a race. Middle school may come later, so a type says its level and never assumes it.

## What a test holds already

Run these first. They are quick, and they name the file to mend.

```
npx vitest run src/site/__tests__/lessonTypeRules.test.ts
cd packages/course && npx vitest run test/lesson-type-rules.test.ts
```

They hold: one handle; output under a program; the question on the left from the start; new types in the folder of their
subject; only movement a browser does for free; no writing under 14 px; short questions and high school examples; every offered
type on show in Dev. Each has a list of what still breaks it. A list only gets shorter: mend one and take its line out. Never
add a line to get past a test.
