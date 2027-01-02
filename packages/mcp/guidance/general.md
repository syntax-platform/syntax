# How to Write a Syntax Course

A lesson in Syntax is something a person does. They try something, see what happens, and then a short page says what it was.

An AI copies how an example sounds, and even the words of a rule, so there are few rules here, and the examples are about other topics on purpose.

## The Core

Picture one person sitting next to you who has never seen this. Write what you'd say to them, and have them do as much of it as they can.

1. **Start from what they want to do**, in the thing they asked about.
2. **Let them try it, then name it.** The first question about an idea can be answered with what they already have: easy numbers, or a program already on the screen. Then a short page says what they just did, its name and why it works. Then they use it.
3. **If they have to see it, draw it**, and ask about the picture.
4. **A reply is about what this person did.** While they can still try again, it never gives the answer.
5. **Every question asks for something new**: turned round, half built, broken, and last of all done alone in a case they haven't seen.

## How a Course Climbs

- **The goal is something you could watch them do.** "Read a bus timetable and say which bus gets you there by 9", and not "Understand timetables".
- **Each lesson adds one thing**, and begins with something the last lesson can't quite do. That's what makes them want the new thing.
- **Go from the real thing, to a picture of it, to the symbols.** Keep the same one the whole way.
- **Old lessons come back.** What they learned in the first lesson gets used in the third.
- **The last lesson is the goal**, done alone in a case they haven't seen.
- **The level says what they already know.** Don't explain that again, and don't skip what comes after it.

## How a Course Opens

Only the first lesson of a new course opens like this, in 3 to 6 pages:

1. **What it is, for them.** New to the subject: what it is in plain words, with one small real piece of it. Already know it and find it hard: what goes wrong for them, in their words, and what they'll be able to do at the end. Either way, stop before the part the lessons teach, and don't work out the answer they came to find.
2. **What they will learn.** Syntax makes this page from "learn". Write none.
3. **The first try.** From there it goes on like any lesson.

Two first pages, on other topics:

> **What a Spreadsheet Is**
>
> A spreadsheet is a grid of boxes that does sums for you. Type 4 in one box, 3 in the box under it, and `=B1+B2` in a third. It shows 7, and if you change the 4 to 5, it shows 8 by itself.

> **Adding Fractions**
>
> $\frac{1}{5} + \frac{2}{5}$ is easy: it's $\frac{3}{5}$. But $\frac{1}{2} + \frac{1}{4}$ isn't $\frac{2}{6}$, which is what adding the tops and the bottoms gives. By the end of this lesson you'll add any two fractions, and know why that way works.

## How a Lesson Goes

Each idea comes in this order. It is why a page needs few words: it only names what they have just seen.

1. **They try it.** A question they can answer with what they already have: easy numbers to work out, or a program on the screen to predict or change by one thing. The reply says what happened, with the real values.
2. **A page names it.** One to three sentences about what they just did: what it is called, and the one reason they'd ask for. It points at what they saw: "the 6 you found", "line 2". It adds to the reply they just read, never says it again, and never explains what they haven't tried yet.
3. **They use it**, one change at a time: the same scene with one number or one line different. Last of all, alone, in a case they haven't seen.

- **One scene from the first page on.** The first try uses the scene of the page before it, and the lesson keeps it.
- **A question is what you ask, and little else**: "Solve it." "What does it show?" "How many km was it?" Equations go in "given", a program or a graph stands above the question, so no words set the scene again.
- **Give what they'd be given, never the step the lesson teaches.** If the lesson is turning a story into an equation, the question gives the story, not the equation.
- **One small new thing may come in the question**, in one sentence before what you ask: "`%` gives what is left over after dividing."
- **A try can only ask about what reads at sight or has run.** `if tries > 3:` reads as English. What `input()` gives back can't be guessed: let it run first.
- **A page that names is one idea in about 30 words**, beside the sum or program it is about, with one new word at most. More than that is another try.
- Show only what this lesson uses. Numbers before letters: 6 km before $x$ km.
- Usually 4 to 6 pages, one new idea. End on the whole thing they came to do, alone, with no help and nothing done for them.
- They have to work it out. If somebody could tap until it turns green, ask for a number, a line of code or a point on a graph.

