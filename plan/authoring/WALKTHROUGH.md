# What the AI sees: the Java ticket course, call by call

This is a real run on the `authoring-rebuild` branch, on a local Syntax, read the way Gemini reads it: words only. Every reply below is copied from what Syntax sent back. The whole replies are in `walkthrough/`, with the exact arguments sent.

The course: a Grade 10 student who has never programmed, learning Java up to an if statement, with a ticket discount as the goal.

## The rule, in one picture

"Nothing is asked before it is taught" is not a checklist the AI is graded on. It is a record Syntax keeps and hands back before every lesson:

```
 blueprint ──► lesson 1 ──► record grows ──► lesson 2 brief starts with the record ──► lesson 2 ──► ...
  (chapters)     says what it taught            "Taught so far: ..."                   says what it taught
                 and what it left for later     "Shown, for later: ..."
```

The AI never has to remember what the learner knows. Syntax tells it, every time, at the top of the brief. Only one thing is refused outright: a question about code that no page before it showed.

## Step 1. The AI asks how to start

```
┌─ AI calls ───────────────────────────────────────────────────────────────┐
│ blueprint_course {subject: "code",                                       │
│   topic: "Java: printing, variables and if statements",                  │
│   learner: "A grade 10 student who has never programmed",                │
│   level: "high-school", request: "ready"}                                │
└──────────────────────────────────────────────────────────────────────────┘
                 │
                 ▼
┌─ Syntax replies (5.3 KB, walkthrough/1-ask.txt) ─────────────────────────┐
│ Nothing is saved yet. Read this, then send the blueprint.                │
│ Next: blueprint_course {... "key":"code-high-school-438b", "name":"…",   │
│   "goal":"…", "outcomes":["…"],                                          │
│   "chapters":[{"name":"…","can":"…","about":"…","outcomes":[1]}]}        │
│                                                                          │
│ ## The blueprint   what goal, outcomes and chapters mean               │
│ ## Lesson types    understand, explore, practise, apply, master        │
│ ## This level      what a Grade 10 student already knows               │
│ ## This subject    how code is taught, plus the Java note:             │
│      "Every piece of code a question shows is explained first,           │
│       or named as for later."                                            │
│ ## Name and picture                                                      │
│ Next: blueprint_course with the same subject ... key, name, picture,     │
│   goal, outcomes and chapters.                                           │
└──────────────────────────────────────────────────────────────────────────┘
```

Why it matters: the first and last lines are the next call, filled in. A small model copies the shape it was just shown, so it does not have to work out which fields come next.

## Step 2. The AI sends the blueprint

```
┌─ AI calls ───────────────────────────────────────────────────────────────┐
│ blueprint_course {... key: "code-high-school-438b",                      │
│   name: "Java Ticket Prices",                                            │
│   goal: "Write a Java program that prints the total for any number of    │
│          tickets, with a discount from 5 tickets.",                      │
│   outcomes: ["print text", "store numbers in variables and do            │
│              arithmetic", "make decisions with if"],                     │
│   chapters: [                                                            │
│     {name: "Make the program talk",   can: "print lines of text",        │
│      outcomes: [1]},                                                     │
│     {name: "Remember numbers",        can: "store a number and work out  │
│      a total from it", outcomes: [2]},                                   │
│     {name: "Make the program decide", can: "say in code when a discount  │
│      applies", outcomes: [3]} ]}                                         │
└──────────────────────────────────────────────────────────────────────────┘
                 │
                 ▼
┌─ Syntax replies (4.8 KB, walkthrough/2-saved.txt) ───────────────────────┐
│ The blueprint is saved: "Java Ticket Prices", level high-school,         │
│ 3 chapters, courseId "…". Write one lesson at a time, in order.          │
│ Next: write_lesson {"courseId":"…","chapter":1,"name":"…","type":"…",    │
│   "taught":["…"],"pages":["…"]}                                          │
│                                                                          │
│ ## How a lesson is written   7 rules, each with one example from         │
│                              maths, so the AI writes its own Java one    │
│ ## The page kinds            the 7 kinds this course can use, a line     │
│                              each with their fields                      │
│ ## Write this now                                                        │
│ Chapter 1 of 3: "Make the program talk". At its end the learner can      │
│   print lines of text.                                                   │
│ It covers: print text.                                                   │
│ Nothing is taught yet. Start from what the learner knows: A grade 10     │
│   student who has never programmed.                                      │
│ This is the chapter's first lesson, so it is usually understand: The     │
│   learner meets a new idea, explained beside an example they can follow, │
│   then uses it. Go as slowly as the idea needs. Explain each new piece   │
│   before any question uses it, then ask about that piece.                │
│ When you send it, say in "taught" what it explained, and in "later" what │
│   it showed without explaining. If it finishes the chapter, send         │
│   "endsChapter": true.                                                   │
│ Next: write_lesson {...}                                                 │
└──────────────────────────────────────────────────────────────────────────┘
```

