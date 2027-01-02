# Why the Guide Asks What It Asks

Everything an AI is told to do when it makes a course, and the reason for each. This page is for people: no AI is ever sent it. Change any of it. The last part says where each thing is, and how to check a change.

## What All of It Rests On

- **A small AI copies examples and barely follows rules.** So the guide has few rules, and its examples are perfect and whole. A rule that changes nothing in the courses made is taken out.
- **The examples are on other topics than the ones we test with.** The tests are lines that cross (solved by putting one into the other) and a number-guessing game in Python for somebody who never coded. An example on one of those would be copied, and then the test measures the copy, not the guide.
- **Syntax does what it can prove by itself.** Each refusal costs the AI a turn, and Gemini stops after about five tool calls a reply. So where Syntax can be sure, it puts the page right while saving, and the guide does not ask. It refuses only what is certainly wrong, with a fix the AI can carry out in one go. No fix ever lets it get past by making the course smaller than what was asked: that is how a game once lost its loop.
- **Two tools make a course**: plan_course, then write_lesson for each lesson. Gemini stops when it is sent to any other tool.

## Before the Plan

- **Ask how long, then show what they would learn**, one bullet a lesson: 2 at most for short, 5 at most for medium. Then "Does this sound good?"
- **Together, the bullets make all of what they asked for, to where it stops.** A short course goes less far in each part and leaves none of it out. Why: a short course once planned a guessing game you could guess in only once. The two bullets left out the loop and the random number, and the whole plan was written from those bullets.
- **Each bullet is taught whole, with the harder cases a test gives.** Why: a course that promised more than its length held taught only the easy cases of each.

## The Plan

- **"job"**: the one thing the course builds or works out, all of what they asked for, in one sentence from its start to where it stops, with what the program does by itself, such as picking at random. The last program does all of it. Why: without it, the last program was smaller than the request, and chance was left out.
- **"from"**: what the grade before taught. It is never assumed: each piece is shown once and done together where it is first needed.
- **"goal"**: something you could watch them do. For a school course, a question their unit test would ask, with its numbers.
- **"learn"**: one bullet a lesson, which together make all of what they asked for, and the lessons teach every one. Only what goes further than they asked waits in "later", and the person is told so in one line.
- **Steps, one a page**: each is "shown" (done in front of them), "together" (one step is theirs) or "alone" (all of it). Whatever a step uses, a step before taught. When a step is never done alone, Syntax tells the AI to add a question where it is.

## Each Lesson

- **The course opens on an introduction that asks nothing**: a real case from their life, what the subject is, and where the course goes.
- **One move a page.** Only one thing is new since the page before.
- **Every question has its example right before it**: one whole example of exactly that step, from its start, one line for each move with its reason beside it. In maths the example ends by checking its answer, and the check is asked once. The question then asks the same with other numbers. Why: readers lost the thread when a worked example skipped a step, or quietly changed its equations.
- **The last question of the course is the whole job, alone, in a case not seen.**
- **A lesson ends on one sentence about what they did**, no wider than the cases they did, and never "any". Why: "find where any pair of lines crosses" came after a lesson that never showed parallel lines.

## Words and Replies

- **Words they would say.** A word they may not know is said in everyday words, or shown at work and put in bold where it is explained. Syntax names any special word no page explained.
- **A reply talks about what this person did**, with the real values: where it went wrong and what to look at or try. Never the answer, because they are about to try again.
- **The first lesson gets a second look**: the AI reads each explanation and reply again as a newcomer, and Syntax marks the sentences it is sure about.

## Code

- **One new thing a page.** A check inside a loop counts as a new thing of its own, even when the check and the loop were each shown, because putting one inside the other is what people get stuck on.
- **`input()` is shown working** before a question asks about it.
- **The first page with lines pushed in under a colon says why**, in its own words and not in a hint, because a hint is only read after a mistake.
- **A test can fix what `random` gives**, so a program keeps its chance and can still be checked.
- **Syntax runs the code**: each solution against its tests, what a shown program prints, an order question put right (typing first the value its loop waits for), and any error a page promises.

## Maths

- **Maths is written as maths**, each move on its own line.
- **Syntax writes the reason beside each worked line** it can prove: the same added or taken from both sides, both sides multiplied or divided, brackets multiplied out or taken away, like terms collected, a value put in, two equations added or one taken from the other. It names the move by what really changed. A sentence above a line that only says the same move is taken out, so each move is told once.
- **A graph draws the lines its page names.** If one curve is wrong and one named line is missing, Syntax draws it. Otherwise it refuses, with the right formulas.

## What Syntax Does While Saving

It writes the reasons beside maths lines, writes money as money ("$2 per GB"), turns long dashes into commas outside maths and code, and redraws the one wrong line of a graph. The AI is never asked to do these.

## What Is Let Through

A fault in the teaching that first appears on a later try is let through, so that mending one page never starts a fresh round of refusals. A page that is wrong (a false sum, a wrong picture, code that does not run) is never let through. What this costs: a page added during a mend can ask something no page showed.

## Where Each Thing Is, and How to Check a Change

- What the AI reads: [general.md](general.md) for every subject, [subjects](subjects/) for one subject, [levels.md](levels.md), and [providers](providers/) for each app. [README.md](README.md) says when each is sent.
- The plan's fields and each lesson's brief: [teach.ts](../src/teach.ts). The questions before the plan: [first-questions.ts](../src/first-questions.ts).
- The checks, and the words of each refusal: [plan.ts](../../course/src/plan.ts). The reasons: [reasons.ts](../../course/src/work/reasons.ts). The lines of a graph: [lines-drawn.ts](../../course/src/figures/lines-drawn.ts). Running code: [code.ts](../../course/src/work/code.ts).
- After a change, run `cd packages/mcp && npm test`: it reads every file and says in plain words what is wrong with it. It does not yet hold the whole example lessons to Syntax's own checks, so an example you change has to pass them another way. Then make a course with Gemini on each test topic, and have someone read it blind.