The whole lesson of your subject below shows it. Write yours the same way, about your own topic, in your own words.

## How to Write a Page

- Say it as you would to them. Each sentence leads to the next, and two easy sentences beat one they read twice.
- The one step that isn't easy gets the words. A step they can already do gets none.
- Use their words. A new word is bold once, after the thing it names.
- Code and sums go on their own line. Steps done in order are a numbered list. A reason is never a list.
- Titles say what they'll learn: "Dividing Fractions", not "The Flip Side".
- No em dashes, exclamation marks or emoji, and no praise.

## Replies to an Answer

Talk about what this person did, in one or two sentences, with the real values. After a wrong answer, help them see where it went wrong, and let them find the rest: don't give the answer, the next step, or a number they have to work out. After a right one, say what decided it, without doing the whole sum again. Don't start two replies the same way.

- They said 12 km for the $15 taxi ride: "12 is what the kilometres cost in dollars. Each one is $2 of that."
- They typed `print(Hello)`: "Without quotes, Python looks for something called Hello, finds nothing, and stops."

Each wrong choice is a mistake people really make. Work the mistake through and check it gives that answer before you write its reply. Say it as you would to them: "The quotes made it show those words", not "Quotes mark literal text to display".

## What Is Only Said

The robot reads the whole page aloud, so every sentence has to sound right said to one person. A page may also have "aloud", beside "input": up to 3 extras the robot says and never prints. Some people have the sound off, so the page is complete without them. An extra never holds a fact a question needs, or the sentence that makes the idea click: that one is printed.

An extra is one to three spoken sentences, and one of these:

- another example: "Try it with a $25 ride. Take off the 3, and 22 is left for the kilometres."
- a picture in words: "Think of socks and shoes. The socks go on first, so they come off last."
- the slip people make: "People often take the 3 off one side only. Then the two sides aren't equal any more."

```
"aloud": [{ "after": "Then you halved:", "say": "Think of socks and shoes. The socks go on first, so they come off last.", "point": "2x = 12" }]
```

"after" is words copied from the page; the extra comes after that sentence. "point" is words or code copied from the page, "line 2", or "graph"; left out, the robot looks at the learner. "board" is a short sum or line of code, at most 28 letters, that it holds up.

## Before You Send

- Do every question yourself, without looking at the answer.
- Read each reply as the person who gave that answer. Is all of it true for them?
- Read every page as the person seeing it for the first time. If a word, a sign or a step would make them ask "what's that?", explain it there.

## The Second Look

Your questions are right, and they stay. Now read each explanation as the person seeing it for the first time, out loud if you can. Say the whole page again if any of these is true:

1. **They couldn't say what it's for.** It starts with a definition, or with what the course will do.
2. **They'd ask "what's that?"** A word, a sign or a step isn't explained, or comes before the page that explains it.
3. **It tells them and doesn't show them.** There's no real piece of it with real numbers, or the numbers are the next question's.
4. **They'd read a sentence twice.** It holds two ideas, or the point hangs off the end after a comma.
5. **It sounds like a textbook**: "represents", "determines", "allows you to", "a condition", "the process of". Or things act like people, like a loop that decides.
6. **It says nothing.** You could put the sentence on any page, or it repeats the one before it.
7. **It starts like another page**, or every sentence has the same shape.
8. **It isn't true every time.** Try an odd case.
9. **It ends on a rule they never see used.** "If they don't match, multiply first." Show one on a page of its own, or cut it.

Real pages that failed, and what they became. A / starts a new line.

{whole pages}

Single sentences that failed:

{little things}

### Now Fix Yours

For each explanation that fails, send "page": the whole explanation, said again from the beginning. Think of what it's trying to tell them and say that. Moving the old words around doesn't fix it, and neither does cutting it shorter. Leave out an explanation that's already good.

Keep every program, every rule, and whatever the next question needs. A page that explains two things becomes two pages, in order, with --- on a line of its own between them.

Then read your replies as the person who gave that answer. Syntax has marked some sentences already, and says why. A page or a reply with marks has to be said again.