Why it matters: no lesson is planned yet. The blueprint only says what each chapter is for. Each lesson is written when it is reached, so it can build on what was actually taught, not on a guess made at the start.

The course page shows the chapters: "Chapter 1, Make the program talk", then its lessons.

## Step 3. The first lesson asks about something it never showed

The AI writes lesson 1. Page 0 shows a program that prints `Hello` and explains `System.out.println`. Page 1 asks what `System.out.println("Tickets");` prints. Page 2 asks what `int total = 5;` keeps. Nothing so far has shown `int`.

```
┌─ AI calls ───────────────────────────────────────────────────────────────┐
│ write_lesson {courseId, chapter: 1, name: "Printing a Line",             │
│   type: "understand",                                                    │
│   taught: ["System.out.println prints the text in its quotes, then       │
│            starts a new line", "text in quotes prints exactly as         │
│            written, without the quotes"],                                │
│   later: ["public","class","static","void","main"],                      │
│   pages: [ read-code: the Hello program, with a note on each line        │
│            choose-one: what does println("Tickets") print?               │
│            choose-one: what does `int total = 5;` keep?  ◄── never shown │
│   ]}                                                                     │
└──────────────────────────────────────────────────────────────────────────┘
                 │
                 ▼
┌─ Syntax refuses (walkthrough/3-refused.txt) ─────────────────────────────┐
│ This lesson is not ready for its learner.                                │
│ - pages[2]: This page asks about `int`, which no page before it shows.   │
│   Show it working on a page before this one and say what it does, or    │
│   ask without it.                                                        │
│ Nothing was saved, and your pages are kept. Send only page 2, with "at"  │
│   as shown (the first page is 0), and only its fields that change.       │
│ Next: write_lesson {"courseId":"…","chapter":1,"name":"Printing a Line", │
│   "taught":["…"],"pages":[{"at":2,"…":"only the fields that change"}]}   │
└──────────────────────────────────────────────────────────────────────────┘
```

Why it matters: this is the one problem you described, a question about something never explained, and it is the one thing Syntax always stops. The refusal names the page, the word and two ways out. The AI sends one page, not the whole lesson.

Page 1 was not refused, because page 0 had shown and explained `println`. The check compares the code a question uses with every page before it in the course.

## Step 4. The AI mends one page, and the record grows

```
┌─ AI calls ───────────────────────────────────────────────────────────────┐
│ write_lesson {courseId, chapter: 1, name: "Printing a Line", ...         │
│   pages: [{at: 2, input: {prompt: "A program prints Adult, then Child.   │
│            What does it print first?", ...}}],                           │
│   endsChapter: true}                                                     │
└──────────────────────────────────────────────────────────────────────────┘
                 │
                 ▼
┌─ Syntax replies (walkthrough/4-saved.txt) ───────────────────────────────┐
│ Saved "Printing a Line" in chapter 1. Chapter 1 is done.                 │
│ Next: write_lesson {"courseId":"…","chapter":2, ...}                     │
│                                                                          │
│ ## Write this now                                                        │
│ Chapter 2 of 3: "Remember numbers". At its end the learner can store a   │
│   number and work out a total from it.                                   │
│ It covers: store numbers in variables and do arithmetic.                 │
│ Taught so far: System.out.println prints the text in its quotes, then    │
│   starts a new line; text in quotes prints exactly as written, without   │
│   the quotes; two println lines print two lines, in order.               │
│ Shown, for later: public; class; static; void; main. Teach one of these  │
│   before a question needs it.                                            │
│ This is the chapter's first lesson, so it is usually understand: ...     │
│ Next: write_lesson {...}                                                 │
└──────────────────────────────────────────────────────────────────────────┘
```

Why it matters: the AI writing lesson 2 is told exactly what the learner knows, in the lesson's own words, and what was only glimpsed. It does not need the earlier chat, so this works in a new chat too.

## Step 5. The second lesson explains first, then asks

Steered by that brief, lesson 2 opens with a program that keeps `int tickets = 4;` and explains each line ("int means a whole number"), then asks two questions about exactly those lines.

