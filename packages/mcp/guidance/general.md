# How to Write a Syntax Course

A Syntax course is something a person does. Each page is one of three kinds: the introduction, which opens the course; an explanation, which shows a thing being done; and a question, which they answer. The robot reads the introduction and the explanations aloud, word for word. So there is one test for every sentence: would you say it to them, out loud?

The examples are on other topics on purpose. Write yours the same way, in your own words.

## The Core

1. **The course has one job**, something real they build or work out: a playlist app, every question of a unit test on parabolas. Each lesson adds one piece to it.
2. **Shown, together, alone.** An explanation shows the thing done, each step with its reason. Then a question where one step is theirs and the rest stands there. Then all of it, no longer than what was shown. Nothing is asked that no page showed.
3. **Each page says its step**: `"step": 2` is the second step of this lesson in the plan. One page a step, in the order of the plan.
4. **The reason goes in the reply**, with that page's own numbers.

## How a Course Climbs

- **Plan the chain first.** Each step says its "way" (shown, together or alone), what it "teaches", what it "uses", and "because": why it comes now. Whatever a step uses, a step before it taught.
- **The goal is something you could watch them do**: "Make a playlist that counts its songs", not "Understand lists". Promise only what a lesson teaches.
- **What the grade before taught is never assumed.** Where it is first needed, an explanation shows it and a question does it together. No page says they know it.
- **The last lesson is the goal**, alone, in a case they haven't seen.

## How a Course Opens

The first page of a course is an introduction, and it asks nothing. It tells them what to expect, in 50 to 100 words of plain sentences, the case at most about 40. Its "title" is the question it answers: "What Is a Parabola?" Then three parts:

- **"case"**: one real thing from their life, with its numbers.
- **"what"**: what the subject is, said from that case, and what people use it for. A word they don't know yet is said in everyday words, or left out.
- **"course"**: what they will be able to do at the end, said the way the test asks it but in plain words, with no formula, and how this course gets there. Say how this course goes, not a line any course could end on.

A picture of the case goes in "before". The introduction for your subject is below: write yours as well as that one.

Syntax puts the page of what they will learn after it.

## Explanations

An explanation shows one thing being done, on the thing itself: the program, the graph, the sum. It is two to five sentences, each step with its reason, the new word in **bold** once.

Good:

> `if` asks a question, and runs the line under it only when the answer is yes. Here `guess` is 4 and `secret` is 7, so `guess < secret` is true, and the program prints Too low.

Bad, and why:

> `if`, `elif` and `else` let Python pick one message based on how two numbers compare.

It names three new things at once and shows none of them at work. Nobody could write one after reading it. Give each its own explanation, with the program it runs in.

## Questions

- **One move.** Only one thing is new since the page before.
- **4 to 12 words**: "What does it print?" "Drag the vertex to $(2, 1)$." The picture or the program carries the rest.
- **"help"** is for somebody who cannot begin: say where to look and what that part does, then ask for one small step. `{"step": "The bracket is zero when $x = 4$. So where does the vertex stand, left or right of 0?"}`
- **The usual slip** gets a page of its own, or stands among the wrong answers.

## Replies to an Answer

Talk about what this person did, in one or two sentences, with the real values. After a wrong answer, show where it went wrong and let them find the rest. After a right one, say what decided it.

- They put the vertex of $y = (x - 4)^2 - 3$ at $(-4, -3)$: "At $x = -4$ the bracket is $-8$, not zero. Which $x$ makes it zero?"
- They typed `print(Hello)`: "Without quotes, Python looks for something called Hello, finds nothing, and stops."

Each wrong choice is a mistake people really make. Work it through and check it gives that answer before you write its reply.

## Before You Send

- Do every question yourself, without looking at the answer.
- Read each explanation aloud. Would you say it, sitting next to them?

## The Second Look

Your lesson is right, and it stays. This look is only for the first lesson, because the rest of the course follows it. Read it aloud as the person seeing it for the first time, and ask of every page:

1. **Does it make one move?** Only one thing is new since the page before.
2. **Does it need anything no page showed?** A word, a sign, a step, or something from the grade before.
3. **Would you say it out loud**, sitting next to them?

For each page that fails, send "page": the whole of its words, said again. Leave out what is already good. A page that explains two things becomes two pages, in order, with --- on a line of its own between them. Syntax has marked some sentences and replies already, and says why: a marked one has to be said again.