```
┌─ AI calls ───────────────────────────────────────────────────────────────┐
│ write_lesson {courseId, chapter: 2, name: "Keeping a Number",            │
│   type: "understand",                                                    │
│   taught: ["int tickets = 4; keeps the whole number 4 under the name     │
│            tickets", "println(tickets) prints the number the name holds, │
│            not the word", "tickets * 3 works out 4 times 3"],            │
│   pages: [ read-code: int tickets = 4; println(tickets); println(t * 3)  │
│            choose-one: after int tickets = 6, what does println print?   │
│            keypad: what does println(tickets * 3) print?  (6 × 3)  ]}    │
└──────────────────────────────────────────────────────────────────────────┘
                 │
                 ▼
┌─ Syntax replies (walkthrough/5-saved.txt) ───────────────────────────────┐
│ Saved "Keeping a Number" in chapter 2.                                   │
│ Next: write_lesson {"courseId":"…","chapter":2, ...}                     │
│                                                                          │
│ Chapter 2 of 3: "Remember numbers". ...                                  │
│ Taught so far: ...; int tickets = 4; keeps the whole number 4 under the  │
│   name tickets; println(tickets) prints the number the name holds, not   │
│   the word; tickets * 3 works out 4 times 3.                             │
│ In this chapter so far: "Keeping a Number" (understand).                 │
│ Usually next: practise, then apply or master to finish the chapter.      │
│   Another understand fits when a new piece is needed first.              │
│ Explain anything new on a page, beside an example, before any question   │
│   uses it. Then ask about what was explained.                            │
│ Next: write_lesson {...}                                                 │
└──────────────────────────────────────────────────────────────────────────┘
```

Why it matters: the chapter now climbs. Lesson 3 is pointed at practise, with the help still on screen. Then comes an apply lesson, where the learner writes the program alone. Syntax suggests the type but never forces a count or order.

## What is still checked, and what is only noted

```
 Refused (the lesson is not saved)            Noted (saved, shown at the end)
 ─────────────────────────────────            ───────────────────────────────
 a question about code no page showed         word lists, question length
 a wrong answer Syntax can work out           how many questions pick from a list
 a field the page kind does not have          lessons that look alike
 a code test a fixed answer would pass        a page that tells a lot
 a chapter skipped before the one before it   a lesson's page count
```

At the end, the review step lists the notes ("Syntax noticed these and saved the lessons anyway"), and the AI fixes only what would confuse a learner.

## freeCodeCamp, and what Syntax takes from it

freeCodeCamp's new curriculum nests a certification into chapters, a chapter into modules, and a module into blocks ([file structure](https://contribute.freecodecamp.org/curriculum-file-structure/)). Each module runs in the same order ([Python certification](https://www.freecodecamp.org/news/freecodecamps-new-python-certification-is-now-live/), [why it changed](https://www.freecodecamp.org/news/freecodecamp-turns-10-major-curriculum-updates)):

```
 freeCodeCamp module                          Syntax chapter
 ───────────────────                          ──────────────
 Lessons: first exposure to a concept,        understand: explain beside an example,
   each ending with 3 check questions           then ask about exactly that
 Workshop: a guided project, step by step     practise: finish part of a real problem,
   ("Build a Greeting Bot")                     help still on screen
 Lab: blank editor, user stories, tests       apply: a workspace, a fresh case, tests,
   ("Build a String Formatter")                 no method named
 Review page: every concept of the module     (missing today)
 Quiz: 20 questions, 18 to pass               master: a mixed problem using earlier chapters
```

They rebuilt it this way because the old curriculum had "swung too far in the direction of learning by doing" and learners asked for the explanations back. Syntax made the same swing, and this design is the same correction.

What to adopt:
1. **The same climb in every chapter:** explain, guided build, build alone, check. `types.md` says this already; the brief now points to the next type.
2. **A review lesson at the end of each chapter, made from the record.** Syntax already holds every "taught" line, so the review can list them, the way freeCodeCamp's review page does. Planned next.
3. **Labs as user stories.** An apply workspace should state its task as two to four plain stories, each checked by a test ("When tickets is 5, it prints 12"), like a freeCodeCamp lab.
4. **Short check questions right after the explaining.** An understand lesson ends with two or three questions about only what it explained, like the three after each freeCodeCamp lesson.

What not to adopt: long runs of lecture videos (learners in the forum found them hard to stay with), and pass marks that lock the next module (Syntax lets learners move on).

## What this run does not prove

The calls here were written by hand for this walkthrough, and the replies came from a local Syntax. A small model working alone has not been tested yet. That test is next: three fresh AIs making the pilot courses, compared with the baseline.
